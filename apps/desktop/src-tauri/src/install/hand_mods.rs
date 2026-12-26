//! Mods the player changed by hand in the `mods/` folder of an own pack.
//!
//! The launcher installs what the pack's manifest says, not what the folder
//! holds. Copy a newer jar in and delete the old one, and the next launch puts
//! the old one back beside the new one, while a publish uploads the old one.
//! Nothing here changes that by itself: the scan reports the differences, and
//! `local_pack_adopt_mod` applies the one the player chose.
//!
//! Two jars are the same mod when they declare the same mod id. The file name
//! carries the version, so it says nothing about identity.

use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};

use serde::Serialize;

use super::replace::{changed, checked_path, commit_metadata, io, plan, target, validate_delta};
use super::resolve::{Fetch, PlannedFile};
use super::{deps, files, instance, optional, InstallFailure, InstallManager, Layout};
use crate::{api::PackFile, local_packs, pack::PackManifest};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum HandModKind {
    /// In the folder under a new name, and the pack carries another version.
    Replaced,
    /// The pack's own file name with other contents.
    Changed,
    /// In the folder and not in the pack.
    Added,
    /// The launcher installed it and it is no longer in the folder.
    Missing,
}

/// One side of a difference: the jar in the folder, or the one the pack carries.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HandJar {
    /// Instance-relative, forward slashes, without `.disabled`.
    pub path: String,
    pub sha512: String,
    pub size: u64,
    /// From the jar's own metadata; absent when it cannot be read.
    pub name: Option<String>,
    pub version: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HandMod {
    pub kind: HandModKind,
    /// The jar in the folder. Absent for `Missing`.
    pub file: Option<HandJar>,
    /// The pack's entry. Absent for `Added`.
    pub pack: Option<HandJar>,
    /// The pack's own file is in the folder too, switched on or off.
    pub pack_on_disk: bool,
    /// The launcher had installed the pack's file, so it can put it back now
    /// instead of at the first install.
    pub pack_installed: bool,
}

/// Windows and macOS see one file where the manifest may see two spellings.
fn key(path: &str) -> String {
    instance::normalise(path).to_lowercase()
}

fn is_mod_jar(path: &str) -> bool {
    let path = key(path);
    path.starts_with("mods/") && path.ends_with(".jar")
}

struct FolderJar {
    path: String,
    file: PathBuf,
    enabled: bool,
}

fn folder_jars(mods: &Path) -> Vec<FolderJar> {
    let Ok(entries) = fs::read_dir(mods) else {
        return Vec::new();
    };
    let mut out: Vec<FolderJar> = entries
        .flatten()
        .filter(|entry| entry.path().is_file())
        .filter_map(|entry| {
            let raw = entry.file_name().to_string_lossy().into_owned();
            let (name, enabled) = match raw.strip_suffix(instance::DISABLED_SUFFIX) {
                Some(base) => (base.to_string(), false),
                None => (raw, true),
            };
            let path = format!("mods/{name}");
            is_mod_jar(&path).then(|| FolderJar {
                path,
                file: entry.path(),
                enabled,
            })
        })
        .collect();
    out.sort_by_cached_key(|jar| key(&jar.path));
    out
}

/// The jar's bytes on this machine: in the folder, or in the launcher's stores
/// once the player deleted it.
fn pack_jar(layout: &Layout, on_disk: Option<&PathBuf>, file: &PlannedFile) -> HandJar {
    let id = on_disk
        .cloned()
        .or_else(|| files::stored_blob(layout, &file.sha512))
        .map(|path| deps::identity(&path))
        .unwrap_or_default();
    HandJar {
        path: instance::normalise(&file.path),
        sha512: file.sha512.to_lowercase(),
        size: file.size,
        name: id.name,
        version: id.version,
    }
}

