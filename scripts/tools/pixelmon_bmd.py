"""Read local Pixelmon BMD files and write self-contained geometry/animation GLBs."""

import json
import lzma
import math
import shlex
import struct
from dataclasses import dataclass, field
from pathlib import Path


class Reader:
    def __init__(self, data):
        self.data = data
        self.offset = 0

    def read(self, fmt):
        values = struct.unpack_from(">" + fmt, self.data, self.offset)
        self.offset += struct.calcsize(">" + fmt)
        return values

    def string(self):
        start = self.offset
        while self.read("H")[0]:
            pass
        return self.data[start:self.offset - 2].decode("utf-16-be")

    def count(self):
        return self.read("H")[0]


def read_bmd(path):
    source = path.read_bytes()
    version = source[0]
    data = source[1:]
    if version == 2:
        decoder = lzma.LZMADecompressor(format=lzma.FORMAT_XZ, memlimit=128 << 20)
        data = decoder.decompress(data, max_length=64 << 20)
        if len(data) == 64 << 20:
            raise ValueError("BMD exceeds the decompressed size limit")
    elif version != 1:
        raise ValueError(f"Unsupported BMD version {version}")
    reader = Reader(data)
    bones = {}
    for _ in range(reader.count()):
        index, parent = reader.read("hh")
        bones[index] = (reader.string(), parent)
    frames = []
    for _ in range(reader.count()):
        frame = {}
        for _ in range(reader.count()):
            index, *transform = reader.read("h6f")
            frame[index] = transform
        frames.append(frame)
    materials = [reader.string() for _ in range(reader.count())]
    triangles = []
    for _ in range(reader.count()):
        material, = reader.read("B")
        corners = []
        for _ in range(3):
            parent, *vertex, count = reader.read("h8fB")
            weights = [reader.read("hf") for _ in range(count)] or [(parent, 1.0)]
            corners.append((vertex, weights))
        triangles.append((material, corners))
    if reader.offset != len(data):
        raise ValueError(f"{len(data) - reader.offset} unread BMD bytes")
    return bones, frames, materials, triangles


def read_smd(path):
    lines = iter(
        line for raw in path.read_text(encoding="utf-8-sig").splitlines()
        if (line := raw.strip()) and not line.startswith("//")
    )
    if next(lines) != "version 1" or next(lines) != "nodes":
        raise ValueError("Unsupported SMD header")
    bones = {}
    for line in lines:
        if line == "end":
            break
        bone, name, parent = shlex.split(line)
        bones[int(bone)] = (name, int(parent))
    if next(lines) != "skeleton":
        raise ValueError("Missing SMD skeleton")
    frames = []
    for line in lines:
        if line == "end":
            break
        bone, *values = line.split()
        if bone == "time":
            time = int(values[0])
            frames.extend({} for _ in range(time - len(frames) + 1))
        else:
            frames[time][int(bone)] = list(map(float, values))

    materials = {}
    triangles = []
    section = next(lines, None)
    if section is not None and section != "triangles":
        raise ValueError(f"Unsupported SMD section {section}")
    for line in lines:
        if line == "end":
            break
        material = materials.setdefault(line, len(materials))
        corners = []
        for _ in range(3):
            parent, *components = next(lines).split()
            vertex = list(map(float, components[:8]))
            weights = [(int(b), float(w)) for b, w in zip(components[9::2], components[10::2])]
            corners.append((vertex, weights or [(int(parent), 1.0)]))
        triangles.append((material, corners))
    return bones, frames, list(materials), triangles


def read_model(path):
    return read_smd(path) if path.suffix.lower() == ".smd" else read_bmd(path)


def rotation(x, y, z):
    sx, sy, sz = (math.sin(a / 2) for a in (x, y, z))
    cx, cy, cz = (math.cos(a / 2) for a in (x, y, z))
    return (
        sx * cy * cz - cx * sy * sz,
        cx * sy * cz + sx * cy * sz,
        cx * cy * sz - sx * sy * cz,
        cx * cy * cz + sx * sy * sz,
    )


