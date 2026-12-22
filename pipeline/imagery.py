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


DECL = 22.7  # solar declination on 7 June 2021, the day of the NAIP flight


def sun_at(h):
    """(azimuth, elevation) in degrees at hour angle h (deg, morning negative). The date is known, so time is the only unknown."""
    la, de, h = np.radians(LAT0), np.radians(DECL), np.radians(h)
    el = np.arcsin(np.sin(la) * np.sin(de) + np.cos(la) * np.cos(de) * np.cos(h))
    az = np.arctan2(-np.sin(h) * np.cos(de), np.cos(la) * np.sin(de) - np.sin(la) * np.cos(de) * np.cos(h))
    return np.degrees(az) % 360, np.degrees(el)


def fit_sun(rgb, top):
    """Time of the photo under this block (flight lines differ), as (hour angle, correlation of predicted shadow with darkness)."""
    t = np.maximum(top[::2, ::2], 0)
    g = ndimage.uniform_filter(rgb[..., :3].mean(2), 2)[::2, ::2]
    low = (top[::2, ::2] < 0.7) & (g > 0)
    if low.sum() < 1000 or (t > 3).mean() < 0.004:
        return None
    d = -np.log(np.maximum(g, 8) / np.maximum(ndimage.uniform_filter(g, 61), 8))[low]
    d = np.clip(d, -1, 1.2)

    def score(h):
        m = cast_shadow(t, *sun_at(h), 15, 1.0)[low]
        return float(np.corrcoef(m, d)[0, 1]) if m.any() else 0
    best = max((score(h), h) for h in range(-75, 61, 6))
    best = max([best, *((score(best[1] + k), best[1] + k) for k in (-4, -2, 2, 4))])
    return best[1], best[0]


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


def _block(rc):
    r, c = rc
    pad = 100
    s = slice(max(0, r - pad), min(H, r + CH + pad)), slice(max(0, c - pad), min(W, c + CH + pad))
    return s, np.asarray(np.load(WORK / "naip.npy", mmap_mode="r")[s]).astype("f4"), np.asarray(np.load(WORK / "top.npy", mmap_mode="r")[s])


def _fit(rc):
    _, rgb, top = _block(rc)
    return fit_sun(rgb, top)