/// Compare `mods/` with the manifest. Reads only.
fn scan(layout: &Layout, slug: &str, manifest: &PackManifest) -> Vec<HandMod> {
    // Not a Minecraft pack: there is no `mods/` folder to compare.
    let Ok(plan) = plan(manifest) else {
        return Vec::new();
    };
    let paths = layout.instance(slug);
    let marker = super::read_marker(&paths);
    // A pinned instance is played from its marker, not from the manifest.
    if marker.as_ref().is_some_and(|m| m.pinned) {
        return Vec::new();
    }
    let installed: HashMap<String, String> = marker
        .iter()
        .flat_map(|m| m.managed.iter())
        .map(|f| (key(&f.path), f.sha512.to_lowercase()))
        .collect();
    let state = super::read_optional_state(&paths);
    let views = optional::resolve(
        &plan.optional_groups,
        &state,
        &super::plan_sizes(&plan.files),
    );
    let off: HashSet<String> = optional::disabled_paths(&views)
        .iter()
        .chain(state.disabled.iter())
        .map(|path| key(path))
        .collect();

    let folder = folder_jars(&paths.mods);
    let on_disk: HashMap<String, &FolderJar> =
        folder.iter().map(|jar| (key(&jar.path), jar)).collect();
    // From the manifest and not the plan: a server-only jar is still the pack's.
    let declared: HashSet<String> = manifest
        .version
        .files
        .iter()
        .map(|f| key(f.path.as_str()))
        .collect();
    let pack_files: Vec<&PlannedFile> = plan
        .files
        .iter()
        .filter(|f| is_mod_jar(&f.path))
        // The player supplies these; the required-files panel owns them.
        .filter(|f| !matches!(f.fetch, Fetch::UserProvided { .. }))
        .collect();

    let hash = |jar: &FolderJar| -> Option<(String, u64)> {
        let meta = fs::metadata(&jar.file).ok()?;
        let sha512 = super::cached_sha512(&jar.file, meta.len(), super::mtime_of(&meta))?;
        Some((sha512, meta.len()))
    };
    let folder_jar = |jar: &FolderJar, sha512: String, size: u64, id: deps::ModIdentity| HandJar {
        path: jar.path.clone(),
        sha512,
        size,
        name: id.name,
        version: id.version,
    };

    let mut replaced = Vec::new();
    let mut edited = Vec::new();
    let mut added = Vec::new();
    let mut missing = Vec::new();

    for file in &pack_files {
        let id = key(&file.path);
        let recorded = installed.get(&id);
        match on_disk.get(&id) {
            Some(jar) if jar.enabled => {
                let Some((sha512, size)) = hash(jar) else {
                    continue;
                };
                // The recorded hash is an update still waiting to be installed.
                if sha512.eq_ignore_ascii_case(&file.sha512) || recorded == Some(&sha512) {
                    continue;
                }
                edited.push(HandMod {
                    kind: HandModKind::Changed,
                    file: Some(folder_jar(jar, sha512, size, deps::identity(&jar.file))),
                    pack: Some(pack_jar(layout, None, file)),
                    pack_on_disk: false,
                    pack_installed: recorded.is_some(),
                });
            }
            // Switched off is a choice made in the launcher, not a hand edit.
            Some(_) => {}
            None if recorded.is_some() && !off.contains(&id) => missing.push(HandMod {
                kind: HandModKind::Missing,
                file: None,
                pack: Some(pack_jar(layout, None, file)),
                pack_on_disk: false,
                pack_installed: true,
            }),
            None => {}
        }
    }

    // Which pack file answers for each mod id. Opening every jar is only worth
    // it once there is an unknown one to place.
    let mut owners: Option<HashMap<String, &PlannedFile>> = None;
    for jar in folder.iter().filter(|jar| jar.enabled) {
        let id = key(&jar.path);
        if declared.contains(&id) {
            continue;
        }
        let Some((sha512, size)) = hash(jar) else {
            continue;
        };
        // Installed by the launcher and dropped from the pack since: the next
        // install removes it, and the player never put it there.
        if installed.get(&id) == Some(&sha512) {
            continue;
        }
        let who = deps::identity(&jar.file);
        let owners = owners.get_or_insert_with(|| {
            let mut map = HashMap::new();
            for file in &pack_files {
                let path = on_disk
                    .get(&key(&file.path))
                    .map(|jar| jar.file.clone())
                    .or_else(|| files::stored_blob(layout, &file.sha512));
                for mod_id in path.map(|p| deps::identity(&p).ids).unwrap_or_default() {
                    map.entry(mod_id).or_insert(*file);
                }
            }
            map
        });
        let twin = who
            .ids
            .iter()
            .find_map(|mod_id| owners.get(mod_id).copied());
        let file = Some(folder_jar(jar, sha512, size, who));
        match twin {
            Some(old) => {
                let old_key = key(&old.path);
                let old_file = on_disk.get(&old_key).map(|jar| &jar.file);
                replaced.push(HandMod {
                    kind: HandModKind::Replaced,
                    file,
                    pack: Some(pack_jar(layout, old_file, old)),
                    pack_on_disk: old_file.is_some(),
                    pack_installed: installed.contains_key(&old_key),
                });
            }
            None => added.push(HandMod {
                kind: HandModKind::Added,
                file,
                pack: None,
                pack_on_disk: false,
                pack_installed: false,
            }),
        }
    }

    // One change, one line: the old version of a replaced mod is not also gone.
    let answered: HashSet<String> = replaced
        .iter()
        .filter_map(|item: &HandMod| item.pack.as_ref())
        .map(|jar| key(&jar.path))
        .collect();
    missing.retain(|item: &HandMod| {
        item.pack
            .as_ref()
            .is_some_and(|jar| !answered.contains(&key(&jar.path)))
    });

    replaced
        .into_iter()
        .chain(edited)
        .chain(added)
        .chain(missing)
        .collect()
}

