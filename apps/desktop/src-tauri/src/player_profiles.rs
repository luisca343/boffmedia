//! Player preferences for installed local Minecraft packs in the Dev app.
//! Only the compiled recipes supply paths, keys or values. The renderer submits IDs.
use crate::{
    datadir,
    install::{
        paths::{sanitize_slug, Layout},
        InstallManager,
    },
    settings,
};
use regex::Regex;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{
    collections::BTreeMap,
    fs,
    io::Write,
    path::{Path, PathBuf},
    sync::LazyLock,
};

type Map<T> = BTreeMap<String, T>;
type Files = Map<String>;
type Selection = Map<String>;
type Result<T> = std::result::Result<T, &'static str>;
const RUNTIME: &str = ".boff-runtime.json";
const CHANGED: &str = "changed";
const INVALID: &str = "invalid";
const IO: &str = "io";
const MAX: u64 = 4 * 1024 * 1024;

#[derive(Deserialize)]
struct Recipe {
    fields: Vec<(String, String)>,
    choices: Map<Vec<Value>>,
}
static RECIPES: LazyLock<Map<Recipe>> = LazyLock::new(|| {
    serde_json::from_str(include_str!("player_profiles.json")).expect("built-in profiles")
});
static PATTERNS: LazyLock<Map<Regex>> = LazyLock::new(|| {
    let mut patterns = Map::new();
    for spec in RECIPES.values() {
        for (path, key) in &spec.fields {
            let name = if path.ends_with(".toml") {
                key.rsplit('.').next().unwrap()
            } else {
                key
            };
            let k = regex::escape(name);
            let expression = if path.ends_with(".json") {
                let nested = if key.starts_with("DynL_") || key == "freecam_3P" {
                    r#"\s*\{\s*"value"\s*:"#
                } else {
                    ""
                };
                format!(r#""{k}"\s*:{nested}\s*(\[[^\]]*\]|"[^"\r\n]*"|true|false|-?[0-9.]+)"#)
            } else {
                format!(r#"(?m)^[ \t]*{k}[ \t]*[:=][ \t]*("[^"\r\n]*"|[^\s#]+)"#)
            };
            patterns.insert(
                format!("{path}/{key}"),
                Regex::new(&expression).expect("profile field"),
            );
        }
    }
    patterns
});

fn locate(text: &str, path: &str, key: &str) -> Option<std::ops::Range<usize>> {
    let rx = &PATTERNS[&format!("{path}/{key}")];
    let mut hits = rx.captures_iter(text).filter(|m| {
        // A bare key may occur inside a mod-specific section. Only accept it
        // when unique across the file. Qualified keys must match their section.
        if !path.ends_with(".toml") || !key.contains('.') {
            return true;
        }
        let section = key.rsplit_once('.').map(|x| x.0).unwrap_or("");
        let current = text[..m.get(0).unwrap().start()]
            .lines()
            .rev()
            .map(str::trim)
            .find(|l| l.starts_with('[') && l.ends_with(']'))
            .map(|l| &l[1..l.len() - 1])
            .unwrap_or("");
        section == current
    });
    let span = hits.next()?.get(1)?.range();
    hits.next().is_none().then_some(span)
}
fn binding(path: &str, key: &str) -> bool {
    path == "options.txt" && key.starts_with("key_")
}
fn values(files: &Files, spec: &Recipe) -> Option<Vec<Value>> {
    spec.fields
        .iter()
        .map(|(path, key)| {
            let text = files.get(path)?;
            let token = &text[locate(text, path, key)?];
            if binding(path, key) {
                Some(Value::from(token))
            } else {
                serde_json::from_str(token).ok()
            }
        })
        .collect()
}
fn matches(a: &[Value], b: &[Value]) -> bool {
    a.len() == b.len()
        && a.iter().zip(b).all(|(x, y)| {
            x == y
                || x.as_f64()
                    .zip(y.as_f64())
                    .is_some_and(|(x, y)| (x - y).abs() < 1e-10)
        })
}
#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct View {
    revision: String,
    current: Selection,
    tuning: Map<Knob>,
    options: Map<Vec<String>>,
    undo: Option<Selection>,
    recommendation: Option<Shared>,
}
fn revision(version: &str, files: &Files) -> String {
    let mut sum = Sha256::new();
    sum.update(version);
    for (p, s) in files {
        sum.update(p);
        sum.update([0]);
        sum.update(s);
        sum.update([0]);
    }
    format!("{:x}", sum.finalize())
}
fn inspect(version: &str, files: &Files, mc: &str) -> View {
    let mut current = Selection::new();
    let mut options = Map::new();
    let runtime: Value = files
        .get(RUNTIME)
        .and_then(|s| serde_json::from_str(s).ok())
        .unwrap_or_default();
    for (id, spec) in RECIPES.iter() {
        let Some(now) = values(files, spec) else {
            continue;
        };
        let found = spec
            .choices
            .iter()
            .find(|(_, choice)| matches(choice, &now))
            .or_else(|| {
                // A custom slider need not discard the rest of the preset on re-export.
                // Keep a base only when all deviations can travel as bounded controls.
                let mut candidates = spec
                    .choices
                    .iter()
                    .filter_map(|(name, choice)| {
                        let mut changed = 0;
                        for (i, (v, base)) in now.iter().zip(choice).enumerate() {
                            if v == base {
                                continue;
                            }
                            let field = FIELDS.iter().find(|f| {
                                (f.1 == id || (id == "video" && f.1 == "rendimiento"))
                                    && f.2 == spec.fields[i].1
                            })?;
                            field.encode(v)?;
                            changed += 1;
                        }
                        Some((changed, (name, choice)))
                    })
                    .collect::<Vec<_>>();
                candidates.sort_by_key(|x| x.0);
                candidates.first().map(|x| x.1)
            });
        if id == "memoria" && runtime["memory"]["mode"] != "fixed" {
            continue;
        }
        if id == "java"
            && (runtime["jvm"]["mode"] != "custom"
                || runtime["java"]["mode"] != "inherit"
                || found.is_none()
                || mc != "1.21.1")
        {
            continue;
        }
        // Keybinds like X for dodge are only appropriate with Teras' context routing.
        if id == "controles" && !files.contains_key("config/teras/camera-client.json") {
            continue;
        }
        current.insert(id.clone(), found.map_or("custom", |(n, _)| n).to_string());
        options.insert(id.clone(), spec.choices.keys().cloned().collect());
    }
    // Never own the same field twice. Vanilla packs get just the four video options.
    if options.contains_key("rendimiento") {
        current.remove("video");
        options.remove("video");
    }
    View {
        revision: revision(version, files),
        current,
        tuning: knobs(files, &options),
        options,
        undo: None,
        recommendation: None,
    }
}
// IDs and bounds are native. Neither a profile nor the webview supplies a file,
// field, index, TOML fragment or command. Presets and fine controls share fields.
#[derive(Debug, Serialize)]
struct Knob {
    group: String,
    min: u32,
    max: u32,
    step: u32,
    labels: &'static [&'static str],
    now: String,
    presets: Selection,
}
struct Field(
    &'static str,
    &'static str,
    &'static str,
    u32,
    u32,
    u32,
    &'static [&'static str],
);
const FIELDS: &[Field] = &[
    Field("t-fps", "rendimiento", "maxFps", 30, 250, 10, &[]),
    Field("t-render", "rendimiento", "renderDistance", 3, 32, 1, &[]),
    Field(
        "t-simulation",
        "rendimiento",
        "simulationDistance",
        5,
        32,
        1,
        &[],
    ),
    Field(
        "t-workers",
        "rendimiento",
        "common.multiThreading.numberOfThreads",
        1,
        16,
        1,
        &[],
    ),
    Field(
        "t-range",
        "rendimiento",
        "client.advanced.graphics.quality.lodChunkRenderDistanceRadius",
        32,
        256,
        16,
        &[],
    ),
    Field(
        "t-vertical",
        "rendimiento",
        "client.advanced.graphics.quality.verticalQuality",
        0,
        2,
        1,
        &["LOW", "MEDIUM", "HIGH"],
    ),
    Field(
        "t-horizontal",
        "rendimiento",
        "client.advanced.graphics.quality.horizontalQuality",
        0,
        2,
        1,
        &["LOW", "MEDIUM", "HIGH"],
    ),
    Field(
        "t-particles",
        "ambiente",
        "particleAmount",
        100,
        2000,
        100,
        &[],
    ),
    Field("t-burst", "ambiente", "particles-per-burst", 1, 40, 1, &[]),
    Field("t-lights", "ambiente", "DynL_MaxLights", 4, 64, 4, &[]),
    Field(
        "t-rays",
        "sonido",
        "environment_evaluation_ray_count",
        8,
        64,
        4,
        &[],
    ),
    Field(
        "t-bounces",
        "sonido",
        "environment_evaluation_ray_bounces",
        1,
        6,
        1,
        &[],
    ),
];
impl Field {
    fn number(&self, v: &str) -> Option<u32> {
        let n = v.parse::<u32>().ok()?;
        ((self.3..=self.4).contains(&n)
            && (n - self.3).is_multiple_of(self.5)
            && n.to_string() == v)
            .then_some(n)
    }
    fn encode(&self, value: &Value) -> Option<String> {
        if self.6.is_empty() {
            self.number(&value.to_string()).map(|n| n.to_string())
        } else {
            self.6
                .iter()
                .position(|v| value == *v)
                .map(|i| i.to_string())
        }
    }
    fn decode(&self, v: &str) -> Option<Value> {
        let n = self.number(v)?;
        if self.6.is_empty() {
            Some(n.into())
        } else {
            Some((*self.6.get(n as usize)?).into())
        }
    }
    fn index(&self, group: &str) -> Option<usize> {
        RECIPES
            .get(group)?
            .fields
            .iter()
            .position(|(_, k)| k == self.2)
    }
}
fn knobs(files: &Files, options: &Map<Vec<String>>) -> Map<Knob> {
    let mut tuning = Map::new();
    for field in FIELDS {
        let group = if field.1 == "rendimiento" && options.contains_key("video") {
            "video"
        } else {
            field.1
        };
        if !options.contains_key(group) {
            continue;
        }
        let Some(idx) = field.index(group) else {
            continue;
        };
        let spec = &RECIPES[group];
        let (p, k) = &spec.fields[idx];
        let Some(value) = locate(&files[p], p, k)
            .and_then(|span| serde_json::from_str::<Value>(&files[p][span]).ok())
        else {
            continue;
        };
        let presets = spec
            .choices
            .iter()
            .filter_map(|(id, values)| Some((id.clone(), field.encode(&values[idx])?)))
            .collect();
        tuning.insert(
            field.0.to_owned(),
            Knob {
                group: group.to_owned(),
                min: field.3,
                max: field.4,
                step: field.5,
                labels: field.6,
                now: field.encode(&value).unwrap_or_else(|| "custom".into()),
                presets,
            },
        );
    }
    tuning
}
fn detailed(view: &View) -> Selection {
    let mut now = view.current.clone();
    now.extend(
        view.tuning
            .iter()
            .map(|(key, d)| (key.clone(), d.now.clone())),
    );
    now
}
fn tune(out: &mut Files, view: &View, id: &str, name: &str) -> Result<()> {
    let knob = view.tuning.get(id).ok_or(INVALID)?;
    let field = FIELDS.iter().find(|f| f.0 == id).ok_or(INVALID)?;
    let index = field.index(&knob.group).ok_or(INVALID)?;
    let (path, key) = &RECIPES[&knob.group].fields[index];
    let text = out.get_mut(path).ok_or(INVALID)?;
    let span = locate(text, path, key).ok_or(INVALID)?;
    text.replace_range(span, &field.decode(name).ok_or(INVALID)?.to_string());
    Ok(())
}
fn format_version(choices: &Selection) -> u8 {
    if choices.keys().any(|k| k.starts_with("t-")) {
        2
    } else {
        1
    }
}

