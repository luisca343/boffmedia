//! Single-file updates. Download in isolation before touching the installed file.
//! A stale or absent marker never becomes a complete install through this path.
use super::{files, instance, optional, resolve, InstallFailure, InstallManager, Layout};
use crate::{local_packs, pack::PackManifest};
use std::{
    fs,
    path::{Path, PathBuf},
};

pub(super) fn changed() -> InstallFailure {
    InstallFailure::message(
        "El pack o el archivo ha cambiado. Vuelve a abrir el contenido del pack.",
    )
}

// Windows refuses to rename a JAR the game still has open: ERROR_SHARING_VIOLATION (32) or
// ERROR_LOCK_VIOLATION (33). The renderer shows its own "close Minecraft" text for this code.
#[cfg(windows)]
fn in_use(e: &std::io::Error) -> bool {
    matches!(e.raw_os_error(), Some(32 | 33))
}

// 32 is EPIPE on unix, so the number means nothing there.
#[cfg(not(windows))]
fn in_use(_: &std::io::Error) -> bool {
    false
}

pub(super) fn io(e: std::io::Error) -> InstallFailure {
    let message = format!("No se pudo sustituir el archivo: {e}");
    if in_use(&e) {
        InstallFailure::with_code(message, "file_in_use")
    } else {
        InstallFailure::message(message)
    }
}

pub(super) fn plan(manifest: &PackManifest) -> Result<resolve::PlannedMinecraft, InstallFailure> {
    match resolve::plan(manifest)? {
        resolve::PlannedGame::Minecraft(p) => Ok(p),
        _ => Err(changed()),
    }
}

pub(super) fn target<'a>(
    plan: &'a resolve::PlannedMinecraft,
    path: &str,
) -> Result<&'a resolve::PlannedFile, InstallFailure> {
    plan.files
        .iter()
        .find(|f| instance::normalise(&f.path) == path)
        .ok_or_else(changed)
}

// Only the selected entry, its feature references and the revision may change.
// Without `old` the entry is new, and everything else has to stay as it was.
pub(super) fn validate_delta(
    before: &PackManifest,
    after: &PackManifest,
    old: Option<&str>,
    new: &str,
) -> Result<(), InstallFailure> {
    let rest = |manifest: &PackManifest, path: Option<&str>| {
        let mut value = serde_json::to_value(manifest).map_err(|_| changed())?;
        let version = value["version"].as_object_mut().ok_or_else(changed)?;
        version.remove("id");
        version.remove("optionalGroups");
        let files = version
            .get_mut("files")
            .and_then(|v| v.as_array_mut())
            .ok_or_else(changed)?;
        if let Some(path) = path {
            let index = files
                .iter()
                .position(|f| {
                    f["path"]
                        .as_str()
                        .is_some_and(|p| instance::normalise(p) == path)
                })
                .ok_or_else(changed)?;
            files.remove(index);
        }
        Ok::<_, InstallFailure>(value)
    };
    if rest(before, old)? != rest(after, Some(new))? {
        return Err(changed());
    }
    Ok(())
}

pub(super) fn checked_path(root: &Path, path: &str) -> Result<PathBuf, InstallFailure> {
    let (folder, name) = path.split_once('/').ok_or_else(changed)?;
    if !matches!(folder, "mods" | "resourcepacks" | "shaderpacks")
        || name.contains('/')
        || name.is_empty()
        || name == "."
    {
        return Err(changed());
    }
    let file = instance::safe_join(root, path).ok_or_else(changed)?;
    let parent = file.parent().ok_or_else(changed)?;
    fs::create_dir_all(parent).map_err(io)?;
    if !parent
        .canonicalize()
        .map_err(io)?
        .starts_with(root.canonicalize().map_err(io)?)
    {
        return Err(changed());
    }
    Ok(file)
}

// Keep the original in the staging directory until metadata commits. A failed
// rollback leaves that backup intact for recovery.
fn swap(
    old: &Path,
    dest: &Path,
    staged: &Path,
    backup: &Path,
    commit: impl FnOnce() -> Result<(), InstallFailure>,
) -> Result<(), InstallFailure> {
    let had_old = old.try_exists().map_err(io)?;
    if had_old {
        fs::rename(old, backup).map_err(io)?;
    }
    let place = if dest.try_exists().unwrap_or(true) {
        Err(changed())
    } else {
        fs::rename(staged, dest).map_err(io)
    };
    if let Err(e) = place {
        if had_old {
            fs::rename(backup, old).map_err(io)?;
        }
        return Err(e);
    }
    if let Err(e) = commit() {
        fs::rename(dest, staged).map_err(io)?;
        if had_old {
            fs::rename(backup, old).map_err(io)?;
        }
        return Err(e);
    }
    if had_old {
        let _ = fs::remove_file(backup);
    }
    Ok(())
}

