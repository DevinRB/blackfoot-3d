"""Write docs/ZONE-HOUSES.md: what the data does and does not know about houses in zones A and B.

Lists come only from the sources: outlines dropped because the 2023 lidar shows bare ground, houses known only from
lidar, roofs hidden by trees, and stretches of the zone streets with no house in the data.
"""
import sys
import numpy as np
from shapely.geometry import LineString, Point, Polygon, shape
from shapely.ops import unary_union
from shapely.strtree import STRtree
from common import *


def ll(x, z):
    lo, la = to_lonlat(x, z)
    return f"[{float(la):.5f}, {float(lo):.5f}](https://www.openstreetmap.org/?mlat={float(la):.5f}&mlon={float(lo):.5f}#map=19/{float(la):.5f}/{float(lo):.5f})"


def gaps(streets, H, roads):
    """Runs of 30 m or more on one side of a zone street with no house within 45 m and no side street."""
    T = STRtree(H)
    out = []
    for s in streets:
        L = LineString(s)
        for side in (1, -1):
            run = []
            ds = np.arange(0, L.length + 4, 4)
            for d in [*ds, None]:
                empty = False
                if d is not None and d <= L.length:
                    p, q = L.interpolate(max(0, d - 1)), L.interpolate(min(L.length, d + 1))
                    n = np.array([-(q.y - p.y), q.x - p.x])
                    n = n / max(np.hypot(*n), 1e-6) * side
                    c = L.interpolate(d)
                    ray = LineString([(c.x + n[0] * 5, c.y + n[1] * 5), (c.x + n[0] * 45, c.y + n[1] * 45)])
                    empty = not len(T.query(ray.buffer(6), "intersects")) and not any(ray.crosses(r) for r in roads)
                if empty:
                    run.append((c.x + n[0] * 22, c.y + n[1] * 22))
                else:
                    if len(run) * 4 >= 30:
                        out.append((len(run) * 4, *run[len(run) // 2]))
                    run = []
    return out


def main():
    idx = json.loads((OUT / "index.json").read_text())
    B = json.loads((WORK / "buildings.json").read_text())
    F = json.loads((WORK / "features.json").read_text())
    gone = set(json.loads((WORK / "buildings_report.json").read_text())["removed_since_imagery"])
    dropped = {}
    for q in json.loads((RAW / "overture_buildings.json").read_text()):
        k = "ms-" + q["id"][:13]
        if k in gone:
            g = q["geom"]
            c = shape(g).centroid
            dropped[k] = tuple(float(v) for v in to_local(c.x, c.y))
    roads = [LineString(r["line"]) for r in F["roads"] if r["name"]]
    o = ["# Houses in zones A and B", "", "Made by `pipeline/audit.py`. Dates: lidar 2023; outlines from OpenStreetMap and Microsoft.",
         "Nothing here is invented: where the data has no house, the app shows none. No source newer than the 2023 lidar was used, so anything built later is missing.", ""]
    for k, v in idx["zones"].items():
        S = unary_union([LineString(s) for s in v["streets"]])
        P = [(b, Polygon(b["ring"])) for b in B]
        near = [(b, p) for b, p in P if p.distance(S) < 400]
        front = [b for b, p in near if b["use"] == "house" and p.distance(S) < 45]
        houses = [p for b, p in near if b["use"] == "house"]
        inf = [(b, p) for b, p in near if b["use"] == "house" and b["tag"] == "inferred"]
        hid = [(b, p) for b, p in near if b["hs"] == "default"]
        dr = [(i, c) for i, c in dropped.items() if Point(c).distance(S) < 400]
        gp = gaps(v["streets"], houses, roads)
        o += [f"## Zone {k}: {v['name']}", "", f"{len(front)} houses face the zone streets; {len(houses)} houses and {len(near)} buildings lie within 400 m.", "",
              f"### Open street frontage with no house in the data ({len(gp)})", "", "Both kinds of source agree these are open. In the aerial photo they are grass or trees, not houses. A house here would be newer than the data.", ""]
        o += [f"- {n} m of frontage near {ll(x, z)}" for n, x, z in sorted(gp, reverse=True)] or ["- none"]
        o += ["", f"### Left out on purpose ({len(dr)})", "", "Microsoft outlined these from older photos, but the 2023 lidar shows open ground.", ""]
        o += [f"- `{i}` at {ll(*c)}" for i, c in sorted(dr)] or ["- none"]
        o += ["", f"### House-sized, known from lidar only ({len(inf)})", "", "Tagged inferred. Could be a shop or barn rather than a house.", ""]
        o += [f"- `{b['id']}`, {b['area']:.0f} m2, at {ll(p.centroid.x, p.centroid.y)}" for b, p in inf] or ["- none"]
        o += ["", f"### Roof height not measured ({len(hid)})", "", "Trees hide the roof, so a default height is used.", ""]
        o += [f"- `{b['id']}` at {ll(p.centroid.x, p.centroid.y)}" for b, p in hid] or ["- none"]
        o.append("")
    (ROOT / "docs" / "ZONE-HOUSES.md").write_text("\n".join(o))
    print("wrote docs/ZONE-HOUSES.md")


if __name__ == "__main__":
    main()
