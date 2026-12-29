//! Device facts for Dev. No identifiers, paths, network or custom executable probes.
use crate::{
    install::{self, paths::Layout, runtime},
    settings,
};
use serde_json::{json, Value};
use std::{
    fs,
    path::Path,
    sync::Mutex,
    time::{Duration, Instant},
};

fn small(path: &Path) -> Option<String> {
    let meta = path.symlink_metadata().ok()?;
    if !meta.is_file() || meta.len() > 64 * 1024 {
        return None;
    }
    fs::read_to_string(path).ok()
}
// Java's bundled runtime sometimes omits OS_ARCH. Read the PE machine field
// without executing user-configured Java binaries or passing them arguments.
fn binary_arch(root: &Path) -> Option<String> {
    use std::io::{Read, Seek, SeekFrom};
    let mut f = fs::File::open(root.join("bin/java.exe")).ok()?;
    let mut hdr = [0u8; 64];
    f.read_exact(&mut hdr).ok()?;
    if &hdr[..2] != b"MZ" {
        return None;
    }
    let offset = u32::from_le_bytes(hdr[60..64].try_into().ok()?);
    if offset > 1024 * 1024 {
        return None;
    }
    f.seek(SeekFrom::Start(offset.into())).ok()?;
    f.read_exact(&mut hdr[..6]).ok()?;
    if &hdr[..4] != b"PE\0\0" {
        return None;
    }
    Some(
        match u16::from_le_bytes([hdr[4], hdr[5]]) {
            0x8664 => "x86_64",
            0x014c => "x86",
            0xaa64 => "aarch64",
            _ => return None,
        }
        .into(),
    )
}
fn release(root: &Path) -> Option<(String, String)> {
    let raw = small(&root.join("release"))?;
    let field = |key: &str| {
        raw.lines()
            .find_map(|s| s.strip_prefix(key))
            .map(|x| x.trim_matches('"').chars().take(40).collect::<String>())
    };
    Some((
        field("JAVA_VERSION=")?,
        field("OS_ARCH=")
            .or_else(|| binary_arch(root))
            .unwrap_or_default(),
    ))
}
fn java(layout: &Layout, custom: Option<&str>, mc: &str) -> Value {
    let mut parts = mc.split('.').map(|s| s.parse::<u32>().ok());
    let major = parts.next().flatten();
    let minor = parts.next().flatten();
    let patch = parts.next().flatten().unwrap_or_default();
    let target = match (major, minor, patch) {
        (Some(1), Some(0..=16), _) => Some(8),
        (Some(1), Some(17), _) => Some(16),
        (Some(1), Some(18..=19), _) | (Some(1), Some(20), 0..=4) => Some(17),
        (Some(1), Some(20..=21), _) => Some(21),
        _ => None,
    };
    let number = |v: &str| {
        v.trim_start_matches("1.")
            .split(['.', '-', '_'])
            .next()?
            .parse::<u32>()
            .ok()
    };
    let found = if let Some(path) = custom {
        let p = Path::new(path);
        if p.is_absolute() && !path.starts_with(r"\\") && p.is_file() {
            p.parent().and_then(Path::parent).and_then(release)
        } else {
            None
        }
    } else {
        fs::read_dir(layout.shared_dir().join("jvm"))
            .ok()
            .into_iter()
            .flatten()
            .flatten()
            .filter_map(|e| release(&e.path()))
            .find(|(v, _)| target.is_some() && number(v) == target)
    };
    let (version, arch) = found.unzip();
    let compatible = target
        .zip(version.as_deref().and_then(number))
        .map(|(want, got)| {
            want == got && !matches!(arch.as_deref(), Some("x86" | "i386" | "i686"))
        });
    json!({"managed":custom.is_none(),"version":version,"arch":arch,"target":target,"compatible":compatible})
}

