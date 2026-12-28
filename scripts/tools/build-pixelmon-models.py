"""Build the local SmartRotom model catalog from Pixelmon and Wingull packs."""

import argparse
import hashlib
import json
import lzma
import math
import os
import re
import shlex
import struct
import subprocess
import sys
import zipfile
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path, PurePosixPath
from tempfile import NamedTemporaryFile, TemporaryDirectory

from pixelmon_bmd import FPS_DEFAULT, FPS_SOURCE_DEFAULT, convert


ROOT = Path(__file__).resolve().parents[2]
PACKS = ROOT / "public/smartrotom/packs"
# Models v2 live under their own versioned path; the v1 tree is never read or written.
OUTPUT = ROOT / "public/smartrotom/models/v2"
URL = "/smartrotom/models/v2"
COMPRESSOR = ROOT / "scripts/tools/compress-pixelmon-models.mjs"
# Bumping this invalidates every cached compressed file (it is part of the cache key).
COMPRESS_VERSION = b"pixelmon-compress-4:"
DEFAULT_MAX_MB = 300
REPORT = ROOT / ".pixelmon-model-report.toon"

# D-07: canonical clip keys. Matching is casefolded; specialN is handled by a pattern.
CLIP_KEYS = {
    "idle": "idle", "landidle": "idle", "idleland": "idle",
    "idleswim": "idle_swim", "swimidle": "idle_swim",
    "walk": "walk", "fly": "fly", "swim": "swim",
    "shakeleft": "shake_left", "shakeright": "shake_right",
    "bounceopen": "bounce_open", "bounceclose": "bounce_close",
    "break": "break",
}
SPECIAL = re.compile(r"^special(\d*)$")


def normalise_clips(names):
    """Map raw GLB animation names to canonical keys: [{name, key, raw?}] in input order."""
    used = set()
    others = 0
    result = []
    for name in names:
        folded = name.casefold()
        match = SPECIAL.match(folded)
        raw = False
        if match:
            key = f"special_{int(match.group(1) or 1)}"
        elif folded in CLIP_KEYS:
            key = CLIP_KEYS[folded]
        else:
            others += 1
            key, raw = f"other_{others}", True
        if key in used:
            key, raw = f"{key}_2", True
            while key in used:
                key += "_2"
        used.add(key)
        item = {"name": name, "key": key}
        if raw:
            item["raw"] = True
        result.append(item)
    return result


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