/// What the `mods/` folder of an own pack holds that its manifest does not say,
/// and the other way round. Never writes.
#[tauri::command]
pub async fn local_pack_hand_mods(
    app: tauri::AppHandle,
    slug: String,
) -> Result<Vec<HandMod>, InstallFailure> {
    let dir = local_packs::safe_local_dir(&app, &slug)?;
    let settings = crate::settings::load(&app);
    let layout = Layout::new(&app, settings.game_dir())?;
    // Off the async runtime: the first scan hashes every jar.
    tauri::async_runtime::spawn_blocking(move || -> Result<Vec<HandMod>, InstallFailure> {
        Ok(scan(&layout, &slug, &local_packs::read_manifest(&dir)?))
    })
    .await
    .map_err(|e| InstallFailure::message(format!("No se pudo revisar la carpeta de mods: {e}")))?
}

/// Make a jar from the `mods/` folder part of the pack, as a new entry or in
/// place of `replaces`. `manifest` is the edited document; it is accepted only
/// if that one entry is the only difference and its hash is the jar's.
#[tauri::command]
pub async fn local_pack_adopt_mod(
    manager: tauri::State<'_, InstallManager>,
    app: tauri::AppHandle,
    slug: String,
    previous_version_id: String,
    path: String,
    replaces: Option<String>,
    manifest: serde_json::Value,
) -> Result<PackManifest, InstallFailure> {
    let dir = local_packs::safe_local_dir(&app, &slug)?;
    let _lease = manager.reserve(&slug).await?;
    let next = super::parse_manifest_value(&manifest)?;
    let settings = crate::settings::load(&app);
    let layout = Layout::new(&app, settings.game_dir())?;
    tauri::async_runtime::spawn_blocking(move || -> Result<PackManifest, InstallFailure> {
        let current = local_packs::read_manifest(&dir)?;
        if current.version.id.as_str() != previous_version_id {
            return Err(changed());
        }
        adopt(
            &layout,
            &dir,
            &current,
            &next,
            &instance::normalise(&path),
            replaces.as_deref().map(instance::normalise).as_deref(),
            settings.retain_versions(),
        )?;
        Ok(next)
    })
    .await
    .map_err(|e| InstallFailure::message(format!("No se pudo guardar el cambio: {e}")))?
}