#[tauri::command]
pub async fn local_pack_replace_file(
    manager: tauri::State<'_, InstallManager>,
    app: tauri::AppHandle,
    slug: String,
    previous_version_id: String,
    old_path: String,
    new_path: String,
    manifest: serde_json::Value,
) -> Result<PackManifest, InstallFailure> {
    let dir = local_packs::safe_local_dir(&app, &slug)?;
    let _lease = manager.reserve(&slug).await?;
    let current = local_packs::read_manifest(&dir)?;
    let next = super::parse_manifest_value(&manifest)?;
    let before = plan(&current)?;
    let after = plan(&next)?;
    if before.slug != slug
        || before.version_id != previous_version_id
        || old_path.split('/').next() != new_path.split('/').next()
    {
        return Err(changed());
    }
    validate_delta(&current, &next, Some(&old_path), &new_path)?;
    target(&before, &old_path)?;
    let file = target(&after, &new_path)?;
    if !matches!(
        file.fetch,
        resolve::Fetch::ModrinthVersion { .. }
            | resolve::Fetch::Proxied(crate::api::PackFile::Curseforge { .. })
    ) {
        return Err(changed());
    }
    let settings = crate::settings::load(&app);
    let layout = Layout::new(&app, settings.game_dir())?;
    let paths = layout.instance(&slug);
    layout.prepare(&paths)?;
    checked_path(&paths.minecraft, &old_path)?;
    checked_path(&paths.minecraft, &new_path)?;
    if super::read_marker(&paths).is_some_and(|m| m.pinned) {
        return Err(changed());
    }
    let stage = paths
        .root
        .join(format!(".boff-update-{}", uuid::Uuid::new_v4()));
    fs::create_dir(&stage).map_err(io)?;
    let backup = stage.join("original");
    let result = async {
        let http = reqwest::Client::builder()
            .user_agent(concat!("BoffmediaApp/", env!("CARGO_PKG_VERSION")))
            .timeout(std::time::Duration::from_secs(300))
            .build()
            .map_err(|e| InstallFailure::message(e.to_string()))?;
        files::fetch_one(
            &app,
            &http,
            &layout,
            &stage,
            &after.pack_id,
            None,
            file,
            None,
        )
        .await?;
        apply_staged(
            &dir,
            &paths,
            &stage,
            &current,
            &next,
            &old_path,
            &new_path,
            settings.retain_versions(),
        )?;
        Ok(next)
    }
    .await;
    if !backup.exists() {
        let _ = fs::remove_dir_all(&stage);
    }
    result
}

// No network calls from this point. Re-read state after the download.
#[allow(clippy::too_many_arguments)]
fn apply_staged(
    dir: &Path,
    paths: &super::InstancePaths,
    stage: &Path,
    current: &PackManifest,
    next: &PackManifest,
    old_path: &str,
    new_path: &str,
    keep: usize,
) -> Result<(), InstallFailure> {
    let before = plan(current)?;
    let after = plan(next)?;
    let prior = target(&before, old_path)?;
    let file = target(&after, new_path)?;
    let backup = stage.join("original");
    let old = checked_path(&paths.minecraft, old_path)?;
    let dest = checked_path(&paths.minecraft, new_path)?;
    let mut marker = super::read_marker(paths);
    if marker.as_ref().is_some_and(|m| m.pinned) || (marker.is_none() && paths.marker.exists()) {
        return Err(changed());
    }
    let staged = stage.join(new_path);
    if files::sha512_of(&staged).as_deref() != Some(&file.sha512.to_lowercase()) {
        return Err(InstallFailure::message(
            "La descarga no coincide con la huella SHA-512 del archivo.",
        ));
    }
    if serde_json::to_value(local_packs::read_manifest(dir)?).ok()
        != serde_json::to_value(current).ok()
    {
        return Err(changed());
    }
    let parked = checked_path(&paths.minecraft, &format!("{old_path}.disabled"))?;
    let next_parked = checked_path(&paths.minecraft, &format!("{new_path}.disabled"))?;
    if (old.exists() && parked.exists())
        || (old_path != new_path && (dest.exists() || next_parked.exists()))
    {
        return Err(changed());
    }
    let original = if parked.exists() { &parked } else { &old };
    // A file another program holds open cannot be hashed: report it as in use,
    // not as changed. Only bytes that really differ mean the player edited it.
    if original.exists()
        && files::try_sha512_of(original).map_err(io)? != prior.sha512.to_lowercase()
    {
        return Err(InstallFailure::message(
            "Se ha modificado el archivo local. No se ha sobrescrito.",
        ));
    }
    let mut state: super::OptionalState = if paths.optional.try_exists().map_err(io)? {
        serde_json::from_slice(&fs::read(&paths.optional).map_err(io)?).map_err(|_| changed())?
    } else {
        Default::default()
    };
    let views = optional::resolve(
        &before.optional_groups,
        &state,
        &super::plan_sizes(&before.files),
    );
    let disabled = parked.exists()
        || state.is_path_disabled(old_path)
        || (!old.exists() && optional::disabled_paths(&views).contains(old_path));
    let previous_disabled = state.is_path_disabled(new_path);
    state.set_path(old_path, true);
    state.set_path(new_path, !disabled);
    let destination = if disabled { &next_parked } else { &dest };
    if let Some(m) = marker.as_mut() {
        m.managed
            .retain(|f| instance::normalise(&f.path) != old_path);
        m.managed.push(instance::ManagedFile::from_planned(file));
        m.file_count = m.managed.len();
        m.optional_groups = after.optional_groups.clone();
        m.optional_files = after
            .files
            .iter()
            .filter(|f| f.optional)
            .map(instance::ManagedFile::from_planned)
            .collect();
        if m.version_id == before.version_id {
            m.version_id = after.version_id.clone();
            m.version_name = after.version_name.clone();
            m.installed_at = chrono::Utc::now().to_rfc3339();
        }
    }
    let mut metadata = Vec::new();
    if old_path != new_path && (disabled || previous_disabled) {
        metadata.push((
            &paths.optional,
            serde_json::to_vec_pretty(&state).map_err(|_| changed())?,
        ));
    }
    if let Some(m) = &marker {
        metadata.push((
            &paths.marker,
            serde_json::to_vec_pretty(m).map_err(|_| changed())?,
        ));
    }
    swap(original, destination, &staged, &backup, || {
        commit_metadata(stage, &metadata, || {
            local_packs::write_manifest_atomic(dir, next)
        })
    })?;
    if let Some(m) = marker.filter(|m| m.version_id == after.version_id) {
        super::retain_version(paths, &m, keep);
    }
    Ok(())
}