class Assets:
    def __init__(self, jar, scratch, audit):
        self.jar = jar
        self.audit = audit
        self.scratch = scratch
        self.roots = {}
        self.locations = {"resourcepack": PACKS / "resourcepack", "pixelmon": scratch}
        for name, root in self.locations.items():
            if name == "pixelmon":
                files = (root / n for n in jar.namelist() if n.startswith("assets/") and not n.endswith("/"))
            else:
                files = (Path(folder, file) for folder, _, names in os.walk(root / "assets") for file in names)
            index = {}
            for path in files:
                key = path.relative_to(root).as_posix()
                index.setdefault(key.casefold(), []).append(path)
            self.roots[name] = index

    def source(self, path):
        return "pixelmon" if path.is_relative_to(self.scratch) else "resourcepack"

    def resolve(self, asset):
        # Native model converters need paths. Only stage files used by this build.
        if self.source(asset) == "pixelmon" and not self.audit and not asset.exists():
            entry = asset.relative_to(self.scratch).as_posix()
            if ".." in asset.parts or ":" in entry:
                raise ValueError(entry)
            self.jar.extract(entry, self.scratch)
        return asset

    def find(self, resource, legacy=False):
        namespace, sep, path = resource.partition(":")
        if not sep or ".." in PurePosixPath(path).parts:
            raise ValueError(f"Invalid resource {resource}")
        orders = list(self.roots)
        # Wingull's BakeryBundle files were extracted under the Pixelmon namespace.
        namespaces = (namespace, "pixelmon") if namespace == "bakerybundle" else (namespace,)
        for namespace in namespaces:
            for name in orders:
                for prefix in ("textures/", "models/", ""):
                    key = f"assets/{namespace}/{prefix}{path}"
                    candidates = self.roots[name].get(key.casefold(), [])
                    for candidate in candidates:
                        if candidate.relative_to(self.locations[name]).as_posix() == key:
                            return self.resolve(candidate)
                    if len(candidates) == 1:
                        return self.resolve(candidates[0])
                    if candidates:
                        raise ValueError(f"Ambiguous asset {resource}")
        raise ValueError(f"Missing asset {resource}")

    def pqc(self, resource):
        config = self.find(resource, legacy=True)
        pack = self.source(config)
        mesh = None
        animations = []

        def relative(value):
            if ":" in value:
                try:
                    return self.find(value, legacy=True)
                except ValueError:
                    if value.startswith("bakerybundle:"):
                        # The legacy pack moved these models to Wingull dex folders.
                        return relative(PurePosixPath(value.split(":", 1)[1]).name)
                    raise
            folder = config.parent.relative_to(self.locations[pack]).as_posix()
            relative_path = value.replace("\\", "/")
            key = f"{folder}/{relative_path}"
            matches = self.roots[pack].get(key.casefold(), [])
            if len(matches) != 1:
                raise ValueError(f"Missing or ambiguous {value} in {resource}")
            file = matches[0]
            return self.resolve(file)

        for line in config.read_text(encoding="utf-8-sig", errors="replace").splitlines():
            fields = shlex.split(line.partition("//")[0])
            if len(fields) >= 2 and fields[0] == "$body":
                body = relative(fields[-1])
                if mesh and mesh != body:
                    raise ValueError(f"Multiple meshes in {resource}")
                mesh = body
            if len(fields) >= 3 and fields[0] == "$anim":
                animations.append((fields[1], relative(fields[2])))
        if not mesh:
            raise ValueError(f"No $body in {resource}")
        return mesh, tuple(dict(animations).items())


def resource(value):
    return value.get("resource") if isinstance(value, dict) else value


def references(value):
    return [ref for ref in (resource(value), value.get("fallback") if isinstance(value, dict) else None) if ref]


def resolve_texture(assets, value, legacy):
    refs = references(value)
    if not refs or refs[0] == "minecraft:textures/none":
        return None
    for ref in refs:
        try:
            return assets.find(ref, legacy=legacy)
        except ValueError:
            continue
    raise ValueError(f"Missing asset {refs[0]}")


def records(directory):
    if isinstance(directory, zipfile.ZipFile):
        files = sorted(n for n in directory.namelist() if n.startswith("data/pixelmon/species/") and n.endswith(".json"))
        documents = (json.loads(directory.read(n)) for n in files)
    else:
        documents = (read_json(file) for file in sorted(directory.glob("*.json")))
    for data in documents:
        for form in data.get("forms", []):
            for gender in form.get("genderProperties", []):
                for palette in gender.get("palettes", []):
                    key = (data["dex"], form.get("name") or "base", gender.get("gender", "ALL"),
                           palette.get("name") or "none")
                    yield key, (data["name"], palette)


