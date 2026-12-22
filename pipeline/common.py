"""Shared constants, paths and the local projection.

Local frame: metres, +X east, +Z south (so -Z is north), origin at region.json origin.
The projection is an ellipsoidal transverse Mercator (k=1) centred on the origin, written as a
short series so src/geo.ts can use the identical formula. tests/geo.test.ts checks both against
PROJ output stored in data/projection-fixture.json.
"""
import json, os
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
WORK = RAW / "work"
OUT = ROOT / "public" / "tiles"
REGION = json.loads((ROOT / "data" / "region.json").read_text())
LAT0, LON0 = REGION["origin"]["lat"], REGION["origin"]["lon"]
BBOX = REGION["bbox"]
TILE = REGION["tile"]
TX0, TZ0 = REGION["tileMin"]
TX1, TZ1 = REGION["tileMax"]
STEP = REGION["terrainStep"]
X0, X1 = TX0 * TILE, (TX1 + 1) * TILE
Z0, Z1 = TZ0 * TILE, (TZ1 + 1) * TILE
SEED = 43190

A = 6378137.0
F = 1 / 298.257223563
E2 = F * (2 - F)
EP2 = E2 / (1 - E2)


def _merid(phi):
    e2, e4, e6 = E2, E2**2, E2**3
    return A * (
        (1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256) * phi
        - (3 * e2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * np.sin(2 * phi)
        + (15 * e4 / 256 + 45 * e6 / 1024) * np.sin(4 * phi)
        - (35 * e6 / 3072) * np.sin(6 * phi)
    )


def to_local(lon, lat):
    """lon/lat degrees -> (x, z) metres."""
    lon, lat = np.asarray(lon, float), np.asarray(lat, float)
    p = np.radians(lat)
    dl = np.radians(lon - LON0)
    s, c = np.sin(p), np.cos(p)
    n = A / np.sqrt(1 - E2 * s * s)
    t = (s / c) ** 2
    cc = EP2 * c * c
    a = dl * c
    x = n * (a + (1 - t + cc) * a**3 / 6)
    y = _merid(p) - _merid(np.radians(LAT0)) + n * (s / c) * (a**2 / 2 + (5 - t + 9 * cc) * a**4 / 24)
    return x, -y


def to_lonlat(x, z):
    """(x, z) metres -> lon/lat degrees, by fixed-point iteration on to_local."""
    x, z = np.asarray(x, float), np.asarray(z, float)
    lat = LAT0 - z / 111100.0
    lon = LON0 + x / (111320.0 * np.cos(np.radians(LAT0)))
    for _ in range(6):
        ex, ez = to_local(lon, lat)
        lat = lat - (z - ez) / 111100.0
        lon = lon + (x - ex) / (111320.0 * np.cos(np.radians(lat)))
    return lon, lat


def ensure(p):
    p = Path(p)
    p.mkdir(parents=True, exist_ok=True)
    return p


def dump_json(path, obj):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    Path(path).write_text(json.dumps(obj, separators=(",", ":"), sort_keys=True))


def workers():
    return max(1, os.cpu_count() or 1)
