// Launcher preferences — the Rust side of `Settings` in
// apps/desktop/src/services/types.ts.
//
// Plain JSON in the app CONFIG dir, deliberately not the keyring: there is no
// secret here. Putting a memory slider in the OS credential store would be as
// wrong as putting a refresh token in a file.

use std::path::PathBuf;

use serde::{Deserialize, Serialize};

use crate::install::InstallFailure;

const FILE: &str = "settings.json";
const PLAYS_FILE: &str = "plays.json";
const PLAYTIME_FILE: &str = "playtime.json";

/// Matches types.ts's `Settings` field for field. `gameDir` empty means "use the
/// default app-data location" — an absent field and a blank one must mean the
/// same thing, or a hand-edited file bricks the launcher.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub memory_mib: u32,
    pub java_path: Option<String>,
    pub game_dir: String,
    pub close_on_launch: bool,
    pub keep_logs: bool,
    /// How many previous versions stay revertible. Cheap: a retained
    /// version is one marker (~40 KB of JSON), never a copy of the instance
    /// tree, because the blobs it names already live in the shared
    /// content-addressed cache. `#[serde(default)]` so a settings.json written
    /// by the previous build loads instead of resetting every preference.
    #[serde(default = "default_retain")]
    pub retain_versions: u32,
    /// When true, `memory_mib` is ignored and the heap is sized by
    /// `install::runtime::recommended_heap_mib` from the pack's mod count and
    /// this machine's RAM. A separate flag rather than a sentinel value in
    /// `memory_mib` so switching automatic OFF restores the number the player
    /// had chosen instead of resetting the slider.
    #[serde(default)]
    pub memory_auto: bool,
    /// UI language ("es" | "en"). Rust never reads it — the renderer's i18n store
    /// owns the choice — but it round-trips through here so it persists in the
    /// same settings.json as everything else. `#[serde(default)]` fills a file
    /// written before i18n with "es".
    #[serde(default = "default_locale")]
    pub locale: String,
    /// Pack-grid layout ("card" | "compact" | "row"). Rust never reads it — the
    /// renderer owns the choice — but it persists in the same settings.json.
    /// `#[serde(default = "default_pack_layout")]` so an older file loads unchanged.
    #[serde(default = "default_pack_layout")]
    pub pack_layout: String,
    /// Whether to automatically backup saves/config before updating a pack.
    /// `#[serde(default = "default_true")]` so old files keep the feature enabled.
    #[serde(default = "default_true")]
    pub backup_before_update: bool,
    /// Per-emulator-kind exe path overrides (`"mgba"` → path). A manual
    /// "Locate…" writes here; detection falls back to EmuDeck/common dirs/PATH
    /// when a kind has no override. `#[serde(default)]` so a settings.json
    /// without the key loads unchanged.
    #[serde(default)]
    pub emulator_paths: std::collections::HashMap<String, String>,
    /// The player's ROM-library roots, searched first by the auto-scan. EmuDeck prompts the user for this folder, so a manual list is
    /// the primary path (with the EmuDeck-layout drive scan only as a fallback).
    #[serde(default)]
    pub rom_dirs: Vec<String>,
    /// Webview zoom, as a factor (0.9 | 1.0 | 1.1 | 1.25). Rust never reads it —
    /// the renderer applies it through the webview's own `setZoom` — but it
    /// persists here with the rest.
    ///
    /// Zoom rather than a font scale because every size in the UI is a hardcoded
    /// px value in a Tailwind arbitrary class (238 of them), which no root
    /// font-size can move. Chromium's zoom scales text, spacing and icons
    /// together, which is also what keeps the layout coherent instead of
    /// bursting rows that were laid out around their text.
    #[serde(default = "default_ui_scale")]
    pub ui_scale: f32,
    /// JVM tuning flags applied to every pack that has not set its own. Stored
    /// raw and sanitized on the way OUT (`runtime::resolve`), not on the way in:
    /// a player who pastes a flag the allowlist refuses should still see what
    /// they pasted in Ajustes rather than have the field silently eat it.
    ///
    /// Never contains `-Xmx` — that is `memory_mib`, and `jvm_args::judge`
    /// rejects it because the resolved heap is appended last and would win.
    /// `#[serde(default)]` so a settings.json without the key loads unchanged.
    #[serde(default)]
    pub jvm_args: Vec<String>,
    /// Whether the app may send crash reports. OPT-IN, so `#[serde(default)]`
    /// (false) is load-bearing twice over: a settings.json written before this
    /// option existed must load as OFF, and so must a hand-edited file that
    /// drops the key. Consent is never inferred from a missing field.
    ///
    /// Read by `crash_reports::set_enabled` at startup and on every save; the
    /// renderer keeps its own copy of the same flag.
    #[serde(default)]
    pub crash_reports: bool,
    /// Whether the app may send anonymous telemetry (install/launch/crash rates,
    /// tool usage). OPT-IN, so `#[serde(default)]` (false) means an existing
    /// settings.json written before this field existed loads as OFF. Consent is
    /// never inferred from a missing field.
    ///
    /// Read by `telemetry::set_enabled` at startup; the renderer keeps its own
    /// copy of the same flag.
    #[serde(default)]
    pub telemetry: bool,
    /// Whether the player's Discord profile shows what they are playing. ON by
    /// default, for an older settings.json too: it goes to the Discord open on
    /// this machine, never to us. Read by `discord::apply`.
    #[serde(default = "default_true")]
    pub discord_presence: bool,
}

