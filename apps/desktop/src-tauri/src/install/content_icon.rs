//! Read artwork as bytes only. No archive member is extracted onto disk.
use super::{
    instance::{safe_join, DISABLED_SUFFIX},
    paths::Layout,
};
use serde_json::Value;
use std::{
    fs::File,
    io::{Read, Seek},
    path::Path,
};
use zip::ZipArchive;

const META_LIMIT: u64 = 512 * 1024;
const IMAGE_LIMIT: u64 = 4 * 1024 * 1024;
static READS: tokio::sync::Semaphore = tokio::sync::Semaphore::const_new(4);

/// Declared paths are relative in loose ways: `/logo.png`, `./logo.png`, and
/// ParCool's `../parcool_logo.png` for a file at the archive root.
fn normalise(name: &str) -> &str {
    let mut name = name.trim_start_matches('/');
    while let Some(rest) = name.strip_prefix("../").or_else(|| name.strip_prefix("./")) {
        name = rest;
    }
    name
}

fn entry<R: Read + Seek>(zip: &mut ZipArchive<R>, name: &str, limit: u64) -> Option<Vec<u8>> {
    let file = zip.by_name(normalise(name)).ok()?;
    if file.size() > limit || file.is_dir() {
        return None;
    }
    let mut bytes = Vec::new();
    file.take(limit + 1).read_to_end(&mut bytes).ok()?;
    (bytes.len() as u64 <= limit).then_some(bytes)
}

fn icon_path(value: &Value) -> Option<&str> {
    if let Some(path) = value.as_str() {
        return Some(path);
    }
    value
        .as_object()?
        .iter()
        .filter_map(|(size, path)| Some((size.parse::<u32>().ok()?.abs_diff(96), path.as_str()?)))
        .min_by_key(|pair| pair.0)
        .map(|pair| pair.1)
}

fn inspect<R: Read + Seek>(reader: R) -> Option<String> {
    let mut zip = ZipArchive::new(reader).ok()?;
    let mut names = Vec::new();
    // Mod ids, for jars that declare no icon but keep one under their own
    // assets folder (Lootr: `assets/lootr/textures/logo.png`).
    let mut ids = Vec::new();
    for file in ["fabric.mod.json", "quilt.mod.json", "mcmod.info"] {
        let Some(json) = entry(&mut zip, file, META_LIMIT)
            .and_then(|b| serde_json::from_slice::<Value>(&b).ok())
        else {
            continue;
        };
        for key in [
            "/icon",
            "/quilt_loader/metadata/icon",
            "/0/logoFile",
            "/modList/0/logoFile",
            "/logoFile",
        ] {
            if let Some(path) = json.pointer(key).and_then(icon_path) {
                names.push(path.to_owned())
            }
        }
        if let Some(id) = json["id"].as_str() {
            ids.push(id.to_owned())
        }
    }
    for file in ["META-INF/neoforge.mods.toml", "META-INF/mods.toml"] {
        let Some(meta) = entry(&mut zip, file, META_LIMIT)
            .and_then(|b| String::from_utf8(b).ok())
            .and_then(|s| s.parse::<toml::Value>().ok())
        else {
            continue;
        };
        for item in meta
            .get("mods")
            .and_then(|v| v.as_array())
            .into_iter()
            .flatten()
            .chain(std::iter::once(&meta))
        {
            if let Some(path) = item.get("logoFile").and_then(|v| v.as_str()) {
                names.push(path.to_owned())
            }
            if let Some(id) = item.get("modId").and_then(|v| v.as_str()) {
                ids.push(id.to_owned())
            }
        }
    }
    for id in ids.iter().filter(|id| !id.is_empty() && !id.contains(['/', '\\', '.'])) {
        for file in ["icon.png", "logo.png", "textures/logo.png", "textures/icon.png"] {
            names.push(format!("assets/{id}/{file}"))
        }
    }
    names.extend(["pack.png", "icon.png", "logo.png"].map(String::from));
    for name in names.into_iter().take(32) {
        let Some(data) = entry(&mut zip, &name, IMAGE_LIMIT) else {
            continue;
        };
        if data.starts_with(b"\x89PNG\r\n\x1a\n")
            || data.starts_with(b"\xff\xd8\xff")
            || data.starts_with(b"GIF89a")
            || data.starts_with(b"GIF87a")
            || (data.starts_with(b"RIFF") && data.get(8..12) == Some(b"WEBP"))
        {
            return Some(crate::icons::as_data_url(&data, Path::new(&name)));
        }
    }
    None
}

