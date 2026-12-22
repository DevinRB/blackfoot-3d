"""Footprints (OSM > Microsoft via Overture > lidar blobs) + lidar roof fitting -> work/buildings.json

Every building carries:
  tag   sourced   footprint from a published dataset
        inferred  footprint traced here from the 2023 lidar because no dataset has it
        handmade  added by src/landmarks/ (not here)
  hs    where the height came from: lidar | osm | default
  parts roof parts: [cx, cz, halfU, halfV, type, eave, ridge]; type 0 flat 1 gable along U 2 gable along V
        3 hip 4 shed. eave/ridge are heights above `y` at the outer roof edge and the ridge.
"""
import sys
from multiprocessing import Pool
import numpy as np
from scipy import ndimage
from shapely import affinity, contains_xy, prepare
from shapely.geometry import MultiPoint, Point, Polygon, box, shape
from shapely.strtree import STRtree
from common import *

HOUSE_KINDS = {"yes", "house", "detached", "residential", "garage", "shed", "carport", "ms", "lidar"}


def crop(name, b, pad=4.0):
    """Window of a 0.5 m raster around bounds b -> (array, x of col 0 centre, z of row 0 centre)."""
    a = np.load(WORK / f"{name}.npy", mmap_mode="r")
    c0, c1 = int((b[0] - pad - X0) * 2), int((b[2] + pad - X0) * 2) + 1
    r0, r1 = int((b[1] - pad - Z0) * 2), int((b[3] + pad - Z0) * 2) + 1
    c0, r0, c1, r1 = max(c0, 0), max(r0, 0), min(c1, a.shape[1]), min(r1, a.shape[0])
    return np.asarray(a[r0:r1, c0:c1]), X0 + c0 / 2 + 0.25, Z0 + r0 / 2 + 0.25


def ground_at(x, z):
    G = np.load(WORK / "ground.npy", mmap_mode="r")
    x, z = np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(z, float))
    c, r = np.clip((x - X0).astype(int), 0, G.shape[1] - 1), np.clip((z - Z0).astype(int), 0, G.shape[0] - 1)
    return np.asarray(G[r, c]).astype(float)


def footprints():
    F = json.loads((WORK / "features.json").read_text())
    out, geoms = [], []
    for b in F["buildings"]:
        g = Polygon(b["rings"][0], b["rings"][1:]).buffer(0)
        if g.area < 4 or g.geom_type != "Polygon":
            continue
        out.append(dict(id="osm-" + b["id"], src="OpenStreetMap", kind=b["kind"], name=b.get("name"), hn=b.get("hn"),
                        levels=b.get("building:levels"), hosm=b.get("height"), g=g,
                        big=any(b.get(k) for k in ("amenity", "shop", "man_made", "historic", "tourism", "religion"))))
        geoms.append(g)
    tree = STRtree(geoms)
    n = 0
    for o in json.loads((RAW / "overture_buildings.json").read_text()):
        if o["dataset"] == "OpenStreetMap":
            continue
        gg = shape(o["geom"])
        for p in getattr(gg, "geoms", [gg]):
            x, z = to_local(*np.array(p.exterior.coords)[:, :2].T)
            g = Polygon(np.stack([x, z], 1)).buffer(0)
            if g.area < 6 or g.geom_type != "Polygon":
                continue
            if any(geoms[i].intersection(g).area > 0.15 * min(g.area, geoms[i].area) for i in tree.query(g)):
                n += 1
                continue
            out.append(dict(id="ms-" + o["id"][:13], src="Microsoft ML Buildings (Overture)", kind="ms", name=None, g=g))
    print("footprints:", len(geoms), "OSM +", len(out) - len(geoms), "Microsoft;", n, "duplicates dropped")
    return [b for b in out if box(X0 + 5, Z0 + 5, X1 - 5, Z1 - 5).contains(b["g"])]


def mask_of(g, shp, x0, z0):
    xs = x0 + np.arange(shp[1]) / 2
    zs = z0 + np.arange(shp[0]) / 2
    return contains_xy(g, xs[None, :], zs[:, None])


def dominant_angle(g):
    p = np.array(g.exterior.coords)
    d = np.diff(p, axis=0)
    L = np.hypot(*d.T)
    a = np.arctan2(d[:, 1], d[:, 0])
    s = (L**1.5 * np.exp(4j * a)).sum()
    return float(np.angle(s) / 4)