/// 1.0. Deliberately not "whatever the OS DPI suggests": Tauri already applies
/// the system scale factor, so reading it again here would compound it.
fn default_ui_scale() -> f32 {
    1.0
}

fn default_true() -> bool {
    true
}

fn default_retain() -> u32 {
    crate::install::instance::DEFAULT_RETAIN as u32
}

fn default_locale() -> String {
    "es".to_string()
}

fn default_pack_layout() -> String {
    "card".to_string()
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            // The sizing heuristic replaces this for a real pack, but 4 GiB
            // is the floor a modern modpack needs; anything lower reads as
            // "the launcher is broken" on first launch.
            memory_mib: 4096,
            // None = let the JVM policy find or install one.
            java_path: None,
            game_dir: String::new(),
            close_on_launch: false,
            keep_logs: true,
            retain_versions: default_retain(),
            // Off by default: the launcher must not silently change a heap size
            // a player already tuned. The per-pack panel is where the
            // heuristic is offered, and Ajustes can opt the global default in.
            memory_auto: false,
            locale: default_locale(),
            pack_layout: default_pack_layout(),
            // On by default: a safety net before major updates.
            backup_before_update: true,
            emulator_paths: std::collections::HashMap::new(),
            rom_dirs: Vec::new(),
            ui_scale: default_ui_scale(),
            // Empty, not a curated GC preset: a default the player never chose
            // is a default nobody can debug when the game behaves oddly.
            jvm_args: Vec::new(),
            // Off. The only defensible default for something that sends data
            // off the player's machine.
            crash_reports: false,
            // Off. The only defensible default for telemetry.
            telemetry: false,
            discord_presence: true,
        }
    }
}

impl Settings {
    /// The JVM heap flag, clamped to something a JVM will actually accept.
    /// A `-Xmx0m` from a corrupt settings file makes the game fail to start
    /// with a JVM error nobody will connect to a slider.
    pub fn xmx_arg(&self) -> String {
        format!("-Xmx{}M", self.memory_mib.clamp(512, 65536))
    }

    pub fn java_path(&self) -> Option<&str> {
        self.java_path.as_deref().map(str::trim).filter(|p| !p.is_empty())
    }

    /// Clamped: 0 would make every install unrevertable the instant it lands,
    /// and an absurd number turns the history file into a log nobody prunes.
    pub fn retain_versions(&self) -> usize {
        self.retain_versions.clamp(1, 20) as usize
    }

    pub fn game_dir(&self) -> Option<&str> {
        let dir = self.game_dir.trim();
        (!dir.is_empty()).then_some(dir)
    }
}

