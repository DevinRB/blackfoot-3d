"""Rebuild public/tiles from data/raw. Usage: build.py [step ...]

Steps in order: lidar imagery features buildings street objects tiles audit textures encode
With no arguments, runs all. Naming a step runs just the named ones.
"""
import subprocess, sys, time
from common import ROOT

STEPS = ["lidar", "imagery", "features", "buildings", "street", "objects", "tiles", "audit", "textures", "encode"]


def run(s):
    t = time.time()
    if s == "encode":
        subprocess.run(["node", str(ROOT / "pipeline/encode_textures.mjs")], check=True)
    else:
        m = __import__({"lidar": "lidar_grid"}.get(s, s))
        m.main()
    print(f"[{s}] {time.time() - t:.0f} s", flush=True)


if __name__ == "__main__":
    want = sys.argv[1:] or STEPS
    for s in STEPS:
        if s in want:
            run(s)