fn adopt(
    layout: &Layout,
    dir: &Path,
    current: &PackManifest,
    next: &PackManifest,
    path: &str,
    replaces: Option<&str>,
    keep: usize,
) -> Result<(), InstallFailure> {
    let before = plan(current)?;
    let after = plan(next)?;
    validate_delta(current, next, replaces, path)?;
    let file = target(&after, path)?;
    let stored = matches!(&file.fetch, Fetch::Proxied(PackFile::Override { sha512 })
        if sha512.eq_ignore_ascii_case(&file.sha512));
    if !is_mod_jar(path) || !stored {
        return Err(changed());
    }

    let paths = layout.instance(&before.slug);
    let mut marker = super::read_marker(&paths);
    if marker.as_ref().is_some_and(|m| m.pinned) || (marker.is_none() && paths.marker.exists()) {
        return Err(changed());
    }

    let jar = checked_path(&paths.minecraft, path)?;
    let bytes = fs::read(&jar).map_err(io)?;
    if bytes.len() as u64 != file.size
        || !crate::local_file::sha512_hex(&bytes).eq_ignore_ascii_case(&file.sha512)
    {
        return Err(changed());
    }

    // The version it replaces, when it is still in the folder. Only the bytes
    // the launcher installed may go: anything else is the player's own work.
    let old = replaces.filter(|old| key(old) != key(path));
    let mut retired = Vec::new();
    if let Some(old) = old {
        let prior = target(&before, old)?.sha512.to_lowercase();
        let recorded = marker
            .iter()
            .flat_map(|m| m.managed.iter())
            .find(|f| key(&f.path) == key(old))
            .map(|f| f.sha512.to_lowercase());
        for name in [
            old.to_string(),
            format!("{old}{}", instance::DISABLED_SUFFIX),
        ] {
            let candidate = checked_path(&paths.minecraft, &name)?;
            if !candidate.is_file() {
                continue;
            }
            let sha512 = files::try_sha512_of(&candidate).map_err(io)?;
            if sha512 != prior && Some(&sha512) != recorded.as_ref() {
                return Err(InstallFailure::message(format!(
                    "«{old}» no es el archivo que instaló el launcher. Bórralo a mano si ya no lo quieres."
                )));
            }
            retired.push(candidate);
        }
    }

    files::put_local_blob(layout, &bytes)?;

    // The jar is on: it is in the folder under its active name.
    let mut state = super::read_optional_state(&paths);
    let mut metadata = Vec::new();
    let was_off = [Some(path), old]
        .into_iter()
        .flatten()
        .any(|p| state.is_path_disabled(p));
    if was_off {
        state.set_path(path, true);
        if let Some(old) = old {
            state.set_path(old, true);
        }
        metadata.push((&paths.optional, to_json(&state)?));
    }
    if let Some(m) = marker.as_mut() {
        let gone = |p: &str| key(p) == key(path) || old.is_some_and(|old| key(old) == key(p));
        m.managed.retain(|f| !gone(&f.path));
        m.optional_files.retain(|f| !gone(&f.path));
        m.managed.push(instance::ManagedFile::from_planned(file));
        m.managed.sort_by(|a, b| a.path.cmp(&b.path));
        m.file_count = m.managed.len();
        // An instance that was already behind the manifest still is.
        if m.version_id == before.version_id {
            let on_disk: HashSet<String> = m.managed.iter().map(|f| key(&f.path)).collect();
            let installed: Vec<PlannedFile> = after
                .files
                .iter()
                .filter(|f| on_disk.contains(&key(&f.path)))
                .cloned()
                .collect();
            m.optional_files = super::catalogue_files(&after.files, &installed, &state);
            m.optional_groups = after.optional_groups.clone();
            m.version_id = after.version_id.clone();
            m.version_name = after.version_name.clone();
            m.installed_at = chrono::Utc::now().to_rfc3339();
        }
        metadata.push((&paths.marker, to_json(m)?));
    }

    let stage = paths
        .root
        .join(format!(".boff-update-{}", uuid::Uuid::new_v4()));
    fs::create_dir(&stage).map_err(io)?;
    let result = retire(&stage, &retired, || {
        commit_metadata(&stage, &metadata, || {
            local_packs::write_manifest_atomic(dir, next)
        })
    });
    // A failed rollback leaves the original in there; keep it.
    let stranded = (0..retired.len()).any(|i| stage.join(format!("original-{i}")).exists());
    if result.is_ok() || !stranded {
        let _ = fs::remove_dir_all(&stage);
    }
    result?;
    // An option the player switched off stays off in its new version.
    let views = optional::resolve(
        &after.optional_groups,
        &state,
        &super::plan_sizes(&after.files),
    );
    if optional::disabled_paths(&views).contains(path) {
        instance::set_enabled_on_disk(&paths.minecraft, path, false).map_err(io)?;
    }
    if let Some(m) = marker.filter(|m| m.version_id == after.version_id) {
        super::retain_version(&paths, &m, keep);
    }
    Ok(())
}

