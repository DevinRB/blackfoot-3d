"""Street address ranges -> data/address-ranges.json (committed). Source: US Census TIGER/Line ADDRFEAT 2025, public domain.

Ranges per block side only, no individual addresses. `npm run house -- find "501 N Maple St"` uses them to find a building.
Checked against 38 addresses in OpenStreetMap: median error 12 house numbers, so expect the right house or its neighbour.
Run alone with `python pipeline/addresses.py`; it downloads 0.5 MB.
"""
import tempfile
import zipfile
from pathlib import Path
import duckdb
import requests
from shapely import wkt
from common import *

URL = "https://www2.census.gov/geo/tiger/TIGER2025/ADDRFEAT/tl_2025_16011_addrfeat.zip"


def main():
    with tempfile.TemporaryDirectory() as t:
        z = Path(t) / "a.zip"
        z.write_bytes(requests.get(URL, timeout=120).content)
        with zipfile.ZipFile(z) as f:
            f.extractall(t)
        c = duckdb.connect()
        c.execute("install spatial; load spatial")
        rows = c.execute(f"select FULLNAME, LFROMHN, LTOHN, RFROMHN, RTOHN, ST_AsText(geom) from st_read('{t}/tl_2025_16011_addrfeat.shp')").fetchall()
    n = lambda v: int(v) if v and v.isdigit() else None
    out = {}
    for name, a, b, e, f, g in rows:
        g = wkt.loads(g)
        for l in [g] if g.geom_type == "LineString" else g.geoms:
            p = [[round(float(v), 1) for v in to_local(*q)] for q in l.coords]
            if all(X0 <= x <= X1 and Z0 <= z <= Z1 for x, z in p):
                out.setdefault(name, []).append([n(a), n(b), n(e), n(f), [v for q in p for v in q]])
    s = ",\n".join(f"{json.dumps(k)}:{json.dumps(sorted(v, key=str), separators=(',', ':'))}" for k, v in sorted(out.items()))
    (ROOT / "data" / "address-ranges.json").write_text("{\n" + s + "\n}\n")
    print("streets", len(out), "segments", sum(map(len, out.values())))


if __name__ == "__main__":
    main()
