"""Raw RGB tiles for ground textures -> work/tex/*.rgb, encoded to KTX2 by encode_textures.mjs.

g/<x>_<z>  near tile, 512 px over 250 m (0.49 m/px)
c/<x>_<z>  far chunk, 1024 px over 2 km (2 m/px)
apron      1024 px over the surrounding 30 km
Source is work/albedo.npy: NAIP with trees, roofs and cast shadows removed.
Paved roads are drawn into the far chunks so they match the nearby road surface.
"""
import sys
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw
from common import *

TEX = WORK / "tex"
CS = REGION["chunkTiles"] * TILE


def grade(a):
    """Lift the photo towards albedo: NAIP is a little dark and flat for lit rendering."""
    f = a.astype("f4") / 255
    m = f.mean(-1, keepdims=True)
    f = m + (f - m) * 1.12
    return (np.clip(f * 1.08 + 0.01, 0, 1) * 255).astype("u1")


def paint_roads(s, x0, z0):
    F = json.loads((WORK / "features.json").read_text())
    im = Image.fromarray(s)
    d = ImageDraw.Draw(im)
    for r in F["roads"]:
        if r["tunnel"] or r["cls"] in ("track", "service") or r["surface"] in ("gravel", "unpaved", "dirt", "compacted"):
            continue
        d.line([((x - x0) * 2, (z - z0) * 2) for x, z in r["line"]], fill=(104, 103, 104), width=int(r["width"] * 2), joint="curve")
    return np.asarray(Image.blend(Image.fromarray(s), im, 0.8))


def cut(x0, z0, sx, sz, px, pz, roads=False, src="albedo"):
    a = np.load(WORK / f"{src}.npy", mmap_mode="r")
    r0, c0 = (z0 - Z0) * 2, (x0 - X0) * 2
    s = np.asarray(a[r0:r0 + sz * 2, c0:c0 + sx * 2, :3])
    if roads:
        s = paint_roads(s, x0, z0)
    return np.asarray(Image.fromarray(s).resize((px, pz), Image.LANCZOS if px < s.shape[1] else Image.BICUBIC))


def near(t):
    (TEX / f"g_{t[0]}_{t[1]}_512_512.rgb").write_bytes(grade(cut(t[0] * TILE, t[1] * TILE, TILE, TILE, 512, 512)).tobytes())


def chunk(c):
    x0, z0 = X0 + c[0] * CS, Z0 + c[1] * CS
    sx, sz = min(CS, X1 - x0), min(CS, Z1 - z0)
    px = 512 if sx < CS / 2 else 1024
    (TEX / f"c_{c[0]}_{c[1]}_{px}_1024.rgb").write_bytes(grade(cut(x0, z0, sx, sz, px, 1024, True)).tobytes())


def apron():
    import rasterio
    r = REGION["apron"]
    g = (np.arange(1024) + .5) / 1024 * 2 * r - r
    x, z = np.meshgrid(g, g)
    lon, lat = to_lonlat(x, z)
    with rasterio.open(RAW / "apron_naip.tif") as s:
        a = s.read([1, 2, 3])
        c, w = ~s.transform * (lon, lat)
    o = a[:, np.clip(w.astype(int), 0, a.shape[1] - 1), np.clip(c.astype(int), 0, a.shape[2] - 1)].transpose(1, 2, 0)
    (TEX / "apron_1024_1024.rgb").write_bytes(grade(o).tobytes())


def main():
    ensure(TEX)
    for f in TEX.glob("*.rgb"):
        f.unlink()
    n = [-(-(X1 - X0) // CS), -(-(Z1 - Z0) // CS)]
    with Pool(workers()) as P:
        P.map(near, [(x, z) for z in range(TZ0, TZ1 + 1) for x in range(TX0, TX1 + 1)], chunksize=16)
        P.map(chunk, [(x, z) for z in range(n[1]) for x in range(n[0])])
    apron()


if __name__ == "__main__":
    main()