def matrix(translation, quaternion):
    x, y, z, w = quaternion
    return [
        [1 - 2 * (y*y + z*z), 2 * (x*y - z*w), 2 * (x*z + y*w), translation[0]],
        [2 * (x*y + z*w), 1 - 2 * (x*x + z*z), 2 * (y*z - x*w), translation[1]],
        [2 * (x*z - y*w), 2 * (y*z + x*w), 1 - 2 * (x*x + y*y), translation[2]],
        [0, 0, 0, 1],
    ]


def multiply(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]


def inverse_bind(transform):
    # A rigid transform has an orthogonal rotation. glTF stores matrices by column.
    return [
        *[value for row in transform[:3] for value in (*row[:3], 0)],
        *[-sum(transform[j][i] * transform[j][3] for j in range(3)) for i in range(3)],
        1,
    ]


# Neither the BMD/SMD sources nor the species descriptors carry a frame rate (the
# converter is the only authority), so every clip is written at this rate and marked
# fps_source="default". A future source can fill `fps` additively.
FPS_DEFAULT = 20
FPS_SOURCE_DEFAULT = "default"
IDLE_SAMPLES = 24
# Root node of every converted GLB: the sources are Z-up, glTF is Y-up.
ROOT_ROTATION = (0.0, math.sqrt(0.5), math.sqrt(0.5), 0.0)


class Glb:
    def __init__(self):
        self.data = bytearray()
        self.doc = {
            "asset": {"version": "2.0", "generator": "Boffmedia Pixelmon converter"},
            "bufferViews": [], "accessors": [], "nodes": [], "scene": 0,
            "scenes": [{"nodes": [0]}],
        }

    def accessor(self, values, kind, fmt, bounds=False, target=None):
        rows = list(values)
        offset = len(self.data)
        self.data.extend(struct.pack("<" + fmt * sum(map(len, rows)), *(v for row in rows for v in row)))
        length = len(self.data) - offset
        self.data.extend(b"\0" * (-length % 4))
        view = len(self.doc["bufferViews"])
        buffer_view = {"buffer": 0, "byteOffset": offset, "byteLength": length}
        if target is not None:
            buffer_view["target"] = target
        self.doc["bufferViews"].append(buffer_view)
        access = {"bufferView": view, "componentType": {"H": 5123, "I": 5125, "f": 5126}[fmt],
                  "count": len(rows), "type": kind}
        if bounds:
            access.update(min=[min(col) for col in zip(*rows)], max=[max(col) for col in zip(*rows)])
        self.doc["accessors"].append(access)
        return len(self.doc["accessors"]) - 1

    def bytes(self):
        self.doc["buffers"] = [{"byteLength": len(self.data)}]
        meta = json.dumps(self.doc, separators=(",", ":"), allow_nan=False).encode()
        meta += b" " * (-len(meta) % 4)
        return (struct.pack("<4sIII4s", b"glTF", 2, 28 + len(meta) + len(self.data), len(meta), b"JSON")
                + meta + struct.pack("<I4s", len(self.data), b"BIN\0") + self.data)


@dataclass
class ConvertResult:
    glb: bytes
    # [{name, frames, fps, fps_source}] for every clip that produced channels.
    clips: list
    # zero_weight: vertices bound to the root bone; unmatched_bones: {clip: [bone names]}
    stats: dict = field(default_factory=dict)
    # ((minx, miny, minz), (maxx, maxy, maxz)) in scene (glTF Y-up) space.
    bounds: tuple = None


def _apply(transform, point):
    return tuple(sum(transform[i][k] * point[k] for k in range(3)) + transform[i][3] for i in range(3))


