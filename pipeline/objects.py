"""Things measured from lidar + NAIP: trees, fences, driveways and garage-door positions.

work/trees.json      [x, z, height, crownRadius, type, r, g, b]   type 0 broadleaf 1 conifer 2 shrub/hedge
work/fences.json     {a, b, h, kind}   kind wood | vinyl | chain
work/driveways.json  {house, poly, door?}
"""
import sys
from multiprocessing import Pool
import numpy as np
from scipy import ndimage
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
from skimage.segmentation import watershed
from skimage.transform import probabilistic_hough_line
from common import *
from buildings import crop, ground_at, mask_of

RES = {"residential", "tertiary", "unclassified", "secondary", "primary", "living_street"}


def _init():
    global B, BT, F, RT, RL
    B = json.loads((WORK / "buildings.json").read_text())
    BT = STRtree([Polygon(b["ring"]) for b in B])
    F = json.loads((WORK / "features.json").read_text())
    RL = [(LineString(r["line"]), r) for r in F["roads"] if r["cls"] in RES or r["cls"].endswith("link") or r["cls"] == "motorway"]
    RT = STRtree([l for l, _ in RL])


def bmask(shp, x0, z0, grow):
    m = np.zeros(shp, bool)
    w = box(x0, z0, x0 + shp[1] / 2, z0 + shp[0] / 2)
    for i in BT.query(w):
        g = BT.geometries[i].buffer(grow, join_style="mitre")
        b = g.bounds
        c0, c1 = max(0, int((b[0] - x0) * 2)), min(shp[1], int((b[2] - x0) * 2) + 2)
        r0, r1 = max(0, int((b[1] - z0) * 2)), min(shp[0], int((b[3] - z0) * 2) + 2)
        if c1 > c0 and r1 > r0:
            m[r0:r1, c0:c1] |= mask_of(g, (r1 - r0, c1 - c0), x0 + c0 / 2, z0 + r0 / 2)
    return m


def trees_tile(t):
    b = (t[0] * TILE, t[1] * TILE, (t[0] + 1) * TILE, (t[1] + 1) * TILE)
    a, x0, z0 = crop("top", b, 15)
    mu = crop("multi", b, 15)[0]
    n = crop("naip", b, 15)[0].astype("f4")
    a = np.where(a < 0, ndimage.maximum_filter(a, 3), a)
    a = np.where(bmask(a.shape, x0, z0, 0.6), 0, a)
    nd = (n[..., 3] - n[..., 0]) / (n[..., 3] + n[..., 0] + 1)
    veg = (a > 1.9) & (a < 45) & ((ndimage.uniform_filter(mu.astype("f4"), 5) > 18) | (nd > 0.12))
    veg = ndimage.binary_opening(veg, iterations=1)
    if not veg.any():
        return []
    s = ndimage.gaussian_filter(np.where(veg, a, 0), 1.3)
    big = ndimage.maximum_filter(s, footprint=disk(6))
    small = ndimage.maximum_filter(s, footprint=disk(3))
    pk = veg & (((s >= big - 1e-6) & (s > 1.8)) | ((s >= small - 1e-6) & (s < 6) & (s > 1.8)))
    lab, k = ndimage.label(pk, np.ones((3, 3)))
    if not k:
        return []
    ws = watershed(-s, lab, mask=veg & (s > 1.2))
    area = np.bincount(ws.ravel(), minlength=k + 1) / 4
    pos = np.array(ndimage.maximum_position(s, lab, np.arange(1, k + 1)))
    col = [ndimage.mean(n[..., i], ws, np.arange(1, k + 1)) for i in range(3)]
    ndm = ndimage.mean(nd, ws, np.arange(1, k + 1))
    mm = ndimage.mean(mu, ws, np.arange(1, k + 1))
    mxa = ndimage.maximum(a, ws, np.arange(1, k + 1))
    med = ndimage.median(a, ws, np.arange(1, k + 1))
    out = []
    for i in range(k):
        r, c = pos[i]
        x, z = x0 + c / 2, z0 + r / 2
        if not (b[0] <= x < b[2] and b[1] <= z < b[3]):
            continue
        h, ar = float(mxa[i]), float(area[i + 1])
        rad = float(np.sqrt(ar / np.pi))
        if ar < 2.2 or h < 2 or (h > 7 and ar < 5) or (ndm[i] < 0.02 and mm[i] < 25):
            continue  # poles, wires, parked trucks
        shape = med[i] / h  # conifer crowns taper, so their median cell is low relative to the tip
        lum = (col[0][i] + col[1][i] + col[2][i]) / 3
        ty = 2 if h < 3.4 else (1 if (shape < 0.62 and rad / h < 0.34 and lum < 105) or (rad / h < 0.17 and h > 6) else 0)
        out.append([round(x, 1), round(z, 1), round(h, 1), round(min(rad, h * 0.75 + 0.6), 1), ty,
                    int(col[0][i]), int(col[1][i]), int(col[2][i])])
    return out