fn read_icon(root: &Path, path: &str) -> Option<String> {
    let (dir, file) = path.split_once('/')?;
    if !matches!(dir, "mods" | "resourcepacks" | "shaderpacks" | "datapacks")
        || !matches!(
            file.to_ascii_lowercase().rsplit('.').next(),
            Some("jar" | "zip")
        )
    {
        return None;
    }
    let root = root.canonicalize().ok()?;
    let active = safe_join(&root, path)?;
    let source = if active.is_file() {
        active
    } else {
        safe_join(&root, &format!("{path}{DISABLED_SUFFIX}"))?
    };
    let source = source.canonicalize().ok()?;
    if !source.starts_with(root.join(dir)) || !source.is_file() {
        return None;
    }
    inspect(File::open(source).ok()?)
}

#[tauri::command]
pub async fn instance_content_icon(
    app: tauri::AppHandle,
    slug: String,
    path: String,
) -> Option<String> {
    let _permit = READS.acquire().await.ok()?;
    let settings = crate::settings::load(&app);
    let layout = Layout::new(&app, settings.game_dir()).ok()?;
    let root = layout.instance(&slug).minecraft;
    tauri::async_runtime::spawn_blocking(move || read_icon(&root, &path))
        .await
        .ok()
        .flatten()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Cursor, Write};
    fn archive(file: &str, body: &str, icon: &str) -> Cursor<Vec<u8>> {
        let mut zip = zip::ZipWriter::new(Cursor::new(Vec::new()));
        for (name, data) in [
            (file, body.as_bytes()),
            (icon, b"\x89PNG\r\n\x1a\n".as_slice()),
        ] {
            zip.start_file(name, zip::write::SimpleFileOptions::default())
                .unwrap();
            zip.write_all(data).unwrap();
        }
        zip.finish().unwrap()
    }
    #[test]
    fn loader_metadata_and_pack_art() {
        for (name, meta, path) in [
            (
                "fabric.mod.json",
                r#"{"icon":{"16":"small.png","96":"mod.png"}}"#,
                "mod.png",
            ),
            (
                "quilt.mod.json",
                r#"{"quilt_loader":{"metadata":{"icon":"q.png"}}}"#,
                "q.png",
            ),
            (
                "META-INF/mods.toml",
                "[[mods]]\nlogoFile='forge.png'",
                "forge.png",
            ),
            (
                "META-INF/neoforge.mods.toml",
                "[[mods]]\nlogoFile='neo.png'",
                "neo.png",
            ),
            ("mcmod.info", r#"[{"logoFile":"old.png"}]"#, "old.png"),
            ("pack.mcmeta", "{}", "pack.png"),
            (
                "META-INF/neoforge.mods.toml",
                "[[mods]]\nmodId='lootr'",
                "assets/lootr/textures/logo.png",
            ),
            ("fabric.mod.json", r#"{"id":"fab"}"#, "assets/fab/icon.png"),
            (
                "META-INF/neoforge.mods.toml",
                "[[mods]]\nlogoFile='../parcool_logo.png'",
                "parcool_logo.png",
            ),
        ] {
            assert!(inspect(archive(name, meta, path))
                .unwrap()
                .starts_with("data:image/png;base64,"));
        }
        assert!(inspect(Cursor::new(b"not a zip")).is_none());
    }
    #[test]
    fn parked_mod_and_path_boundaries() {
        let dir = std::env::temp_dir().join(uuid::Uuid::new_v4().to_string());
        std::fs::create_dir_all(dir.join("mods")).unwrap();
        let jar = dir.join("mods/one.jar.disabled");
        std::fs::write(
            &jar,
            archive("fabric.mod.json", "{}", "icon.png").into_inner(),
        )
        .unwrap();
        assert!(read_icon(&dir, "mods/one.jar").is_some());
        assert!(read_icon(&dir, "mods/../mods/one.jar").is_none());
        assert!(read_icon(&dir, "config/one.jar").is_none());
        std::fs::remove_file(jar).unwrap();
        std::fs::remove_dir(dir.join("mods")).unwrap();
        std::fs::remove_dir(dir).unwrap();
    }
}
