"""Warp NAIP to the local grid and remove tree/building/shadow paint from the ground colour.

work/naip.npy    (H, W, 4) uint8 RGBN at 0.5 m, row 0 = north edge, col 0 = west edge
work/albedo.npy  (H, W, 3) uint8 ground colour with everything taller than 1.2 m and its cast shadow
                 replaced by nearby visible ground
"""
from multiprocessing import Pool
import numpy as np
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject
from scipy import ndimage
from common import *

CRS = f"+proj=tmerc +lat_0={LAT0} +lon_0={LON0} +k=1 +x_0=0 +y_0=0 +ellps=WGS84 +units=m"
H, W = (Z1 - Z0) * 2, (X1 - X0) * 2
CH = 1000  # px per work block (500 m)


def _warp(f):
    out = np.load(WORK / "naip.npy", mmap_mode="r+")
    with rasterio.open(f) as s:
        from rasterio.warp import transform_bounds
        b = transform_bounds(s.crs or "EPSG:26912", CRS, *s.bounds)
        c0, c1 = max(0, int((b[0] - X0) * 2) - 2), min(W, int((b[2] - X0) * 2) + 3)
        r0, r1 = max(0, int((-b[3] - Z0) * 2) - 2), min(H, int((-b[1] - Z0) * 2) + 3)
        if c0 >= c1 or r0 >= r1:
            return
        dst = np.zeros((s.count, r1 - r0, c1 - c0), "u1")
        reproject(s.read(), dst, src_transform=s.transform, src_crs=s.crs or "EPSG:26912",
                  dst_transform=from_origin(X0 + c0 / 2, -(Z0 + r0 / 2), 0.5, 0.5), dst_crs=CRS,
                  resampling=Resampling.average if s.res[0] < 0.45 else Resampling.bilinear)
        view = out[r0:r1, c0:c1]
        m = dst.any(0)
        view[m] = dst.transpose(1, 2, 0)[m]
        out.flush()


def cast_shadow(top, az, el, maxh=25.0):
    """Shadow mask for heights `top` (0.5 m px, row = +z) with the sun at azimuth az, elevation el (deg)."""
    a, t = np.radians(az), np.tan(np.radians(el))
    dx, dz = -np.sin(a), np.cos(a)  # direction the shadow falls (+z is south)
    m = np.zeros(top.shape, bool)
    n = int(maxh / t / 0.5)
    for i in range(1, n + 1):
        sx, sz = int(round(dx * i)), int(round(dz * i))
        s = ndimage.shift(top, (sz, sx), order=0, cval=0) if False else _shift(top, sz, sx)
        m |= s - i * 0.5 * t > np.maximum(top, 0) + 0.3
    return m


def _shift(a, dr, dc):
    o = np.zeros_like(a)
    h, w = a.shape
    o[max(0, dr):h + min(0, dr), max(0, dc):w + min(0, dc)] = a[max(0, -dr):h + min(0, -dr), max(0, -dc):w + min(0, -dc)]
    return o


def fit_sun():
    """Find the sun direction of the NAIP flight by matching predicted shadows to dark pixels."""
    n, top = np.load(WORK / "naip.npy", mmap_mode="r"), np.load(WORK / "top.npy", mmap_mode="r")
    best = []
    for cx, cz in ((650, -1900), (650, 1800), (-300, 0)):
        r, c = (cz - Z0) * 2, (cx - X0) * 2
        s = np.s_[r - 400:r + 400, c - 400:c + 400]
        t = np.asarray(top[s])
        g = np.asarray(n[s]).astype("f4").mean(2)
        low = t < 0.7
        dark = ndimage.gaussian_filter(g, 1) < np.percentile(g[low], 18)
        scores = {}
        for az in range(80, 285, 10):
            for el in (30, 38, 46, 54, 62):
                m = cast_shadow(t, az, el) & low
                scores[az, el] = (m & dark).sum() / max(1, (m | (dark & low)).sum())
        best.append(max(scores, key=scores.get) + (round(max(scores.values()), 3),))
    print("NAIP sun fits (az, el, IoU):", best, flush=True)
    b = max(best, key=lambda v: v[2])
    dump_json(WORK / "naip_sun.json", [b[0], b[1]])


def pushpull(rgb, bad):
    a = np.where(bad[..., None], np.nan, rgb.astype("f4"))
    from lidar_grid import fill
    return np.stack([fill(a[..., i]) for i in range(3)], -1)


def _albedo(rc):
    r, c = rc
    pad = 60
    r0, r1, c0, c1 = max(0, r - pad), min(H, r + CH + pad), max(0, c - pad), min(W, c + CH + pad)
    rgb = np.asarray(np.load(WORK / "naip.npy", mmap_mode="r")[r0:r1, c0:c1]).astype("f4")
    top = np.asarray(np.load(WORK / "top.npy", mmap_mode="r")[r0:r1, c0:c1])
    az, el = json.loads((WORK / "naip_sun.json").read_text())
    tall = ndimage.binary_dilation(ndimage.binary_opening(top > 1.2), iterations=2)
    lum = rgb[..., :3].mean(2)
    sh = ndimage.binary_dilation(cast_shadow(np.where(top > 1.2, top, 0), az, el), iterations=1)
    local = ndimage.uniform_filter(lum, 81)
    bad = tall | (sh & (lum < local * 0.98)) | (lum == 0)
    if bad.all():
        bad[:] = False
    o = pushpull(rgb[..., :3], bad)
    o = np.where(bad[..., None], ndimage.gaussian_filter(o, (1.5, 1.5, 0)), o)
    out = np.load(WORK / "albedo.npy", mmap_mode="r+")
    out[r:r + CH, c:c + CH] = np.clip(o[r - r0:r - r0 + CH, c - c0:c - c0 + CH], 0, 255)
    out.flush()


def main():
    np.lib.format.open_memmap(WORK / "naip.npy", "w+", "u1", (H, W, 4)).flush()
    np.lib.format.open_memmap(WORK / "albedo.npy", "w+", "u1", (H, W, 3)).flush()
    for f in sorted((RAW / "naip").glob("*.tif")):  # sequential: squares overlap by a pixel
        _warp(f)
    fit_sun()
    with Pool(workers()) as P:
        P.map(_albedo, [(r, c) for r in range(0, H, CH) for c in range(0, W, CH)], chunksize=2)


if __name__ == "__main__":
    main()