/// Settings live in the SAME root as everything else (`datadir::data_root`),
/// not in Tauri's `app_config_dir()`.
///
/// The two are NOT interchangeable: `app_config_dir()` resolves under the
/// bundle identifier, so writing `settings.json` there puts it in a folder
/// nothing else reads — the player's memory slider and game-dir override
/// silently back to defaults. Pointing both at one root also means "the
/// launcher's folder" is one place a player can back up or delete.
fn config_path(app: &tauri::AppHandle, name: &str) -> Result<PathBuf, InstallFailure> {
    let dir = crate::datadir::data_root(app).map_err(InstallFailure::message)?;
    Ok(dir.join(name))
}

fn file_path(app: &tauri::AppHandle) -> Result<PathBuf, InstallFailure> {
    config_path(app, FILE)
}

/// When each pack was last launched, keyed by pack id. Kept out of
/// `settings.json` because it is a log, not a preference: a corrupt entry here
/// must never cost the player their memory slider.
pub type Plays = std::collections::HashMap<String, String>;

pub fn plays_load(app: &tauri::AppHandle) -> Plays {
    config_path(app, PLAYS_FILE)
        .ok()
        .and_then(|path| std::fs::read_to_string(path).ok())
        .and_then(|raw| serde_json::from_str(&raw).ok())
        .unwrap_or_default()
}

/// Best-effort by design: failing to note a launch must never fail the launch.
pub fn record_play(app: &tauri::AppHandle, pack_id: &str) {
    let mut plays = plays_load(app);
    plays.insert(pack_id.to_string(), chrono::Utc::now().to_rfc3339());
    let Ok(path) = config_path(app, PLAYS_FILE) else {
        return;
    };
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    if let Ok(raw) = serde_json::to_string_pretty(&plays) {
        let _ = std::fs::write(path, raw);
    }
}

#[tauri::command]
pub fn plays_get(app: tauri::AppHandle) -> Plays {
    plays_load(&app)
}

/// Total playtime per pack in milliseconds, kept out of `settings.json` for the
/// same reason as plays.json: it is a log, not a preference.
pub type Playtime = std::collections::HashMap<String, u64>;

pub fn playtime_load(app: &tauri::AppHandle) -> Playtime {
    config_path(app, PLAYTIME_FILE)
        .ok()
        .and_then(|path| std::fs::read_to_string(path).ok())
        .and_then(|raw| serde_json::from_str(&raw).ok())
        .unwrap_or_default()
}

/// Best-effort accumulation of playtime. Failures are silently ignored to keep
/// the exit path clean.
pub fn add_playtime(app: &tauri::AppHandle, pack_id: &str, ms: u64) {
    let mut playtime = playtime_load(app);
    let current = playtime.entry(pack_id.to_string()).or_insert(0);
    *current = current.saturating_add(ms);
    let Ok(path) = config_path(app, PLAYTIME_FILE) else {
        return;
    };
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    if let Ok(raw) = serde_json::to_string_pretty(&playtime) {
        let _ = std::fs::write(path, raw);
    }
}

#[tauri::command]
pub fn playtime_get(app: tauri::AppHandle) -> Playtime {
    playtime_load(&app)
}

/// Never fails on a missing or unreadable file: settings are a convenience, and
/// a corrupt file must not stop anyone from playing. It IS overwritten by the
/// next save, which is the only way out of a bad hand-edit.
pub fn load(app: &tauri::AppHandle) -> Settings {
    let Ok(path) = file_path(app) else {
        return Settings::default();
    };
    std::fs::read_to_string(path)
        .ok()
        .and_then(|raw| serde_json::from_str(&raw).ok())
        .unwrap_or_default()
}

pub fn save(app: &tauri::AppHandle, settings: &Settings) -> Result<(), InstallFailure> {
    let path = file_path(app)?;
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| {
            InstallFailure::message(format!("No se pudo crear {}: {e}", parent.display()))
        })?;
    }
    let raw = serde_json::to_string_pretty(settings)
        .map_err(|e| InstallFailure::message(format!("Ajustes no serializables: {e}")))?;
    std::fs::write(&path, raw).map_err(|e| {
        InstallFailure::message(format!("No se pudo guardar {}: {e}", path.display()))
    })
}

#[tauri::command]
pub fn settings_get(app: tauri::AppHandle) -> Settings {
    load(&app)
}