#[cfg(windows)]
fn adapters() -> Vec<Value> {
    use windows::Win32::Graphics::Dxgi::{CreateDXGIFactory1, IDXGIFactory1};
    let mut gpus = Vec::new();
    // SAFETY: the factory owns the enumeration and windows-rs manages COM lifetimes.
    unsafe {
        let Ok(factory) = CreateDXGIFactory1::<IDXGIFactory1>() else {
            return gpus;
        };
        for n in 0..16 {
            let Ok(a) = factory.EnumAdapters1(n) else {
                break;
            };
            let Ok(d) = a.GetDesc1() else { continue };
            if d.Flags & 2 != 0 {
                continue;
            }
            let name = String::from_utf16_lossy(&d.Description)
                .trim_end_matches('\0')
                .to_owned();
            let vendor = match d.VendorId {
                0x10de => "NVIDIA",
                0x1002 => "AMD",
                0x8086 => "Intel",
                _ => "Other",
            };
            let vram = d.DedicatedVideoMemory / 1048576;
            // Do not count shared system memory as VRAM, or infer the active GPU.
            let kind = if vendor == "NVIDIA" || name.contains("Arc A") || name.contains("RX ") {
                "dedicated"
            } else if vram < 1024 && matches!(vendor, "AMD" | "Intel") {
                "integrated"
            } else {
                "unknown"
            };
            gpus.push(json!({"name":name,"vendor":vendor,"kind":kind,"vram":vram,"shared":d.SharedSystemMemory/1048576}));
        }
    }
    gpus
}