fn to_json(value: &impl Serialize) -> Result<Vec<u8>, InstallFailure> {
    serde_json::to_vec_pretty(value).map_err(|_| changed())
}

/// Move the old jars aside, commit, and put them back if the commit fails.
fn retire(
    stage: &Path,
    old: &[PathBuf],
    commit: impl FnOnce() -> Result<(), InstallFailure>,
) -> Result<(), InstallFailure> {
    let mut moved: Vec<(PathBuf, &PathBuf)> = Vec::new();
    let mut result = Ok(());
    for (i, file) in old.iter().enumerate() {
        let backup = stage.join(format!("original-{i}"));
        if let Err(e) = fs::rename(file, &backup) {
            result = Err(io(e));
            break;
        }
        moved.push((backup, file));
    }
    let result = result.and_then(|()| commit());
    if result.is_err() {
        for (backup, file) in moved.into_iter().rev() {
            fs::rename(backup, file).map_err(io)?;
        }
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    const SLUG: &str = "local-test";

    struct Fixture {
        root: PathBuf,
        layout: Layout,
        dir: PathBuf,
    }

    impl Drop for Fixture {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.root);
        }
    }

    fn jar(mod_id: &str, version: &str) -> Vec<u8> {
        use std::io::Write as _;
        let mut zip = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
        zip.start_file(
            "META-INF/neoforge.mods.toml",
            zip::write::SimpleFileOptions::default(),
        )
        .unwrap();
        write!(
            zip,
            "[[mods]]\nmodId = \"{mod_id}\"\nversion = \"{version}\"\ndisplayName = \"{mod_id}\"\n"
        )
        .unwrap();
        zip.finish().unwrap().into_inner()
    }

    fn entry(path: &str, bytes: &[u8]) -> serde_json::Value {
        let sha512 = crate::local_file::sha512_hex(bytes);
        json!({
            "path": path, "sha512": sha512, "fileSize": bytes.len(),
            "env": { "client": "required", "server": "required" },
            "source": { "kind": "override", "blobSha512": sha512 },
        })
    }

    fn manifest(id: &str, files: Vec<serde_json::Value>) -> PackManifest {
        super::super::parse_manifest_value(&json!({
            "formatVersion": 1,
            "pack": { "id": "pk", "slug": SLUG, "name": "Test", "access": { "kind": "public" } },
            "version": {
                "id": id, "name": "1.0", "createdAt": "2026-07-30T12:00:00Z",
                "dependencies": { "minecraft": "1.21.1" }, "files": files,
            },
        }))
        .unwrap()
    }

    /// An own pack installed from `current`, with every jar in the folder.
    fn installed(current: &PackManifest, jars: &[(&str, &Vec<u8>)]) -> Fixture {
        let root = std::env::temp_dir().join(format!("boff-hand-{}", uuid::Uuid::new_v4()));
        let layout = Layout::for_tests(root.clone());
        let paths = layout.instance(SLUG);
        layout.prepare(&paths).unwrap();
        for (path, bytes) in jars {
            fs::write(paths.minecraft.join(path), bytes).unwrap();
            files::put_local_blob(&layout, bytes).unwrap();
        }
        let plan = plan(current).unwrap();
        let managed: Vec<_> = plan
            .files
            .iter()
            .map(instance::ManagedFile::from_planned)
            .collect();
        fs::write(
            &paths.marker,
            json!({
                "versionId": plan.version_id, "versionName": "1.0", "minecraft": "1.21.1",
                "installedAt": "2026-07-30T12:00:00Z", "fileCount": managed.len(), "managed": managed,
            })
            .to_string(),
        )
        .unwrap();
        let dir = root.join("pack");
        local_packs::write_manifest_atomic(&dir, current).unwrap();
        Fixture { root, layout, dir }
    }

    fn kinds(items: &[HandMod]) -> Vec<HandModKind> {
        items.iter().map(|item| item.kind).collect()
    }

    #[test]
    fn an_untouched_folder_has_nothing_to_report() {
        let old = jar("teras", "0.2.0");
        let pack = manifest("v1", vec![entry("mods/Teras-0.2.0.jar", &old)]);
        let fx = installed(&pack, &[("mods/Teras-0.2.0.jar", &old)]);
        assert!(scan(&fx.layout, SLUG, &pack).is_empty());
    }

    #[test]
    fn a_new_version_beside_or_instead_of_the_old_one_is_the_same_mod() {
        let (old, new) = (jar("teras", "0.2.0"), jar("teras", "0.3.0"));
        let pack = manifest("v1", vec![entry("mods/Teras-0.2.0.jar", &old)]);
        let fx = installed(&pack, &[("mods/Teras-0.2.0.jar", &old)]);
        let mods = fx.layout.instance(SLUG).mods;
        // Nothing in common in the name: only the mod id joins them.
        fs::write(mods.join("build-final.jar"), &new).unwrap();

        let both = scan(&fx.layout, SLUG, &pack);
        assert_eq!(kinds(&both), [HandModKind::Replaced]);
        assert!(both[0].pack_on_disk);

        fs::remove_file(mods.join("Teras-0.2.0.jar")).unwrap();
        let swapped = scan(&fx.layout, SLUG, &pack);
        assert_eq!(kinds(&swapped), [HandModKind::Replaced]);
        assert!(!swapped[0].pack_on_disk && swapped[0].pack_installed);
        // The deleted jar's version still comes from the launcher's own copy.
        assert_eq!(
            swapped[0].pack.as_ref().unwrap().version.as_deref(),
            Some("0.2.0")
        );
        assert_eq!(
            swapped[0].file.as_ref().unwrap().version.as_deref(),
            Some("0.3.0")
        );
    }

    #[test]
    fn added_missing_and_edited_jars_are_told_apart() {
        let (a, b, c) = (jar("a", "1"), jar("b", "1"), jar("c", "1"));
        let pack = manifest("v1", vec![entry("mods/a.jar", &a), entry("mods/b.jar", &b)]);
        let fx = installed(&pack, &[("mods/a.jar", &a), ("mods/b.jar", &b)]);
        let mods = fx.layout.instance(SLUG).mods;
        fs::write(mods.join("a.jar"), jar("a", "1-rebuilt")).unwrap();
        fs::remove_file(mods.join("b.jar")).unwrap();
        fs::write(mods.join("c.jar"), &c).unwrap();
        fs::write(mods.join("d.jar.disabled"), jar("d", "1")).unwrap();
        fs::write(mods.join("notes.txt"), b"x").unwrap();
        let items = scan(&fx.layout, SLUG, &pack);
        assert_eq!(
            kinds(&items),
            [
                HandModKind::Changed,
                HandModKind::Added,
                HandModKind::Missing
            ]
        );
    }

    #[test]
    fn what_the_launcher_did_is_not_a_hand_change() {
        let (a, b) = (jar("a", "1"), jar("b", "1"));
        let pack = manifest("v1", vec![entry("mods/a.jar", &a), entry("mods/b.jar", &b)]);
        let fx = installed(&pack, &[("mods/a.jar", &a), ("mods/b.jar", &b)]);
        let paths = fx.layout.instance(SLUG);
        // Switched off in the launcher.
        instance::set_enabled_on_disk(&paths.minecraft, "mods/a.jar", false).unwrap();
        assert!(scan(&fx.layout, SLUG, &pack).is_empty());
        // Removed from the pack, still on disk until the next install.
        let without = manifest("v2", vec![entry("mods/a.jar", &a)]);
        assert!(scan(&fx.layout, SLUG, &without).is_empty());
        // Added to the pack, not downloaded yet.
        let with = manifest(
            "v3",
            vec![
                entry("mods/a.jar", &a),
                entry("mods/b.jar", &b),
                entry("mods/c.jar", b"c"),
            ],
        );
        assert!(scan(&fx.layout, SLUG, &with).is_empty());
    }

    #[test]
    fn adopting_a_new_version_moves_the_manifest_the_marker_and_the_folder() {
        let (old, new) = (jar("teras", "0.2.0"), jar("teras", "0.3.0"));
        let pack = manifest("v1", vec![entry("mods/old.jar", &old)]);
        let fx = installed(&pack, &[("mods/old.jar", &old)]);
        let paths = fx.layout.instance(SLUG);
        fs::write(paths.mods.join("new.jar"), &new).unwrap();
        let next = manifest("v2", vec![entry("mods/new.jar", &new)]);

        adopt(
            &fx.layout,
            &fx.dir,
            &pack,
            &next,
            "mods/new.jar",
            Some("mods/old.jar"),
            3,
        )
        .unwrap();

        assert!(!paths.mods.join("old.jar").exists());
        assert_eq!(fs::read(paths.mods.join("new.jar")).unwrap(), new);
        // Publishing reads the bytes from this store.
        assert!(files::stored_blob(&fx.layout, &crate::local_file::sha512_hex(&new)).is_some());
        let marker = super::super::read_marker(&paths).unwrap();
        assert_eq!(marker.version_id, "v2");
        assert_eq!(marker.managed.len(), 1);
        assert_eq!(marker.managed[0].path, "mods/new.jar");
        let saved = local_packs::read_manifest(&fx.dir).unwrap();
        assert!(scan(&fx.layout, SLUG, &saved).is_empty());
    }

    #[test]
    fn adopting_an_added_jar_leaves_the_rest_alone() {
        let (a, c) = (jar("a", "1"), jar("c", "1"));
        let pack = manifest("v1", vec![entry("mods/a.jar", &a)]);
        let fx = installed(&pack, &[("mods/a.jar", &a)]);
        let paths = fx.layout.instance(SLUG);
        fs::write(paths.mods.join("c.jar"), &c).unwrap();

        // An edit that also drops another mod is refused, and nothing moves.
        let sneaky = manifest("v2", vec![entry("mods/c.jar", &c)]);
        assert!(adopt(&fx.layout, &fx.dir, &pack, &sneaky, "mods/c.jar", None, 3).is_err());
        assert!(paths.mods.join("a.jar").exists());

        let next = manifest("v2", vec![entry("mods/a.jar", &a), entry("mods/c.jar", &c)]);
        adopt(&fx.layout, &fx.dir, &pack, &next, "mods/c.jar", None, 3).unwrap();
        assert!(paths.mods.join("a.jar").exists() && paths.mods.join("c.jar").exists());
        assert_eq!(super::super::read_marker(&paths).unwrap().managed.len(), 2);
    }

    #[test]
    fn a_pack_file_the_player_edited_is_never_deleted() {
        let (old, new) = (jar("teras", "0.2.0"), jar("teras", "0.3.0"));
        let pack = manifest("v1", vec![entry("mods/old.jar", &old)]);
        let fx = installed(&pack, &[("mods/old.jar", &old)]);
        let paths = fx.layout.instance(SLUG);
        let mine = jar("teras", "mine");
        fs::write(paths.mods.join("old.jar"), &mine).unwrap();
        fs::write(paths.mods.join("new.jar"), &new).unwrap();
        let next = manifest("v2", vec![entry("mods/new.jar", &new)]);
        let result = adopt(
            &fx.layout,
            &fx.dir,
            &pack,
            &next,
            "mods/new.jar",
            Some("mods/old.jar"),
            3,
        );
        assert!(result.is_err());
        assert_eq!(fs::read(paths.mods.join("old.jar")).unwrap(), mine);
        assert_eq!(super::super::read_marker(&paths).unwrap().version_id, "v1");
    }

    #[test]
    fn a_failed_commit_puts_the_old_jar_back() {
        let root = std::env::temp_dir().join(format!("boff-hand-{}", uuid::Uuid::new_v4()));
        let stage = root.join("stage");
        fs::create_dir_all(&stage).unwrap();
        let old = root.join("old.jar");
        fs::write(&old, b"old").unwrap();
        assert!(retire(&stage, std::slice::from_ref(&old), || Err(changed())).is_err());
        assert_eq!(fs::read(&old).unwrap(), b"old");
        fs::remove_dir_all(root).unwrap();
    }
}