fn transform(files: &Files, view: &View, changes: &Selection) -> Result<Files> {
    let mut out = files.clone();
    for (id, name) in changes.iter().filter(|(k, _)| !k.starts_with("t-")) {
        if !view.options.get(id).is_some_and(|v| v.contains(name)) {
            return Err(INVALID);
        }
        let spec = &RECIPES[id];
        for ((path, key), value) in spec.fields.iter().zip(&spec.choices[name]) {
            let text = out.get_mut(path).ok_or(INVALID)?;
            let span = locate(text, path, key).ok_or(INVALID)?;
            let token = if binding(path, key) {
                value.as_str().ok_or(INVALID)?.to_string()
            } else {
                value.to_string()
            };
            text.replace_range(span, &token);
        }
        if !matches(&values(&out, spec).ok_or(INVALID)?, &spec.choices[name]) {
            return Err(INVALID);
        }
    }
    for (id, name) in changes.iter().filter(|(k, _)| k.starts_with("t-")) {
        tune(&mut out, view, id, name)?;
    }
    for (p, text) in &out {
        if files.get(p) == Some(text) {
            continue;
        }
        if p.ends_with(".json") {
            let stripped = text
                .lines()
                .filter(|l| !l.trim_start().starts_with("//"))
                .collect::<Vec<_>>()
                .join("\n");
            serde_json::from_str::<Value>(&stripped).map_err(|_| INVALID)?;
        } else if p.ends_with(".toml") {
            text.parse::<toml::Table>().map_err(|_| INVALID)?;
        }
    }
    Ok(out)
}

