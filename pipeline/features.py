"""OSM -> normalized local-frame vector features (work/features.json)."""
from collections import defaultdict
import numpy as np
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box, mapping
from shapely.ops import linemerge, polygonize, unary_union
from common import *

WIDTH = dict(motorway=11.5, trunk=11, primary=13, secondary=12.5, tertiary=12, residential=10.5, unclassified=8,
             motorway_link=6, primary_link=6, tertiary_link=6, service=5, track=3, living_street=8)
PAVED_WALK = {"footway", "path", "cycleway", "steps", "pedestrian"}
WORLD = box(X0, Z0, X1, Z1)


def load_osm():
    d = json.loads((RAW / "osm.json").read_text())["elements"]
    nodes = {e["id"]: e for e in d if e["type"] == "node"}
    ids = list(nodes)
    x, z = to_local([nodes[i]["lon"] for i in ids], [nodes[i]["lat"] for i in ids])
    xy = {i: (float(a), float(b)) for i, a, b in zip(ids, x, z)}
    ways = {e["id"]: e for e in d if e["type"] == "way"}
    rels = {e["id"]: e for e in d if e["type"] == "relation"}
    return nodes, ways, rels, xy


def geom_poly(e, ways, xy):
    """Polygon for a closed way or multipolygon relation, or None."""
    try:
        if e["type"] == "way":
            p = [xy[n] for n in e["nodes"] if n in xy]
            if len(p) < 4 or e["nodes"][0] != e["nodes"][-1]:
                return None
            g = Polygon(p)
        else:
            def rings(role):
                ls = [LineString([xy[n] for n in ways[m["ref"]]["nodes"]]) for m in e["members"]
                      if m["type"] == "way" and m.get("role", "") in role and m["ref"] in ways
                      and all(n in xy for n in ways[m["ref"]]["nodes"])]
                merged = linemerge(ls) if len(ls) > 1 else (ls[0] if ls else None)
                if merged is None:
                    return []
                parts = getattr(merged, "geoms", [merged])
                out = []
                for q in parts:
                    c = list(q.coords)
                    if c[0] == c[-1] and len(c) > 3:
                        out.append(Polygon(c).buffer(0))
                    elif len(c) > 2:  # clipped by the bbox download: close along the world edge
                        out.extend(close_open_ring(q))
                return out
            g = unary_union(rings({"outer", ""})).difference(unary_union(rings({"inner"})))
        g = g if g.is_valid else g.buffer(0)
        return None if g.is_empty else g
    except Exception as ex:
        print("bad polygon", e["type"], e["id"], ex)
        return None


def close_open_ring(line):
    return [Polygon(line.coords).buffer(0)]


