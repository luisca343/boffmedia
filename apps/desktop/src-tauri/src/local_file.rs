//! Adding a file from the player's own disk to a local pack («Archivo del
//! ordenador» on the add-content page).
//!
//! The file is stored the way every other pack file with no public URL already
//! is: in the local blob store, referenced from the manifest by
//! `source: { kind: "override", blobSha512 }`. No new source kind — the install
//! pass already reads `override` entries from the local store first
//! (`install::files`, the same path an imported `.mrpack`'s overrides take).
//!
//! This command only PREPARES the entry (hash, size, store the bytes). Writing
//! it into the manifest stays with the renderer's `addFiles`, so a local file
//! goes through the same dedupe and version-bump as a catalog add.

use std::path::Path;

use serde::Serialize;
use sha2::{Digest, Sha512};
use tauri_plugin_dialog::DialogExt;

use crate::install::InstallFailure;

/// What the renderer needs to build a manifest entry for the file.
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LocalFile {
    pub file_name: String,
    pub sha512: String,
    pub file_size: u64,
    /// The manifest `source`, ready to store: `{ kind: "override", blobSha512 }`.
    pub source: serde_json::Value,
}

/// Only jars and zips can be a mod, shader, resource pack or datapack.
/// Case-insensitive: `Sodium.JAR` is what Windows hands back.
pub fn check_file_name(name: &str) -> Result<(), String> {
    let lower = name.to_lowercase();
    if lower.ends_with(".jar") || lower.ends_with(".zip") {
        Ok(())
    } else {
        Err(format!("«{name}» no es un .jar ni un .zip."))
    }
}

/// Lowercase hex SHA-512 — the form the manifest stores.
pub fn sha512_hex(bytes: &[u8]) -> String {
    let mut hasher = Sha512::new();
    hasher.update(bytes);
    crate::install::files::hex(&hasher.finalize())
}

/// The entry for bytes already read. Pure, so the hash and the shape of the
/// source can be tested without an app handle.
pub fn describe(file_name: &str, bytes: &[u8]) -> LocalFile {
    let sha512 = sha512_hex(bytes);
    LocalFile {
        file_name: file_name.to_string(),
        file_size: bytes.len() as u64,
        source: serde_json::json!({ "kind": "override", "blobSha512": sha512 }),
        sha512,
    }
}

/// `path` is the dropped file; `None` opens the native picker (filtered to
/// `.jar`/`.zip`). Resolves to `None` when the player cancels the picker.
#[tauri::command]
pub async fn local_file_prepare(
    app: tauri::AppHandle,
    path: Option<String>,
) -> Result<Option<LocalFile>, InstallFailure> {
    let source = match path {
        Some(p) => std::path::PathBuf::from(p),
        None => {
            let dialog = app.dialog().clone();
            let chosen = tauri::async_runtime::spawn_blocking(move || {
                dialog
                    .file()
                    .add_filter("Mod o paquete (.jar, .zip)", &["jar", "zip"])
                    .blocking_pick_file()
            })
            .await
            .map_err(|e| InstallFailure::message(format!("El selector se interrumpió: {e}")))?;
            let Some(picked) = chosen else {
                return Ok(None);
            };
            picked
                .into_path()
                .map_err(|e| InstallFailure::message(format!("Ruta inválida: {e}")))?
        }
    };

    let name = source
        .file_name()
        .and_then(|n| n.to_str())
        .map(str::to_string)
        .ok_or_else(|| InstallFailure::message("Ruta de archivo inválida.".to_string()))?;
    check_file_name(&name).map_err(InstallFailure::message)?;

    let settings = crate::settings::load(&app);
    let layout = crate::install::paths::Layout::new(&app, settings.game_dir())?;

    // Off the async runtime: a shader pack can be hundreds of MB.
    let prepared = tauri::async_runtime::spawn_blocking(move || -> Result<LocalFile, InstallFailure> {
        let bytes = read_file(&source)?;
        let entry = describe(&name, &bytes);
        crate::install::files::put_local_blob(&layout, &bytes)?;
        Ok(entry)
    })
    .await
    .map_err(|e| InstallFailure::message(format!("No se pudo leer el archivo: {e}")))??;

    Ok(Some(prepared))
}

fn read_file(path: &Path) -> Result<Vec<u8>, InstallFailure> {
    std::fs::read(path).map_err(|e| InstallFailure::message(format!("No se pudo leer el archivo: {e}")))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_jar_and_zip_in_any_case() {
        assert!(check_file_name("sodium.jar").is_ok());
        assert!(check_file_name("Shader Pack.ZIP").is_ok());
        assert!(check_file_name("a.b.Jar").is_ok());
    }

    #[test]
    fn rejects_everything_else() {
        assert!(check_file_name("notes.txt").is_err());
        assert!(check_file_name("mod.jar.disabled").is_err());
        assert!(check_file_name("jar").is_err());
        assert!(check_file_name("").is_err());
    }

    #[test]
    fn sha512_matches_the_known_vector_for_abc() {
        assert_eq!(
            sha512_hex(b"abc"),
            "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f"
        );
    }

    #[test]
    fn describe_stores_the_bytes_as_an_override_blob() {
        let entry = describe("my-mod.jar", b"abc");
        assert_eq!(entry.file_name, "my-mod.jar");
        assert_eq!(entry.file_size, 3);
        assert_eq!(entry.source["kind"], "override");
        assert_eq!(entry.source["blobSha512"], entry.sha512.as_str());
        assert_eq!(entry.sha512.len(), 128);
    }
}