def model_for(assets, palette, legacy_palette):
    if groups := palette.get("models"):
        # The viewer presents a Pokémon at rest. Prefer the unconditional model.
        group = next((g for g in groups if g.get("model_predicate", {}).get("type") == "pixelmon:always"), groups[0])
        models = group["models"]
        if isinstance(models, dict):
            models = models.get("smooth") or next(iter(models.values()), [])
        parts = []
        for model in models:
            if mesh := resource(model.get("model")):
                mesh = assets.find(mesh)
                animations = () if mesh.suffix.lower() == ".glb" else tuple(
                    (anim["type"], assets.find(resource(anim["animation"])))
                    for anim in model.get("animations", []) if resource(anim.get("animation"))
                )
                parts.append((mesh, animations, model.get("texture"), model.get("texture_transparency", 1)))
        if parts:
            return parts
    if legacy_palette and (locator := legacy_palette.get("modelLocator")):
        locators = locator.get("pqc", [])
        extra_texture = None
        if locator.get("factoryType") == "DUAL_TEX" and len(locators) == 3:
            first, second, extra_texture = locators
            locators = [first, second]
        parts = []
        for index, entry in enumerate(locators):
            errors = []
            for reference in references(entry):
                try:
                    mesh, animations = assets.pqc(reference)
                    texture = (palette.get("texture2") or extra_texture) if index > 0 else palette.get("texture")
                    texture = texture or palette.get("texture")
                    parts.append((mesh, animations, texture, legacy_palette.get("transparency2", 1) if index else 1))
                    break
                except (ValueError, OSError) as error:
                    errors.append(str(error))
            else:
                raise ValueError("; ".join(errors) or "No PQC reference")
        if parts:
            return parts
    raise ValueError("No model descriptor")


def write_atomic(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, delete=False) as handle:
        temporary = Path(handle.name)
        handle.write(data)
    try:
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


def sha24(data):
    return hashlib.sha256(data).hexdigest()[:24]


def embedded_glb(path):
    data = path.read_bytes()
    magic, version, length, json_size, chunk = struct.unpack_from("<4sIII4s", data)
    if (magic, version, length, chunk) != (b"glTF", 2, len(data), b"JSON"):
        raise ValueError("Invalid GLB header")
    doc = json.loads(data[20:20 + json_size])
    if any("uri" in item for key in ("images", "buffers") for item in doc.get(key, [])):
        raise ValueError("GLB requires separately published resources")
    return data


def parse_dex(values):
    dex = set()
    # Accept commas and/or whitespace: PowerShell turns an unquoted `25,6,130`
    # into an array, which pnpm forwards as the single argument "25 6 130".
    for value in values or ():
        for item in re.split(r"[\s,]+", value.strip()):
            if item:
                dex.add(int(item))
    return dex


class Stage:
    """Raw outputs staged under the build cache, plus the NDJSON job list for the compressor."""

    def __init__(self, cache):
        self.cache = cache
        self.jobs = {}

    def glb(self, data, source=None):
        sha = sha24(COMPRESS_VERSION + data)
        if sha not in self.jobs:
            src = source
            if src is None:
                src = self.cache / "raw" / f"{sha}.glb"
                if not src.is_file():
                    write_atomic(src, data)
            self.jobs[sha] = dict(id=sha, kind="glb", src=str(src), sha=sha)
        return sha

    def texture(self, path):
        data = path.read_bytes()
        if not (data.startswith(b"\x89PNG\r\n\x1a\n") or data.startswith(b"\xff\xd8\xff")):
            raise ValueError(f"Unsupported texture encoding {path.name}")
        sha = sha24(COMPRESS_VERSION + data)
        self.jobs.setdefault(sha, dict(id=sha, kind="texture", src=str(path), sha=sha))
        return sha


def run_compressor(stage):
    """One node call per build; returns {sha: result}. Cached jobs are skipped inside node."""
    if not stage.jobs:
        return {}
    stage.cache.mkdir(parents=True, exist_ok=True)
    jobfile = stage.cache / "jobs.ndjson"
    jobfile.write_text("".join(json.dumps(job) + "\n" for job in stage.jobs.values()), encoding="utf-8")
    process = subprocess.run(
        ["node", str(COMPRESSOR), "--jobs", str(jobfile), "--out", str(stage.cache)],
        cwd=ROOT, stdout=subprocess.PIPE, text=True, encoding="utf-8",
    )
    results = {}
    for line in process.stdout.splitlines():
        if line.startswith("{"):
            result = json.loads(line)
            results[result["id"]] = result
    if process.returncode != 0 or len(results) != len(stage.jobs):
        missing = sorted(set(stage.jobs) - set(results))
        sys.exit(f"Compression failed ({len(missing)} job(s): {', '.join(missing[:5])}). See stderr above.")
    return results


