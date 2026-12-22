"""Download raw sources into data/raw/ (gitignored). Idempotent: existing files are kept.

  python pipeline/fetch.py osm overture lidar naip apron      (any subset; default all)

No API keys are needed. overpass-api.de is tried first, then mirrors, then the main OSM API,
which returns the same data for a bbox this small.
"""
import io, json, os, sys, time
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import requests
from common import *

for k in list(os.environ):  # duckdb must read the public Overture bucket anonymously
    if k.startswith("AWS_"):
        del os.environ[k]

S = requests.Session()
S.headers["User-Agent"] = "city-model-build/0.1 (build-time data fetch)"
S.mount("https://", requests.adapters.HTTPAdapter(pool_maxsize=64, max_retries=3))
EPT = "https://s3-us-west-2.amazonaws.com/usgs-lidar-public/ID_SouthernGaps_1_D23/"
OVERTURE = "s3://overturemaps-us-west-2/release/2026-12-16.0/"
OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter",
            "https://overpass.private.coffee/api/interpreter"]


def bbox_str():
    return BBOX["s"], BBOX["w"], BBOX["n"], BBOX["e"]


def osm():
    out = RAW / "osm.json"
    if out.exists():
        return
    s, w, n, e = bbox_str()
    q = f"[out:json][timeout:60];(nwr({s},{w},{n},{e}););(._;>;);out meta;"
    for url in OVERPASS:
        try:
            r = S.post(url, data={"data": q}, timeout=20)
            if r.ok and len(r.json().get("elements", [])) > 1000:
                out.write_bytes(r.content)
                print("osm: from", url)
                return
        except Exception as ex:
            print("osm:", url, "failed:", type(ex).__name__)
    r = S.get(f"https://api.openstreetmap.org/api/0.6/map.json?bbox={w},{s},{e},{n}", timeout=120)
    r.raise_for_status()
    out.write_bytes(r.content)
    print("osm: from api.openstreetmap.org", len(r.content))


def boundary():
    out = RAW / "boundary.json"
    if out.exists():
        return
    r = S.get("https://api.openstreetmap.org/api/0.6/relation/121301/full.json", timeout=60)
    r.raise_for_status()
    out.write_bytes(r.content)


def overture():
    import duckdb
    out = RAW / "overture_buildings.json"
    if out.exists():
        return
    c = duckdb.connect()
    c.execute("INSTALL httpfs;LOAD httpfs;INSTALL spatial;LOAD spatial;"
              "CREATE SECRET s (TYPE s3, PROVIDER config, KEY_ID '', SECRET '', REGION 'us-west-2')")
    s, w, n, e = bbox_str()
    rows = c.execute(
        f"""select id, sources[1].dataset, sources[1].record_id, height, class, subtype, names.primary,
                   ST_AsGeoJSON(geometry)
            from read_parquet('{OVERTURE}theme=buildings/type=building/*')
            where bbox.xmin between {w} and {e} and bbox.ymin between {s} and {n} order by id""").fetchall()
    out.write_text(json.dumps([
        dict(id=r[0], dataset=r[1], record=r[2], height=r[3], cls=r[4], subtype=r[5], name=r[6], geom=json.loads(r[7]))
        for r in rows]))
    print("overture:", len(rows))


