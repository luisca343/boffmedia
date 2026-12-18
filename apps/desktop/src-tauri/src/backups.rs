// Snapshots of an instance, or of a single world inside it.
//
// This is the safety net for every destructive thing the launcher offers: a
// mod update that breaks a save, a repair, a rollback, a player editing configs
// by hand. It is deliberately dumb — a zip of real files, in a directory the
// player can open, with a JSON sidecar naming it. No delta chain, no dedupe
// against the shared cache: a backup whose restore depends on the rest of the
// tree still being intact is not a backup.
//
//   <root>/backups/<slug>/<id>.zip     the bytes
//   <root>/backups/<slug>/<id>.json    kind, label, when, and the world folder
//
// The sidecar is what the list reads. Deriving the metadata from the zip name
// instead would mean parsing a timestamp back out of a filename, and a world
// called "1-2-3" would be indistinguishable from one.

use std::io::Write as _;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::install::instance::safe_join;
use crate::install::paths::Layout;
use crate::install::InstallFailure;
use crate::settings;

/// Natives are re-extracted by every launch, so backing them up doubles the
/// size of a snapshot to preserve something that is regenerated anyway.
const SKIP_AT_ROOT: [&str; 1] = [crate::install::paths::BIN];

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Backup {
    /// Filename stem of both the zip and this sidecar. Also the handle every
    /// other command takes.
    pub id: String,
    /// "instance", "world", "pre-update" or "pre-repair".
    pub kind: String,
    /// What the player sees: the world's title, or the pack's name.
    pub label: String,
    /// RFC-3339, UTC.
    pub created_at: String,
    /// The save folder, for a world backup. Absent for a whole instance.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub world: Option<String>,
    /// Size of the zip itself, not of the contents.
    #[serde(default)]
    pub size_bytes: u64,
}

pub(crate) fn backups_dir(layout: &Layout, slug: &str) -> PathBuf {
    layout
        .root()
        .join("backups")
        .join(crate::install::paths::sanitize_slug(slug))
}

/// Ids are generated here and never taken from the renderer, but they are still
/// filtered before becoming a path: this is the last point before a filename is
/// built, and every other path in this module is derived from it.
fn safe_id(id: &str) -> Option<String> {
    let ok = !id.is_empty()
        && id.len() <= 128
        && id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_');
    ok.then(|| id.to_string())
}

fn timestamp_id(kind: &str) -> String {
    // Colons are legal in an RFC-3339 timestamp and illegal in a Windows
    // filename, so the id uses a flattened form and the sidecar keeps the real
    // one.
    let now = chrono::Utc::now().format("%Y%m%d-%H%M%S");
    format!("{kind}-{now}-{}", uuid::Uuid::new_v4())
}

/// Recursively add `dir` to the zip under `prefix`.
///
/// Directory entries are written explicitly so an empty folder survives the
/// round trip — a world with no `playerdata/` yet still restores with the same
/// shape it had.
fn add_dir(
    zip: &mut zip::ZipWriter<std::fs::File>,
    dir: &Path,
    prefix: &str,
    skip_names: &[&str],
) -> Result<(), InstallFailure> {
    let options =
        zip::write::SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);

    let entries = std::fs::read_dir(dir)
        .map_err(|e| InstallFailure::message(format!("No se pudo leer {}: {e}", dir.display())))?;

    for entry in entries {
        let entry = entry.map_err(snapshot_error)?;
        let name = entry.file_name().to_string_lossy().to_string();
        if skip_names.contains(&name.as_str()) {
            continue;
        }
        let path = entry.path();
        let rel = if prefix.is_empty() {
            name.clone()
        } else {
            format!("{prefix}/{name}")
        };
        let kind = entry.file_type().map_err(snapshot_error)?;
        if kind.is_symlink() { return Err(InstallFailure::message(format!("Enlace no admitido: {rel}"))); }

        if kind.is_dir() {
            zip.add_directory(format!("{rel}/"), options)
                .map_err(|e| InstallFailure::message(format!("No se pudo escribir «{rel}»: {e}")))?;
            // Only the root level has entries worth skipping; deeper down a
            // `.boff-bin` is a name the player chose.
            add_dir(zip, &path, &rel, &[])?;
        } else if kind.is_file() {
            let mut input = std::fs::File::open(&path).map_err(snapshot_error)?;
            zip.start_file(&rel, options)
                .map_err(|e| InstallFailure::message(format!("No se pudo escribir «{rel}»: {e}")))?;
            std::io::copy(&mut input, zip)
                .map_err(|e| InstallFailure::message(format!("No se pudo escribir «{rel}»: {e}")))?;
        }
    }
    Ok(())
}

