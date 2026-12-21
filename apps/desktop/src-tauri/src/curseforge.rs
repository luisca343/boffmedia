//! Only numeric CurseForge fingerprints leave the machine during identification.
//! A 32-bit match alone is insufficient: compare the upstream SHA-1 locally.
use crate::{
    api,
    install::{files, instance, paths::Layout, InstallFailure},
    local_packs,
};
use serde::Deserialize;
use serde_json::{json, Value};
use sha1::{Digest, Sha1};
use sha2::Sha512;
use tauri::Manager;

const ROOT: &str = "/packs/launcher/catalog/curseforge";
const LIMIT: u64 = 512 * 1024 * 1024;
type Result<T> = std::result::Result<T, InstallFailure>;

/// One typed failure per cause the player can act on. The codes are mirrored in
/// the renderer (components/pack/updateFailure.ts); tests pin them on both sides.
fn cf(code: &'static str) -> InstallFailure {
    let message = match code {
        "cf_session" => "Inicia sesión en Boffmedia para consultar CurseForge.",
        "cf_restricted" => "El autor solo permite descargar este archivo desde CurseForge.",
        "cf_invalid" => "El archivo de CurseForge no superó la verificación.",
        _ => "CurseForge no responde.",
    };
    InstallFailure {
        message: message.into(),
        needs_signin: false,
        code: Some(code.into()),
    }
}

/// Which failure an HTTP status means. A refused download of one file (400 or
/// 404 on files/{id}) is the author's distribution setting; anything else the
/// catalog cannot answer is "unavailable".
fn classify(status: u16, download: bool) -> &'static str {
    match status {
        401 | 403 => "cf_session",
        400 | 404 if download => "cf_restricted",
        _ => "cf_unavailable",
    }
}

fn checked(res: reqwest::Response, download: bool) -> Result<reqwest::Response> {
    let status = res.status();
    if status.is_success() {
        Ok(res)
    } else {
        Err(cf(classify(status.as_u16(), download)))
    }
}


async fn request(
    app: &tauri::AppHandle,
    suffix: &str,
    data: Option<Value>,
    download: bool,
) -> Result<reqwest::Response> {
    let path = format!("{ROOT}/{suffix}");
    // Only dev builds started by the local API harness receive this one-time
    // credential. It never authenticates against a deployed server.
    if app.config().identifier.ends_with(".dev") {
        if let (Ok(port), Ok(token)) = (
            std::env::var("BOFF_CF_DEV_PORT"),
            std::env::var("BOFF_CF_DEV_TOKEN"),
        ) {
            let port = port.parse::<u16>().map_err(|_| InstallFailure::message("port"))?;
            let client = reqwest::Client::builder()
                .no_proxy()
                .redirect(reqwest::redirect::Policy::none())
                .timeout(std::time::Duration::from_secs(300))
                .build()
                .map_err(|_| InstallFailure::message("client"))?;
            let url = format!("http://127.0.0.1:{port}{path}");
            let req = match data {
                Some(body) => client.post(url).json(&body),
                None => client.get(url),
            };
            let res = req
                .bearer_auth(token)
                .send()
                .await
                .map_err(|_| cf("cf_unavailable"))?;
            return checked(res, download);
        }
    }
    let state = app.state::<api::ApiState>();
    let res = match data {
        Some(body) => api::authed_post_json(&state, &path, &body).await,
        None => api::authed_get(&state, &path).await,
    };
    let res = res.map_err(|err| match err {
        api::ApiError::NeedsSignin(_) => cf("cf_session"),
        api::ApiError::Http { status, .. } => cf(classify(status, download)),
        _ => cf("cf_unavailable"),
    })?;
    checked(res, download)
}