def rounded(values):
    return [round(v, 5) for v in values]


def yawed(bounds, yaw):
    low, high = bounds
    if yaw:  # the only yaw we emit is PI: a half turn around Y
        return [-high[0], low[1], -high[2]], [-low[0], high[1], -low[2]]
    return list(low), list(high)


def entry_bounds(boxes):
    if not boxes:
        return None
    low = [min(box[0][axis] for box in boxes) for axis in range(3)]
    high = [max(box[1][axis] for box in boxes) for axis in range(3)]
    center = [(a + b) / 2 for a, b in zip(low, high)]
    radius = math.dist(low, high) / 2
    return dict(min=rounded(low), max=rounded(high), center=rounded(center), radius=round(radius, 5))


def toon_value(value):
    if value is None:
        return "null"
    text = str(value)
    return json.dumps(text, ensure_ascii=False) if re.search(r'[,:\n"]', text) or text != text.strip() else text


def toon(name, rows, fields):
    lines = [f"{name}[{len(rows)}]{{{','.join(fields)}}}:"]
    lines += ["  " + ",".join(toon_value(row.get(f)) for f in fields) for row in rows]
    return "\n".join(lines)


def write_report(report):
    parts = [
        f"built: {report['built']}",
        f"mode: {report['mode']}",
        "totals:",
        *(f"  {key}: {value}" for key, value in report["totals"].items()),
        "sources:",
        *(f"  {key}: {value}" for key, value in sorted(report["sources"].items())),
        f"fps_default: {report['fps_default']}",
        f"species_without_model[{len(report['species_without_model'])}]: "
        + ",".join(map(str, report["species_without_model"])),
        toon("unavailable", report["unavailable"], ["dex", "form", "gender", "palette", "reason"]),
        toon("static_models", report["static_models"], ["dex", "form", "gender", "palette"]),
        toon("raw_clips", report["raw_clips"], ["dex", "form", "gender", "palette", "name", "key"]),
        toon("zero_weight", report["zero_weight"], ["mesh", "vertices"]),
        toon("unmatched_bones", report["unmatched_bones"], ["mesh", "clip", "bones"]),
    ]
    write_atomic(REPORT, ("\n".join(parts) + "\n").encode())


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--audit", action="store_true", help="Resolve models without writing public assets")
    cli.add_argument("--dex", action="append", help="Build only these species (repeatable, comma lists: 25,6,130)")
    cli.add_argument("--out", type=Path, default=OUTPUT, help="Output root (default public/smartrotom/models/v2)")
    cli.add_argument("--dry-run", action="store_true",
                     help="Build without touching the output tree or the report; list the orphans a real run would prune")
    cli.add_argument("--max-mb", type=float, default=DEFAULT_MAX_MB, help="Fail above this total size (MB)")
    cli.add_argument("--no-compress", action="store_true",
                     help="Debug only: publish raw GLB/PNG, skip compression and the size gate")
    args = cli.parse_args()
    store = ROOT / "apps/api/var/pixelmon"
    if not (store / "active.json").is_file():
        cli.error("Start the API with the Pixelmon JAR first")
    digest = read_json(store / "active.json")["sha256"]
    if not re.fullmatch("[0-9a-f]{64}", digest):
        cli.error("Invalid Pixelmon build")
    source = store / digest / "source.jar"
    with source.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != digest:
            cli.error("Pixelmon JAR does not match the API build")
    with zipfile.ZipFile(source) as jar, TemporaryDirectory() as scratch:
        return build(args, cli, jar, Path(scratch))