#[cfg(windows)]
fn facts(root: &Path) -> Value {
    use std::{
        os::windows::process::CommandExt,
        process::{Command, Stdio},
        thread,
    };
    let mut result = json!({"gpus":adapters()});
    // Only the drive letter is passed. The script is fixed, noninteractive and bounded.
    let drive = root
        .to_str()
        .and_then(|s| s.get(0..2))
        .filter(|s| s.ends_with(':') && s.as_bytes()[0].is_ascii_alphabetic())
        .unwrap_or("");
    let Some(win) = std::env::var_os("SystemRoot") else {
        return result;
    };
    let mut proc =
        Command::new(Path::new(&win).join(r"System32\WindowsPowerShell\v1.0\powershell.exe"));
    proc.creation_flags(0x08000000)
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .stdout(Stdio::piped())
        .env("BOFF_GAME_DRIVE", drive)
        .args([
            "-NoLogo",
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            include_str!("device.ps1"),
        ]);
    if let Ok(mut child) = proc.spawn() {
        let start = Instant::now();
        loop {
            if matches!(child.try_wait(), Ok(Some(_))) {
                if let Ok(out) = child.wait_with_output() {
                    if let Ok(Value::Object(map)) = serde_json::from_slice(&out.stdout) {
                        result.as_object_mut().unwrap().extend(map);
                    }
                }
                break;
            }
            if start.elapsed() > Duration::from_secs(8) {
                let _ = child.kill();
                let _ = child.wait();
                break;
            }
            thread::sleep(Duration::from_millis(40));
        }
    }
    result
}
#[cfg(not(windows))]
fn facts(_root: &Path) -> Value {
    let cpu = fs::read_to_string("/proc/cpuinfo").ok().and_then(|s| {
        s.lines().find_map(|l| {
            l.strip_prefix("model name")?
                .split_once(':')
                .map(|(_, x)| x.trim().to_owned())
        })
    });
    json!({"cpu":cpu,"gpus":[]})
}
fn snapshot(layout: &Layout, refresh: bool) -> Value {
    static CACHE: Mutex<Option<(Instant, std::path::PathBuf, Value)>> = Mutex::new(None);
    let mut cache = CACHE.lock().unwrap_or_else(|e| e.into_inner());
    if refresh
        || !cache
            .as_ref()
            .is_some_and(|(t, p, _)| p == layout.root() && t.elapsed() < Duration::from_secs(300))
    {
        *cache = Some((
            Instant::now(),
            layout.root().to_owned(),
            facts(layout.root()),
        ));
    }
    let mut data = cache.as_ref().unwrap().2.clone();
    data["system"] = json!(format!(
        "{} · {}",
        std::env::consts::OS,
        std::env::consts::ARCH
    ));
    if data["threads"].is_null() {
        data["threads"] = json!(std::thread::available_parallelism().ok().map(|n| n.get()));
    }
    data["ram"] = json!(runtime::total_ram_mib());
    #[cfg(windows)]
    {
        data["available"] = json!(runtime::physical_memory().map(|x| x.1));
        use windows::core::HSTRING;
        use windows::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;
        let mut bytes = 0;
        // SAFETY: the path and output remain valid throughout the synchronous call.
        if unsafe {
            GetDiskFreeSpaceExW(
                &HSTRING::from(layout.root().as_os_str()),
                Some(&mut bytes),
                None,
                None,
            )
        }
        .is_ok()
        {
            data["free"] = json!(bytes / 1048576);
        }
    }
    #[cfg(target_os = "linux")]
    {
        data["available"] = json!(fs::read_to_string("/proc/meminfo").ok().and_then(|s| s
            .lines()
            .find_map(|l| l
                .strip_prefix("MemAvailable:")?
                .split_whitespace()
                .next()?
                .parse::<u64>()
                .ok()
                .map(|n| n / 1024))));
    }
    data
}
#[tauri::command]
pub async fn device_report(
    app: tauri::AppHandle,
    slug: Option<String>,
    refresh: bool,
) -> Result<Value, &'static str> {
    if app.config().identifier != "es.boffmedia.app.dev"
        || slug
            .as_deref()
            .is_some_and(|s| !crate::player_profiles::allowed(s))
    {
        return Err("invalid");
    }
    let settings = settings::load(&app);
    let layout = Layout::new(&app, settings.game_dir()).map_err(|_| "io")?;
    tauri::async_runtime::spawn_blocking(move||{
        let mut out=snapshot(&layout,refresh);
        if let Some(slug)=slug{
            let instance=layout.instance(&slug);
            let manifest=install::cached_runtime(&instance);
            let runtime=install::resolve_runtime(&settings,&instance,0,install::heap_hint(&manifest));
            let mc=fs::read(&instance.marker).ok().and_then(|s|serde_json::from_slice::<Value>(&s).ok()).and_then(|v|v["minecraft"].as_str().map(str::to_owned)).unwrap_or_default();
            out["pack"]=json!({"mc":mc,"mods":runtime.mod_count,"heap":runtime.heap_mib,"source":runtime.memory_source,
                "suggested":runtime.recommended_mib,"author":install::heap_hint(&manifest),
                "requirements":manifest["requirements"],"java":java(&layout,runtime.java_path.as_deref(),&mc)});
        }else{out["java"]=java(&layout,settings.java_path(),"");}
        out
    }).await.map_err(|_|"io")
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn java_release_only() {
        let path = std::env::temp_dir().join(uuid::Uuid::new_v4().to_string());
        fs::create_dir_all(path.join("bin")).unwrap();
        let executable = path.join("bin/java.exe");
        fs::write(&executable, b"unused").unwrap();
        fs::write(
            path.join("release"),
            "JAVA_VERSION=\"17.0.2\"\nOS_ARCH=\"amd64\"",
        )
        .unwrap();
        let layout = Layout::for_tests(path.clone());
        assert_eq!(
            java(&layout, executable.to_str(), "1.21.1")["compatible"],
            false
        );
        assert_eq!(
            java(&layout, executable.to_str(), "1.20.4")["compatible"],
            true
        );
        assert_eq!(
            java(&layout, executable.to_str(), "unknown")["compatible"],
            Value::Null
        );
        fs::remove_dir_all(path).unwrap();
    }
    #[test]
    #[ignore = "explicit local scan"]
    fn device_scan() {
        let layout = Layout::for_tests(std::env::current_dir().unwrap());
        let data = snapshot(&layout, true);
        println!("{}", data);
        #[cfg(windows)]
        {
            let root = std::path::PathBuf::from(std::env::var_os("APPDATA").unwrap())
                .join("Boffmedia Dev");
            let layout = Layout::for_tests(root);
            let j = java(&layout, None, "1.21.1");
            println!("Managed Java {}", j);
            let instance = layout.instance("local-pixelmon-wingull-2");
            let manifest = install::cached_runtime(&instance);
            let hint = install::heap_hint(&manifest);
            let runtime =
                install::resolve_runtime(&settings::Settings::default(), &instance, 0, hint);
            assert_eq!(hint, Some(8192));
            assert_eq!(runtime.recommended_mib, 8192);
            assert_eq!(runtime.heap_mib, 12288);
        }
        assert!(data["threads"].as_u64().unwrap() > 0);
        #[cfg(windows)]
        assert!(data["available"].as_u64().unwrap() > 0);
    }
}