def snap(v, tol):
    o = np.sort(np.unique(np.round(v, 3)))
    groups = [[o[0]]]
    for q in o[1:]:
        (groups[-1].append(q) if q - groups[-1][0] < tol else groups.append([q]))
    return np.array([np.mean(k) for k in groups])


def rects_of(g, ang, tol=0.7, maxn=5):
    """Cover a near-rectilinear polygon with overlapping maximal rectangles in the rotated frame."""
    r = affinity.rotate(g, -ang, origin=(0, 0), use_radians=True).simplify(0.35)
    p = np.array(r.exterior.coords)
    U, V = snap(p[:, 0], tol), snap(p[:, 1], tol)
    if len(U) < 2 or len(V) < 2 or len(U) * len(V) > 900:
        return [], 0
    cu, cv = (U[:-1] + U[1:]) / 2, (V[:-1] + V[1:]) / 2
    prepare(r)
    ins = np.zeros((len(cv), len(cu)), bool)
    for i in range(len(cv)):
        for j in range(len(cu)):
            cell = box(U[j], V[i], U[j + 1], V[i + 1])
            ins[i, j] = r.intersection(cell).area > 0.55 * cell.area
    ar = np.outer(np.diff(V), np.diff(U))
    left, out = ins.copy(), []
    total = r.area
    while left.any() and len(out) < maxn:
        best = None
        for i0 in range(len(cv)):
            run = np.ones(len(cu), bool)
            for i1 in range(i0, len(cv)):
                run &= ins[i1]
                if not run.any():
                    break
                j = 0
                while j < len(cu):
                    if run[j]:
                        k = j
                        while k + 1 < len(cu) and run[k + 1]:
                            k += 1
                        new = (ar[i0:i1 + 1, j:k + 1] * left[i0:i1 + 1, j:k + 1]).sum()
                        w = min(U[k + 1] - U[j], V[i1 + 1] - V[i0])
                        s = new * (1 if w > 2 else 0.4)
                        if best is None or s > best[0] + 1e-6:
                            best = (s, i0, i1, j, k, new)
                        j = k + 1
                    else:
                        j += 1
        if best is None or best[5] < max(1.5, 0.02 * total):
            break
        _, i0, i1, j, k, _ = best
        left[i0:i1 + 1, j:k + 1] = False
        out.append((U[j], V[i0], U[k + 1], V[i1 + 1]))
    if not out:
        return [], 0
    from shapely.ops import unary_union
    un = unary_union([box(*q) for q in out])
    return out, un.intersection(r).area / un.union(r).area


def fit_rect(u, v, h, q, allow_pitch=True):
    """Best roof model for samples (u,v,h) inside rect q. Returns (type, eave, ridge, err, slopeSign)."""
    uc, vc, hu, hv = (q[0] + q[2]) / 2, (q[1] + q[3]) / 2, (q[2] - q[0]) / 2, (q[3] - q[1]) / 2
    du, dv = u - uc, v - vc
    if len(h) < 8:
        return None
    hip = np.maximum(np.abs(dv), np.abs(du) - (hu - hv)) if hu >= hv else np.maximum(np.abs(du), np.abs(dv) - (hv - hu))
    models = {0: None, 1: np.abs(dv), 2: np.abs(du), 3: hip, 4: dv, 5: du}
    span = {1: hv, 2: hu, 3: min(hu, hv), 4: hv, 5: hu}
    res = {}
    for t, b in models.items():
        if t and not allow_pitch:
            continue
        keep = np.ones(len(h), bool)
        for _ in range(4):
            if b is None:
                c = np.array([np.median(h[keep]), 0.0])
                pred = np.full(len(h), c[0])
            else:
                M = np.stack([np.ones(keep.sum()), b[keep]], 1)
                c = np.linalg.lstsq(M, h[keep], rcond=None)[0]
                pred = c[0] + c[1] * b
            e = np.abs(h - pred)
            th = max(0.25, 2.2 * np.median(e))
            k2 = e < th
            if k2.sum() < 6 or (k2 == keep).all():
                break
            keep = k2
        err = np.minimum(np.abs(h - pred), 1.0).mean()
        if t in (1, 2, 3):
            if not (-1.6 < c[1] < -0.06):
                continue
            res[t] = (err, c[0] + c[1] * span[t], c[0])
        elif t in (4, 5):
            if not 0.03 < abs(c[1]) < 1.0:
                continue
            res[t] = (err + 0.03, c[0] - c[1] * span[t], c[0] + c[1] * span[t])
        else:
            res[0] = (err, c[0], c[0])
    if not res:
        return None
    bias = {0: 0.0, 1: 0.0, 2: 0.0, 3: 0.015, 4: 0.02, 5: 0.02}
    t = min(res, key=lambda k: res[k][0] + bias[k])
    if t and 0 in res and res[0][0] - res[t][0] < 0.035:
        t = 0
    return (t, res[t][1], res[t][2], res[t][0])