pub(crate) fn allowed(slug: &str) -> bool {
    slug.strip_prefix("local-")
        .is_some_and(|rest| !rest.is_empty() && sanitize_slug(rest) == rest)
}
// Reject symlinks, junctions and redirects outside the canonical Dev tree.
pub(crate) fn checked(root: &Path, rel: &str) -> Result<PathBuf> {
    let mut p = root.to_owned();
    for part in rel.split('/') {
        if part.is_empty() || part == "." || part == ".." || part.contains(['\\', ':']) {
            return Err(INVALID);
        }
        p.push(part);
        match p.symlink_metadata() {
            Ok(meta) if meta.is_symlink() || p.canonicalize().map_err(|_| IO)? != p => {
                return Err(INVALID)
            }
            Err(e) if e.kind() != std::io::ErrorKind::NotFound => return Err(IO),
            _ => {}
        }
    }
    Ok(p)
}
fn load(root: &Path) -> Result<Files> {
    let mut files = Files::new();
    for spec in RECIPES.values() {
        for (name, _) in &spec.fields {
            if files.contains_key(name) {
                continue;
            }
            let p = checked(root, name)?;
            if p.is_file() && p.metadata().map_err(|_| IO)?.len() <= MAX {
                if let Ok(text) = fs::read_to_string(p) {
                    files.insert(name.clone(), text);
                }
            }
        }
    }
    Ok(files)
}
pub(crate) fn replace(p: &Path, bytes: &[u8]) -> Result<()> {
    let temp = p.with_file_name(format!(".profile-{}.tmp", uuid::Uuid::new_v4()));
    let mut file = fs::File::create_new(&temp).map_err(|_| IO)?;
    let result = file.write_all(bytes).and_then(|_| file.sync_all());
    drop(file);
    if result.and_then(|_| fs::rename(&temp, p)).is_err() {
        let _ = fs::remove_file(temp);
        return Err(IO);
    }
    Ok(())
}