/// Snapshot an instance, or one world when `world` names a save folder.
#[tauri::command]
pub async fn backup_create(
    manager: tauri::State<'_, crate::install::InstallManager>,
    slug: String,
    world: Option<String>,
    label: String,
    app: tauri::AppHandle,
) -> Result<Backup, InstallFailure> {
    let _lease = manager.reserve(&slug).await?;
    let settings = settings::load(&app);
    let layout = Layout::new(&app, settings.game_dir())?;
    let instance = layout.instance(&slug).minecraft;
    if !instance.is_dir() {
        return Err(InstallFailure::message(
            "Este pack no está instalado todavía.",
        ));
    }

    // The world folder comes from the renderer, so it is joined rather than
    // concatenated — the same rule the Files tab follows.
    let (source, kind, skip): (PathBuf, &str, &[&str]) = match world.as_deref() {
        Some(folder) => {
            let dir = safe_join(&instance.join("saves"), folder)
                .ok_or_else(|| InstallFailure::message("Mundo no válido."))?;
            if !dir.is_dir() {
                return Err(InstallFailure::message("Ese mundo ya no existe."));
            }
            (dir, "world", &[])
        }
        None => (instance.clone(), "instance", &SKIP_AT_ROOT),
    };

    let dir = backups_dir(&layout, &slug);
    std::fs::create_dir_all(&dir)
        .map_err(|e| InstallFailure::message(format!("No se pudo crear la carpeta: {e}")))?;

    let id = timestamp_id(kind);
    let zip_path = dir.join(format!("{id}.zip"));
    // Written to a `.part` and renamed, so an interrupted backup never lands in
    // the list as a restorable snapshot that is actually a truncated zip.
    let temp = dir.join(format!("{id}.part"));

    {
        let file = std::fs::File::create(&temp)
            .map_err(|e| InstallFailure::message(format!("No se pudo crear la copia: {e}")))?;
        let mut zip = zip::ZipWriter::new(file);
        add_dir(&mut zip, &source, "", skip)?;
        zip.finish()
            .map_err(|e| InstallFailure::message(format!("No se pudo cerrar la copia: {e}")))?;
    }
    verify_zip(&temp)?;
    std::fs::rename(&temp, &zip_path)
        .map_err(|e| InstallFailure::message(format!("No se pudo guardar la copia: {e}")))?;

    let record = Backup {
        size_bytes: std::fs::metadata(&zip_path).map(|m| m.len()).unwrap_or(0),
        id: id.clone(),
        kind: kind.to_string(),
        label,
        created_at: chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true),
        world,
    };
    let json = serde_json::to_vec_pretty(&record)
        .map_err(|e| InstallFailure::message(format!("No se pudo describir la copia: {e}")))?;
    std::fs::write(dir.join(format!("{id}.json")), json)
        .map_err(|e| InstallFailure::message(format!("No se pudo guardar la copia: {e}")))?;

    Ok(record)
}

fn snapshot_error(e: impl std::fmt::Display) -> InstallFailure {
    InstallFailure::with_code(format!("Error de copia de seguridad: {e}"), "backup_failed")
}

fn verify_zip(path: &Path) -> Result<(), InstallFailure> {
    let mut zip = zip::ZipArchive::new(std::fs::File::open(path).map_err(snapshot_error)?).map_err(snapshot_error)?;
    for i in 0..zip.len() {
        let mut file = zip.by_index(i).map_err(snapshot_error)?;
        std::io::copy(&mut file, &mut std::io::sink()).map_err(snapshot_error)?;
    }
    Ok(())
}