def shift_to_lidar(g, top):
    """Translate a footprint up to 2.5 m to match raised lidar cells. Imagery-traced outlines lean."""
    a, x0, z0 = top
    up = (a > 1.8).astype("f4")
    m = mask_of(g, a.shape, x0, z0)
    if m.sum() < 20 or (up[m].mean() > 0.97):
        return g, 0
    base = up[m].mean() - 0.5 * up[ndimage.binary_dilation(m, iterations=2) & ~m].mean()
    best = (base, 0, 0)
    r, c = np.nonzero(m)
    ring = np.nonzero(ndimage.binary_dilation(m, iterations=2) & ~m)
    H, W = a.shape
    for dr in range(-5, 6):
        for dc in range(-5, 6):
            rr, cc, rq, cq = r + dr, c + dc, ring[0] + dr, ring[1] + dc
            ok, oq = (rr >= 0) & (rr < H) & (cc >= 0) & (cc < W), (rq >= 0) & (rq < H) & (cq >= 0) & (cq < W)
            s = up[rr[ok], cc[ok]].sum() / len(r) - 0.5 * up[rq[oq], cq[oq]].mean() - 0.004 * np.hypot(dr, dc)
            if s > best[0] + 0.02:
                best = (s, dr, dc)
    if best[1] or best[2]:
        return affinity.translate(g, best[2] / 2, best[1] / 2), round(float(np.hypot(best[1], best[2]) / 2), 1)
    return g, 0


def roof_color(g, sun=None):
    n, x0, z0 = crop("naip", g.bounds, 1)
    m = mask_of(g.buffer(-0.8), n.shape[:2], x0, z0)
    if m.sum() < 4:
        m = mask_of(g, n.shape[:2], x0, z0)
    if m.sum() < 2:
        return [128, 124, 120], 0.0
    v = n[m].astype("f4")
    lum = v[:, :3].mean(1)
    lit = lum >= np.percentile(lum, 45)
    c = np.median(v[lit], 0)
    nd = float((c[3] - c[0]) / (c[3] + c[0] + 1))
    if nd > 0.12:  # tree over roof: use the least green pixels
        q = (v[:, 3] - v[:, 0]) / (v[:, 3] + v[:, 0] + 1)
        c = np.median(v[q <= np.percentile(q, 30)], 0)
    return [int(k) for k in c[:3]], nd