def disk(r):
    y, x = np.mgrid[-r:r + 1, -r:r + 1]
    return x * x + y * y <= r * r + 1


def fences_tile(t):
    b = (t[0] * TILE, t[1] * TILE, (t[0] + 1) * TILE, (t[1] + 1) * TILE)
    f, x0, z0 = crop("fence", b, 3)
    a, mu, n = crop("top", b, 3)[0], crop("multi", b, 3)[0], crop("naip", b, 3)[0]
    m = (f > 0) & (a < 2.7) & (mu < 70) & ~bmask(f.shape, x0, z0, 0.7)
    if m.sum() < 20:
        return []
    left, out = m.copy(), []
    H, W = m.shape
    th = np.linspace(-np.pi / 2, np.pi / 2, 180, endpoint=False)

    def hit(img, rr, cc, nx, nz, off):
        q, w = np.round(rr + nz * off).astype(int), np.round(cc + nx * off).astype(int)
        ok = (q >= 0) & (w >= 0) & (q < H) & (w < W)
        v = np.zeros(len(rr), bool)
        v[ok] = img[q[ok], w[ok]]
        return v

    for pas, (ln0, gap) in enumerate(((30, 7), (20, 6), (12, 5), (10, 4))):
        cand = probabilistic_hough_line(left, threshold=8, line_length=ln0, line_gap=gap, rng=SEED + pas, theta=th)
        for (c0, r0), (c1, r1) in sorted(cand, key=lambda s: (-np.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]), s)):
            ln = np.hypot(c1 - c0, r1 - r0)
            dx, dz = (c1 - c0) / ln, (r1 - r0) / ln
            tt = np.arange(-40, ln + 41)
            cc, rr = c0 + dx * tt, r0 + dz * tt
            core = hit(left, rr, cc, -dz, dx, 0) | hit(left, rr, cc, -dz, dx, -1) | hit(left, rr, cc, -dz, dx, 1)
            i, j = 40, 40 + int(ln)
            while i > 0 and core[max(0, i - 5):i].sum() >= 2:
                i -= 1
            while j < len(tt) - 1 and core[j + 1:j + 6].sum() >= 2:
                j += 1
            on = np.nonzero(core[i:j + 1])[0]
            if len(on) < 8:
                continue
            i, j = i + on[0], i + on[-1]
            k = slice(i, j + 1)
            cc, rr, cr = cc[k], rr[k], core[k]
            side = np.mean([hit(m, rr, cc, -dz, dx, o).mean() for o in (-5, -4, -3, 3, 4, 5)])
            if cr.mean() < 0.6 or side > 0.34 * cr.mean() or (j - i) < 9:
                continue
            for o in (-2, -1, 0, 1, 2):
                q, w = np.round(rr + dx * o).astype(int).clip(0, H - 1), np.round(cc - dz * o).astype(int).clip(0, W - 1)
                left[q, w] = False
            x, z = x0 + (cc[0] + cc[-1]) / 4, z0 + (rr[0] + rr[-1]) / 4
            if not (b[0] <= x < b[2] and b[1] <= z < b[3]):
                continue
            rq, cq = np.round(rr).astype(int).clip(0, H - 1), np.round(cc).astype(int).clip(0, W - 1)
            hv = np.maximum(a[rq, cq], np.maximum(a[(rq + 1).clip(0, H - 1), cq], a[rq, (cq + 1).clip(0, W - 1)]))
            hv = hv[hv > 0.6]
            h = float(np.percentile(hv, 60)) if len(hv) else 1.2
            px = n[rq, cq, :3].astype(int)
            lum, sat = np.percentile(px.mean(1), 70), np.median(np.ptp(px, axis=1))
            kind = "vinyl" if lum > 165 and sat < 28 else ("chain" if h < 1.38 or cr.mean() < 0.7 else "wood")
            if any(l.distance(Point(x, z)) < r["width"] / 2 + 0.5 for l, r in (RL[i] for i in RT.query(Point(x, z).buffer(14)))):
                continue
            out.append(dict(a=[round(x0 + cc[0] / 2, 2), round(z0 + rr[0] / 2, 2)], b=[round(x0 + cc[-1] / 2, 2), round(z0 + rr[-1] / 2, 2)],
                            h=round(min(2.1, max(0.9, h)), 2), kind=kind))
    return out