pub fn backup_before_update(
    app: &tauri::AppHandle, layout: &Layout, slug: &str, from: &str, to: &str,
) -> Result<bool, InstallFailure> {
    if !settings::load(app).backup_before_update || from == to { return Ok(false); }
    let instance = layout.instance(slug).minecraft;
    let dir = backups_dir(layout, slug);
    std::fs::create_dir_all(&dir).map_err(snapshot_error)?;
    let id = timestamp_id("pre-update");
    let temp = dir.join(format!("{id}.part"));
    let path = dir.join(format!("{id}.zip"));
    let result = (|| {
        let mut zip = zip::ZipWriter::new(std::fs::File::create(&temp).map_err(snapshot_error)?);
        for name in ["saves", "config"] {
            let folder = instance.join(name);
            if folder.try_exists().map_err(snapshot_error)? {
                add_dir(&mut zip, &folder, name, &[]).map_err(|e| snapshot_error(e.message))?;
            }
        }
        let options = instance.join("options.txt");
        if options.try_exists().map_err(snapshot_error)? {
            zip.start_file("options.txt", zip::write::SimpleFileOptions::default()).map_err(snapshot_error)?;
            zip.write_all(&std::fs::read(options).map_err(snapshot_error)?).map_err(snapshot_error)?;
        }
        let file = zip.finish().map_err(snapshot_error)?;
        file.sync_all().map_err(snapshot_error)?;
        let size_bytes = file.metadata().map_err(snapshot_error)?.len();
        drop(file);
        verify_zip(&temp)?;
        std::fs::rename(&temp, &path).map_err(snapshot_error)?;
        let record = Backup {
            id: id.clone(), kind: "pre-update".into(), label: format!("{from} → {to}"),
            created_at: chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true),
            world: None, size_bytes,
        };
        std::fs::write(dir.join(format!("{id}.json")), serde_json::to_vec_pretty(&record).map_err(snapshot_error)?).map_err(snapshot_error)?;
        let _ = prune_kind(layout, slug, "pre-update-");
        Ok(true)
    })();
    if result.is_err() { let _ = std::fs::remove_file(temp); }
    result
}

/// Zip `mods/` and `config/` before a repair deletes them. Returns `Ok(false)`
/// without creating anything when neither exists. Unlike `backup_before_update`
/// it does not read the settings: the `backup_before_update` toggle governs
/// updates only, a repair always saves its copy. Any failure removes the `.part`
/// and returns an error, so the caller can abort before deleting.
pub fn backup_before_repair(layout: &Layout, slug: &str, label: &str) -> Result<bool, InstallFailure> {
    let instance = layout.instance(slug).minecraft;
    let folders: Vec<(&str, PathBuf)> = ["mods", "config"]
        .into_iter()
        .map(|name| (name, instance.join(name)))
        .filter(|(_, folder)| folder.exists())
        .collect();
    if folders.is_empty() {
        return Ok(false);
    }
    let dir = backups_dir(layout, slug);
    std::fs::create_dir_all(&dir).map_err(snapshot_error)?;
    let id = timestamp_id("pre-repair");
    let temp = dir.join(format!("{id}.part"));
    let path = dir.join(format!("{id}.zip"));
    let result = (|| {
        let mut zip = zip::ZipWriter::new(std::fs::File::create(&temp).map_err(snapshot_error)?);
        for (name, folder) in &folders {
            add_dir(&mut zip, folder, name, &[]).map_err(|e| snapshot_error(e.message))?;
        }
        let file = zip.finish().map_err(snapshot_error)?;
        file.sync_all().map_err(snapshot_error)?;
        let size_bytes = file.metadata().map_err(snapshot_error)?.len();
        drop(file);
        verify_zip(&temp)?;
        std::fs::rename(&temp, &path).map_err(snapshot_error)?;
        let record = Backup {
            id: id.clone(), kind: "pre-repair".into(), label: label.to_string(),
            created_at: chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true),
            world: None, size_bytes,
        };
        std::fs::write(dir.join(format!("{id}.json")), serde_json::to_vec_pretty(&record).map_err(snapshot_error)?).map_err(snapshot_error)?;
        let _ = prune_kind(layout, slug, "pre-repair-");
        Ok(true)
    })();
    if result.is_err() { let _ = std::fs::remove_file(temp); }
    result
}