def _bounds(bones, frames, local_boxes, clip_frames):
    """Bone-hull bounds: the union of every bone's local AABB corners posed per frame."""
    root = matrix((0, 0, 0), ROOT_ROTATION)
    order = list(bones)
    low = [math.inf] * 3
    high = [-math.inf] * 3
    poses = [frames[0]]
    if clip_frames:
        count = min(IDLE_SAMPLES, len(clip_frames))
        picks = sorted({round(i * (len(clip_frames) - 1) / max(count - 1, 1)) for i in range(count)})
        poses += [clip_frames[i] for i in picks]
    for pose in poses:
        worlds = {}

        def world(bone):
            if bone not in worlds:
                transform = pose.get(bone) or frames[0].get(bone, [0] * 6)
                local = matrix(transform[:3], rotation(*transform[3:]))
                parent = bones[bone][1]
                worlds[bone] = local if parent == -1 else multiply(world(parent), local)
            return worlds[bone]

        for bone in order:
            box = local_boxes.get(bone)
            if not box:
                continue
            full = multiply(root, world(bone))
            (x0, y0, z0), (x1, y1, z1) = box
            for x in (x0, x1):
                for y in (y0, y1):
                    for z in (z0, z1):
                        point = _apply(full, (x, y, z))
                        for axis in range(3):
                            low[axis] = min(low[axis], point[axis])
                            high[axis] = max(high[axis], point[axis])
    return tuple(low), tuple(high)


def _remap_pose(frame, clip_bones, ids_by_name):
    """Re-key a clip frame (clip bone ids) by the mesh bone ids with the same name."""
    mapped = {}
    for clip_id, transform in frame.items():
        mesh_id = ids_by_name.get(clip_bones[clip_id][0])
        if mesh_id is not None:
            mapped[mesh_id] = transform
    return mapped