pub(super) fn commit_metadata(
    stage: &Path,
    entries: &[(&PathBuf, Vec<u8>)],
    save: impl FnOnce() -> Result<(), InstallFailure>,
) -> Result<(), InstallFailure> {
    let mut undo = Vec::new();
    let result = (|| {
        for (i, (path, bytes)) in entries.iter().enumerate() {
            let tmp = stage.join(format!("write-{i}"));
            fs::write(&tmp, bytes).map_err(io)?;
            let previous = if path.try_exists().map_err(io)? {
                let copy = stage.join(format!("saved-{i}"));
                fs::copy(path, &copy).map_err(io)?;
                Some(copy)
            } else {
                None
            };
            fs::rename(tmp, path).map_err(io)?;
            undo.push((path, previous));
        }
        save()
    })();
    if result.is_err() {
        for (path, previous) in undo.into_iter().rev() {
            match previous {
                Some(copy) => fs::rename(copy, path).map_err(io)?,
                None => fs::remove_file(path).map_err(io)?,
            }
        }
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn io_maps_sharing_violation_to_file_in_use() {
        let other = io(std::io::Error::from(std::io::ErrorKind::NotFound));
        assert_eq!(other.code, None);
        assert!(other.message.starts_with("No se pudo sustituir el archivo"));
        #[cfg(windows)]
        for raw in [32, 33] {
            let failure = io(std::io::Error::from_raw_os_error(raw));
            assert_eq!(failure.code.as_deref(), Some("file_in_use"));
            assert!(failure.message.starts_with("No se pudo sustituir el archivo"));
        }
    }

    // A JAR another program holds with no sharing at all cannot even be hashed.
    // The pre-swap check must call that "in use", never "modified".
    #[cfg(windows)]
    #[test]
    fn a_jar_locked_by_another_program_reads_as_in_use_not_modified() {
        use std::os::windows::fs::OpenOptionsExt;
        let path = std::env::temp_dir().join(format!("{}.jar", uuid::Uuid::new_v4()));
        fs::write(&path, b"jar").unwrap();
        let held = fs::OpenOptions::new().read(true).share_mode(0).open(&path).unwrap();
        let failure = files::try_sha512_of(&path).map_err(io).unwrap_err();
        assert_eq!(failure.code.as_deref(), Some("file_in_use"));
        drop(held);
        assert!(files::try_sha512_of(&path).is_ok());
        fs::remove_file(&path).unwrap();
    }

    #[test]
    fn staged_update_verifies_bytes_and_advances_only_a_matching_marker() {
        for revision in ["v1", "stale"] {
            let root = std::env::temp_dir().join(uuid::Uuid::new_v4().to_string());
            let layout = Layout::for_tests(root.clone());
            let paths = layout.instance("local-test");
            layout.prepare(&paths).unwrap();
            let dir = root.join("pack");
            let stage = paths.root.join("staging");
            fs::create_dir_all(stage.join("mods")).unwrap();
            let old = paths.mods.join("a.jar");
            let staged = stage.join("mods/b.jar");
            fs::write(&old, b"old").unwrap();
            fs::write(&staged, b"new").unwrap();
            let manifest = |id: &str, path: &str, actual: &Path| {
                super::super::parse_manifest_value(&serde_json::json!({
                    "formatVersion":1,"pack":{"id":"pk","slug":"local-test","name":"Test","access":{"kind":"public"}},
                    "version":{"id":id,"name":"1.0","createdAt":"2026-07-30T12:00:00Z",
                    "dependencies":{"minecraft":"1.21.4"},"files":[{"path":path,"fileSize":3,
                    "sha512":files::sha512_of(actual).unwrap(),"env":{"client":"required","server":"required"},
                    "source":{"kind":"modrinth","projectId":"abc","versionId":id}}]}
                })).unwrap()
            };
            let current = manifest("v1", "mods/a.jar", &old);
            let next = manifest("v2", "mods/b.jar", &staged);
            validate_delta(&current, &next, Some("mods/a.jar"), "mods/b.jar").unwrap();
            local_packs::write_manifest_atomic(&dir, &current).unwrap();
            fs::write(
                &paths.marker,
                serde_json::json!({"versionId":revision, "versionName":"1.0",
                "minecraft":"1.21.4","installedAt":"2026-07-30T12:00:00Z","fileCount":1,
                "managed":[instance::ManagedFile::from_planned(&plan(&current).unwrap().files[0])]})
                .to_string(),
            )
            .unwrap();
            let apply = || {
                apply_staged(
                    &dir,
                    &paths,
                    &stage,
                    &current,
                    &next,
                    "mods/a.jar",
                    "mods/b.jar",
                    3,
                )
            };
            fs::write(&staged, b"bad").unwrap();
            assert!(apply().is_err());
            assert_eq!(fs::read(&old).unwrap(), b"old");
            assert_eq!(
                plan(&local_packs::read_manifest(&dir).unwrap())
                    .unwrap()
                    .version_id,
                "v1"
            );
            fs::write(&staged, b"new").unwrap();
            apply().unwrap();
            assert!(!old.exists());
            assert_eq!(fs::read(paths.mods.join("b.jar")).unwrap(), b"new");
            let marker = super::super::read_marker(&paths).unwrap();
            assert_eq!(
                marker.version_id,
                if revision == "v1" { "v2" } else { "stale" }
            );
            assert_eq!(marker.managed.len(), 1);
            assert_eq!(marker.managed[0].path, "mods/b.jar");
            assert_eq!(
                plan(&local_packs::read_manifest(&dir).unwrap())
                    .unwrap()
                    .version_id,
                "v2"
            );
            fs::remove_dir_all(root).unwrap();
        }
    }

    #[test]
    fn commits_and_rolls_back_active_parked_and_same_name_updates() {
        for (from, to) in [
            ("a.jar", "b.jar"),
            ("a.jar.disabled", "b.jar.disabled"),
            ("a.jar", "a.jar"),
        ] {
            let root = std::env::temp_dir().join(uuid::Uuid::new_v4().to_string());
            fs::create_dir(&root).unwrap();
            let old = root.join(from);
            let dest = root.join(to);
            let staged = root.join("download");
            let backup = root.join("backup");
            let marker = root.join("marker");
            fs::write(&old, b"original").unwrap();
            fs::write(&staged, b"new").unwrap();
            fs::write(&marker, b"before").unwrap();
            let data = [(&marker, b"after".to_vec())];
            assert!(swap(&old, &dest, &staged, &backup, || commit_metadata(
                &root,
                &data,
                || Err(changed())
            ))
            .is_err());
            assert_eq!(fs::read(&old).unwrap(), b"original");
            assert_eq!(fs::read(&marker).unwrap(), b"before");
            if old != dest {
                fs::write(&dest, b"manual").unwrap();
                assert!(swap(&old, &dest, &staged, &backup, || Ok(())).is_err());
                assert_eq!(fs::read(&dest).unwrap(), b"manual");
                assert_eq!(fs::read(&old).unwrap(), b"original");
                fs::remove_file(&dest).unwrap();
            }
            swap(&old, &dest, &staged, &backup, || {
                commit_metadata(&root, &data, || Ok(()))
            })
            .unwrap();
            assert_eq!(fs::read(&dest).unwrap(), b"new");
            assert_eq!(fs::read(&marker).unwrap(), b"after");
            assert!(!backup.exists());
            if old != dest {
                assert!(!old.exists());
            }
            fs::remove_dir_all(root).unwrap();
        }
    }
}
