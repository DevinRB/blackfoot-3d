"""Pack everything into public/tiles/.

index.json              region, attribution, zones, places, per-tile stats
t/<x>_<z>.bin           near tile (250 m): terrain, ground decals, buildings, trees, fences, signs
c/<x>_<z>.bin           far chunk (2 km): coarse terrain, simplified buildings, trees, water, bridges
apron.bin               coarse land beyond the city
raw images for encode_textures.mjs go to data/raw/work/tex/

Container: gzip( u32 jsonLength | json | padding to 4 | buffers ). json.buf lists [name, type, offset, length].
Decal vertices lie exactly on the terrain triangulation, so roads never sink into the ground.
"""
import gzip, math, struct, sys
from collections import Counter, defaultdict
from multiprocessing import Pool
import mapbox_earcut as earcut
import numpy as np
from PIL import Image
from scipy import ndimage
from shapely import intersection as sh_inter, points, prepare
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import substring, unary_union
from shapely.strtree import STRtree
from common import *

N = TILE // STEP  # terrain cells per near tile
CT = REGION["chunkTiles"]
CLS = dict(dirt=0, parking=1, drive=2, service=3, road=4, walk=5, mark=6, ballast=7, rail=8, canal=9, pitch=10, runway=11, curb=12)
LIFT = dict(dirt=.02, canal=.02, pitch=.02, parking=.03, drive=.05, service=.04, road=.05, runway=.05, ballast=.08, rail=.2,
            walk=.13, curb=.14, mark=.065)
DEF_RGB = dict(dirt=(150, 135, 112), parking=(118, 116, 114), drive=(172, 168, 160), service=(124, 121, 118), road=(112, 110, 109),
               walk=(178, 174, 166), curb=(176, 173, 166), ballast=(122, 114, 106), rail=(92, 80, 72), canal=(62, 84, 82),
               pitch=(84, 118, 62), runway=(120, 119, 117))
RAMP = 1.2  # metres over which kerbs and walks sink to driveway level beside an opening
FOOT = dict(curbR=.055, walkR=.052)  # height they sink to
CLS.update(curbR=CLS["curb"], walkR=CLS["walk"])
LIFT.update(curbR=LIFT["curb"], walkR=LIFT["walk"])
WHITE, YELLOW = (226, 226, 220), (206, 168, 60)


def pack(path, js, bufs):
    off, meta, blob = 0, [], []
    for k, a in bufs.items():
        a = np.ascontiguousarray(a)
        meta.append([k, a.dtype.str[1:], off, a.size])
        d = a.tobytes()
        d += b"\0" * (-len(d) % 4)
        blob.append(d)
        off += len(d)
    j = json.dumps(dict(js, buf=meta), separators=(",", ":"), sort_keys=True).encode()
    j += b" " * (-len(j) % 4)
    path.parent.mkdir(parents=True, exist_ok=True)
    data = gzip.compress(struct.pack("<I", len(j)) + j + b"".join(blob), 9, mtime=0)
    path.write_bytes(data)
    return len(data)


# ---------- terrain ----------
def water_bodies(F, G):
    """Water polygons with a level: river gets a sloped level from nearby lidar water returns."""
    out = []
    for w in F["water"]:
        p = Polygon(w["rings"][0], w["rings"][1:]).buffer(0).intersection(box(X0, Z0, X1, Z1))
        for q in getattr(p, "geoms", [p]):
            if q.geom_type == "Polygon" and q.area > 60:
                out.append(dict(kind=w["kind"], name=w.get("name"), g=q))
    return out


def make_terrain():
    """Heights on the STEP grid (and a water-level grid), with ground carved below water."""
    G = np.load(WORK / "ground.npy", mmap_mode="r")
    F = json.loads((WORK / "features.json").read_text())
    nz, nx = (Z1 - Z0) // STEP + 1, (X1 - X0) // STEP + 1
    S = ndimage.uniform_filter(np.asarray(G), 3)
    ri = np.minimum(np.arange(nz) * STEP, S.shape[0] - 1)
    ci = np.minimum(np.arange(nx) * STEP, S.shape[1] - 1)
    T = S[np.ix_(ri, ci)].astype("f4")
    W = water_bodies(F, G)
    lvl = np.full(T.shape, np.nan, "f4")
    xs, zs = X0 + np.arange(nx) * STEP, Z0 + np.arange(nz) * STEP
    from shapely import contains_xy
    low = ndimage.percentile_filter(np.asarray(T), 15, 7)
    for w in W:
        m = contains_xy(w["g"].buffer(2), xs[None], zs[:, None])
        rim = contains_xy(w["g"].buffer(7), xs[None], zs[:, None]) & ~m
        near = contains_xy(w["g"].buffer(STEP * 2.5), xs[None], zs[:, None])
        if not near.any():
            continue
        if w["kind"] == "river" and m.any():
            v = np.where(m, low, np.nan)
            sm = ndimage.gaussian_filter(np.nan_to_num(v), 6) / np.maximum(ndimage.gaussian_filter(m.astype("f4"), 6), 1e-4)
            L = np.where(ndimage.gaussian_filter(m.astype("f4"), 6) > 1e-3, sm, np.nan)
        else:
            b = w["g"].bounds
            sub = np.asarray(G[max(0, int(b[1] - Z0)):int(b[3] - Z0) + 1, max(0, int(b[0] - X0)):int(b[2] - X0) + 1])
            mm = contains_xy(w["g"].buffer(-1.5) if w["g"].area > 200 else w["g"], X0 + max(0, int(b[0] - X0)) + np.arange(sub.shape[1]) + .5,
                             (Z0 + max(0, int(b[1] - Z0)) + np.arange(sub.shape[0]) + .5)[:, None])
            L = np.full(T.shape, np.percentile(sub[mm], 30) if mm.any() else np.nanmin(T[near]), "f4")
        lvl = np.where(near, np.where(np.isnan(lvl), L, np.fmin(lvl, L)), lvl)
        T = np.where(m, np.minimum(T, L - 1.2), np.where(near & ~m, np.maximum(T, np.nan_to_num(L, nan=-1e9) - 0.6), T))
        T = np.where(rim & np.isfinite(L), np.minimum(T, L + 0.1), T)  # steep banks must not poke through the sheet
    np.save(WORK / "terrain.npy", T.astype("f4"))
    np.save(WORK / "water_level.npy", lvl)
    return T