def convert(mesh_path: Path, clips, fps=FPS_DEFAULT) -> ConvertResult:
    bones, frames, materials, triangles = read_model(mesh_path)
    if not bones or not frames or not triangles:
        raise ValueError("Expected a skinned BMD mesh")
    glb = Glb()
    nodes = glb.doc["nodes"]
    nodes.append({"rotation": list(ROOT_ROTATION), "children": [1]})
    nodes.append({"mesh": 0, "skin": 0})
    indexes = {bone: i for i, bone in enumerate(bones)}
    ids_by_name = {name: bone for bone, (name, _) in bones.items()}
    root_bone = next((bone for bone, (_, parent) in bones.items() if parent == -1), next(iter(bones)))
    bind = frames[0]
    worlds = {}
    stats = {"zero_weight": 0, "unmatched_bones": {}}

    def local(bone):
        transform = bind.get(bone, [0] * 6)
        return transform[:3], rotation(*transform[3:])

    def world(bone):
        if bone not in worlds:
            _, parent = bones[bone]
            transform = matrix(*local(bone))
            worlds[bone] = transform if parent == -1 else multiply(world(parent), transform)
        return worlds[bone]

    for bone, (name, _) in bones.items():
        translation, quaternion = local(bone)
        nodes.append({"name": name, "translation": translation, "rotation": quaternion})
    for bone, (_, parent) in bones.items():
        parent_node = 0 if parent == -1 else indexes[parent] + 2
        nodes[parent_node].setdefault("children", []).append(indexes[bone] + 2)
    glb.doc["skins"] = [{
        "joints": [i + 2 for i in indexes.values()],
        "inverseBindMatrices": glb.accessor((inverse_bind(world(b)) for b in bones), "MAT4", "f"),
    }]
    primitives = []
    gltf_materials = []
    local_boxes = {}
    for material in dict.fromkeys(index for index, _ in triangles):
        # Indexed geometry: identical (position, normal, uv, joints, weights) corners share a vertex.
        table = {}
        vertices, joints, weights, indices = [], [], [], []
        for index, corners in triangles:
            if index != material:
                continue
            for vertex, influences in corners:
                links = sorted(
                    ((bone, weight) for bone, weight in influences if bone in indexes),
                    key=lambda entry: -entry[1],
                )[:4]
                total = sum(weight for _, weight in links)
                if not links or total <= 0:
                    # Zero total weight (or only unknown bones): bind rigidly to the root bone.
                    links, total = [(root_bone, 1.0)], 1.0
                    stats["zero_weight"] += 1
                key = (tuple(vertex[:8]), tuple((bone, weight) for bone, weight in links))
                slot = table.get(key)
                if slot is None:
                    slot = table[key] = len(vertices)
                    vertices.append(vertex)
                    joints.append([indexes[bone] for bone, _ in links] + [0] * (4 - len(links)))
                    weights.append([weight / total for _, weight in links] + [0] * (4 - len(links)))
                    # Bind-space position in the local frame of the dominant bone, for bounds.
                    dominant = links[0][0]
                    transform = world(dominant)
                    delta = [vertex[axis] - transform[axis][3] for axis in range(3)]
                    point = [sum(transform[row][axis] * delta[row] for row in range(3)) for axis in range(3)]
                    box = local_boxes.setdefault(dominant, [list(point), list(point)])
                    for axis in range(3):
                        box[0][axis] = min(box[0][axis], point[axis])
                        box[1][axis] = max(box[1][axis], point[axis])
                indices.append(slot)
        wide = len(vertices) >= 65536
        name = materials[material] if material < len(materials) else f"material_{material}"
        gltf_materials.append({"name": name, "pbrMetallicRoughness": {"metallicFactor": 0}})
        primitives.append({
            "attributes": {
                "POSITION": glb.accessor((v[:3] for v in vertices), "VEC3", "f", bounds=True, target=34962),
                "NORMAL": glb.accessor((v[3:6] for v in vertices), "VEC3", "f", target=34962),
                "TEXCOORD_0": glb.accessor(((v[6], 1 - v[7]) for v in vertices), "VEC2", "f", target=34962),
                "JOINTS_0": glb.accessor(joints, "VEC4", "H", target=34962),
                "WEIGHTS_0": glb.accessor(weights, "VEC4", "f", target=34962),
            },
            "indices": glb.accessor(((i,) for i in indices), "SCALAR", "I" if wide else "H", target=34963),
            "material": len(gltf_materials) - 1,
        })
    glb.doc["materials"] = gltf_materials
    glb.doc["meshes"] = [{"primitives": primitives}]
    animations = []
    clip_info = []
    clip_poses = {}
    for name, path in clips:
        clip_bones, clip_frames, _, _ = read_model(path)
        if not clip_frames:
            continue
        tracks = {}
        missing = set()
        for frame_index, frame in enumerate(clip_frames):
            for clip_id, transform in frame.items():
                clip_name = clip_bones[clip_id][0]
                mesh_id = ids_by_name.get(clip_name)
                if mesh_id is None:
                    missing.add(clip_name)
                else:
                    tracks.setdefault(mesh_id, []).append((frame_index, transform))
        if missing:
            stats["unmatched_bones"][name] = sorted(missing)
        animation = {"name": name, "samplers": [], "channels": []}
        time_accessors = {}
        for bone, keys in tracks.items():
            times = tuple(frame / fps for frame, _ in keys)
            if times not in time_accessors:
                time_accessors[times] = glb.accessor(((t,) for t in times), "SCALAR", "f", bounds=True)
            for target, kind, values in (
                ("translation", "VEC3", (v[:3] for _, v in keys)),
                ("rotation", "VEC4", (rotation(*v[3:]) for _, v in keys)),
            ):
                sampler = len(animation["samplers"])
                animation["samplers"].append({
                    "input": time_accessors[times], "output": glb.accessor(values, kind, "f"),
                })
                animation["channels"].append({
                    "sampler": sampler, "target": {"node": indexes[bone] + 2, "path": target},
                })
        if animation["channels"]:
            animations.append(animation)
            clip_info.append({"name": name, "frames": len(clip_frames), "fps": fps,
                              "fps_source": FPS_SOURCE_DEFAULT})
            clip_poses[name] = [_remap_pose(f, clip_bones, ids_by_name) for f in clip_frames]
    if animations:
        glb.doc["animations"] = animations
    idle = next((c["name"] for c in clip_info if c["name"].casefold() == "idle"),
                clip_info[0]["name"] if clip_info else None)
    bounds = _bounds(bones, frames, local_boxes, clip_poses.get(idle))
    return ConvertResult(glb.bytes(), clip_info, stats, bounds)
