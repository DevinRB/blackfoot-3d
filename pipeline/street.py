"""Real wall colours from open street photos (Mapillary, CC BY-SA), for buildings that have one nearby.

fetch:  image positions -> data/raw/mapillary.json, photos -> data/raw/mly/ (gitignored). Needs MAPILLARY_ACCESS_TOKEN.
colour: projects each street-facing wall into the best panorama -> data/street-walls.json (committed).
Only a colour and the photo ID are kept. No photo reaches the site.
"""
import os
import sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from common import *

META, PICS, OUT = RAW / "mapillary.json", RAW / "mly", ROOT / "data" / "street-walls.json"
FIELDS = "id,captured_at,computed_geometry,computed_rotation,geometry,is_pano,sequence"
API = "https://graph.mapillary.com/images"
CAM_H = 1.65  # camera height over the road


def _token():
    t = os.environ.get("MAPILLARY_ACCESS_TOKEN")
    if not t:
        sys.exit("MAPILLARY_ACCESS_TOKEN is not set; data/street-walls.json stays as committed")
    return t


def fetch_meta():
    import requests
    tok, s = _token(), requests.Session()

    def get(b, d=0):
        for _ in range(4):
            try:
                r = s.get(API, params=dict(access_token=tok, bbox=",".join(f"{v:.6f}" for v in b), limit=2000, fields=FIELDS), timeout=90)
                if r.ok:
                    j = r.json()["data"]
                    break
            except requests.RequestException:
                pass
        else:
            j = None
        if (j is None or len(j) >= 1900) and d < 4:
            x, y = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
            return sum((get(q, d + 1) for q in [(b[0], b[1], x, y), (x, b[1], b[2], y), (b[0], y, x, b[3]), (x, y, b[2], b[3])]), [])
        return j or []
    w, so, e, n = -112.385, 43.155, -112.305, 43.225
    k = 12
    bs = [(w + (e - w) * i / k, so + (n - so) * j / k, w + (e - w) * (i + 1) / k, so + (n - so) * (j + 1) / k) for i in range(k) for j in range(k)]
    with ThreadPoolExecutor(6) as P:
        L = {x["id"]: x for q in P.map(get, bs) for x in q}
    META.write_text(json.dumps(sorted(L.values(), key=lambda x: x["id"])))


def cameras():
    out = []
    for m in json.loads(META.read_text()):
        if m["is_pano"] and m.get("computed_geometry") and m.get("computed_rotation"):
            lo, la = m["computed_geometry"]["coordinates"]
            x, z = to_local(lo, la)
            out.append((m["id"], float(x), float(z), m["computed_rotation"]))
    return out


def rotation(r):
    """Axis-angle (east, north, up -> camera right, down, forward) to a matrix."""
    r = np.array(r, "f8")
    a = np.linalg.norm(r)
    if a < 1e-9:
        return np.eye(3)
    k = r / a
    K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


def picture(pid, size="thumb_2048_url"):
    import requests
    f = PICS / f"{pid}_{size.split('_')[1]}.jpg"
    if not f.exists():
        ensure(PICS)
        for _ in range(3):
            try:
                u = requests.get(f"https://graph.mapillary.com/{pid}", params=dict(access_token=_token(), fields=size), timeout=40).json()[size]
                f.write_bytes(requests.get(u, timeout=60).content)
                break
            except (requests.RequestException, KeyError, ValueError):
                continue
        else:
            return None
    try:
        return np.asarray(Image.open(f).convert("RGB"))
    except OSError:
        return None


def look(img, cam, pts):
    """Colours of world points (N, 3: x, height over the camera's ground, z) in a panorama."""
    d = np.stack([pts[..., 0] - cam[1], -(pts[..., 2] - cam[2]), pts[..., 1] - CAM_H], -1)  # east, north, up
    c = d @ rotation(cam[3]).T
    lon, lat = np.arctan2(c[..., 0], c[..., 2]), np.arctan2(-c[..., 1], np.hypot(c[..., 0], c[..., 2]))
    h, w = img.shape[:2]
    return img[np.clip(((0.5 - lat / np.pi) * h).astype(int), 0, h - 1), ((lon / (2 * np.pi) + 0.5) * w).astype(int) % w]