#[tauri::command]
pub fn settings_set(app: tauri::AppHandle, settings: Settings) -> Result<Settings, InstallFailure> {
    save(&app, &settings)?;
    // Applied on the save rather than only at the next start: a consent toggle
    // that takes effect on relaunch is a consent toggle that lies.
    crate::crash_reports::set_enabled(settings.crash_reports);
    crate::discord::apply(&settings);
    Ok(settings)
}

// ── ROM library roots ────────────────────────────────────────────────────────

#[tauri::command]
pub fn rom_dirs_get(app: tauri::AppHandle) -> Vec<String> {
    load(&app).rom_dirs
}

/// Add a player-picked ROM folder. Validates it is a real directory and
/// de-duplicates. Returns the updated list.
#[tauri::command]
pub fn rom_dirs_add(app: tauri::AppHandle, dir: String) -> Result<Vec<String>, InstallFailure> {
    if !PathBuf::from(&dir).is_dir() {
        return Err(InstallFailure::message(format!(
            "No existe una carpeta en «{dir}»."
        )));
    }
    let mut s = load(&app);
    if !s.rom_dirs.iter().any(|d| d == &dir) {
        s.rom_dirs.push(dir);
    }
    save(&app, &s)?;
    Ok(s.rom_dirs)
}

#[tauri::command]
pub fn rom_dirs_remove(app: tauri::AppHandle, dir: String) -> Result<Vec<String>, InstallFailure> {
    let mut s = load(&app);
    s.rom_dirs.retain(|d| d != &dir);
    save(&app, &s)?;
    Ok(s.rom_dirs)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn heap_flag_is_clamped_in_both_directions() {
        let with = |memory_mib| Settings {
            memory_mib,
            ..Settings::default()
        };
        assert_eq!(with(0).xmx_arg(), "-Xmx512M");
        assert_eq!(with(1_000_000).xmx_arg(), "-Xmx65536M");
        assert_eq!(with(6144).xmx_arg(), "-Xmx6144M");
    }

    #[test]
    fn blank_strings_mean_unset() {
        let s = Settings {
            java_path: Some("   ".into()),
            game_dir: "  ".into(),
            ..Settings::default()
        };
        assert!(s.java_path().is_none());
        assert!(s.game_dir().is_none());
    }

    #[test]
    fn a_settings_file_from_the_previous_build_keeps_its_preferences() {
        // The trap: a missing `retainVersions` making the whole parse fail,
        // which `load()` swallows into Settings::default() — silently resetting
        // the player's memory slider and java path.
        let raw = r#"{"memoryMib":8192,"javaPath":"/opt/jdk/bin/java","gameDir":"",
            "closeOnLaunch":true,"keepLogs":false}"#;
        let s: Settings = serde_json::from_str(raw).expect("an old settings.json must still load");
        assert_eq!(s.memory_mib, 8192);
        assert_eq!(s.retain_versions(), 3);
        assert_eq!(s.java_path(), Some("/opt/jdk/bin/java"));
        // Automatic sizing must default OFF for an existing player: silently
        // re-sizing a heap they tuned is a change they cannot explain.
        assert!(!s.memory_auto);
        // And consent is never inherited from a file that predates the option.
        assert!(!s.crash_reports);
        assert!(s.discord_presence);
    }

    #[test]
    fn retention_is_clamped_so_zero_never_means_unrevertable() {
        let with = |retain_versions| Settings {
            retain_versions,
            ..Settings::default()
        };
        assert_eq!(with(0).retain_versions(), 1);
        assert_eq!(with(5).retain_versions(), 5);
        assert_eq!(with(9_999).retain_versions(), 20);
    }

    #[test]
    fn the_wire_shape_is_camel_case() {
        let raw = serde_json::to_string(&Settings::default()).unwrap();
        for key in [
            "memoryMib",
            "javaPath",
            "gameDir",
            "closeOnLaunch",
            "keepLogs",
            "retainVersions",
            "memoryAuto",
            "packLayout",
            "backupBeforeUpdate",
            "crashReports",
            "discordPresence",
        ] {
            assert!(raw.contains(key), "missing {key} in {raw}");
        }
    }
}
