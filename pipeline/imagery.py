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


def cast_shadow(top, az, el, maxh=25.0, px=0.5):
    """Shadow mask for heights `top` (0.5 m px, row = +z) with the sun at azimuth az, elevation el (deg)."""
    a, t = np.radians(az), np.tan(np.radians(el))
    dx, dz = -np.sin(a), np.cos(a)  # direction the shadow falls (+z is south)
    m = np.zeros(top.shape, bool)
    n = int(maxh / t / px)
    for i in range(1, n + 1):
        sx, sz = int(round(dx * i)), int(round(dz * i))
        s = _shift(top, sz, sx)
        m |= s - i * px * t > np.maximum(top, 0) + 0.3
    return m


def _shift(a, dr, dc):
    o = np.zeros_like(a)
    h, w = a.shape
    o[max(0, dr):h + min(0, dr), max(0, dc):w + min(0, dc)] = a[max(0, -dr):h + min(0, -dr), max(0, -dc):w + min(0, -dc)]
    return o


def fit_sun(rgb, top):
    """Sun direction of the NAIP photo under this block (photos come from different flight lines).
    Matches predicted shadows to dark pixels at 1 m. Returns (azimuth, elevation, IoU)."""
    t = np.maximum(top[::2, ::2], 0)
    g = ndimage.uniform_filter(rgb[..., :3].mean(2), 2)[::2, ::2]
    low = top[::2, ::2] < 0.7
    if low.sum() < 1000 or (t > 3).mean() < 0.004:
        return None
    dark = low & (g < np.percentile(g[low], 100 * min(0.2, 1.2 * (t > 3).mean() + 0.01)))
    best = (0, 0, 0)
    for az in range(80, 175, 12):
        for el in (40, 48, 56, 64):
            m = cast_shadow(t, az, el, 15, 1.0) & low
            s = (m & dark).sum() / max(1, (m | dark).sum())
            if s > best[2]:
                best = (az, el, float(s))
    return best


def pushpull(rgb, w):
    """Weighted push-pull: cells with weight < 1 blend towards nearby high-weight colour."""
    h, k = w.shape
    if min(h, k) < 2 or (w >= 0.999).all():
        return rgb
    p = np.pad(rgb, ((0, h % 2), (0, k % 2), (0, 0)), mode="edge")
    q = np.pad(w, ((0, h % 2), (0, k % 2)), mode="edge")
    f = lambda a: a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2, *a.shape[2:]).sum((1, 3))
    sw = f(q)
    lo = f(p * q[..., None]) / np.maximum(sw, 1e-6)[..., None]
    lo = pushpull(lo, np.minimum(sw, 1))
    up = ndimage.zoom(lo, (2, 2, 1), order=1, mode="nearest", grid_mode=True)[:h, :k]
    return rgb * w[..., None] + up * (1 - w[..., None])


def _albedo(rc):
    r, c = rc
    pad = 60
    r0, r1, c0, c1 = max(0, r - pad), min(H, r + CH + pad), max(0, c - pad), min(W, c + CH + pad)
    rgb = np.asarray(np.load(WORK / "naip.npy", mmap_mode="r")[r0:r1, c0:c1]).astype("f4")
    top = np.asarray(np.load(WORK / "top.npy", mmap_mode="r")[r0:r1, c0:c1])
    fit = fit_sun(rgb, top)
    az, el = fit[:2] if fit and fit[2] > 0.15 else (110, 52)
    tall = ndimage.binary_dilation(ndimage.binary_opening(top > 1.2), iterations=2)
    lum = rgb[..., :3].mean(2)
    sh = ndimage.binary_dilation(cast_shadow(np.where(top > 1.2, top, 0), az, el), iterations=1)
    local = ndimage.uniform_filter(lum, 81)
    bad = tall | (sh & (lum < local * 0.98)) | (lum == 0)
    # Hidden ground (under trees and roofs) is far more often lawn or soil than pavement, so paved
    # pixels count little as fill sources. Fully paved areas still fill with pavement.
    nd = (rgb[..., 3] - rgb[..., 0]) / (rgb[..., 3] + rgb[..., 0] + 1)
    sat = rgb[..., :3].max(2) - rgb[..., :3].min(2)
    paved = (nd < 0.06) & (sat < 30)
    lawn = np.clip((nd - 0.02) / 0.2, 0.06, 1) * np.clip((lum / np.maximum(local, 1) - 0.45) / 0.3, 0.05, 1)
    src = np.where(bad, 0.0, np.where(paved, 0.01, lawn)).astype("f4")
    fillc = pushpull(rgb[..., :3], src)
    o = np.where(bad[..., None], fillc, rgb[..., :3])
    o = np.where(bad[..., None], ndimage.gaussian_filter(o, (1.5, 1.5, 0)), o)
    out = np.load(WORK / "albedo.npy", mmap_mode="r+")
    out[r:r + CH, c:c + CH] = np.clip(o[r - r0:r - r0 + CH, c - c0:c - c0 + CH], 0, 255)
    out.flush()
    return fit


def main():
    np.lib.format.open_memmap(WORK / "naip.npy", "w+", "u1", (H, W, 4)).flush()
    np.lib.format.open_memmap(WORK / "albedo.npy", "w+", "u1", (H, W, 3)).flush()
    for f in sorted((RAW / "naip").glob("*.tif")):  # sequential: squares overlap by a pixel
        _warp(f)
    clean()


def clean():
    with Pool(workers()) as P:
        fits = P.map(_albedo, [(r, c) for r in range(0, H, CH) for c in range(0, W, CH)], chunksize=2)
    good = [f for f in fits if f and f[2] > 0.15]
    print(f"NAIP shadow direction fitted for {len(good)}/{len(fits)} blocks, median IoU {np.median([f[2] for f in good]):.2f}")


if __name__ == "__main__":
    main()
