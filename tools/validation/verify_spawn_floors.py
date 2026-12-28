"""Verify exact floor elevations (Y) in mansion_collision.glb at every interior & exterior spawn point."""
import json, struct
from pathlib import Path
import numpy as np

glb = Path(r"starkverse\apps\mansion\public\models\collision\mansion_collision.glb").read_bytes()
c0_len = struct.unpack_from("<I", glb, 12)[0]
gltf = json.loads(glb[20 : 20 + c0_len])
bin_start = 20 + c0_len + 8

prim = gltf["meshes"][0]["primitives"][0]
pos_acc = gltf["accessors"][prim["attributes"]["POSITION"]]
idx_acc = gltf["accessors"][prim["indices"]]
pos_bv = gltf["bufferViews"][pos_acc["bufferView"]]
idx_bv = gltf["bufferViews"][idx_acc["bufferView"]]

verts = np.frombuffer(glb, dtype="<f4", count=pos_acc["count"] * 3, offset=bin_start + pos_bv.get("byteOffset", 0)).reshape((-1, 3))
idx_dt = "<u4" if idx_acc["componentType"] == 5125 else "<u2"
tris = np.frombuffer(glb, dtype=idx_dt, count=idx_acc["count"], offset=bin_start + idx_bv.get("byteOffset", 0)).reshape((-1, 3))

t0 = verts[tris[:, 0]]
t1 = verts[tris[:, 1]]
t2 = verts[tris[:, 2]]
tmin = np.minimum(np.minimum(t0, t1), t2)
tmax = np.maximum(np.maximum(t0, t1), t2)


def raycast_down(x: float, y_top: float, z: float):
    # Broadphase AABB filter in XZ
    mask = (tmin[:, 0] <= x) & (tmax[:, 0] >= x) & (tmin[:, 2] <= z) & (tmax[:, 2] >= z) & (tmin[:, 1] <= y_top)
    cand = np.where(mask)[0]
    hits = []
    orig = np.array([x, y_top, z], dtype=np.float64)
    d = np.array([0.0, -1.0, 0.0], dtype=np.float64)
    for ci in cand:
        v0, v1, v2 = t0[ci].astype(np.float64), t1[ci].astype(np.float64), t2[ci].astype(np.float64)
        e1 = v1 - v0
        e2 = v2 - v0
        h = np.cross(d, e2)
        a = np.dot(e1, h)
        if abs(a) < 1e-8:
            continue
        f = 1.0 / a
        s = orig - v0
        u = f * np.dot(s, h)
        if u < 0.0 or u > 1.0:
            continue
        q = np.cross(s, e1)
        v = f * np.dot(d, q)
        if v < 0.0 or u + v > 1.0:
            continue
        t = f * np.dot(e2, q)
        if t >= 0:
            nrm = np.cross(e1, e2)
            nrm /= (np.linalg.norm(nrm) or 1.0)
            hits.append(round(y_top - t, 3))
    return sorted(hits, reverse=True)


probes = {
    "courtyard_spawn": (22.0, 42.0, 8.0),
    "terrace_spawn": (-16.0, 40.0, -18.0),
    "living_room": (-3.0, 36.5, -6.0),
    "trophy_suite": (8.0, 41.5, -0.5),
    "hall_of_armor": (-3.8, 28.5, -6.8),
    "suit_hub_mk42": (-7.5, 25.5, -8.5),
    "jarvis_lounge": (-18.5, 38.0, 38.0),
}

for name, (x, y, z) in probes.items():
    print(f"{name:20s} ({x:6.1f}, {y:5.1f}, {z:6.1f}) -> floor Y hits: {raycast_down(x, y, z)}")