def walls(b):
    """Outline edges as (x0, z0, x1, z1, nx, nz, length), normals pointing out."""
    r = np.array(b["ring"], "f8")
    if np.allclose(r[0], r[-1]):
        r = r[:-1]
    q = np.roll(r, -1, 0)
    if ((r[:, 0] * q[:, 1] - q[:, 0] * r[:, 1]).sum()) < 0:
        r = r[::-1]
        q = np.roll(r, -1, 0)
    d = q - r
    L = np.hypot(d[:, 0], d[:, 1])
    return [(*r[i], *q[i], d[i, 1] / L[i], -d[i, 0] / L[i], L[i]) for i in range(len(r)) if L[i] > 3]


def away(cam, w, s):
    """The camera moved s metres further from a wall."""
    return (cam[0], cam[1] + w[4] * s, cam[2] + w[5] * s, cam[3])


def roofline(w, n):
    """Lidar height above ground just behind a wall, for n points from left to right."""
    top = np.load(WORK / "top.npy", mmap_mode="r")
    t = (np.arange(n) + .5) / n
    x, z = w[2] + (w[0] - w[2]) * t, w[3] + (w[1] - w[3]) * t
    return np.max([top[np.clip(((z - w[5] * d - Z0) * 2).astype(int), 0, top.shape[0] - 1), np.clip(((x - w[4] * d - X0) * 2).astype(int), 0, top.shape[1] - 1)]
                   for d in (0.4, 0.9, 1.4, 1.9)], 0)


def camera_shift(img, cam, w, h):
    """Photo positions are up to 4 m off sideways. Finds the shift at which the skyline meets the lidar roofline."""
    px, best = 0.1, (9.0, 0.0)
    R = None
    for s in np.arange(-4, 7.1, 0.5):
        im = rectify(img, away(cam, w, s), w, h, px, 0.6, 3.5).astype("f4")
        sky = (im[..., 2] > 95) & (im[..., 2] > im[..., 0] + 12) | (im.min(-1) > 215)
        edge = np.where(sky.all(0), np.nan, h + 3.5 - np.argmin(sky, 0) * px)
        if R is None:
            R = roofline(w, im.shape[1])
        ok = np.isfinite(edge) & (edge < h + 3.3) & (R > 2)
        if ok.sum() < 15:
            continue
        e = np.median(np.abs(edge - R)[ok]) + 0.02 * abs(s)
        if e < best[0]:
            best = (float(e), float(s))
    return best


def rectify(img, cam, w, h, px=0.08, below=0.6, above=1.5):
    """Straight-on view of a wall, left to right as seen from outside."""
    n, m = int(w[6] / px), int((h + below + above) / px)
    t, y = np.meshgrid((np.arange(n) + .5) / n, h + above - (np.arange(m) + .5) * px)
    # ring runs clockwise on a map with z down, so seen from outside it goes right to left
    x, z = w[2] + (w[0] - w[2]) * t, w[3] + (w[1] - w[3]) * t
    return look(img, cam, np.stack([x, y, z], -1))


def views(B, cams, reach=42):
    """Best camera for each building's most street-facing wall, with nothing in between: {id: (camera, wall)}."""
    from shapely import STRtree
    from shapely.geometry import LineString, Polygon
    polys = [Polygon(b["ring"]).buffer(-0.3) for b in B]
    tree = STRtree(polys)
    xy = np.array([c[1:3] for c in cams])
    kd = cKDTree(xy)
    out = {}
    for i, b in enumerate(B):
        if b["area"] < 25:
            continue
        best = (0, None, None)
        for w in walls(b):
            m = np.array([(w[0] + w[2]) / 2, (w[1] + w[3]) / 2])
            near = kd.query_ball_point(m, reach)
            if not near:
                continue
            v = xy[near] - m
            d = np.hypot(*v.T)
            face = (v @ np.array(w[4:6])) / np.maximum(d, 1e-6)
            score = face * np.minimum(w[6], 14) / np.maximum(d, 9)
            for k in np.argsort(-score)[:3]:
                if face[k] < 0.6 or score[k] <= best[0]:
                    continue
                c = near[k]
                ray = LineString([xy[c], m + np.array(w[4:6]) * 0.6])
                if any(j != i and polys[j].intersects(ray) for j in tree.query(ray)):
                    continue
                best = (score[k], cams[c], w)
                break
        if best[1]:
            out[b["id"]] = best[1:]
    return out