def _albedo(a):
    (r, c), h = a
    s, rgb, top = _block((r, c))
    r0, c0 = s[0].start, s[1].start
    lum = rgb[..., :3].mean(2)
    # Anything standing, widened by the lean of tall things in the photo
    up = ndimage.median_filter(top, 3) > 1.0
    tall = ndimage.binary_dilation(up, iterations=2) | ndimage.binary_dilation(ndimage.binary_opening(top > 2.5), iterations=3)
    sh = ndimage.binary_dilation(cast_shadow(np.where(top > 1.0, top, 0), *sun_at(h)), iterations=2)
    nd = (rgb[..., 3] - rgb[..., 0]) / (rgb[..., 3] + rgb[..., 0] + 1)
    sat = rgb[..., :3].max(2) - rgb[..., :3].min(2)
    green = nd > 0.1
    open_ = ~tall & ~sh & (lum > 0)

    def typical(m):  # brightness of sunlit open ground of one kind, nearby
        w = (m & open_).astype("f4")
        f = lambda v: ndimage.uniform_filter(ndimage.uniform_filter(v, 121), 61)
        q = lum[m & open_]
        base = float(np.median(q)) if len(q) > 50 else float(np.median(lum))
        return (f(lum * w) + base * 0.02) / (f(w) + 0.02)
    ref = np.where(green, typical(green), typical(~green))
    # Predicted shadow, unless plainly sunlit; and dark patches beside tall things that the prediction missed
    near = ndimage.binary_dilation(tall, iterations=10)
    dark = ndimage.binary_opening((lum < ref * 0.66) & near)
    # Coloured cars, tarps and pools are not ground
    R, Gn, Bl = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    odd = ((R - Gn > 34) & (Bl > Gn - 12)) | ((Bl - R > 16) & (Bl > Gn + 6))
    odd = ndimage.binary_dilation(ndimage.binary_opening(odd), iterations=3)
    bad = odd | tall | (sh & (lum < ref * 0.88)) | ndimage.binary_dilation(dark, iterations=1) | (lum == 0)
    # Hidden ground (under trees and roofs) is far more often lawn or soil than pavement, so pavement only
    # counts where there is nothing else around. Pixels touching the mask are mixed, so they do not count.
    clean = ~ndimage.binary_dilation(bad, iterations=1)
    paved = (nd < 0.06) & (sat < 34)
    even = np.clip(1.5 - np.abs(np.log(np.maximum(lum, 1) / ref)) * 3, 0.02, 1)
    # Downtown, where most open ground is paved, it is the right guess after all.
    box = lambda v: ndimage.uniform_filter(v.astype("f4"), 201)
    town = np.clip((box(paved & open_) / np.maximum(box(open_), 0.02) - 0.62) / 0.15, 0, 1)
    src = np.where(clean, np.where(paved | (lum > ref * 1.4), 1e-5 + 0.4 * town * even, np.clip((nd - 0.02) / 0.2, 0.05, 1) * even), 0).astype("f4")
    fillc = pushpull(rgb[..., :3], src)
    fillc = ndimage.gaussian_filter(fillc, (3, 3, 0))
    # Soft edge, and a little of the lawn's own grain so filled areas do not look airbrushed
    rng = np.random.default_rng(r * 7919 + c)
    grain = ndimage.gaussian_filter(rng.standard_normal(lum.shape), 1.1) * 9 + ndimage.gaussian_filter(rng.standard_normal(lum.shape), 5) * 26
    fillc = fillc * (1 + np.clip(grain, -8, 8) / 100)[..., None]
    k = np.maximum(ndimage.gaussian_filter(bad.astype("f4"), 1.6), bad)[..., None]
    o = rgb[..., :3] * (1 - k) + fillc * k
    out = np.load(WORK / "albedo.npy", mmap_mode="r+")
    out[r:r + CH, c:c + CH] = np.clip(o[r - r0:r - r0 + CH, c - c0:c - c0 + CH], 0, 255)
    out.flush()


def main():
    np.lib.format.open_memmap(WORK / "naip.npy", "w+", "u1", (H, W, 4)).flush()
    np.lib.format.open_memmap(WORK / "albedo.npy", "w+", "u1", (H, W, 3)).flush()
    for f in sorted((RAW / "naip").glob("*.tif")):  # sequential: squares overlap by a pixel
        _warp(f)
    clean()


def clean(only=None):
    """only: (x0, z0, x1, z1) limits the work to blocks touching that box, for trying things out."""
    rc = [(r, c) for r in range(0, H, CH) for c in range(0, W, CH)]
    if only:
        rc = [(r, c) for r, c in rc if X0 + c / 2 < only[2] and X0 + (c + CH) / 2 > only[0] and Z0 + r / 2 < only[3] and Z0 + (r + CH) / 2 > only[1]]
    with Pool(workers()) as P:
        fits = P.map(_fit, rc, chunksize=2)
        good = {q: f for q, f in zip(rc, fits) if f and f[1] > 0.12}
        # A block with few shadows takes the time of its best neighbours
        def hour(q):
            if q in good:
                return good[q][0]
            n = sorted(good, key=lambda g: abs(g[0] - q[0]) + 2 * abs(g[1] - q[1]))[:3]
            return float(np.median([good[g][0] for g in n])) if n else -20
        P.map(_albedo, [(q, hour(q)) for q in rc], chunksize=2)
    print(f"photo time fitted for {len(good)}/{len(rc)} blocks, median correlation {np.median([f[1] for f in good.values()]):.2f}, hour angles",
          sorted({f[0] for f in good.values()}))


if __name__ == "__main__":
    main()