def height(T, x, z):
    """Interpolate exactly like the rendered mesh: each cell split along the (0,0)-(1,1) diagonal."""
    fx, fz = (np.asarray(x) - X0) / STEP, (np.asarray(z) - Z0) / STEP
    i, j = np.clip(fx.astype(int), 0, T.shape[1] - 2), np.clip(fz.astype(int), 0, T.shape[0] - 2)
    u, v = fx - i, fz - j
    a, b, c, d = T[j, i], T[j, i + 1], T[j + 1, i], T[j + 1, i + 1]
    return np.where(u >= v, a + u * (b - a) + v * (d - b), a + v * (c - a) + u * (d - c))


# ---------- ground decals ----------
def road_rgb(line, w, naip, top):
    n = max(2, int(line.length // 3))
    P = np.array([line.interpolate((k + .5) / n, normalized=True).coords[0] for k in range(n)])
    c, r = ((P[:, 0] - X0) * 2).astype(int), ((P[:, 1] - Z0) * 2).astype(int)
    ok = (c > 2) & (r > 2) & (c < naip.shape[1] - 3) & (r < naip.shape[0] - 3)
    v = np.concatenate([naip[r[ok] + a, c[ok] + b] for a in (-2, 0, 2) for b in (-2, 0, 2)]) if ok.any() else np.zeros((0, 4))
    t = np.concatenate([top[r[ok] + a, c[ok] + b] for a in (-2, 0, 2) for b in (-2, 0, 2)]) if ok.any() else np.zeros(0)
    v = v[t < 0.5].astype("f4")
    if len(v) < 6:
        return None, 0
    nd = (v[:, 3] - v[:, 0]) / (v[:, 3] + v[:, 0] + 1)
    v = v[v.mean(1) >= np.percentile(v.mean(1), 40)]
    return [int(q) for q in np.median(v, 0)[:3]], float(np.median(nd))


def dashes(line, on, off, w):
    if line.geom_type != "LineString":
        return [g for q in getattr(line, "geoms", []) if q.geom_type == "LineString" for g in dashes(q, on, off, w)]
    out, s = [], 0
    while s < line.length:
        e = min(s + on, line.length)
        if e - s > 0.3:
            out.append(substring(line, s, e).buffer(w / 2, cap_style="flat"))
        s += on + off
    return out


def tri(p):
    v = np.array([q for r in (p.exterior, *p.interiors) for q in r.coords[:-1]], "f8")
    ends = np.cumsum([len(r.coords) - 1 for r in (p.exterior, *p.interiors)]).astype("u4")
    return v, earcut.triangulate_float64(v, ends)


def parts(g):
    if g.is_empty:
        return []
    return [p for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" and p.area > 0.004]


def minus(p, big, gs=0.001):
    """p - big, clipping big to p's bounds first. Snap-rounding keeps GEOS robust."""
    if p.is_empty:
        return p
    b = p.bounds
    from shapely import clip_by_rect, difference
    c = clip_by_rect(big, b[0] - 1, b[1] - 1, b[2] + 1, b[3] + 1)
    return p if c.is_empty else MultiPolygon(parts(difference(MultiPolygon(parts(p)), c.buffer(0), grid_size=gs)))


def prep_vectors():
    """City-wide polygons per decal class, before per-tile slicing."""
    F = json.loads((WORK / "features.json").read_text())
    naip, top = np.load(WORK / "naip.npy", mmap_mode="r"), np.load(WORK / "top.npy", mmap_mode="r")
    items = defaultdict(list)  # class -> [(polygon, rgb)]
    ref = []
    roads = [r for r in F["roads"] if not r["tunnel"]]
    for r in roads:
        L = LineString(r["line"])
        r["L"] = L
        rgb, nd = road_rgb(L, r["width"], naip, top)
        lum = sum(rgb) / 3 if rgb else 112
        r["rgb"] = [int(min(150, max(78, q))) for q in rgb] if rgb else list(DEF_RGB["road"])
        sat = max(rgb) - min(rgb) if rgb else 0
        r["dirt"] = r["surface"] in ("gravel", "unpaved", "dirt", "compacted", "pebblestone") or r["cls"] == "track" or \
            (r["cls"] == "service" and r["surface"] is None and (sat > 24 or lum > 150) and nd > -0.12 and sat > 18)
        if r["dirt"]:
            r["rgb"] = rgb or list(DEF_RGB["dirt"])
    paved = [r for r in roads if not r["dirt"] and r["cls"] != "service" and not r["bridge"]]
    serv = [r for r in roads if not r["dirt"] and r["cls"] == "service" and not r["bridge"]]
    dirt = [r for r in roads if r["dirt"] and not r["bridge"]]
    U = unary_union([r["L"].buffer(r["width"] / 2, cap_style="round", join_style="round") for r in paved])
    # Round the inside corners at intersections the way kerbs are.
    U = U.buffer(3.2, join_style="round").buffer(-3.2, join_style="round")
    US = unary_union([r["L"].buffer(r["width"] / 2, cap_style="round") for r in serv]).difference(U)
    aero = unary_union([LineString(a["line"]).buffer(a["width"] / 2, cap_style="flat") for a in F["aero"]])
    ap = unary_union([Polygon(a["rings"][0]).buffer(0) for a in F["areas"] if a["kind"] == "apron"])
    aero = aero.union(ap)
    park = unary_union([Polygon(a["rings"][0]).buffer(0) for a in F["areas"] if a["kind"] == "parking"]).difference(U)
    walks = [w for w in F["walks"] if w["kind"] != "crossing" and not w["bridge"]]
    W = unary_union([LineString(w["line"]).buffer(0.75 if w["kind"] == "sidewalk" else 0.9, cap_style="flat", join_style="mitre", mitre_limit=2) for w in walks])
    curbroads = unary_union([r["L"].buffer(r["width"] / 2, cap_style="round") for r in paved if r["cls"] in ("residential", "tertiary", "secondary", "primary", "living_street")])
    curbroads = curbroads.buffer(3.2).buffer(-3.2)
    C = curbroads.buffer(0.45).difference(U).difference(US)
    W = W.difference(U).difference(US).difference(C)
    D = json.loads((WORK / "driveways.json").read_text())
    B = json.loads((WORK / "buildings.json").read_text())
    BU = STRtree([Polygon(b["ring"]) for b in B])
    drv = []
    for d in D:
        if "poly" in d:
            p = Polygon(d["poly"]).buffer(0)
            for i in BU.query(p):
                p = p.difference(BU.geometries[i].buffer(-0.3))
            drv.append((p, d["rgb"]))
    allroad = U.union(US)
    prepare(allroad)
    items["road"] = [(U, None)]
    items["service"] = [(US.difference(aero), None)]
    items["runway"] = [(aero, DEF_RGB["runway"])]
    items["parking"] = [(park.difference(US).difference(W), None)]
    drvU = []
    for p, c in drv:
        p = minus(minus(p, allroad), C)
        lum = sum(c) / 3
        c = [int(min(200, max(96, q * 0.96))) for q in c]
        drvU.append((p, c))
        # dropped kerb where a driveway crosses it
        items["drive"].append((p, c))
    DU = unary_union([p for p, _ in drvU])
    # The last stretch of kerb or walk beside each opening is its own piece, so that it can slope down
    W1 = W.difference(DU.buffer(0.01))
    near = DU.buffer(RAMP)
    items["walk"], items["walkR"] = [(W1.difference(near), DEF_RGB["walk"])], [(W1.intersection(near), DEF_RGB["walk"])]
    items["drive"].append((W.intersection(DU), DEF_RGB["walk"]))
    items["drive"] = [(minus(p, W) if i < len(drvU) else p, c) for i, (p, c) in enumerate(items["drive"])]
    cut = unary_union([p.buffer(1.0) for p, _ in drvU]).union(US.buffer(0.6))
    # Kerbs also run out where they meet a road that has none
    bare = unary_union([p for p in parts(U.difference(curbroads.buffer(0.3))) if p.area > 4])
    C1, near = C.difference(cut), cut.union(bare).buffer(RAMP)
    items["curb"], items["curbR"] = [(C1.difference(near), DEF_RGB["curb"])], [(C1.intersection(near), DEF_RGB["curb"])]
    items["drive"].append((C.intersection(cut), DEF_RGB["curb"]))
    items["dirt"] = [(minus(r["L"].buffer(r["width"] / 2), allroad), r["rgb"]) for r in dirt]
    items["canal"] = [(minus(LineString(c["line"]).buffer(c["width"] / 2), allroad), DEF_RGB["canal"]) for c in F["canals"]]
    rl = [LineString(r["line"]) for r in F["rail"] if not r["bridge"]]
    items["ballast"] = [(unary_union([l.buffer(1.9, cap_style="flat") for l in rl]).difference(U), DEF_RGB["ballast"])]
    items["rail"] = [(unary_union([l.buffer(0.79, cap_style="flat").difference(l.buffer(0.68, cap_style="flat")) for l in rl]), DEF_RGB["rail"])]
    marks = []
    inter = Counter(n for r in roads if r["cls"] != "service" for n in (r["nodes"][0], r["nodes"][-1], *r["nodes"][1:-1]))
    P = {}
    for r in roads:
        for n, p in zip(r["nodes"], r["line"]):
            P[n] = p
    jx = unary_union([Point(P[n]).buffer(9) for n, k in inter.items() if k > 2]) if P else Polygon()
    prepare(jx)
    for r in paved:
        L, w = r["L"], r["width"]
        if r["cls"] == "motorway":
            marks += [(g, WHITE) for g in dashes(L, 3, 9, .14)]
            for side, col in (("right", WHITE), ("left", YELLOW)):
                o = L.offset_curve(-(w / 2 - 1.2) if side == "right" else (w / 2 - 1.2))
                marks.append((o.buffer(.08, cap_style="flat"), col))
        elif r["cls"] in ("primary", "secondary", "tertiary") and not r["oneway"]:
            k = L.difference(jx)
            for q in getattr(k, "geoms", [k]):
                if q.length < 4:
                    continue
                if w > 13:
                    marks += [(q.offset_curve(s).buffer(.06, cap_style="flat"), YELLOW) for s in (-.15, .15)]
                    if w > 15.5:
                        marks += [(g, WHITE) for s in (-w / 4, w / 4) for g in dashes(q.offset_curve(s), 3, 9, .12)]
                else:
                    marks += [(g, YELLOW) for g in dashes(q, 3, 9, .12)]
    for c in F["walks"]:
        if c["kind"] == "crossing" and c["marked"]:
            L = LineString(c["line"]).intersection(U)
            for q in getattr(L, "geoms", [L]):
                if q.geom_type == "LineString" and q.length > 3:
                    marks += [(q.offset_curve(s).buffer(.15, cap_style="flat"), WHITE) for s in (-1.3, 1.3)]
    for a in F["aero"]:
        L = LineString(a["line"])
        if a["cls"] == "runway":
            marks += [(g, WHITE) for g in dashes(L, 36, 24, .5)]
        else:
            marks.append((L.buffer(.08, cap_style="flat"), YELLOW))
    items["mark"] = marks
    # Sports pitches keep their photo colour; nothing is drawn for them.
    return dict(items), [dict(rgb=r["rgb"], L=r["L"]) for r in roads if not r["bridge"]], F, dict(curbR=parts(cut.union(bare)), walkR=parts(DU))


def lift(cls, v):
    """Height above ground of decal vertices. Ramp pieces rise with distance from the opening they lead to."""
    if cls not in FOOT:
        return np.full(len(v), LIFT[cls])
    t = OPEN[cls]
    (i, _), d = t.query_nearest(points(v), return_distance=True, all_matches=False)
    o = np.zeros(len(v))
    o[i] = d
    return FOOT[cls] + (LIFT[cls] - FOOT[cls]) * np.clip(o / RAMP, 0, 1)


def slice_tile(a):
    t, polys = a
    x0, z0 = t[0] * TILE, t[1] * TILE
    P, C, I, n = [], [], [], 0
    cells = []
    for j in range(N):
        for i in range(N):
            x, z = x0 + i * STEP, z0 + j * STEP
            cells.append(Polygon([(x, z), (x + STEP, z), (x + STEP, z + STEP)]))
            cells.append(Polygon([(x, z), (x + STEP, z + STEP), (x, z + STEP)]))
    tree = STRtree(cells)
    T = np.load(WORK / "terrain.npy", mmap_mode="r")
    roads = None
    for cls, items in polys.items():
        for g, rgb in items:
            for p in parts(g):
                hit = tree.query(p, "intersects")
                pieces = sh_inter(p, tree.geometries[hit]) if len(hit) else []
                for q in pieces:
                    for s in parts(q):
                        v, f = tri(s)
                        if not len(f):
                            continue
                        cen = s.representative_point()
                        # height plane of the owning triangle
                        y = height(T, np.clip(v[:, 0], cen.x - STEP, cen.x + STEP), v[:, 1])
                        P.append(np.column_stack([v[:, 0] - x0, y + lift(cls, v), v[:, 1] - z0]))
                        c = np.empty((len(v), 4), "u1")
                        c[:, :3] = rgb if rgb is not None else GRID.color(cen.x, cen.y)
                        c[:, 3] = CLS[cls]
                        C.append(c)
                        ff = f.reshape(-1, 3)
                        a_ = v[ff[:, 1]] - v[ff[:, 0]]
                        b_ = v[ff[:, 2]] - v[ff[:, 0]]
                        up = a_[:, 0] * b_[:, 1] - a_[:, 1] * b_[:, 0] > 0
                        ff = np.where(up[:, None], ff[:, ::-1], ff)
                        I.append(ff.ravel() + n)
                        n += len(v)
                if cls in ("walk", "curb", "walkR", "curbR"):  # vertical faces so kerbs read as raised
                    for r in (p.exterior, *p.interiors):
                        q = np.array(r.segmentize(STEP).coords)
                        edge = (np.isclose(q[:-1] % TILE, 0).any(1) & np.isclose(q[1:] % TILE, 0).any(1) & (np.isclose(q[:-1], q[1:]).any(1)))
                        y = height(T, q[:, 0], q[:, 1])
                        m = len(q)
                        up = lift(cls, q)
                        if cls in FOOT:  # no face where the ramp meets the full kerb or the driveway
                            for lv in (FOOT[cls], LIFT[cls]):
                                e = np.abs(up - lv) < .003
                                edge |= e[:-1] & e[1:]
                        elif OPEN.get(cls + "R"):
                            i, d = OPEN[cls + "R"].query_nearest(points(q), return_distance=True, all_matches=False)
                            o = np.zeros(m)
                            o[i[0]] = d
                            e = np.abs(o - RAMP) < .02
                            edge |= e[:-1] & e[1:]
                        top_ = np.column_stack([q[:, 0] - x0, y + up, q[:, 1] - z0])
                        bot = np.column_stack([q[:, 0] - x0, y - .02, q[:, 1] - z0])
                        P += [top_, bot]
                        c = np.empty((2 * m, 4), "u1")
                        c[:, :3], c[:, 3] = np.array(rgb) * 0.82, CLS[cls]
                        C.append(c)
                        k = np.arange(m - 1)[~edge]
                        I.append((np.stack([k, k + m, k + 1, k + 1, k + m, k + m + 1], 1).ravel() + n))
                        n += 2 * m
    return t, (np.concatenate(P) if P else np.zeros((0, 3))), (np.concatenate(C) if C else np.zeros((0, 4), "u1")), (np.concatenate(I) if I else np.zeros(0, int))


class RoadColor:
    def __init__(s, roads):
        s.r = roads
        s.t = STRtree([r["L"] for r in roads])

    def color(s, x, z):
        return s.r[int(s.t.nearest(Point(x, z)))]["rgb"]


def _init(roads, opens):
    global GRID, OPEN
    GRID = RoadColor(roads)
    OPEN = {k: STRtree(v) for k, v in opens.items() if v}


def split_items(items):
    """class -> tile -> [(piece, rgb)], by clipping large unions with a coarse-to-fine split."""
    out = defaultdict(lambda: defaultdict(list))
    world = box(X0, Z0, X1, Z1)

    def rec(g, rgb, cls, x0, z0, nx, nz):
        if g.is_empty:
            return
        if nx == 1 and nz == 1:
            if parts(g):
                out[(x0, z0)][cls].append((g, rgb))
            return
        a, b = (nx + 1) // 2, (nz + 1) // 2
        for (i, w) in ((0, a), (a, nx - a)):
            for (j, h) in ((0, b), (b, nz - b)):
                if w and h:
                    bb = box((x0 + i) * TILE, (z0 + j) * TILE, (x0 + i + w) * TILE, (z0 + j + h) * TILE)
                    if g.intersects(bb):
                        rec(MultiPolygon(parts(g.intersection(bb, grid_size=0.001))), rgb, cls, x0 + i, z0 + j, w, h)

    for cls, its in items.items():
        for g, rgb in its:
            for p in parts(g.intersection(world) if not world.contains(g) else g):
                b = p.bounds
                i0, j0 = max(TX0, math.floor(b[0] / TILE)), max(TZ0, math.floor(b[1] / TILE))
                i1, j1 = min(TX1, math.floor(b[2] / TILE)), min(TZ1, math.floor(b[3] / TILE))
                if i1 >= i0 and j1 >= j0:
                    rec(p, rgb, cls, i0, j0, i1 - i0 + 1, j1 - j0 + 1)
    return out


# ---------- signs ----------
ABBR = dict(Drive="Dr", Street="St", Avenue="Ave", Road="Rd", Lane="Ln", Circle="Cir", Court="Ct", Boulevard="Blvd", Highway="Hwy", Place="Pl",
            North="N", South="S", East="E", West="W", Northwest="NW", Northeast="NE", Southwest="SW", Southeast="SE", Way="Way", Parkway="Pkwy", Loop="Loop")


def sign_text(n, ov):
    if n in ov:
        return ov[n].upper()
    w = n.split()
    return " ".join(ABBR.get(k, k) if (i == 0 or i == len(w) - 1) and len(w) > 1 else k for i, k in enumerate(w)).upper()


def make_signs(F, ov):
    at = defaultdict(list)
    for r in F["roads"]:
        if not r["name"] or r["bridge"] or r["cls"] in ("motorway", "motorway_link", "service", "track"):
            continue
        L = r["line"]
        for i, n in enumerate(r["nodes"]):
            for j in (i - 1, i + 1):
                if 0 <= j < len(L):
                    d = np.subtract(L[j], L[i])
                    ln = np.hypot(*d)
                    if ln > 0.5:
                        at[n].append((r["name"], d / ln, r["width"], L[i]))
    out = []
    for n, a in sorted(at.items()):
        names = sorted({q[0] for q in a})
        if len(names) < 2:
            continue
        p = np.array(a[0][3])
        A = next(q for q in a if q[0] == names[0])
        # pick the crossing arm closest to perpendicular, then stand on the corner between the two arms
        Bq = min((q for q in a if q[0] != names[0]), key=lambda q: abs(np.dot(q[1], A[1])))
        if abs(np.dot(A[1], Bq[1])) > 0.9:
            continue
        M = np.array([A[1], Bq[1]]).T
        nA = np.array([-A[1][1], A[1][0]]); nA = nA if np.dot(nA, Bq[1]) > 0 else -nA
        nB = np.array([-Bq[1][1], Bq[1][0]]); nB = nB if np.dot(nB, A[1]) > 0 else -nB
        # solve q = p + s: dot(s,nA)=wA/2+2, dot(s,nB)=wB/2+2
        s = np.linalg.solve(np.array([nA, nB]), [A[2] / 2 + 2.0, Bq[2] / 2 + 2.0])
        if np.hypot(*s) > 30:
            continue
        q = p + s
        out.append(dict(p=[round(float(q[0]), 2), round(float(q[1]), 2)],
                        n=[[sign_text(A[0], ov), round(float(math.atan2(A[1][1], A[1][0])), 3)],
                           [sign_text(Bq[0], ov), round(float(math.atan2(Bq[1][1], Bq[1][0])), 3)]]))
    return out


def plausible_fences(fences, F, B):
    """Drop lidar runs that are more likely parked vehicles: on parking or roadway, or short and touching nothing."""
    pave = STRtree([Polygon(a["rings"][0]).buffer(0) for a in F["areas"] if a["kind"] == "parking"]
                   + [LineString(r["line"]).buffer(r["width"] / 2 - 0.5) for r in F["roads"] if not r["tunnel"]])
    verge = STRtree([LineString(r["line"]).buffer(r["width"] / 2 + 2) for r in F["roads"] if not r["tunnel"] and r["cls"] != "service"])
    # A run along the kerb in front of a shop is a row of parked cars, not a fence.
    shops = STRtree([Polygon(b["ring"]) for b in B if b["use"] == "large"])
    street = STRtree([LineString(r["line"]).buffer(r["width"] / 2 + 5) for r in F["roads"] if r["cls"] in ("primary", "secondary", "tertiary", "residential", "unclassified") and not r["tunnel"]])
    L = [LineString([f["a"], f["b"]]) for f in fences]
    T, H = STRtree(L), STRtree([Polygon(b["ring"]) for b in B])
    out = []
    for f, l in zip(fences, L):
        m = l.interpolate(0.5, normalized=True)
        if len(pave.query(m, "intersects")) or (len(shops.query(m, "dwithin", 7)) and len(street.query(m, "intersects"))):
            continue
        if l.length < 9 and len(T.query(l, "dwithin", 2.5)) < 2 and not len(H.query(l, "dwithin", 2.5)):
            continue
        # Cut off ends that reach the kerb: people keep fences behind the sidewalk
        i = verge.query(l, "intersects")
        if len(i):
            k = max(getattr(q := l.difference(unary_union(verge.geometries[i])), "geoms", [q]), key=lambda g: g.length)
            if k.length < 2.5:
                continue
            f = dict(f, a=[round(v, 2) for v in k.coords[0]], b=[round(v, 2) for v in k.coords[-1]])
        out.append(f)
    return out


def street_side(b, ways):
    """Building axis that points most directly at the nearest street."""
    c = Point(b["c"])
    q = ways.geometries[int(ways.nearest(c))]
    q = q.interpolate(q.project(c))
    d = (q.x - c.x, q.y - c.y)
    a = max((b["ang"] + k * math.pi / 2 for k in range(4)), key=lambda t: math.cos(t) * d[0] + math.sin(t) * d[1])
    return [round(math.cos(a), 3), round(math.sin(a), 3)]


# ---------- bridges ----------
def bridges(F, T):
    """Decks of bridge=yes roads/rail, at the height of the 2023 lidar surface along the way."""
    top, G = np.load(WORK / "top.npy", mmap_mode="r"), np.load(WORK / "ground.npy", mmap_mode="r")
    out = defaultdict(lambda: dict(P=[], C=[], I=[], n=0))
    for r in [*F["roads"], *[dict(q, width=4.5, cls="rail", dirt=False) for q in F["rail"]], *[dict(q, width=2.6, cls="walk") for q in F["walks"]]]:
        if not r.get("bridge"):
            continue
        L = LineString(r["line"]).intersection(box(X0 + 5, Z0 + 5, X1 - 5, Z1 - 5))
        if L.geom_type != "LineString" or L.length < 3:
            continue
        n = max(2, int(L.length / 4) + 1)
        s = np.linspace(0, L.length, n)
        Q = np.array([L.interpolate(v).coords[0] for v in s])
        d = np.gradient(Q, axis=0)
        d /= np.maximum(np.hypot(*d.T), 1e-6)[:, None]
        nr = np.stack([-d[:, 1], d[:, 0]], 1)
        hh = []
        for o in (-1.5, 0, 1.5):
            X = Q + nr * min(o, r["width"] / 3)
            c, w = ((X[:, 0] - X0) * 2).astype(int), ((X[:, 1] - Z0) * 2).astype(int)
            t = np.maximum(top[w, c], 0)
            hh.append(np.where(t < 14, t, np.nan) + G[w // 2, c // 2])
        y = np.nanmedian(np.array(hh), 0)
        y = ndimage.median_filter(y, 5, mode="nearest")
        k = np.polyfit(s, y, 2 if n > 6 else 1)
        y = np.polyval(k, s)
        hw = r["width"] / 2 + (0.6 if r["cls"] != "walk" else 0.2)
        rgb = np.array([118, 116, 113]) if r["cls"] != "walk" else np.array([170, 160, 145])
        prof = [(-hw, -0.9), (-hw, .85), (-hw + .3, .85), (-hw + .3, .06), (hw - .3, .06), (hw - .3, .85), (hw, .85), (hw, -.9), (-hw, -.9)]
        ch = out[(math.floor((Q[n // 2, 0] - X0) / (CT * TILE)), math.floor((Q[n // 2, 1] - Z0) / (CT * TILE)))]
        for (o1, h1), (o2, h2) in zip(prof[:-1], prof[1:]):
            a, b = Q + nr * o1, Q + nr * o2
            P = np.concatenate([np.column_stack([a[:, 0], y + h1, a[:, 1]]), np.column_stack([b[:, 0], y + h2, b[:, 1]])])
            c = np.tile((rgb if h1 == h2 == .06 else np.array([176, 172, 164])).astype("u1"), (2 * n, 1))
            i = np.arange(n - 1)
            ch["P"].append(P); ch["C"].append(c)
            ch["I"].append(np.stack([i, i + 1, i + n, i + 1, i + n + 1, i + n], 1).ravel() + ch["n"])
            ch["n"] += 2 * n
        # piers over water or lower ground
        gy = height(T, Q[:, 0], Q[:, 1])
        for m in range(3, n - 3, 6):
            if y[m] - gy[m] < 2:
                continue
            c = Q[m]
            w = [c + nr[m] * a + d[m] * b for a, b in ((-hw * .7, -.4), (hw * .7, -.4), (hw * .7, .4), (-hw * .7, .4))]
            P = np.array([[*(q[0], h, q[1])] for h in (y[m] - .9, gy[m] - .5) for q in w])
            ch["P"].append(P); ch["C"].append(np.full((8, 3), 165, "u1"))
            ch["I"].append(np.array([[a, (a + 1) % 4, a + 4, (a + 1) % 4, (a + 1) % 4 + 4, a + 4] for a in range(4)]).ravel() + ch["n"])
            ch["n"] += 8
    return out


def main():
    ensure(OUT / "t"); ensure(OUT / "c")
    T = make_terrain()
    items, roads, F, opens = prep_vectors()
    print("vectors ready", flush=True)
    sp = split_items(items)
    print("split into", len(sp), "tiles", flush=True)
    ov = json.loads((ROOT / "data" / "overrides.json").read_text())
    B = json.loads((WORK / "buildings.json").read_text())
    D = {d["house"]: d for d in json.loads((WORK / "driveways.json").read_text())}
    trees = json.loads((WORK / "trees.json").read_text())
    fences = json.loads((WORK / "fences.json").read_text())
    n0 = len(fences)
    fences = plausible_fences(fences, F, B)
    print(f"fences: dropped {n0 - len(fences)} of {n0} lidar runs on pavement or standing alone")
    fences += [dict(a=p, b=q, h=1.5, kind="chain") for f in F["fences"] for p, q in zip(f["line"][:-1], f["line"][1:])]
    signs = make_signs(F, ov["streets"])
    tk = lambda x, z: (math.floor(x / TILE), math.floor(z / TILE))
    per = defaultdict(lambda: dict(b=[], t=[], f=[], s=[], p=[]))
    ways = STRtree([LineString(r["line"]) for r in F["roads"] if r["cls"] not in ("motorway", "motorway_link", "track", "service") and not r["tunnel"]])
    f = ROOT / "data" / "street-walls.json"  # from street.py; hand corrections win
    # Only walls seen in direct sun and mostly unobstructed: shade in the photos reads as dark blue.
    street = {k: v for k, v in (json.loads(f.read_text()) if f.exists() else {}).items() if v["lit"] and v["share"] >= 0.3}
    for v in street.values():  # pale walls pick up sky light
        c = [int(v["c"][i:i + 2], 16) for i in (1, 3, 5)]
        m = sum(c) / 3
        if m > 140 and 5 < c[2] - c[0] < 36:
            v["c"] = "#" + "".join(f"{round(m + (q - m) * 0.3):02x}" for q in c)
    print("street-photo wall colours:", len(street))
    for b in B:
        b["c"] = [round(float(v), 1) for v in Polygon(b["ring"]).representative_point().coords[0]]
        o = {k: b[k] for k in ("id", "tag", "src", "hs", "h", "y", "ymin", "use", "kind", "ang", "ring", "rgb", "area") if k in b}
        if b["id"] in street and not b.get("wall"):
            o["wall"], o["ws"] = street[b["id"]]["c"], "street photo"
        for k in ("parts", "name", "outline", "hn", "wall", "note"):
            if b.get(k):
                o[k] = b[k]
        d = D.get(b["id"])
        o["front"] = d["front"] if d else street_side(b, ways)
        if d:
            if "door" in d:
                o["door"] = d["door"]
        per[tk(*b["c"])]["b"].append(o)
    shops, poles = STRtree([Polygon(b["ring"]) for b in B if b["use"] == "large" and b["area"] > 120]), 0
    clear = np.array(ov.get("clear", [])).reshape(-1, 3)
    for t in trees:
        if len(clear) and (np.hypot(clear[:, 0] - t[0], clear[:, 1] - t[1]) < clear[:, 2]).any():
            continue
        # Thin and tall beside a shop: a pole or a sign pylon, not a tree
        if t[3] < 1.9 and t[2] > max(5, 5.5 * t[3]) and len(shops.query(Point(t[0], t[1]), "dwithin", 8)):
            poles += 1
            continue
        per[tk(t[0], t[1])]["t"].append(t)
    print("dropped", poles, "poles or signs that looked like trees")
    for f in fences:
        per[tk((f["a"][0] + f["b"][0]) / 2, (f["a"][1] + f["b"][1]) / 2)]["f"].append(f)
    for s in signs:
        per[tk(*s["p"])]["s"].append(s)
    for p in F["poles"]:
        per[tk(*p["p"])]["p"].append([*p["p"], p["kind"]])
    W = water_bodies(F, None)
    lvl = np.load(WORK / "water_level.npy")
    br = bridges(F, T)
    with Pool(workers(), _init, (roads, opens)) as P:
        res = {t: r for t, *r in P.imap_unordered(slice_tile, [((x, z), {k: v for k, v in sp.get((x, z), {}).items()}) for z in range(TZ0, TZ1 + 1) for x in range(TX0, TX1 + 1)], chunksize=2)}
    idx, size = {}, 0
    for z in range(TZ0, TZ1 + 1):
        for x in range(TX0, TX1 + 1):
            pos, col, ind = res[(x, z)]
            j0, i0 = (z - TZ0) * N, (x - TX0) * N
            h = T[j0:j0 + N + 1, i0:i0 + N + 1]
            base = float(np.floor(h.min()))
            q = per[(x, z)]
            q["b"].sort(key=lambda b: b["id"])
            pq = np.empty((len(pos), 3), "i2")
            pq[:, 0], pq[:, 2] = np.round(pos[:, 0] * 128), np.round(pos[:, 2] * 128)
            pq[:, 1] = np.round((pos[:, 1] - base) * 200) if len(pos) else 0
            tr = np.array(q["t"], float).reshape(-1, 8)
            ti = np.empty((len(tr), 8), "i2")
            ti[:, 0], ti[:, 1] = np.round((tr[:, 0] - x * TILE) * 100), np.round((tr[:, 1] - z * TILE) * 100)
            ti[:, 2], ti[:, 3], ti[:, 4:] = np.round(tr[:, 2] * 10), np.round(tr[:, 3] * 10), tr[:, 4:]
            n = pack(OUT / "t" / f"{x}_{z}.bin", dict(base=base, b=q["b"], f=[[*f["a"], *f["b"], f["h"], f["kind"][0]] for f in q["f"]], s=q["s"], p=q["p"]),
                     dict(ter=np.round((h - base) * 100).astype("i2"), pos=pq, col=col,
                          idx=ind.astype("u2" if len(pos) < 65535 else "u4"), tree=ti))
            idx[f"{x}_{z}"] = [n, len(q["b"]), len(tr), len(ind) // 3]
            size += n
    # far chunks
    cs = CT * TILE
    wet = ndimage.binary_dilation(T < np.nan_to_num(lvl, nan=-1e9) - 1, iterations=1)
    k = 9
    Tfar = np.where(ndimage.maximum_filter(wet, k), np.minimum(ndimage.minimum_filter(np.where(wet, T, 1e9), k), T), T)
    csize = 0
    for cz in range(math.ceil((Z1 - Z0) / cs)):
        for cx in range(math.ceil((X1 - X0) / cs)):
            ox, oz = X0 + cx * cs, Z0 + cz * cs
            nx, nz = min(CT, (X1 - ox) // TILE), min(CT, (Z1 - oz) // TILE)
            bb = box(ox, oz, ox + nx * TILE, oz + nz * TILE)
            far, rings, tr = [], [], []
            for tz in range(nz):
                for tx in range(nx):
                    q = per[(TX0 + cx * CT + tx, TZ0 + cz * CT + tz)]
                    ti = tz * CT + tx
                    for b in q["b"]:
                        if b["area"] < 22:
                            continue
                        col = b["rgb"]
                        if b.get("parts") and b["area"] < 2500:
                            big = max(p[2] * p[3] for p in b["parts"])
                            for p in b["parts"]:
                                if p[2] * p[3] > 0.22 * big:
                                    far.append([p[0] - ox, p[1] - oz, p[2], p[3], b["ang"] * 1000, p[4], p[5] * 10, p[6] * 10, b["y"] - YB, *col, ti])
                        else:
                            r = Polygon(b["ring"]).simplify(0.8)
                            rings.append([ti, round(b["y"], 1), b["h"], *col, [round(v - o, 1) for p in r.exterior.coords[:-1] for v, o in zip(p, (ox, oz))]])
                    for k in q["t"]:
                        if k[2] >= 3.4:
                            tr.append([k[0] - ox, k[1] - oz, k[2], k[3], k[4], *k[5:8], ti])
            H = []  # coarse terrain; dips under water wherever water is near so shorelines follow the outline
            for tz in range(nz):
                for tx in range(nx):
                    j0, i0 = (cz * CT + tz) * N, (cx * CT + tx) * N
                    ii = np.round(np.linspace(0, N, 5)).astype(int)
                    H.append(Tfar[np.ix_(j0 + ii, i0 + ii)])
            fa = np.array(far, "f8").reshape(-1, 13)
            fb = np.empty((len(fa), 13), "i2")
            fb[:, :2] = np.round(fa[:, :2] * 16 - 16384)
            fb[:, 2:4] = np.round(fa[:, 2:4] * 50)
            fb[:, 4:8] = np.round(fa[:, 4:8])
            fb[:, 8] = np.round(fa[:, 8] * 100 - 16384)
            fb[:, 9:] = fa[:, 9:]
            ta = np.array(tr, "f8").reshape(-1, 9)
            tb = np.empty((len(ta), 9), "i2")
            tb[:, :2] = np.round(ta[:, :2] * 16 - 16384)
            tb[:, 2:4] = np.round(ta[:, 2:4] * 10)
            tb[:, 4:] = ta[:, 4:]
            # water, triangulated on a 40 m grid so a sloping river stays smooth
            wp, wi, wn = [], [], 0
            for w in W:
                g = w["g"].intersection(bb)
                for p in parts(g):
                    b = p.bounds
                    for gx in range(int(b[0] // 40), int(b[2] // 40) + 1):
                        for gz in range(int(b[1] // 40), int(b[3] // 40) + 1):
                            for s in parts(p.intersection(box(gx * 40, gz * 40, gx * 40 + 40, gz * 40 + 40))):
                                v, f = tri(s)
                                c, r = np.clip(np.round((v[:, 0] - X0) / STEP).astype(int), 0, lvl.shape[1] - 1), np.clip(np.round((v[:, 1] - Z0) / STEP).astype(int), 0, lvl.shape[0] - 1)
                                y = lvl[r, c]
                                y = np.where(np.isnan(y), np.nanmedian(y) if np.isfinite(y).any() else 0, y)
                                wp.append(np.column_stack([v[:, 0], y, v[:, 1]]))
                                wi.append(f.astype(int) + wn)
                                wn += len(v)
            k = br.get((cx, cz))
            bufs = dict(ter=np.array(H, "f4").ravel(), far=fb, tree=tb,
                        wpos=(np.concatenate(wp) if wp else np.zeros((0, 3))).astype("f4"), widx=(np.concatenate(wi) if wi else np.zeros(0)).astype("u4"),
                        bpos=(np.concatenate(k["P"]) if k else np.zeros((0, 3))).astype("f4"), bcol=(np.concatenate(k["C"]) if k else np.zeros((0, 3), "u1")),
                        bidx=(np.concatenate(k["I"]) if k else np.zeros(0)).astype("u4"))
            csize += pack(OUT / "c" / f"{cx}_{cz}.bin", dict(ox=ox, oz=oz, nx=nx, nz=nz, rings=rings), bufs)
    apron()
    zones = {}
    for k, v in REGION["zones"].items():
        L = [LineString(r["line"]) for r in F["roads"] if r["name"] in v["streets"]]
        U = unary_union(L)
        b = U.buffer(v["margin"]).bounds
        zones[k] = dict(name=v["name"], bounds=[round(q) for q in b], streets=[[[round(a, 1) for a in p] for p in l.coords] for l in L])
    dump_json(OUT / "index.json", dict(region=REGION, tiles=idx, chunks=[math.ceil((X1 - X0) / cs), math.ceil((Z1 - Z0) / cs)], zones=zones,
                                       boundary=F["boundary"], bytes=dict(near=size, far=csize), signs=len(signs),
                                       buildings=len(B), trees=len(trees), fences=len(fences)))
    print(f"near {size/1e6:.1f} MB in {len(idx)} tiles, far {csize/1e6:.2f} MB, signs {len(signs)}, max tile {max(v[0] for v in idx.values())/1e3:.0f} kB,"
          f" max decal tris {max(v[3] for v in idx.values())}")


YB = 1300.0


def apron():
    import rasterio
    r = REGION["apron"]
    n = 96
    g = np.linspace(-1, 1, n + 1)
    g = np.sign(g) * np.abs(g) ** 1.4 * r
    x, z = np.meshgrid(g, g)
    lon, lat = to_lonlat(x, z)
    with rasterio.open(RAW / "apron_dem.tif") as s:
        a = s.read(1).astype("f4")
        a[a < 0] = np.nan
        c, w = ~s.transform * (lon.ravel(), lat.ravel())
    h = ndimage.map_coordinates(np.nan_to_num(a, nan=1370), [np.array(w) - .5, np.array(c) - .5], order=1, mode="nearest").reshape(x.shape)
    pack(OUT / "apron.bin", dict(n=n + 1, r=r), dict(g=g.astype("f4"), h=h.astype("f4")))


if __name__ == "__main__":
    main()