def sun(ms, lat=43.19, lon=-112.345):
    """Sun direction (east, south, up) at a UTC time in milliseconds."""
    # The cameras wrote local summer time as if it were UTC: +6 h fits lit and shaded walls best (r = 0.60).
    t = ms / 86400000 + 0.25 + 2440587.5 - 2451545.0
    g, L = np.radians(357.529 + 0.98560028 * t), 280.459 + 0.98564736 * t
    lam, e = np.radians(L + 1.915 * np.sin(g) + 0.02 * np.sin(2 * g)), np.radians(23.439)
    dec = np.arcsin(np.sin(e) * np.sin(lam))
    ra = np.arctan2(np.cos(e) * np.sin(lam), np.cos(lam))
    ha, p = np.radians((18.697374558 + 24.06570982441908 * t) * 15 + lon) - ra, np.radians(lat)
    return np.array([-np.cos(dec) * np.sin(ha), -(np.sin(dec) * np.cos(p) - np.cos(dec) * np.cos(ha) * np.sin(p)), np.sin(p) * np.sin(dec) + np.cos(p) * np.cos(dec) * np.cos(ha)])


def wall_colour(im, h, px=0.08, below=0.6, above=1.5):
    """Most common wall-like colour: no sky, leaves, glass or deep shadow. Returns (rgb, share of the wall)."""
    n = im.shape[0]
    a = im[int((above + 0.5) / px):n - int((below + 0.7) / px)].reshape(-1, 3).astype("f4")
    if len(a) < 200:
        return None
    r, g, b = a.T
    lum = a.mean(1)
    ok = ~((b > r + 28) & (b > g + 8) & (lum > 95)) & ~((g > r + 6) & (g > b + 14)) & (lum > 42) & (lum < 250)
    if ok.mean() < 0.25:
        return None
    q = a[ok]
    key = (q // 20).astype(int)
    H = np.zeros((14, 14, 14))
    np.add.at(H, tuple(key.T), 1)
    from scipy.ndimage import uniform_filter
    S = uniform_filter(H, 3, mode="constant")
    c = (np.array(np.unravel_index(S.argmax(), S.shape)) + .5) * 20
    m = np.abs(q - c).max(1) < 32
    return np.median(q[m], 0), float(m.sum() / len(a))


def _one(job):
    b, cam, w, when = job
    img = picture(cam[0])
    if img is None:
        return None
    e, shift = camera_shift(img, cam, w, b["h"])
    im = rectify(img, away(cam, w, shift if e < 0.8 else 0), w, b["h"])
    r = wall_colour(im, b["h"])
    if not r or r[1] < 0.12:
        return None
    lit = float(np.dot(sun(when), [w[4], w[5], 0]))
    c = r[0]
    # Road at 10 to 16 degrees below the horizon, to either side, stands in for a grey card.
    road = np.median(img[int(.558 * len(img)):int(.59 * len(img))].reshape(-1, 3), 0)
    c = c * np.clip(road.mean() / road, 0.8, 1.25) * np.clip(132 / road.mean(), 0.9, 1.5)
    if lit < 0.08:  # wall in shade when photographed: lift and warm to daylight
        c = c * np.array([1.62, 1.55, 1.44])
    c = c * min(1, 226 / c.max())
    c = np.maximum(c, 34)
    return b["id"], dict(c="#%02x%02x%02x" % tuple(int(v) for v in c), img=cam[0], share=round(r[1], 2), lit=lit > 0.08)


def main():
    if not META.exists():
        if not os.environ.get("MAPILLARY_ACCESS_TOKEN"):
            print("no Mapillary token: keeping committed data/street-walls.json")
            return
        fetch_meta()
    B = json.loads((WORK / "buildings.json").read_text())
    cams = cameras()
    when = {m["id"]: m["captured_at"] for m in json.loads(META.read_text())}
    V = views(B, cams)
    by = {b["id"]: b for b in B}
    print(f"{len(cams)} panoramas, {len(V)} buildings with a clear view, {len({v[0][0] for v in V.values()})} photos needed", flush=True)
    with ThreadPoolExecutor(8) as P:
        R = [r for r in P.map(_one, [(by[i], c, w, when[c[0]]) for i, (c, w) in V.items()]) if r]
    dump_json(OUT, dict(sorted(R)))
    print(f"wall colours for {len(R)} buildings")


if __name__ == "__main__":
    main()