def process(b):
    g = b.pop("g")
    area = g.area
    top = crop("top", g.bounds)
    if b["src"] != "lidar":
        g, sh = shift_to_lidar(g, top)
        if sh:
            b["shift"] = sh
    a, x0, z0 = top
    m = mask_of(g, a.shape, x0, z0)
    p = np.array(g.exterior.coords)[:-1]
    gy = ground_at(p[:, 0], p[:, 1])
    y = float(np.median(gy))
    b.update(y=round(y, 2), ymin=round(float(gy.min()), 2), area=round(area, 1))
    up = float((a[m] > 1.5).mean()) if m.sum() else 0
    b["up"] = round(up, 2)
    b["rgb"], b["nd"] = roof_color(g)
    big = b.get("big") or b["kind"] not in HOUSE_KINDS or area > 480
    b["use"] = "large" if big else ("house" if area > 62 else "shed" if area < 20 else "garage")
    if b["kind"] in ("hangar",):
        b["use"] = "large"
    ang = dominant_angle(g)
    H = None
    if up > 0.3:
        r, c = np.nonzero(m)
        X, Z = x0 + c / 2, z0 + r / 2
        G = ground_at(X, Z)
        h = a[r, c] + G - y
        ok = (a[r, c] > 1.2)
        X, Z, h = X[ok], Z[ok], h[ok]
        ca, sa = np.cos(-ang), np.sin(-ang)
        u, v = X * ca - Z * sa, X * sa + Z * ca
        rc, iou = rects_of(g, ang)
        b["iou"] = round(float(iou), 2)
        parts, errs = [], []
        H = float(np.median(h))
        if iou > (0.86 if big else 0.72) and not (big and area > 4000):
            used = np.zeros(len(h), bool)
            for q in rc:
                ins = (u > q[0] + 0.4) & (u < q[2] - 0.4) & (v > q[1] + 0.4) & (v < q[3] - 0.4)
                s = ins & ~used
                if s.sum() < 14:
                    s = ins
                f = fit_rect(u[s], v[s], h[s], q)
                used |= ins
                if f is None:
                    continue
                t, e, rr, err = f
                if t in (1, 2, 3) and parts and s.sum() < 60 and parts[0][4] in (1, 2, 3):
                    e = 0.5 * e + 0.5 * parts[0][5] if abs(e - parts[0][5]) < 0.8 else e
                e, rr = max(1.7, e), max(1.7, rr)
                if t in (1, 2, 3):
                    rr = max(rr, e + 0.15)
                parts.append([round(float((q[0] + q[2]) / 2), 2), round(float((q[1] + q[3]) / 2), 2),
                              round(float((q[2] - q[0]) / 2), 2), round(float((q[3] - q[1]) / 2), 2),
                              int(t), round(float(e), 2), round(float(rr), 2)])
                errs.append(err)
        if parts:
            ca, sa = np.cos(ang), np.sin(ang)
            for q in parts:
                q[0], q[1] = round(float(q[0] * ca - q[1] * sa), 2), round(float(q[0] * sa + q[1] * ca), 2)
            b["parts"], b["err"] = parts, round(float(np.mean(errs)), 2)
            H = max(q[6] for q in parts)
        b["h"], b["hs"] = round(H if parts else float(np.percentile(h, 70)), 2), "lidar"
    else:
        lv = b.get("levels")
        try:
            H = float(str(b.get("hosm") or "").split()[0])
            b["hs"] = "osm"
        except (ValueError, IndexError):
            H = 3.2 * float(lv) + 1 if lv and str(lv).isdigit() else (4.5 if area > 62 else 2.8)
            b["hs"] = "default"
        b["h"] = round(H, 2)
        rc, iou = rects_of(g, ang)
        if rc and iou > 0.7 and not big:
            parts = []
            ca, sa = np.cos(ang), np.sin(ang)
            for q in rc:
                uc, vc, hu, hv = (q[0] + q[2]) / 2, (q[1] + q[3]) / 2, (q[2] - q[0]) / 2, (q[3] - q[1]) / 2
                parts.append([round(float(uc * ca - vc * sa), 2), round(float(uc * sa + vc * ca), 2), round(float(hu), 2),
                              round(float(hv), 2), 1 if hu >= hv else 2, 2.6 if area > 20 else 2.0,
                              round(2.6 + min(hu, hv) * 0.35, 2)])
            b["parts"] = parts
    b["ang"] = round(ang, 4)
    b["ring"] = [[round(float(s), 2), round(float(t), 2)] for s, t in g.simplify(0.15).exterior.coords[:-1]]
    return b


def blob_tile(t):
    """Raised, smooth, non-green lidar components in one 250 m tile, with a 20 m halo."""
    b = (t[0] * TILE, t[1] * TILE, (t[0] + 1) * TILE, (t[1] + 1) * TILE)
    a, x0, z0 = crop("top", b, 20)
    mu, _, _ = crop("multi", b, 20)
    n, _, _ = crop("naip", b, 20)
    n = n.astype("f4")
    nd = (n[..., 3] - n[..., 0]) / (n[..., 3] + n[..., 0] + 1)
    sm = ndimage.median_filter(a, 3)
    rough = np.abs(sm - ndimage.uniform_filter(sm, 3))
    ok = (sm > 1.75) & (sm < 14) & (ndimage.uniform_filter(mu.astype("f4"), 3) < 35) & (rough < 0.45) & (nd < 0.2)
    ok = ndimage.binary_opening(ok, iterations=2)
    lab, k = ndimage.label(ok)
    out = []
    for i, sl in enumerate(ndimage.find_objects(lab), 1):
        m = lab[sl] == i
        ar = m.sum() / 4
        if ar < 5 or ar > 3000:
            continue
        r, c = np.nonzero(m)
        X, Z = x0 + (sl[1].start + c) / 2, z0 + (sl[0].start + r) / 2
        if not (b[0] <= X.mean() < b[2] and b[1] <= Z.mean() < b[3]):
            continue
        hh = sm[sl][m]
        out.append((X, Z, float(ar), float(np.median(hh)), float(rough[sl][m].mean())))
    return out