fn fingerprint(bytes: &mut [u8]) -> u32 {
    let mut n = 0;
    for i in 0..bytes.len() {
        if !matches!(bytes[i], 9 | 10 | 13 | 32) {
            bytes[n] = bytes[i];
            n += 1;
        }
    }
    let mul = |x: u32| x.wrapping_mul(0x5bd1e995);
    let mut h = (n as u32) ^ 1;
    let body = n - n % 4;
    for i in (0..body).step_by(4) {
        let k = mul(u32::from_le_bytes([bytes[i], bytes[i + 1], bytes[i + 2], bytes[i + 3]]));
        h = mul(h) ^ mul(k ^ (k >> 24));
    }
    let tail = &bytes[body..n];
    if !tail.is_empty() {
        let mut x = [0; 4];
        x[..tail.len()].copy_from_slice(tail);
        h = mul(h ^ u32::from_le_bytes(x));
    }
    h = mul(h ^ (h >> 13));
    h ^ (h >> 15)
}

#[derive(Deserialize)]
struct Hit {
    fingerprint: u32,
    sha1: String,
    #[serde(flatten)]
    info: Value,
}

#[tauri::command]
pub async fn curseforge_identify(
    app: tauri::AppHandle,
    slug: String,
    hashes: Vec<String>,
) -> Result<Vec<Value>> {
    if hashes.len() > 40 {
        return Err(InstallFailure::message("batch"));
    }
    let dir = local_packs::safe_local_dir(&app, &slug)?;
    let layout =
        Layout::new(&app, crate::settings::load(&app).game_dir())?;
    let local = tauri::async_runtime::spawn_blocking(move || {
        let manifest = local_packs::read_manifest(&dir)?;
        let root = layout.instance(&slug).minecraft;
        let mut local = vec![];
        for file in &manifest.version.files {
            let hash = file.sha512.to_string().to_lowercase();
            let rel = instance::normalise(&file.path.to_string());
            if !hashes.contains(&hash) || !rel.starts_with("mods/") {
                continue;
            }
            let Some(path) = instance::safe_join(&root, &rel) else {
                continue;
            };
            let parked = instance::safe_join(&root, &format!("{rel}.disabled")).unwrap();
            for p in [path, parked, files::local_blob_path(&layout, &hash)] {
                if !std::fs::metadata(&p).is_ok_and(|m| m.is_file() && m.len() <= LIMIT) {
                    continue;
                }
                let Ok(mut bytes) = std::fs::read(p) else {
                    continue;
                };
                if files::hex(&Sha512::digest(&bytes)) != hash {
                    continue;
                }
                let sha1 = files::hex(&Sha1::digest(&bytes));
                local.push((hash, sha1, fingerprint(&mut bytes)));
                break;
            }
        }
        Ok::<_, InstallFailure>(local)
    })
    .await
    .map_err(|_| InstallFailure::message("worker"))??;
    if local.is_empty() {
        return Ok(vec![]);
    }
    let fps: Vec<_> = local.iter().map(|r| r.2).collect();
    let hits = request(&app, "fingerprints", Some(json!({"fingerprints":fps})), false)
        .await?
        .json::<Vec<Hit>>()
        .await
        .map_err(|_| cf("cf_unavailable"))?;
    Ok(hits
        .into_iter()
        .filter_map(|mut hit| {
            let entry = local
                .iter()
                .find(|r| r.2 == hit.fingerprint && r.1.eq_ignore_ascii_case(&hit.sha1))?;
            hit.info["sha512"] = json!(entry.0);
            Some(hit.info)
        })
        .collect())
}

#[tauri::command]
pub async fn curseforge_projects(app: tauri::AppHandle, ids: Vec<u32>) -> Result<Value> {
    request(&app, "projects", Some(json!({"ids":ids})), false)
        .await?
        .json()
        .await
        .map_err(|_| cf("cf_unavailable"))
}

#[tauri::command]
pub async fn curseforge_project(app: tauri::AppHandle, project_id: u32) -> Result<Value> {
    request(&app, &project_id.to_string(), None, false)
        .await?
        .json()
        .await
        .map_err(|_| cf("cf_unavailable"))
}