/// Remove old backups of one kind (`prefix` is the id stem prefix, e.g.
/// `pre-update-`), keeping only the three most recent. Other kinds are untouched.
fn prune_kind(layout: &Layout, slug: &str, prefix: &str) -> Result<(), InstallFailure> {
    let dir = backups_dir(layout, slug);
    let retain_count = 3;

    let Ok(entries) = std::fs::read_dir(&dir) else {
        return Ok(());
    };

    let mut found: Vec<(String, String)> = Vec::new();
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) != Some("json") {
            continue;
        }
        let Some(stem) = path.file_stem().and_then(|s| s.to_str()) else {
            continue;
        };
        if !stem.starts_with(prefix) {
            continue;
        }
        if let Ok(raw) = std::fs::read(&path) {
            if let Ok(record) = serde_json::from_slice::<Backup>(&raw) {
                found.push((record.created_at, stem.to_string()));
            }
        }
    }

    found.sort_by(|a, b| b.0.cmp(&a.0));
    for (_, stem) in found.iter().skip(retain_count) {
        let _ = std::fs::remove_file(dir.join(format!("{}.zip", stem)));
        let _ = std::fs::remove_file(dir.join(format!("{}.json", stem)));
    }
    Ok(())
}

/// Every snapshot for this pack, newest first.
#[tauri::command]
pub async fn backup_list(slug: String, app: tauri::AppHandle) -> Result<Vec<Backup>, InstallFailure> {
    let settings = settings::load(&app);
    let layout = Layout::new(&app, settings.game_dir())?;
    let dir = backups_dir(&layout, &slug);
    let Ok(entries) = std::fs::read_dir(&dir) else {
        return Ok(Vec::new());
    };

    let mut out: Vec<Backup> = Vec::new();
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) != Some("json") {
            continue;
        }
        // A sidecar whose zip is gone is not offered: restoring it would fail
        // at the point the player has already committed to it.
        let Some(stem) = path.file_stem().and_then(|s| s.to_str()) else {
            continue;
        };
        if !dir.join(format!("{stem}.zip")).is_file() {
            continue;
        }
        let Ok(raw) = std::fs::read(&path) else { continue };
        // A corrupt sidecar is skipped rather than failing the whole list —
        // one bad file must not hide every good backup the player has.
        if let Ok(record) = serde_json::from_slice::<Backup>(&raw) {
            out.push(record);
        }
    }
    out.sort_by(|a, b| b.created_at.cmp(&a.created_at));
    Ok(out)
}

#[tauri::command]
pub async fn backup_delete(
    slug: String,
    id: String,
    app: tauri::AppHandle,
) -> Result<(), InstallFailure> {
    let settings = settings::load(&app);
    let layout = Layout::new(&app, settings.game_dir())?;
    let id = safe_id(&id).ok_or_else(|| InstallFailure::message("Copia no válida."))?;
    let dir = backups_dir(&layout, &slug);
    let _ = std::fs::remove_file(dir.join(format!("{id}.zip")));
    let _ = std::fs::remove_file(dir.join(format!("{id}.json")));
    Ok(())
}

/// Put a snapshot back.
///
/// A world restore REPLACES the save directory rather than merging into it: a
/// world is a set of region files that reference each other, and merging a new
/// backup over a newer world leaves chunks from both, which the game reads as
/// corruption. An instance restore overwrites file by file and leaves anything
/// the snapshot does not mention, because wiping the instance would also take
/// the other worlds with it.
#[tauri::command]
pub async fn backup_restore(
    manager: tauri::State<'_, crate::install::InstallManager>,
    slug: String,
    id: String,
    app: tauri::AppHandle,
) -> Result<(), InstallFailure> {
    let _lease = manager.reserve(&slug).await?;
    let settings = settings::load(&app);
    let layout = Layout::new(&app, settings.game_dir())?;
    let id = safe_id(&id).ok_or_else(|| InstallFailure::message("Copia no válida."))?;
    let dir = backups_dir(&layout, &slug);

    let raw = std::fs::read(dir.join(format!("{id}.json")))
        .map_err(|_| InstallFailure::message("Esa copia ya no existe."))?;
    let record: Backup = serde_json::from_slice(&raw)
        .map_err(|e| InstallFailure::message(format!("La copia está dañada: {e}")))?;

    let instance = layout.instance(&slug).minecraft;
    let target = match record.world.as_deref() {
        Some(folder) if !folder.contains(['/', '\\']) => safe_join(&instance.join("saves"), folder)
            .ok_or_else(|| snapshot_error("Mundo no válido"))?,
        Some(_) => return Err(snapshot_error("Mundo no válido")),
        None => instance,
    };
    restore_snapshot(&dir.join(format!("{id}.zip")), &target, record.world.is_some())
}