def snap_fences(fs, drives):
    """Join nearby ends at corners, then drop short isolated runs (those are parked vehicles)."""
    from scipy.spatial import cKDTree
    ends = np.array([p for f in fs for p in (f["a"], f["b"])])
    T = cKDTree(ends)
    done, linked = np.zeros(len(ends), bool), np.zeros(len(fs), bool)
    for i in range(len(ends)):
        near = [k for k in T.query_ball_point(ends[i], 2.0) if k // 2 != i // 2]
        if near:
            linked[i // 2] = True
        j = [k for k in near if not done[k]]
        if j and not done[i]:
            g = [i, *j]
            ends[g] = ends[g].mean(0)
            done[g] = True
    lines = [LineString([ends[2 * i], ends[2 * i + 1]]) for i in range(len(fs))]
    LT = STRtree(lines)
    DT = STRtree(drives)
    out = []
    for i, f in enumerate(fs):
        ln = lines[i].length
        if ln < 2:
            continue
        joins = linked[i] or any(k != i for k in LT.query(lines[i].buffer(1.2), "intersects"))
        if ln < (4.6 if joins else 7.5):
            continue
        if ln < 9 and any(drives[k].intersection(lines[i]).length > 0.4 * ln for k in DT.query(lines[i])):
            continue
        f["a"], f["b"] = [round(float(v), 2) for v in ends[2 * i]], [round(float(v), 2) for v in ends[2 * i + 1]]
        out.append(f)
    return out


def driveway(i):
    """Find the paved strip between a house front and its street in NAIP; note where it meets the wall."""
    b = B[i]
    g = BT.geometries[i]
    c = g.centroid
    near = [(RL[j][0].distance(g), j) for j in RT.query(g.buffer(45)) if RL[j][1]["cls"] in ("residential", "tertiary", "unclassified", "secondary", "living_street")]
    if not near:
        return None
    d, j = min(near)
    line, road = RL[j]
    if d > 45:
        return None
    s = line.project(c)
    p, q = np.array(line.interpolate(max(s - 2, 0)).coords[0]), np.array(line.interpolate(min(s + 2, line.length)).coords[0])
    T = (q - p) / max(1e-6, np.hypot(*(q - p)))
    foot = np.array(line.interpolate(s).coords[0])
    N = np.array([-T[1], T[0]])
    cen = np.array([c.x, c.y])
    if np.dot(cen - foot, N) < 0:
        N = -N
    ring = np.array(b["ring"])
    tt, dd = (ring - foot) @ T, (ring - foot) @ N
    curb = road["width"] / 2 + 0.6 + road["off"] * float(np.sign(np.dot(N, [-T[1], T[0]])))
    front = dd.min()
    if front - curb < 2.5:
        return dict(house=b["id"], front=[round(float(-N[0]), 3), round(float(-N[1]), 3)])
    ts = np.arange(tt.min() - 5, tt.max() + 5, 0.5)
    ds = np.arange(curb, dd.max() + 1, 0.5)
    P = foot + ts[:, None, None] * T + ds[None, :, None] * N
    cc, rr = ((P[..., 0] - X0) * 2).astype(int), ((P[..., 1] - Z0) * 2).astype(int)
    naip, top = np.load(WORK / "naip.npy", mmap_mode="r"), np.load(WORK / "top.npy", mmap_mode="r")
    if cc.min() < 0 or rr.min() < 0 or cc.max() >= naip.shape[1] or rr.max() >= naip.shape[0]:
        return None
    v = naip[rr, cc].astype("f4")
    nd = (v[..., 3] - v[..., 0]) / (v[..., 3] + v[..., 0] + 1)
    sat = v[..., :3].max(-1) - v[..., :3].min(-1)
    from shapely import contains_xy
    ins = contains_xy(g, P[..., 0], P[..., 1])
    hidden = (top[rr, cc] > 2.4) & ~ins  # canopy; parked vehicles stay visible as "paved"
    paved = (nd < 0.05) & (sat < 42) & (v[..., :3].mean(-1) > 78)
    wall = np.where(ins.any(1), ins.argmax(1), int((front - curb) * 2) + 4)
    score = np.zeros(len(ts))
    for k in range(len(ts)):
        w = slice(0, max(3, wall[k] - 1))
        vis = ~hidden[k, w]
        score[k] = paved[k, w][vis].mean() if vis.sum() >= 4 else 0.0
    good = ndimage.binary_closing(np.pad(score > 0.72, 2), iterations=1)[2:-2]
    lab, n = ndimage.label(good)
    runs = []
    for r in range(1, n + 1):
        k = np.nonzero(lab == r)[0]
        w = len(k) / 2
        if w >= 2.4:
            runs.append((min(w, 7.5) * score[k].mean() + (1.5 if ins[k].any(1).mean() > 0.6 else 0), k, w))
    front = [round(float(-N[0]), 3), round(float(-N[1]), 3)]
    if not runs:
        return dict(house=b["id"], front=front)
    _, k, w = max(runs, key=lambda r: r[0])
    if w > 9.5:  # fully paved frontage: keep the 6 m nearest the house edge
        k = k[:12] if abs(ts[k[0]] - tt.min()) < abs(ts[k[-1]] - tt.max()) else k[-12:]
        w = 6
    a0, a1 = ts[k[0]], ts[k[-1]] + 0.5
    hits = ins[k].any(1)
    depth = float(ds[int(np.median(wall[k][hits]))]) if hits.mean() > 0.5 else float(front_depth(dd) + 3)
    poly = [foot + T * a0 + N * (curb - 0.7), foot + T * a1 + N * (curb - 0.7), foot + T * a1 + N * (depth + 0.6), foot + T * a0 + N * (depth + 0.6)]
    o = dict(house=b["id"], front=front, poly=[[round(float(u), 2) for u in q] for q in poly])
    kk = (k[0] + k[-1]) // 2
    o["rgb"] = [int(u) for u in np.median(v[k][:, :max(3, wall[kk] - 1)].reshape(-1, 4), 0)[:3]]
    if hits.mean() > 0.6:
        m = (a0 + a1) / 2
        o["door"] = [round(float(u), 2) for u in foot + T * m + N * depth] + [2.6 if w < 4.4 else 4.9]
    return o


def front_depth(dd):
    return dd.min()


def main():
    tl = [(x, z) for z in range(TZ0, TZ1 + 1) for x in range(TX0, TX1 + 1)]
    _init()
    houses = [i for i, b in enumerate(B) if b["use"] == "house" and b["area"] < 480]
    with Pool(workers(), _init) as P:
        T = [q for r in P.map(trees_tile, tl, chunksize=8) for q in r]
        Fn = [q for r in P.map(fences_tile, tl, chunksize=8) for q in r]
        D = [q for q in P.map(driveway, houses, chunksize=64) if q]
    Fn = snap_fences(Fn, [Polygon(d["poly"]) for d in D if "poly" in d])
    dump_json(WORK / "trees.json", T)
    dump_json(WORK / "fences.json", Fn)
    dump_json(WORK / "driveways.json", D)
    from collections import Counter
    print("trees", len(T), Counter(q[4] for q in T), "fences", len(Fn), Counter(f["kind"] for f in Fn),
          "km", round(sum(np.hypot(f["a"][0] - f["b"][0], f["a"][1] - f["b"][1]) for f in Fn) / 1000, 1),
          "driveways", sum("poly" in d for d in D), "doors", sum("door" in d for d in D), "of", len(houses))


if __name__ == "__main__":
    main()