def lidar():
    from pyproj import Transformer
    d = ensure(RAW / "lidar")
    idx = RAW / "lidar_index.json"
    info = S.get(EPT + "ept.json", timeout=60).json()
    b = info["bounds"]
    size = b[3] - b[0]
    s, w, n, e = bbox_str()
    T = Transformer.from_crs(4326, 3857, always_xy=True)
    (x0, y0), (x1, y1) = T.transform(w, s), T.transform(e, n)

    def hit(k):
        dd, x, y, _ = map(int, k.split("-"))
        c = size / 2**dd
        return b[0] + x * c < x1 and b[0] + (x + 1) * c > x0 and b[1] + y * c < y1 and b[1] + (y + 1) * c > y0

    if not idx.exists():
        keys, todo = {}, ["0-0-0-0"]
        with ThreadPoolExecutor(24) as ex:
            while todo:
                nxt = []
                for r in ex.map(lambda k: S.get(EPT + f"ept-hierarchy/{k}.json", timeout=60).json(), todo):
                    for k, v in r.items():
                        if hit(k):
                            if v == -1:
                                nxt.append(k)
                            elif v > 0:
                                keys[k] = v
                todo = nxt
        dump_json(idx, keys)
    keys = json.loads(idx.read_text())
    todo = [k for k in sorted(keys) if not (d / f"{k}.laz").exists()]
    print("lidar:", len(keys), "nodes,", sum(keys.values()), "points,", len(todo), "to fetch", flush=True)

    def get(k):
        for i in range(5):
            try:
                r = S.get(EPT + f"ept-data/{k}.laz", timeout=90)
                r.raise_for_status()
                tmp = d / f"{k}.tmp"
                tmp.write_bytes(r.content)
                tmp.rename(d / f"{k}.laz")
                return
            except Exception:
                time.sleep(1 + i * 2)
        raise RuntimeError("failed " + k)

    with ThreadPoolExecutor(48) as ex:
        list(ex.map(get, todo))
    print("lidar: done", flush=True)


def _export(service, bbox, sr, px, out, extra=""):
    if out.exists():
        return
    x0, y0, x1, y1 = bbox
    url = (f"{service}/exportImage?bbox={x0},{y0},{x1},{y1}&bboxSR={sr}&imageSR={sr}&size={px[0]},{px[1]}"
           f"&format=tiff&interpolation=RSP_BilinearInterpolation&f=image{extra}")
    for i in range(6):
        try:
            r = S.get(url, timeout=120)
            if r.ok and r.content[:2] in (b"II", b"MM"):
                out.write_bytes(r.content)
                return
        except Exception:
            pass
        time.sleep(2 + 3 * i)
    raise RuntimeError("export failed " + url)


NAIP = "https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer"
DEM = "https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer"


def naip():
    """4-band NAIP in UTM 12N, 0.4 m pixels, 1 km squares."""
    from pyproj import Transformer
    d = ensure(RAW / "naip")
    T = Transformer.from_crs(4326, 26912, always_xy=True)
    xs, zs = np.meshgrid([X0, 0, X1], [Z0, 0, Z1])
    u, v = T.transform(*to_lonlat(xs.ravel(), zs.ravel()))
    u0, u1 = int(min(u) // 1000) * 1000, int(max(u) // 1000 + 1) * 1000
    v0, v1 = int(min(v) // 1000) * 1000, int(max(v) // 1000 + 1) * 1000
    jobs = [(a, c) for a in range(u0, u1, 1000) for c in range(v0, v1, 1000)]
    print("naip:", len(jobs), "squares", flush=True)
    with ThreadPoolExecutor(8) as ex:
        list(ex.map(lambda j: _export(NAIP, (j[0], j[1], j[0] + 1000, j[1] + 1000), 26912, (2500, 2500),
                                      d / f"{j[0]}_{j[1]}.tif"), jobs))
    q = S.get(NAIP + "/query", params=dict(
        where="1=1", geometry=f"{LON0},{LAT0}", geometryType="esriGeometryPoint", inSR=4326,
        outFields="*", returnGeometry="false", f="json"), timeout=60)
    (RAW / "naip_catalog.json").write_bytes(q.content)
    print("naip: done", flush=True)


def apron():
    """Coarse terrain and imagery for the land beyond the detailed area (horizon only)."""
    r = REGION["apron"] * 1.05
    lon, lat = to_lonlat(np.array([-r, r]), np.array([r, -r]))
    b = (lon[0], lat[0], lon[1], lat[1])
    _export(DEM, b, 4326, (600, 600), RAW / "apron_dem.tif", "&pixelType=F32")
    _export(NAIP, b, 4326, (2048, 2048), RAW / "apron_naip.tif")


if __name__ == "__main__":
    ensure(RAW)
    jobs = sys.argv[1:] or ["osm", "boundary", "overture", "lidar", "naip", "apron"]
    for j in jobs:
        globals()[j]()