def find_missing(known):
    """Lidar blobs that no footprint covers. Vehicle-shaped blobs are rejected."""
    geoms = [b["g"].buffer(1.0) for b in known]
    tree = STRtree(geoms)
    out, veh = [], 0
    with Pool(workers()) as P:
        blobs = [q for r in P.imap(blob_tile, [(x, z) for z in range(TZ0, TZ1 + 1) for x in range(TX0, TX1 + 1)], chunksize=8) for q in r]
    F = json.loads((WORK / "features.json").read_text())
    from shapely.geometry import LineString
    roads = STRtree([LineString(r["line"]).buffer(r["width"] / 2 + 0.5) for r in F["roads"] if len(r["line"]) > 1 and r["cls"] != "service"])
    rail = STRtree([LineString(r["line"]).buffer(5) for r in F["rail"]])
    for X, Z, ar, h, rough in blobs:
        pts = MultiPoint(np.stack([X, Z], 1))
        k = sum(int(contains_xy(geoms[i], X, Z).sum()) for i in tree.query(pts))
        if k > 0.15 * len(X):
            continue
        mr = pts.minimum_rotated_rectangle.buffer(0.45, join_style="mitre")
        c = np.array(mr.exterior.coords)
        e = sorted([np.hypot(*(c[1] - c[0])), np.hypot(*(c[2] - c[1]))])
        cen = Point(X.mean(), Z.mean())
        if e[0] < 3.05 and e[1] > 4.6 or e[0] < 2.0 or e[1] / e[0] > 7:
            veh += 1
            continue
        if len(roads.query(cen, "within")) or len(rail.query(cen, "within")):
            veh += 1
            continue
        fillr = ar / mr.area
        if fillr < 0.5:
            continue
        g = mr if fillr > 0.72 or ar < 40 else trace(X, Z)
        if g is None or g.geom_type != "Polygon":
            continue
        out.append(dict(id=f"lidar-{int(round(cen.x*10))}_{int(round(cen.y*10))}", src="lidar", kind="lidar", name=None, g=g))
    print("lidar-only structures:", len(out), " vehicle-like rejected:", veh)
    return out


def trace(X, Z):
    """Rectilinear outline of a blob: rasterize in its dominant frame and take the snapped union."""
    from shapely.ops import unary_union
    g = unary_union([box(x - .26, z - .26, x + .26, z + .26) for x, z in zip(X, Z)]).buffer(0.45, join_style="mitre")
    if g.geom_type != "Polygon":
        g = max(g.geoms, key=lambda q: q.area)
    g = Polygon(g.exterior).simplify(1.0)
    return g.buffer(0)


def main():
    known = footprints()
    extra = find_missing(known)
    with Pool(workers()) as P:
        B = P.map(process, known + extra, chunksize=32)
    keep, gone = [], []
    for b in B:
        # A Microsoft outline (pre-2020 imagery) with nothing standing there in the 2023 lidar was removed.
        (gone if b["kind"] == "ms" and b["up"] < 0.25 else keep).append(b)
        b["tag"] = "inferred" if b["src"] == "lidar" else "sourced"
        if b["src"] == "lidar":
            b["src"] = "traced from USGS lidar 2023"
    ov = json.loads((ROOT / "data" / "overrides.json").read_text())["buildings"]
    ids = {b["id"]: b for b in keep}
    for k, v in ov.items():
        if v.get("remove"):
            ids.pop(k, None)
        elif k in ids:
            ids[k].update({q: w for q, w in v.items() if q != "note"})
        elif "ring" in v:
            ids[k] = dict(v, id=k)
        else:
            print("override for unknown building", k)
    B = sorted(ids.values(), key=lambda b: b["id"])
    from collections import Counter
    T = Counter(q[4] for b in B for q in b.get("parts", [])[:1])
    rep = dict(total=len(B), by_source=dict(Counter(b["src"] for b in B)), tag=dict(Counter(b["tag"] for b in B)),
               height_source=dict(Counter(b["hs"] for b in B)), main_roof=dict(T), no_parts=sum(1 for b in B if not b.get("parts")),
               removed_since_imagery=[b["id"] for b in gone],
               shifted=sum(1 for b in B if b.get("shift")), use=dict(Counter(b["use"] for b in B)),
               median_roof_fit_error=float(np.median([b["err"] for b in B if "err" in b])))
    print({k: v if not isinstance(v, list) else len(v) for k, v in rep.items()})
    dump_json(WORK / "buildings.json", B)
    dump_json(WORK / "buildings_report.json", rep)


if __name__ == "__main__":
    main()