fn copy_current(source: &Path, stage: &Path) -> Result<(), InstallFailure> {
    for entry in std::fs::read_dir(source).map_err(snapshot_error)? {
        let entry = entry.map_err(snapshot_error)?;
        let dest = stage.join(entry.file_name());
        let kind = entry.file_type().map_err(snapshot_error)?;
        if kind.is_dir() {
            std::fs::create_dir(&dest).map_err(snapshot_error)?;
            copy_current(&entry.path(), &dest)?;
        } else if kind.is_file() {
            std::fs::copy(entry.path(), dest).map_err(snapshot_error)?;
        } else { return Err(snapshot_error("Enlace no admitido")); }
    }
    Ok(())
}

// The sibling .previous directory is the recovery record if the process dies between renames.
fn restore_snapshot(path: &Path, target: &Path, world: bool) -> Result<(), InstallFailure> {
    let parent = target.parent().ok_or_else(|| snapshot_error("Destino no válido"))?;
    std::fs::create_dir_all(parent).map_err(snapshot_error)?;
    let name = target.file_name().ok_or_else(|| snapshot_error("Destino no válido"))?.to_string_lossy();
    let previous = parent.join(format!(".{name}.boff-previous"));
    if previous.try_exists().map_err(snapshot_error)? {
        if target.try_exists().map_err(snapshot_error)? { return Err(snapshot_error(previous.display())); }
        std::fs::rename(&previous, target).map_err(snapshot_error)?;
    }
    let mut archive = zip::ZipArchive::new(std::fs::File::open(path).map_err(snapshot_error)?).map_err(snapshot_error)?;
    let stage = parent.join(format!(".boff-restore-{}", uuid::Uuid::new_v4()));
    std::fs::create_dir(&stage).map_err(snapshot_error)?;
    let result = (|| {
        let exists = target.try_exists().map_err(snapshot_error)?;
        // Instance snapshots are overlays (pre-update archives only contain selected paths).
        if exists && !world { copy_current(target, &stage)?; }
        for i in 0..archive.len() {
            let mut entry = archive.by_index(i).map_err(snapshot_error)?;
            let name = entry.name().replace('\\', "/");
            let dest = safe_join(&stage, name.trim_end_matches('/')).ok_or_else(|| snapshot_error(&name))?;
            if entry.is_dir() {
                std::fs::create_dir_all(dest).map_err(snapshot_error)?;
            } else {
                if let Some(parent) = dest.parent() { std::fs::create_dir_all(parent).map_err(snapshot_error)?; }
                let mut file = std::fs::File::create(dest).map_err(snapshot_error)?;
                std::io::copy(&mut entry, &mut file).map_err(snapshot_error)?;
                file.sync_all().map_err(snapshot_error)?;
            }
        }
        if world && !crate::worlds::valid_level(&stage) { return Err(snapshot_error("level.dat")); }
        if exists { std::fs::rename(target, &previous).map_err(snapshot_error)?; }
        if let Err(error) = std::fs::rename(&stage, target) {
            if exists { std::fs::rename(&previous, target).map_err(snapshot_error)?; }
            return Err(snapshot_error(error));
        }
        if exists { let _ = std::fs::remove_dir_all(&previous); }
        Ok(())
    })();
    if result.is_err() { let _ = std::fs::remove_dir_all(stage); }
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_id_can_never_become_a_path() {
        assert!(safe_id("world-20260801-120000").is_some());
        // Every shape that would escape the backups directory.
        assert!(safe_id("../../etc/passwd").is_none());
        assert!(safe_id("a/b").is_none());
        assert!(safe_id("a.zip").is_none());
        assert!(safe_id("").is_none());
        assert!(safe_id(&"a".repeat(200)).is_none());
    }

    #[test]
    fn the_generated_id_has_no_character_windows_refuses() {
        let id = timestamp_id("world");
        assert!(id.starts_with("world-"));
        assert!(!id.contains(':'));
        assert!(safe_id(&id).is_some(), "a generated id must survive its own filter");
    }

    #[test]
    fn a_round_trip_restores_every_file_and_the_empty_dirs() {
        let root = std::env::temp_dir().join(format!("boff-backup-{}", uuid::Uuid::new_v4()));
        let source = root.join("src");
        std::fs::create_dir_all(source.join("config")).unwrap();
        std::fs::create_dir_all(source.join("empty")).unwrap();
        std::fs::create_dir_all(source.join(crate::install::paths::BIN)).unwrap();
        std::fs::write(source.join("config/a.json"), "{\"fov\":90}").unwrap();
        std::fs::write(source.join(crate::install::paths::BIN).join("n.dll"), "x").unwrap();

        let zip_path = root.join("out.zip");
        {
            let file = std::fs::File::create(&zip_path).unwrap();
            let mut zip = zip::ZipWriter::new(file);
            add_dir(&mut zip, &source, "", &SKIP_AT_ROOT).unwrap();
            zip.finish().unwrap();
        }

        let dest = root.join("dest");
        std::fs::create_dir_all(&dest).unwrap();
        verify_zip(&zip_path).unwrap();
        restore_snapshot(&zip_path, &dest, false).unwrap();
        assert!(restore_snapshot(&zip_path, &dest, true).is_err());
        std::fs::write(&zip_path, b"truncated").unwrap();
        assert!(restore_snapshot(&zip_path, &dest, true).is_err());
        assert!(restore_snapshot(&zip_path, &dest, false).is_err());
        assert_eq!(
            std::fs::read_to_string(dest.join("config/a.json")).unwrap(),
            "{\"fov\":90}"
        );
        assert!(dest.join("empty").is_dir(), "an empty folder must survive");
        // Natives are regenerated on every launch; carrying them would double
        // the size of every snapshot for nothing.
        assert!(
            !dest.join(crate::install::paths::BIN).exists(),
            "the natives dir must be skipped at the root"
        );

        let _ = std::fs::remove_dir_all(&root);
    }

    fn temp_layout() -> (PathBuf, Layout) {
        let root = std::env::temp_dir().join(format!("boff-repair-bk-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&root).unwrap();
        (root.clone(), Layout::for_tests(root))
    }

    fn list_ids(layout: &Layout, slug: &str, ext: &str) -> Vec<String> {
        let Ok(rd) = std::fs::read_dir(backups_dir(layout, slug)) else { return vec![] };
        rd.flatten()
            .filter(|e| e.path().extension().and_then(|x| x.to_str()) == Some(ext))
            .map(|e| e.file_name().to_string_lossy().to_string())
            .collect()
    }

    fn write_sidecar(layout: &Layout, slug: &str, id: &str, kind: &str, created: &str) {
        let dir = backups_dir(layout, slug);
        std::fs::create_dir_all(&dir).unwrap();
        let record = Backup {
            id: id.into(), kind: kind.into(), label: "x".into(),
            created_at: created.into(), world: None, size_bytes: 0,
        };
        std::fs::write(dir.join(format!("{id}.json")), serde_json::to_vec(&record).unwrap()).unwrap();
        std::fs::write(dir.join(format!("{id}.zip")), b"z").unwrap();
    }

    #[test]
    fn repair_backup_contains_mods_and_config_and_restores_them() {
        let (root, layout) = temp_layout();
        let instance = layout.instance("pk").minecraft;
        std::fs::create_dir_all(instance.join("mods")).unwrap();
        std::fs::create_dir_all(instance.join("config")).unwrap();
        std::fs::write(instance.join("mods/mine.jar"), "jar").unwrap();
        std::fs::write(instance.join("config/a.toml"), "x=1").unwrap();

        assert!(backup_before_repair(&layout, "pk", "1.0").unwrap());
        let zips = list_ids(&layout, "pk", "zip");
        assert_eq!(zips.len(), 1);
        let dir = backups_dir(&layout, "pk");
        let mut archive = zip::ZipArchive::new(std::fs::File::open(dir.join(&zips[0])).unwrap()).unwrap();
        let names: Vec<String> = (0..archive.len()).map(|i| archive.by_index(i).unwrap().name().to_string()).collect();
        assert!(names.iter().any(|n| n == "mods/mine.jar"), "{names:?}");
        assert!(names.iter().any(|n| n == "config/a.toml"), "{names:?}");
        let sidecars = list_ids(&layout, "pk", "json");
        assert_eq!(sidecars.len(), 1);
        let record: Backup = serde_json::from_slice(&std::fs::read(dir.join(&sidecars[0])).unwrap()).unwrap();
        assert_eq!(record.kind, "pre-repair");
        assert_eq!(record.label, "1.0");
        assert!(list_ids(&layout, "pk", "part").is_empty());

        std::fs::remove_file(instance.join("mods/mine.jar")).unwrap();
        restore_snapshot(&dir.join(&zips[0]), &instance, false).unwrap();
        assert_eq!(std::fs::read_to_string(instance.join("mods/mine.jar")).unwrap(), "jar");
        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn repair_skips_backup_when_nothing_to_back_up() {
        let (root, layout) = temp_layout();
        std::fs::create_dir_all(layout.instance("pk").minecraft.join("saves")).unwrap();
        assert!(!backup_before_repair(&layout, "pk", "1.0").unwrap());
        assert!(!backups_dir(&layout, "pk").exists());
        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn repair_backup_ignores_the_backup_before_update_setting() {
        // The function takes no settings and no AppHandle, so the toggle cannot
        // reach it: with no settings file at all the copy is still written.
        let (root, layout) = temp_layout();
        let instance = layout.instance("pk").minecraft;
        std::fs::create_dir_all(instance.join("config")).unwrap();
        std::fs::write(instance.join("config/a.toml"), "x").unwrap();
        assert!(backup_before_repair(&layout, "pk", "1.0").unwrap());
        assert_eq!(list_ids(&layout, "pk", "zip").len(), 1);
        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn repair_backup_failure_removes_the_part_file() {
        let (root, layout) = temp_layout();
        let instance = layout.instance("pk").minecraft;
        std::fs::create_dir_all(&instance).unwrap();
        // mods is a FILE, so add_dir's read_dir fails after the .part exists.
        std::fs::write(instance.join("mods"), "not a dir").unwrap();
        assert!(backup_before_repair(&layout, "pk", "1.0").is_err());
        assert!(list_ids(&layout, "pk", "part").is_empty());
        assert!(list_ids(&layout, "pk", "zip").is_empty());
        assert!(list_ids(&layout, "pk", "json").is_empty());
        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn prune_pre_repair_keeps_three_and_leaves_pre_update() {
        let (root, layout) = temp_layout();
        for i in 0..4 {
            write_sidecar(&layout, "pk", &format!("pre-repair-{i}"), "pre-repair", &format!("2026-01-0{}T00:00:00Z", i + 1));
        }
        for i in 0..2 {
            write_sidecar(&layout, "pk", &format!("pre-update-{i}"), "pre-update", &format!("2026-01-0{}T00:00:00Z", i + 1));
        }
        prune_kind(&layout, "pk", "pre-repair-").unwrap();
        let json = list_ids(&layout, "pk", "json");
        assert_eq!(json.iter().filter(|n| n.starts_with("pre-repair-")).count(), 3);
        assert_eq!(json.iter().filter(|n| n.starts_with("pre-update-")).count(), 2);
        assert!(!json.contains(&"pre-repair-0.json".to_string()), "the oldest goes");
        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn prune_pre_update_leaves_pre_repair() {
        let (root, layout) = temp_layout();
        for i in 0..4 {
            write_sidecar(&layout, "pk", &format!("pre-update-{i}"), "pre-update", &format!("2026-01-0{}T00:00:00Z", i + 1));
        }
        for i in 0..4 {
            write_sidecar(&layout, "pk", &format!("pre-repair-{i}"), "pre-repair", &format!("2026-01-0{}T00:00:00Z", i + 1));
        }
        prune_kind(&layout, "pk", "pre-update-").unwrap();
        let json = list_ids(&layout, "pk", "json");
        assert_eq!(json.iter().filter(|n| n.starts_with("pre-update-")).count(), 3);
        assert_eq!(json.iter().filter(|n| n.starts_with("pre-repair-")).count(), 4);
        let _ = std::fs::remove_dir_all(&root);
    }
}
