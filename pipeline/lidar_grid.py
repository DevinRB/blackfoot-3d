"""Lidar octree nodes -> local-frame point bins -> rasters used by every later step.

work/pts/<tx>_<tz>.npy   structured points per 250 m tile (x,z cm in tile; y cm above YBASE)
work/ground.npy          1 m bare-earth height (class ground+water, holes filled)
work/top.npy             0.5 m highest return, metres above ground
work/multi.npy           0.5 m share of multi-return pulses (vegetation cue), uint8 percent
work/fence.npy           0.5 m count of returns 0.7-2.3 m above ground, uint8
"""
import sys
from multiprocessing import Pool
import numpy as np
import laspy
from scipy import ndimage
from common import *

YBASE = 1300.0
DT = np.dtype([("x", "u2"), ("z", "u2"), ("y", "u2"), ("c", "u1"), ("r", "u1")])
NX, NZ = X1 - X0, Z1 - Z0
R3857 = 6378137.0


def _bin(args):
    wi, files = args
    buf, n = {}, 0
    d = WORK / "pts"

    def flush():
        for k, v in buf.items():
            with open(d / f"{k[0]}_{k[1]}.{wi}.bin", "ab") as f:
                f.write(np.concatenate(v).tobytes())
        buf.clear()

    for fn in files:
        l = laspy.read(fn)
        c = np.asarray(l.classification)
        lon = np.degrees(np.asarray(l.x) / R3857)
        lat = np.degrees(2 * np.arctan(np.exp(np.asarray(l.y) / R3857)) - np.pi / 2)
        x, z = to_local(lon, lat)
        y = np.asarray(l.z)
        ok = (x >= X0) & (x < X1) & (z >= Z0) & (z < Z1) & (y > YBASE) & (y < YBASE + 600) & (c != 7) & (c != 18)
        x, z, y, c = x[ok], z[ok], y[ok], c[ok]
        r = (np.asarray(l.return_number)[ok] | (np.asarray(l.number_of_returns)[ok] << 4)).astype("u1")
        tx, tz = np.floor(x / TILE).astype(int), np.floor(z / TILE).astype(int)
        a = np.empty(len(x), DT)
        a["x"] = np.minimum((x - tx * TILE) * 100, 24999)
        a["z"] = np.minimum((z - tz * TILE) * 100, 24999)
        a["y"] = (y - YBASE) * 100
        a["c"], a["r"] = c, r
        key = (tz + 1000) * 10000 + tx + 1000
        o = np.argsort(key, kind="stable")
        ks, st = np.unique(key[o], return_index=True)
        for k, part in zip(ks, np.split(a[o], st[1:])):
            buf.setdefault((int(k % 10000) - 1000, int(k // 10000) - 1000), []).append(part)
        n += len(a)
        if n > 12_000_000:
            flush(); n = 0
    flush()


def _merge(t):
    d = WORK / "pts"
    fs = sorted(d.glob(f"{t[0]}_{t[1]}.*.bin"))
    a = np.concatenate([np.fromfile(f, DT) for f in fs]) if fs else np.empty(0, DT)
    a = a[np.lexsort((a["r"], a["y"], a["z"], a["x"]))]  # order-independent of worker split
    np.save(d / f"{t[0]}_{t[1]}.npy", a)
    for f in fs:
        f.unlink()
    return len(a)


def tiles():
    return [(x, z) for z in range(TZ0, TZ1 + 1) for x in range(TX0, TX1 + 1)]


def load(t):
    a = np.load(WORK / "pts" / f"{t[0]}_{t[1]}.npy")
    return a["x"] / 100.0, a["z"] / 100.0, a["y"] / 100.0 + YBASE, a["c"], a["r"]


def fill(a):
    """Push-pull hole filling for a float grid with NaNs."""
    if not np.isnan(a).any() or min(a.shape) < 2:
        return np.nan_to_num(a, nan=np.nanmean(a) if np.isfinite(a).any() else 0)
    h, w = a.shape
    p = np.pad(a, ((0, h % 2), (0, w % 2)), mode="edge")
    m = np.isfinite(p)
    s = np.where(m, p, 0).reshape(p.shape[0] // 2, 2, -1, 2).sum((1, 3))
    c = m.reshape(p.shape[0] // 2, 2, -1, 2).sum((1, 3))
    lo = fill(np.where(c > 0, s / np.maximum(c, 1), np.nan).astype("f4"))
    up = ndimage.zoom(lo, 2, order=1, mode="nearest", grid_mode=True)[:h, :w]
    return np.where(np.isfinite(a), a, up).astype("f4")


def _ground(t):
    x, z, y, c, _ = load(t)
    g = (c == 2) | (c == 9) | (c == 20)
    i = np.minimum(z[g].astype(int), 249) * 250 + np.minimum(x[g].astype(int), 249)
    n = np.bincount(i, minlength=62500)
    s = np.bincount(i, y[g] - YBASE, minlength=62500)
    with np.errstate(all="ignore"):
        return t, np.where(n > 0, s / n + YBASE, np.nan).reshape(250, 250).astype("f4")


def _top(t):
    x, z, y, c, r = load(t)
    G = np.load(WORK / "ground.npy", mmap_mode="r")
    oz, ox = (t[1] - TZ0) * 250, (t[0] - TX0) * 250
    g = np.asarray(G[oz:oz + 250, ox:ox + 250])
    h = y - ndimage.map_coordinates(g, [z - 0.5, x - 0.5], order=1, mode="nearest")
    i = np.minimum((z * 2).astype(int), 499) * 500 + np.minimum((x * 2).astype(int), 499)
    first = (r & 15) == 1
    top = np.full(250000, -1.0, "f4")
    ok = first & (h < 60)
    np.maximum.at(top, i[ok], h[ok])
    n = np.bincount(i[first], minlength=250000)
    m = np.bincount(i[first & ((r >> 4) > 1)], minlength=250000)
    multi = (100 * m / np.maximum(n, 1)).astype("u1")
    fen = np.minimum(np.bincount(i[(h > 0.7) & (h < 2.3)], minlength=250000), 255).astype("u1")
    return t, top.reshape(500, 500), multi.reshape(500, 500), fen.reshape(500, 500)


def main():
    ensure(WORK / "pts")
    with Pool(workers()) as P:
        if not (WORK / "pts" / "done").exists():
            fs = sorted((RAW / "lidar").glob("*.laz"))
            for f in (WORK / "pts").glob("*.bin"):
                f.unlink()
            n = workers() * 4
            P.map(_bin, [(i, fs[i::n]) for i in range(n)], chunksize=1)
            print("lidar points in region:", sum(P.map(_merge, tiles(), chunksize=4)), flush=True)
            (WORK / "pts" / "done").touch()
        G = np.full((NZ, NX), np.nan, "f4")
        for t, g in P.imap_unordered(_ground, tiles(), chunksize=4):
            oz, ox = (t[1] - TZ0) * 250, (t[0] - TX0) * 250
            G[oz:oz + 250, ox:ox + 250] = g
        print("ground cells without returns: %.1f%%" % (100 * np.isnan(G).mean()), flush=True)
        G = fill(G)
        np.save(WORK / "ground.npy", G)
        top = np.lib.format.open_memmap(WORK / "top.npy", "w+", "f4", (NZ * 2, NX * 2))
        mul = np.lib.format.open_memmap(WORK / "multi.npy", "w+", "u1", (NZ * 2, NX * 2))
        fen = np.lib.format.open_memmap(WORK / "fence.npy", "w+", "u1", (NZ * 2, NX * 2))
        for t, a, b, c in P.imap_unordered(_top, tiles(), chunksize=4):
            s = np.s_[(t[1] - TZ0) * 500:(t[1] - TZ0) * 500 + 500, (t[0] - TX0) * 500:(t[0] - TX0) * 500 + 500]
            top[s], mul[s], fen[s] = a, b, c
        print("top: empty cells %.1f%%" % (100 * (np.asarray(top) < -0.99).mean()), flush=True)


if __name__ == "__main__":
    main()