#[derive(Deserialize, Serialize)]
struct Undo {
    applied: Selection,
    before: Files,
    after: String,
}
impl Undo {
    fn restore(&self, version: &str, files: &Files, mc: &str) -> Option<Files> {
        if self.after != revision(version, files)
            || self.before.keys().any(|k| !files.contains_key(k))
        {
            return None;
        }
        let mut previous = files.clone();
        previous.extend(self.before.clone());
        // Accept a backup only if replaying the built-in choices exactly recreates the current files.
        let original = inspect(version, &previous, mc);
        if transform(&previous, &original, &self.applied).ok()? != *files {
            return None;
        }
        Some(previous)
    }
}
fn commit(
    root: &Path,
    before: &Files,
    after: &Files,
    finish: impl FnOnce() -> Result<()>,
) -> Result<()> {
    let mut done = Vec::new();
    let result = (|| {
        for (path, next) in after {
            if before.get(path) == Some(next) {
                continue;
            }
            let dest = checked(root, path)?;
            if fs::read_to_string(&dest).map_err(|_| IO)? != before[path] {
                return Err(CHANGED);
            }
            replace(&dest, next.as_bytes())?;
            done.push(path);
        }
        if load(root)? != *after {
            return Err(CHANGED);
        }
        finish()
    })();
    if result.is_err() {
        let mut failed = false;
        for path in done.into_iter().rev() {
            let restored = checked(root, path).and_then(|dest| {
                if fs::read_to_string(&dest).map_err(|_| IO)? != after[path] {
                    return Err(CHANGED);
                }
                replace(&dest, before[path].as_bytes())
            });
            failed |= restored.is_err();
        }
        if failed {
            return Err("recovery");
        }
    }
    result
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", deny_unknown_fields)]
pub enum Action {
    Read,
    Apply {
        revision: String,
        choices: Selection,
    },
    Undo {
        revision: String,
    },
    Recommend {
        revision: String,
        choices: Selection,
    },
}

#[cfg(test)]
fn execute(dev: &Path, slug: &str, action: Action) -> Result<View> {
    execute_at(dev, dev, slug, action)
}
fn execute_at(dev: &Path, data: &Path, slug: &str, action: Action) -> Result<View> {
    if !allowed(slug) {
        return Err(INVALID);
    }
    let mut root = checked(data, &format!("instances/mis-packs/{}", &slug[6..]))?;
    if !root.exists() {
        root = checked(data, &format!("instances/{slug}"))?;
    }
    let marker: Value = serde_json::from_str(
        &fs::read_to_string(checked(&root, ".boff-install.json")?).map_err(|_| IO)?,
    )
    .map_err(|_| INVALID)?;
    if marker["packId"] != format!("local:{slug}") {
        return Err(INVALID);
    }
    let version = marker["versionId"].as_str().ok_or(INVALID)?;
    let mc = marker["minecraft"]
        .as_str()
        .filter(|s| !s.is_empty())
        .ok_or(INVALID)?;
    let files = load(&root)?;
    let mut view = inspect(version, &files, mc);
    let pack = checked(dev, &format!("local-packs/{slug}"))?;
    let suggestion = checked(&pack, PROFILE)?;
    let recommended = read_shared(&suggestion);
    view.recommendation = recommended.clone();
    let backup = checked(data, &format!("backups/player-profiles/{slug}.json"))?;
    let previous = || {
        fs::read(&backup)
            .ok()
            .and_then(|b| serde_json::from_slice::<Undo>(&b).ok())
            .and_then(|u| u.restore(version, &files, mc))
    };
    match action {
        Action::Recommend {
            revision: expected,
            choices,
        } => {
            if view.revision != expected {
                return Err(CHANGED);
            }
            if choices.is_empty() {
                if suggestion.is_file() {
                    fs::remove_file(suggestion).map_err(|_| IO)?;
                }
                view.recommendation = None;
            } else {
                let profile = Shared {
                    version: format_version(&choices),
                    choices,
                };
                if !profile.valid() || transform(&files, &view, &profile.choices).is_err() {
                    return Err(INVALID);
                }
                replace(
                    &suggestion,
                    &serde_json::to_vec_pretty(&profile).map_err(|_| INVALID)?,
                )?;
                view.recommendation = Some(profile);
            }
            view.undo = previous().map(|f| detailed(&inspect(version, &f, mc)));
            Ok(view)
        }
        Action::Read => {
            view.undo = previous().map(|f| detailed(&inspect(version, &f, mc)));
            Ok(view)
        }
        Action::Apply {
            revision: expected,
            choices,
        } => {
            if view.revision != expected {
                return Err(CHANGED);
            }
            let after = transform(&files, &view, &choices)?;
            if files == after {
                return Err(INVALID);
            }
            let mut next = inspect(version, &after, mc);
            let undo = Undo {
                applied: choices,
                before: files
                    .iter()
                    .filter(|(k, v)| after.get(*k) != Some(*v))
                    .map(|(k, v)| (k.clone(), v.clone()))
                    .collect(),
                after: next.revision.clone(),
            };
            let bytes = serde_json::to_vec(&undo).map_err(|_| IO)?;
            fs::create_dir_all(backup.parent().ok_or(IO)?).map_err(|_| IO)?;
            commit(&root, &files, &after, || replace(&backup, &bytes))?;
            next.recommendation = recommended;
            next.undo = Some(detailed(&view));
            Ok(next)
        }
        Action::Undo { revision: expected } => {
            if view.revision != expected {
                return Err(CHANGED);
            }
            let restored = previous().ok_or(CHANGED)?;
            commit(&root, &files, &restored, || {
                fs::remove_file(backup).map_err(|_| IO)
            })?;
            let mut next = inspect(version, &restored, mc);
            next.recommendation = recommended;
            Ok(next)
        }
    }
}
// The local catalog stays in Dev. An explicit game directory can own instances,
// but must never redirect profile writes into the adjacent live data tree.
pub(crate) fn profile_root(dev: &Path, game: &Path) -> Result<PathBuf> {
    if !game.is_absolute() {
        return Err(INVALID);
    }
    let actual = game.canonicalize().map_err(|_| IO)?;
    if actual == dev {
        return Ok(actual);
    }
    if game.ancestors().any(|p| {
        p.symlink_metadata().map_or(true, |m| {
            #[cfg(windows)]
            {
                use std::os::windows::fs::MetadataExt;
                m.file_attributes() & 0x400 != 0
            }
            #[cfg(not(windows))]
            {
                m.is_symlink()
            }
        })
    }) {
        return Err(INVALID);
    }
    let real = dev.parent().ok_or(IO)?.join("Boffmedia");
    let actual_folded = PathBuf::from(actual.to_string_lossy().to_lowercase());
    if actual_folded.starts_with(real.to_string_lossy().to_lowercase()) {
        return Err(INVALID);
    }
    Ok(actual)
}
#[tauri::command]
pub async fn player_profiles(
    slug: String,
    action: Action,
    app: tauri::AppHandle,
    manager: tauri::State<'_, InstallManager>,
) -> Result<View> {
    if app.config().identifier != "es.boffmedia.app.dev" || !allowed(&slug) {
        return Err(INVALID);
    }
    let dev = datadir::data_root(&app).map_err(|_| IO)?;
    let layout = Layout::new(&app, settings::load(&app).game_dir()).map_err(|_| IO)?;
    if dev.symlink_metadata().map_err(|_| IO)?.is_symlink() {
        return Err(INVALID);
    }
    let parent = dev.parent().ok_or(IO)?.canonicalize().map_err(|_| IO)?;
    let root = checked(&parent, "Boffmedia Dev")?;
    let data = profile_root(&root, layout.root())?;
    let _lease = manager.reserve(&slug).await.map_err(|_| "busy")?;
    if manager.is_pack_running(&format!("local:{slug}")).await {
        return Err("busy");
    }
    tauri::async_runtime::spawn_blocking(move || {
        let _held = _lease;
        execute_at(&root, &data, &slug, action)
    })
    .await
    .map_err(|_| IO)?
}

const PROFILE: &str = "player-profile.json";
const ENTRY: &str = "boffmedia/player-profile.json";
#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(deny_unknown_fields)]
struct Shared {
    version: u8,
    choices: Selection,
}
impl Shared {
    fn valid(&self) -> bool {
        self.version == format_version(&self.choices)
            && !(self.choices.contains_key("video") && self.choices.contains_key("rendimiento"))
            && !self.choices.is_empty()
            && self.choices.iter().all(|(key, value)| {
                if key.starts_with("t-") {
                    return FIELDS
                        .iter()
                        .any(|f| f.0 == key && f.number(value).is_some());
                }
                !matches!(key.as_str(), "memoria" | "java")
                    && RECIPES
                        .get(key)
                        .is_some_and(|r| r.choices.contains_key(value))
            })
    }
}
fn read_shared(path: &Path) -> Option<Shared> {
    if path.symlink_metadata().ok()?.is_symlink() || path.metadata().ok()?.len() > 16384 {
        return None;
    }
    serde_json::from_slice::<Shared>(&fs::read(path).ok()?)
        .ok()
        .filter(Shared::valid)
}
use crate::{
    install::{
        files::{local_blob_path, put_local_blob},
        InstallFailure,
    },
    pack::{PackManifest, PackManifestVersionInitialFilesItemSource as Source},
};
use std::io::{Read, Seek};
fn archive_error(_: impl std::fmt::Display) -> InstallFailure {
    InstallFailure::message("No se pudo verificar el perfil del pack.".to_string())
}
fn seed_path(p: &str) -> bool {
    matches!(
        p,
        "config/voicechat/voicechat-client.properties"
            | "config/entityculling.json"
            | "config/watut-client.toml"
    ) || (p != RUNTIME
        && RECIPES
            .values()
            .any(|r| r.fields.iter().any(|(path, _)| path == p)))
}
// The manifest already lists the first-install defaults. Include their original
// content-addressed blobs, never a copy of the player's live config or options.
pub(crate) fn export<W: Write + Seek>(
    zip: &mut zip::ZipWriter<W>,
    dir: &Path,
    layout: &Layout,
    manifest: &PackManifest,
) -> std::result::Result<(), InstallFailure> {
    let options = zip::write::SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Deflated);
    if let Some(profile) = read_shared(&dir.join(PROFILE)) {
        zip.start_file(ENTRY, options).map_err(archive_error)?;
        serde_json::to_writer(&mut *zip, &profile).map_err(archive_error)?;
    }
    let mut included = std::collections::HashSet::new();
    for seed in &manifest.version.initial_files {
        let Source::Override { blob_sha512 } = &seed.source else {
            continue;
        };
        if !seed_path(seed.path.as_str()) {
            continue;
        }
        let hash = blob_sha512.as_str().to_lowercase();
        if !included.insert(hash.clone()) {
            continue;
        }
        let blob = local_blob_path(layout, &hash);
        if !blob.is_file() {
            continue;
        }
        let data = fs::read(blob).map_err(archive_error)?;
        write_seed(zip, &hash, &data)?;
    }
    Ok(())
}
fn write_seed<W: Write + Seek>(
    zip: &mut zip::ZipWriter<W>,
    hash: &str,
    data: &[u8],
) -> std::result::Result<(), InstallFailure> {
    if data.len() as u64 > MAX || format!("{:x}", sha2::Sha512::digest(data)) != hash {
        return Err(archive_error(hash));
    }
    let name = format!("boffmedia/initial/{hash}");
    // Identical defaults are deduplicated by hash before writing.
    zip.start_file(
        name,
        zip::write::SimpleFileOptions::default()
            .compression_method(zip::CompressionMethod::Deflated),
    )
    .map_err(archive_error)?;
    zip.write_all(data).map_err(archive_error)
}
fn import_shared<R: Read + Seek>(zip: &mut zip::ZipArchive<R>) -> Option<Shared> {
    let mut buf = Vec::new();
    zip.by_name(ENTRY)
        .ok()?
        .take(16385)
        .read_to_end(&mut buf)
        .ok()?;
    if buf.len() > 16384 {
        return None;
    }
    serde_json::from_slice::<Shared>(&buf)
        .ok()
        .filter(Shared::valid)
}
pub(crate) fn import<R: Read + Seek>(
    zip: &mut zip::ZipArchive<R>,
    dir: &Path,
    layout: &Layout,
    manifest: &PackManifest,
) -> std::result::Result<(), InstallFailure> {
    for seed in &manifest.version.initial_files {
        let Source::Override { blob_sha512 } = &seed.source else {
            continue;
        };
        if !seed_path(seed.path.as_str()) {
            continue;
        }
        let hash = blob_sha512.as_str().to_lowercase();
        let Ok(entry) = zip.by_name(&format!("boffmedia/initial/{hash}")) else {
            continue;
        };
        let mut data = Vec::new();
        entry
            .take(MAX + 1)
            .read_to_end(&mut data)
            .map_err(archive_error)?;
        if data.len() as u64 > MAX || format!("{:x}", sha2::Sha512::digest(&data)) != hash {
            return Err(archive_error(hash));
        }
        put_local_blob(layout, &data)?;
    }
    if let Some(shared) = import_shared(zip) {
        fs::create_dir_all(dir).map_err(archive_error)?;
        replace(
            &dir.join(PROFILE),
            &serde_json::to_vec(&shared).map_err(archive_error)?,
        )
        .map_err(archive_error)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;
    struct Scratch(PathBuf);
    impl Scratch {
        fn new() -> Self {
            let path = std::env::temp_dir().join(format!("boff-profile-{}", uuid::Uuid::new_v4()));
            fs::create_dir(&path).unwrap();
            Self(path.canonicalize().unwrap())
        }
    }
    impl Drop for Scratch {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }
    #[test]
    fn compatible_categories_and_safe_choices() {
        assert!(!allowed("official") && !allowed("local-../evil") && !allowed("local-"));
        assert!(allowed("local-other-pack"));
        let files=Files::from([("options.txt".into(),"renderDistance:10\r\nsimulationDistance:8\r\nenableVsync:false\r\nmaxFps:90\r\nfov:0.73\r\n".into())]);
        let toml = "config/subtle_effects/environment.toml";
        assert!(locate("[biomes]\npollenDensity=2\n", toml, "pollenDensity").is_some());
        assert!(locate(
            "[biomes]\npollenDensity=2\n[other]\npollenDensity=1\n",
            toml,
            "pollenDensity"
        )
        .is_none());
        let view = inspect("x", &files, "1.21.1");
        assert_eq!(view.current.len(), 1);
        assert_eq!(view.current["video"], "equilibrado");
        assert!(transform(
            &files,
            &view,
            &Selection::from([("video".into(), "bad".into())])
        )
        .is_err());
        assert!(transform(
            &files,
            &view,
            &Selection::from([("camara".into(), "natural".into())])
        )
        .is_err());
        assert!(
            serde_json::from_str::<Shared>(r#"{"version":1,"choices":{"java":"zgc"}}"#)
                .is_ok_and(|s| !s.valid())
        );
        assert!(serde_json::from_str::<Shared>(
            r#"{"version":1,"choices":{"video":"120"},"path":"options.txt"}"#
        )
        .is_err());
    }
    #[test]
    fn apply_undo_and_concurrent_edit() {
        let base = Scratch::new();
        let root = base.0.join("instances/mis-packs/demo");
        fs::create_dir_all(&root).unwrap();
        fs::write(
            root.join(".boff-install.json"),
            r#"{"packId":"local:local-demo","minecraft":"1.21.1","versionId":"v1"}"#,
        )
        .unwrap();
        let path = root.join("options.txt");
        let text =
            "renderDistance:10\nsimulationDistance:8\nenableVsync:false\nmaxFps:90\nfov:0.73\n";
        fs::write(&path, text).unwrap();
        let run = |action| execute(&base.0, "local-demo", action);
        let view = run(Action::Read).unwrap();
        let apply = || Action::Apply {
            revision: view.revision.clone(),
            choices: Selection::from([("video".into(), "120".into())]),
        };
        let saved = run(apply()).unwrap();
        assert_eq!(
            fs::read_to_string(&path).unwrap(),
            text.replace("90", "120")
        );
        assert_eq!(run(apply()).unwrap_err(), CHANGED);
        let undo = || Action::Undo {
            revision: saved.revision.clone(),
        };
        run(undo()).unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), text);
        run(apply()).unwrap();
        fs::write(&path, text.replace("90", "86")).unwrap();
        assert_eq!(run(undo()).unwrap_err(), CHANGED);
        let old = load(&root).unwrap();
        let new = Files::from([("options.txt".into(), text.into())]);
        assert!(commit(&root, &old, &new, || Err(IO)).is_err());
        assert_eq!(load(&root).unwrap(), old);
    }
    #[test]
    fn custom_game_root() {
        let tmp = Scratch::new();
        let dev = tmp.0.join("Boffmedia Dev");
        let game = tmp.0.join("My games");
        let live = tmp.0.join("Boffmedia");
        for p in [&dev, &game, &live] {
            fs::create_dir_all(p).unwrap();
        }
        let dev = dev.canonicalize().unwrap();
        assert!(profile_root(&dev, &live).is_err());
        let game = profile_root(&dev, &game).unwrap();
        let root = game.join("instances/mis-packs/demo");
        fs::create_dir_all(&root).unwrap();
        fs::write(
            root.join(".boff-install.json"),
            r#"{"packId":"local:local-demo","minecraft":"1.21.1","versionId":"v1"}"#,
        )
        .unwrap();
        fs::write(
            root.join("options.txt"),
            "renderDistance:10\nsimulationDistance:8\nenableVsync:false\nmaxFps:90\n",
        )
        .unwrap();
        let run = |a| execute_at(&dev, &game, "local-demo", a);
        let view = run(Action::Read).unwrap();
        let next = run(Action::Apply {
            revision: view.revision,
            choices: Selection::from([("t-fps".into(), "80".into())]),
        })
        .unwrap();
        assert!(game
            .join("backups/player-profiles/local-demo.json")
            .is_file());
        assert_eq!(next.tuning["t-fps"].now, "80");
        assert_ne!(next.current["video"], "custom");
        run(Action::Undo {
            revision: next.revision,
        })
        .unwrap();
        assert!(!dev.join("instances").exists());
    }
    #[test]
    fn tuning_roundtrip() {
        let original = Files::from([(
            "options.txt".into(),
            "renderDistance:10\nsimulationDistance:8\nenableVsync:false\nmaxFps:90\nfov:0.73\n"
                .into(),
        )]);
        let view = inspect("x", &original, "1.21.1");
        let choices = Selection::from([
            ("video".into(), "120".into()),
            ("t-fps".into(), "80".into()),
        ]);
        let next = transform(&original, &view, &choices).unwrap();
        assert_eq!(
            next["options.txt"],
            original["options.txt"].replace("90", "80")
        );
        assert!(Shared {
            version: 2,
            choices: choices.clone()
        }
        .valid());
        let undo = Undo {
            applied: choices,
            before: original.clone(),
            after: revision("x", &next),
        };
        assert_eq!(undo.restore("x", &next, "1.21.1").unwrap(), original);
        for (k, v) in [
            ("t-fps", "29"),
            ("t-range", "128"),
            ("t-fps", "80\\n"),
            ("t-random", "1"),
        ] {
            assert!(transform(&original, &view, &Selection::from([(k.into(), v.into())])).is_err());
        }
    }
    #[test]
    fn shared_profile_roundtrip() {
        let profile = Shared {
            version: 1,
            choices: Selection::from([("video".into(), "120".into())]),
        };
        let mut zip = zip::ZipWriter::new(Cursor::new(Vec::new()));
        zip.start_file(ENTRY, zip::write::SimpleFileOptions::default())
            .unwrap();
        serde_json::to_writer(&mut zip, &profile).unwrap();
        let mut zip = zip::ZipArchive::new(zip.finish().unwrap()).unwrap();
        assert_eq!(import_shared(&mut zip).unwrap().choices, profile.choices);
    }
    #[test]
    #[ignore = "explicit read-only Dev fixture, temporary destination"]
    fn installed_dev() {
        let dev = PathBuf::from(std::env::var_os("APPDATA").unwrap())
            .join("Boffmedia Dev")
            .canonicalize()
            .unwrap();
        let slug = "local-pixelmon-wingull-2";
        let live = execute(&dev, slug, Action::Read).unwrap();
        assert_eq!(live.current.len(), 13, "{:?}", live.current);
        // The author may play with any camera. The distribution has its own default.
        assert!(live.options["camara"].contains(&live.current["camara"]));
        assert_eq!(
            live.recommendation.as_ref().unwrap().choices["camara"],
            "natural"
        );
        assert_eq!(live.options.values().map(Vec::len).sum::<usize>(), 57);
        let source = load(&dev.join("instances/mis-packs/pixelmon-wingull-2")).unwrap();
        assert_eq!(live.tuning.len(), 12);
        for (id, control) in &live.tuning {
            for n in [control.min, control.max] {
                let changed = transform(
                    &source,
                    &live,
                    &Selection::from([(id.clone(), n.to_string())]),
                )
                .unwrap();
                assert_eq!(
                    inspect("test", &changed, "1.21.1").tuning[id].now,
                    n.to_string()
                );
            }
        }
        for (c, names) in &live.options {
            for n in names {
                let changed = transform(&source, &live, &Selection::from([(c.clone(), n.clone())]))
                    .unwrap_or_else(|e| panic!("{c} {n} {e}"));
                let view = inspect("t", &changed, "1.21.1");
                assert_eq!(&view.current[c], n);
                for (other, val) in &live.current {
                    if other != c {
                        assert_eq!(view.current[other], *val)
                    }
                }
            }
        }
        let scratch = Scratch::new();
        let dir = dev.join("local-packs").join(slug);
        let pack =
            crate::pack::parse_manifest(&fs::read_to_string(dir.join("manifest.json")).unwrap())
                .unwrap();
        let mut zip = zip::ZipWriter::new(Cursor::new(Vec::new()));
        let mut share = live.current;
        share.remove("java");
        share.remove("memoria");
        share.retain(|_, v| v != "custom");
        share.insert("t-fps".into(), "80".into());
        let from = scratch.0.join("from");
        fs::create_dir(&from).unwrap();
        fs::write(
            from.join(PROFILE),
            serde_json::to_vec(&Shared {
                version: 2,
                choices: share.clone(),
            })
            .unwrap(),
        )
        .unwrap();
        export(&mut zip, &from, &Layout::for_tests(dev), &pack).unwrap();
        let mut zip = zip::ZipArchive::new(zip.finish().unwrap()).unwrap();
        let to = scratch.0.join("to");
        let layout = Layout::for_tests(scratch.0.clone());
        import(&mut zip, &to, &layout, &pack).unwrap();
        assert_eq!(read_shared(&to.join(PROFILE)).unwrap().choices, share);
        assert_eq!(pack.version.initial_files.len(), 22);
        for f in &pack.version.initial_files {
            assert!(local_blob_path(&layout, f.sha512.as_str()).is_file());
        }
    }
}