def build(args, cli, jar, scratch):
    wanted = parse_dex(args.dex)
    out = args.out.resolve()
    cache = out.parent / ".cache"
    assets = Assets(jar, scratch, args.audit)
    modern = dict(records(jar))
    wingull = dict(records(PACKS / "datapack/data/pixelmon/species"))
    if not modern or not wingull:
        cli.error(f"Check the active Pixelmon JAR and Wingull overlay under {PACKS}")
    stage = Stage(cache)
    resolved = []          # (key, name, built parts) before compression results are known
    unavailable = []
    meshes = {}
    textures = {}
    sources = Counter()
    mesh_notes = {}        # mesh file name -> converter stats
    catalog = set()
    for key, (name, palette) in sorted((modern | wingull).items()):
        dex, form, gender, variant = key
        catalog.add(dex)
        if wanted and dex not in wanted:
            continue
        try:
            base_key = (dex, form, gender, "none")
            if key in wingull:
                if palette.get("modelLocator") or base_key in wingull:
                    legacy = palette if palette.get("modelLocator") else wingull[base_key][1]
                else:
                    legacy = None
                try:
                    parts = model_for(assets, palette, legacy)
                except ValueError:
                    if legacy or key not in modern:
                        raise
                    parts = model_for(assets, modern[key][1], None)
                    parts = [(mesh, clips, palette.get("texture") or texture, opacity)
                             for mesh, clips, texture, opacity in parts]
            else:
                parts = model_for(assets, palette, None)
            source = assets.source(parts[0][0])
            built = []
            for mesh, clips, texture, opacity in parts:
                suffix = mesh.suffix.lower()
                if suffix not in (".bmd", ".smd", ".glb"):
                    raise ValueError(f"Unsupported mesh format {suffix}")
                if any(clip.suffix.lower() not in (".bmd", ".smd") for _, clip in clips):
                    raise ValueError("Unsupported animation format")
                texture_path = resolve_texture(assets, texture, legacy=False)
                if not texture_path and suffix != ".glb":
                    raise ValueError("No texture")
                if args.audit:
                    continue
                mesh_key = mesh, clips
                if mesh_key not in meshes:
                    try:
                        if suffix == ".glb":
                            data = embedded_glb(mesh)
                            meshes[mesh_key] = dict(data=data, sha=None, source=mesh, converted=None)
                        else:
                            converted = convert(mesh, clips)
                            meshes[mesh_key] = dict(data=converted.glb, sha=None, source=None, converted=converted)
                            mesh_notes[mesh.name] = converted
                        record = meshes[mesh_key]
                        record["sha"] = stage.glb(record["data"], record["source"])
                        record["data"] = None
                    except (ValueError, OSError, IndexError, struct.error, KeyError,
                            ArithmeticError, RecursionError, StopIteration, lzma.LZMAError) as error:
                        meshes[mesh_key] = error
                record = meshes[mesh_key]
                if isinstance(record, Exception):
                    raise ValueError(f"{mesh.name}: {record}")
                texture_sha = None
                if texture_path:
                    if texture_path not in textures:
                        textures[texture_path] = stage.texture(texture_path)
                    texture_sha = textures[texture_path]
                built.append(dict(glb=record["sha"], tex=texture_sha, opacity=opacity,
                                  converted=record["converted"], mesh=mesh.name))
            if built:
                resolved.append((key, name, built))
            sources[source] += 1
        except (ValueError, OSError, IndexError, KeyError) as error:
            unavailable.append(dict(dex=dex, form=form, gender=gender, palette=variant, reason=str(error)))

    available = len(resolved) if not args.audit else sum(sources.values())
    base_report = dict(
        built=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        mode="audit" if args.audit else "dry-run" if args.dry_run else "build",
        sources=dict(sources), unavailable=unavailable,
        static_models=[], raw_clips=[], zero_weight=[], unmatched_bones=[], fps_default=0,
        species_without_model=[], totals=dict(glb_mb=0, tex_mb=0, files=0),
    )
    if args.audit:
        write_report(base_report)
        print(f"{available} available, {len(unavailable)} unavailable. Report: {REPORT}")
        if not available:
            cli.exit(1)
        return

    # --- compression -------------------------------------------------------------------
    if args.no_compress:
        results = {}
        for sha, job in stage.jobs.items():
            data = Path(job["src"]).read_bytes()
            ext = ".glb" if job["kind"] == "glb" else (".png" if data.startswith(b"\x89PNG") else ".jpg")
            results[sha] = dict(id=sha, file=job["src"], bytes=len(data), ext=ext, clips=None, bounds=None)
    else:
        results = run_compressor(stage)
        for sha, result in results.items():
            result["ext"] = ".glb" if stage.jobs[sha]["kind"] == "glb" else ".webp"
    published = {}  # raw sha -> (asset file name, compressed bytes)
    blobs = {}
    for sha, result in results.items():
        data = Path(result["file"]).read_bytes()
        name = sha24(data) + result["ext"]
        published[sha] = name
        blobs[name] = (Path(result["file"]), len(data), result["ext"])

    # --- entries and shards ------------------------------------------------------------
    by_dex = defaultdict(list)
    static_models, raw_clips, fps_default = [], [], 0
    for (dex, form, gender, variant), _name, built in resolved:
        parts, boxes, clip_names = [], [], {}
        for part in built:
            embedded = part["converted"] is None
            yaw = math.pi if embedded else 0
            parts.append(dict(glb=f"{URL}/assets/{published[part['glb']]}",
                              tex=f"{URL}/assets/{published[part['tex']]}" if part["tex"] else None,
                              opacity=part["opacity"], yaw=yaw))
            result = results[part["glb"]]
            if embedded:
                if result.get("bounds"):
                    boxes.append(yawed((result["bounds"]["min"], result["bounds"]["max"]), yaw))
                for clip in result.get("clips") or []:
                    # Embedded clips carry their own timing: no frame rate applies.
                    known = clip_names.setdefault(clip["name"], dict(
                        name=clip["name"], duration=clip["duration"], fps=None, fps_source="embedded"))
                    known["duration"] = max(known["duration"], clip["duration"])
            else:
                converted = part["converted"]
                boxes.append(yawed(converted.bounds, 0))
                durations = {c["name"]: c["duration"] for c in (result.get("clips") or [])}
                for clip in converted.clips:
                    duration = durations.get(clip["name"])
                    if duration is None:  # --no-compress: derive it from the frame count
                        duration = round(max(clip["frames"] - 1, 0) / clip["fps"], 6)
                    known = clip_names.setdefault(clip["name"], dict(
                        name=clip["name"], duration=duration, fps=clip["fps"], fps_source=clip["fps_source"]))
                    known["duration"] = max(known["duration"], duration)
        clips = []
        for item in normalise_clips(list(clip_names)):
            clip = dict(clip_names[item["name"]], key=item["key"])
            if item.get("raw"):
                clip["raw"] = True
                raw_clips.append(dict(dex=dex, form=form, gender=gender, palette=variant,
                                      name=item["name"], key=item["key"]))
            if clip["fps_source"] == FPS_SOURCE_DEFAULT:
                fps_default += 1
            clips.append(clip)
        if not clips:
            static_models.append(dict(dex=dex, form=form, gender=gender, palette=variant))
        by_dex[dex].append(dict(form=form, gender=gender, palette=variant, parts=parts,
                                bounds=entry_bounds(boxes), clips=clips))
    shards = {}
    for dex, entries in sorted(by_dex.items()):
        shard = json.dumps(dict(version=2, dex=dex, entries=entries), sort_keys=True,
                           separators=(",", ":"), ensure_ascii=False).encode()
        shards[dex] = (hashlib.sha256(shard).hexdigest()[:8], shard)

    # --- index (merged on partial builds), prune plan, size gate -----------------------
    index_path = out / "index.json"
    index_species = {}
    if wanted and index_path.is_file():
        try:
            index_species = dict(json.loads(index_path.read_text(encoding="utf-8")).get("species", {}))
        except (ValueError, OSError):
            index_species = {}
    for dex, (digest, _) in shards.items():
        index_species[str(dex)] = digest
    index = dict(version=2, built=base_report["built"], species=dict(sorted(index_species.items(), key=lambda kv: int(kv[0]))))

    used_assets = {Path(p["glb"]).name for entries in by_dex.values() for e in entries for p in e["parts"]}
    used_assets |= {Path(p["tex"]).name for entries in by_dex.values() for e in entries for p in e["parts"] if p["tex"]}
    glb_bytes = sum(blobs[n][1] for n in used_assets if n.endswith(".glb"))
    tex_bytes = sum(blobs[n][1] for n in used_assets if not n.endswith(".glb"))
    shard_bytes = sum(len(shard) for _, shard in shards.values())
    total_mb = (glb_bytes + tex_bytes + shard_bytes) / (1 << 20)

    orphans = []
    if not wanted:
        keep_assets = set(used_assets)
        keep_shards = {f"{dex}.{digest}.json" for dex, (digest, _) in shards.items()}
        for folder, keep in (("assets", keep_assets), ("species", keep_shards)):
            for file in sorted((out / folder).glob("*")) if (out / folder).is_dir() else []:
                if file.is_file() and file.name not in keep:
                    orphans.append(file)

    base_report.update(
        static_models=static_models, raw_clips=raw_clips, fps_default=fps_default,
        zero_weight=[dict(mesh=n, vertices=c.stats["zero_weight"]) for n, c in sorted(mesh_notes.items())
                     if c.stats["zero_weight"]],
        unmatched_bones=[dict(mesh=n, clip=clip, bones=" ".join(bones))
                         for n, c in sorted(mesh_notes.items()) for clip, bones in sorted(c.stats["unmatched_bones"].items())],
        species_without_model=sorted(catalog - set(by_dex) if not wanted else (wanted & catalog) - set(by_dex)),
        totals=dict(glb_mb=round(glb_bytes / (1 << 20), 2), tex_mb=round(tex_bytes / (1 << 20), 2),
                    files=len(used_assets) + len(shards)),
    )
    print(f"{len(resolved)} available, {len(unavailable)} unavailable; {len(by_dex)} species; "
          f"{len([n for n in used_assets if n.endswith('.glb')])} GLB; "
          f"total {total_mb:.1f} MB (glb {glb_bytes / (1 << 20):.1f}, tex {tex_bytes / (1 << 20):.1f}, "
          f"shards {shard_bytes / (1 << 20):.2f}); ceiling {args.max_mb:g} MB")
    if args.dry_run:
        print(f"dry run: nothing written to {out}; {len(orphans)} orphan file(s) would be pruned")
        for file in orphans:
            print(f"  orphan {file.relative_to(out).as_posix()}")
        if wanted:
            print("  (partial --dex build: prune is skipped)")
        return
    if not args.no_compress and total_mb > args.max_mb:
        write_report(base_report)
        sys.exit(f"Size gate failed: {total_mb:.1f} MB > {args.max_mb:g} MB. Nothing was published under {out}. "
                 f"Report: {REPORT}")

    # --- write: assets, shards, index LAST, then prune ---------------------------------
    for name in sorted(used_assets):
        target = out / "assets" / name
        if not target.is_file():
            write_atomic(target, blobs[name][0].read_bytes())
    for dex, (digest, shard) in shards.items():
        write_atomic(out / "species" / f"{dex}.{digest}.json", shard)
    write_atomic(index_path, json.dumps(index, separators=(",", ":")).encode())
    for file in orphans:
        file.unlink(missing_ok=True)
    write_report(base_report)
    print(f"index: {index_path} ({len(index['species'])} species); pruned {len(orphans)}; Report: {REPORT}")
    if not resolved:
        cli.exit(1)


if __name__ == "__main__":
    main()