def polys(g):
    return [p for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" and p.area > 0.5]


def pj(p, nd=2):
    return [[[round(a, nd), round(b, nd)] for a, b in r.coords[:-1]] for r in (p.exterior, *p.interiors)]


def measure_width(line, naip, top):
    """Median paved width and centre offset from NAIP across a road centreline, or None."""
    n = int(line.length // 4)
    if n < 6:
        return None
    off = np.arange(-13, 13.01, 0.5)
    s = (np.arange(n) + 0.5) * line.length / n
    P = np.array([line.interpolate(v).coords[0] for v in s])
    Q = np.array([line.interpolate(min(v + 1, line.length)).coords[0] for v in s])
    R = np.array([line.interpolate(max(v - 1, 0)).coords[0] for v in s])
    T = Q - R
    T /= np.linalg.norm(T, axis=1)[:, None]
    N = np.stack([-T[:, 1], T[:, 0]], 1)
    X = P[:, None] + N[:, None] * off[None, :, None]
    c = ((X[..., 0] - X0) * 2).astype(int)
    r = ((X[..., 1] - Z0) * 2).astype(int)
    ok = (c >= 0) & (r >= 0) & (c < naip.shape[1]) & (r < naip.shape[0])
    if ok.mean() < 0.9:
        return None
    c, r = c.clip(0, naip.shape[1] - 1), r.clip(0, naip.shape[0] - 1)
    v = naip[r, c].astype("f4")
    nd = (v[..., 3] - v[..., 0]) / (v[..., 3] + v[..., 0] + 1)
    sat = v[..., :3].max(-1) - v[..., :3].min(-1)
    vis = ok & (top[r, c] < 1.0)
    paved = (nd < 0.08) & (sat < 32)
    cnt = vis.sum(0)
    frac = np.where(cnt > max(4, n * 0.15), (paved & vis).sum(0) / np.maximum(cnt, 1), 0)
    mid = len(off) // 2
    if frac[mid - 1:mid + 2].max() < 0.6:
        return None
    i = mid
    while i > 0 and frac[i - 1] > 0.55:
        i -= 1
    j = mid
    while j < len(off) - 1 and frac[j + 1] > 0.55:
        j += 1
    if i == 0 or j == len(off) - 1:
        return None
    return float(off[j] - off[i] + 0.5), float((off[i] + off[j]) / 2)


def main():
    nodes, ways, rels, xy = load_osm()
    naip = np.load(WORK / "naip.npy", mmap_mode="r")
    top = np.load(WORK / "top.npy", mmap_mode="r")
    F = defaultdict(list)
    measured = 0
    for w in sorted(ways.values(), key=lambda e: e["id"]):
        t = w.get("tags", {})
        pts = [xy[n] for n in w["nodes"] if n in xy]
        if len(pts) < 2:
            continue
        line = LineString(pts)
        if not line.intersects(WORLD) or line.length < 0.5:
            continue
        hw = t.get("highway")
        rec = dict(id=w["id"], line=[[round(a, 2), round(b, 2)] for a, b in pts])
        if hw and t.get("area") != "yes":
            if hw in WIDTH:
                width, src, off = WIDTH[hw], "default", 0.0
                if t.get("lanes", "").isdigit() and hw in ("motorway", "primary", "secondary", "tertiary"):
                    width = max(width, int(t["lanes"]) * 3.6 + 1.5)
                if hw in ("residential", "tertiary", "secondary", "primary", "unclassified", "service"):
                    m = measure_width(line, naip, top)
                    if m:
                        lo, hi = (2.8, 9) if hw == "service" else (5.5, 24)
                        if lo <= m[0] <= hi and abs(m[1]) < 3.5:
                            width, off, src = round(m[0], 1), round(m[1], 1), "naip"
                            measured += 1
                F["roads"].append(dict(rec, cls=hw, name=t.get("name"), ref=t.get("ref"), width=width, off=off, wsrc=src,
                                       surface=t.get("surface"), bridge=t.get("bridge") == "yes",
                                       tunnel=t.get("tunnel") not in (None, "no"), service=t.get("service"),
                                       oneway=t.get("oneway") == "yes", lanes=t.get("lanes"), nodes=w["nodes"]))
            elif hw in PAVED_WALK:
                kind = t.get("footway") if t.get("footway") in ("sidewalk", "crossing") else "path"
                F["walks"].append(dict(rec, kind=kind, surface=t.get("surface"), bridge=t.get("bridge") == "yes",
                                       marked=t.get("crossing:markings", t.get("crossing", "")) not in ("no", "unmarked", "")))
        elif t.get("railway") in ("rail", "disused"):
            F["rail"].append(dict(rec, service=t.get("service"), bridge=t.get("bridge") == "yes", name=t.get("name")))
        elif t.get("waterway") in ("canal", "ditch", "stream") and t.get("tunnel") in (None, "no"):
            F["canals"].append(dict(rec, name=t.get("name"), width=dict(canal=6, ditch=2.5, stream=3)[t["waterway"]]))
        elif t.get("aeroway") in ("runway", "taxiway") and w["nodes"][0] != w["nodes"][-1]:
            wd = t.get("width", "")
            F["aero"].append(dict(rec, cls=t["aeroway"], ref=t.get("ref"),
                                  width=float(wd) if wd.replace(".", "").isdigit() else (23 if t["aeroway"] == "runway" else 9)))
        elif t.get("barrier") in ("fence", "wall", "retaining_wall"):
            F["fences"].append(dict(rec, kind=t.get("fence_type", "wire"), src="osm"))
        elif t.get("power") == "line":
            F["power"].append(rec)
    for e in sorted([*ways.values(), *rels.values()], key=lambda e: (e["type"], e["id"])):
        t = e.get("tags", {})
        if e["type"] == "relation" and t.get("type") != "multipolygon":
            continue
        key = None
        if t.get("natural") == "water" or t.get("waterway") == "riverbank":
            key = ("water", t.get("water", "lake"))
        elif t.get("building"):
            key = ("buildings", t["building"])
        elif t.get("leisure") in ("pitch", "park", "playground", "track", "golf_course", "swimming_pool"):
            key = ("areas", t["leisure"])
        elif t.get("amenity") == "parking":
            key = ("areas", "parking")
        elif t.get("aeroway") == "apron":
            key = ("areas", "apron")
        elif t.get("landuse"):
            key = ("areas", t["landuse"])
        elif t.get("natural") in ("sand", "wood"):
            key = ("areas", t["natural"])
        if not key:
            continue
        g = geom_poly(e, ways, xy)
        if g is None:
            continue
        for i, p in enumerate(polys(g)):
            if not p.intersects(WORLD):
                continue
            r = dict(id=f"{e['type'][0]}{e['id']}" + (f"-{i}" if i else ""), kind=key[1], name=t.get("name"), rings=pj(p))
            if key[0] == "buildings":
                r.update({k: t[k] for k in ("height", "building:levels", "amenity", "shop", "man_made", "roof:shape",
                                            "historic", "tourism", "religion", "aeroway") if k in t})
                r["hn"] = t.get("addr:housenumber")
            if key[1] == "pitch":
                r["sport"] = t.get("sport")
            F[key[0]].append(r)
    for n in sorted(nodes.values(), key=lambda e: e["id"]):
        t = n.get("tags", {})
        if not t:
            continue
        p = dict(id=n["id"], p=[round(v, 2) for v in xy[n["id"]]])
        if t.get("natural") == "tree":
            F["trees"].append(p)
        elif t.get("power") in ("tower", "pole"):
            F["poles"].append(dict(p, kind=t["power"]))
        elif t.get("man_made") in ("water_tower", "mast", "flagpole"):
            F["masts"].append(dict(p, kind=t["man_made"], height=t.get("height")))
        if t.get("name") and any(k in t for k in ("amenity", "shop", "tourism", "leisure", "historic", "office")):
            F["pois"].append(dict(p, name=t["name"], kind=next(t[k] for k in ("amenity", "shop", "tourism", "leisure", "historic", "office") if k in t)))
    b = json.loads((RAW / "boundary.json").read_text())["elements"]
    bx = {e["id"]: to_local(e["lon"], e["lat"]) for e in b if e["type"] == "node"}
    bl = [LineString([bx[n] for n in e["nodes"]]) for e in b if e["type"] == "way"]
    bp = unary_union(list(polygonize(unary_union(bl))))
    F["boundary"] = [pj(p, 1) for p in polys(bp)]
    out = bp.difference(WORLD).area / bp.area
    print(f"city boundary outside world: {100*out:.2f}%  roads width-measured: {measured}/{len(F['roads'])}")
    print({k: len(v) for k, v in F.items()})
    dump_json(WORK / "features.json", F)


if __name__ == "__main__":
    main()