#[tauri::command]
pub async fn curseforge_versions(
    app: tauri::AppHandle,
    project_id: u32,
    game_version: String,
    loader: Option<String>,
) -> Result<Value> {
    let mut url = format!(
        "{project_id}/files?gameVersion={}",
        crate::catalog::encode(&game_version)
    );
    if let Some(loader) = loader {
        url.push_str(&format!("&loader={}", crate::catalog::encode(&loader)))
    }
    request(&app, &url, None, false)
        .await?
        .json()
        .await
        .map_err(|_| cf("cf_unavailable"))
}

pub async fn download(app: &tauri::AppHandle, project: i64, id: i64) -> Result<reqwest::Response> {
    request(app, &format!("{project}/files/{id}"), None, true).await
}

#[tauri::command]
pub async fn curseforge_resolve(
    app: tauri::AppHandle,
    project_id: i64,
    file_id: i64,
) -> Result<crate::catalog::ResolvedFile> {
    let mut response = download(&app, project_id, file_id).await?;
    let name = response
        .headers()
        .get("x-file-name")
        .and_then(|v| v.to_str().ok())
        .ok_or_else(|| cf("cf_invalid"))?;
    let file_name = percent_encoding::percent_decode_str(name)
        .decode_utf8()
        .map_err(|_| cf("cf_invalid"))?
        .into_owned();
    if file_name.contains(['/', '\\', ':']) || !file_name.to_lowercase().ends_with(".jar") {
        return Err(cf("cf_invalid"));
    }
    let expected = response
        .headers()
        .get("x-file-sha1")
        .and_then(|v| v.to_str().ok())
        .ok_or_else(|| cf("cf_invalid"))?
        .to_owned();
    let len = response
        .content_length()
        .filter(|n| *n > 0 && *n <= LIMIT)
        .ok_or_else(|| cf("cf_invalid"))?;
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| cf("cf_invalid"))? {
        if bytes.len() + chunk.len() > len as usize {
            return Err(cf("cf_invalid"));
        }
        bytes.extend_from_slice(&chunk)
    }
    if bytes.len() != len as usize
        || !files::hex(&Sha1::digest(&bytes)).eq_ignore_ascii_case(&expected)
    {
        return Err(cf("cf_invalid"));
    }
    let layout =
        Layout::new(&app, crate::settings::load(&app).game_dir())?;
    let sha512 = files::put_local_blob(&layout, &bytes)?;
    Ok(crate::catalog::ResolvedFile {
        sha512,
        file_name,
        file_size: len,
        source: json!({"kind":"curseforge","projectId":project_id,"fileId":file_id}),
    })
}

#[test]
fn curseforge_fingerprint_filters_only_ascii_whitespace() {
    assert_eq!(fingerprint(&mut b"he\nll\t o\r".to_vec()), 2788266382);
    assert_eq!(fingerprint(&mut b"hello".to_vec()), 2788266382);
}

#[test]
fn status_codes_map_to_cf_error_codes() {
    for status in [401, 403] {
        assert_eq!(classify(status, true), "cf_session");
        assert_eq!(classify(status, false), "cf_session");
    }
    for status in [400, 404] {
        assert_eq!(classify(status, true), "cf_restricted");
        assert_eq!(classify(status, false), "cf_unavailable");
    }
    for status in [429, 500, 502, 503] {
        assert_eq!(classify(status, true), "cf_unavailable");
        assert_eq!(classify(status, false), "cf_unavailable");
    }
}

#[test]
fn validation_failures_map_to_cf_invalid() {
    let json = serde_json::to_value(cf("cf_invalid")).unwrap();
    assert_eq!(json["code"], "cf_invalid");
    assert_eq!(json["needs_signin"], false);
    assert!(json["message"].as_str().is_some_and(|m| !m.is_empty()));
}
