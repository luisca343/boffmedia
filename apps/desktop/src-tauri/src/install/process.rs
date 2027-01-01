// The game process: spawn, stream its output, know when it died.
//
// stdout and stderr are piped rather than inherited for two reasons. The
// obvious one is that a packaged GUI app has no terminal to inherit. The one
// that matters is that crash-report parsing is the highest-leverage support
// tool there is, and it needs the lines, not a console window nobody screenshots.
//
// A piped child that nobody reads FILLS ITS PIPE BUFFER AND HANGS, which looks
// exactly like the game freezing on the Mojang splash — hence one reader thread
// per stream, always, even when the log panel is closed.

use std::io::{BufRead, BufReader};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex, atomic::{AtomicBool, Ordering}, mpsc};

use serde::Serialize;
use tauri::Emitter;

use super::crash::{diagnose as diagnose_crash, Diagnosis, LogTail};
use super::progress::{log, EVENT_GAME_STATE};
use super::InstallFailure;
use crate::discord;

/// A game ready to be launched.
#[derive(Debug, Clone)]
pub enum Launchable {
    /// Minecraft via portablemc.
    Minecraft(portablemc::base::Game),
    /// External executable: the non-Minecraft launch path.
    External {
        exe: PathBuf,
        args: Vec<String>,
        cwd: PathBuf,
    },
}

#[derive(Clone, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum GameStatePayload {
    Idle,
    Preparing,
    #[serde(rename_all = "camelCase")]
    Running {
        pid: u32,
        since: u64,
    },
    #[serde(rename_all = "camelCase")]
    Crashed {
        exit_code: i32,
        /// The plain-language verdict, when the log tail matched a known
        /// signature. `None` (null in JSON) means "it crashed and we do not
        /// know why", which the UI must say instead of inventing a cause.
        diagnosis: Option<Diagnosis>,
    },
}

/// A live game. Held in the install manager so `stop_game` has something to
/// kill and a second `launch_pack` can refuse rather than start a duplicate.
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Run {
    pub pack_id: String,
    pub run_id: String,
    pub details: Option<serde_json::Value>,
}

#[derive(Clone, Serialize)]
pub struct RunEvent {
    #[serde(flatten)]
    run: Run,
    #[serde(flatten)]
    state: GameStatePayload,
}

pub struct RunningGame {
    pub(super) lease: Option<super::InstallGuard>,
    pub(super) session: Option<super::InstallGuard>,
    pub event: RunEvent,
    stopped: Arc<AtomicBool>,
    pub pid: u32,
    pub since: u64,
    child: Arc<Mutex<Child>>,
}

impl RunningGame {
    /// True once the process has exited. Cheap, non-blocking — used to decide
    /// whether a pack is "running" without waiting on it.
    pub fn has_exited(&self) -> bool {
        self.child
            .lock()
            .ok()
            .and_then(|mut c| c.try_wait().ok())
            .flatten()
            .is_some()
    }

    /// SIGKILL / TerminateProcess. There is no graceful path: Minecraft has no
    /// IPC to ask it to quit, and a player pressing "stop" has already decided.
    pub fn run_id(&self) -> &str { &self.event.run.run_id }

    pub fn kill(&self) -> Result<(), InstallFailure> {
        let mut child = self
            .child
            .lock()
            .map_err(|_| InstallFailure::message("El proceso del juego no responde."))?;
        match child.kill() {
            Ok(()) => { self.stopped.store(true, Ordering::Release); Ok(()) },
            // Already gone between the check and the kill — the caller's goal
            // is met, so this is not an error.
            Err(err) if err.kind() == std::io::ErrorKind::InvalidInput => Ok(()),
            Err(err) => Err(InstallFailure::message(format!(
                "No se pudo detener el juego: {err}"
            ))),
        }
    }
}

fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or_default()
}

/// Spawn the game and wire up its output. Returns as soon as the process is
/// alive; everything after that arrives as `game://log` and `game://state`.
pub fn spawn(
    app: &tauri::AppHandle,
    game: &portablemc::base::Game,
    quick_play: Option<&str>,
    details: serde_json::Value,
    pack_id: String,
    shown: discord::Game,
) -> Result<RunningGame, InstallFailure> {
    let mut command: Command = game.command();
    // Only appended when the pack declares a server AND the pack's Minecraft
    // version supports it (resolve::supports_quick_play). Otherwise the command
    // is byte-for-byte an ordinary launch.
    if let Some(target) = quick_play {
        command.arg("--quickPlayMultiplayer").arg(target);
    }
    if !crate::settings::load(app).discord_presence {
        command.env(discord::GAME_ENV, "0");
    }
    command.stdout(Stdio::piped()).stderr(Stdio::piped());
    // The game reads nothing from stdin; leaving it inherited keeps a handle to
    // the launcher's own console alive on Windows.
    command.stdin(Stdio::null());

    let child = command.spawn().map_err(|e| {
        InstallFailure::message(format!(
            "No se pudo iniciar el juego con {}: {e}",
            game.jvm_file.display()
        ))
    })?;

    // Minecraft: crash diagnosis is on (crash.rs signature matching).
    Ok(wire_child(app, child, pack_id, Some(details), shown))
}

/// Launch an external game executable, e.g. an emulator. Shares all of the
/// piped-output / exit-watch / playtime machinery with the Minecraft path; the
/// only difference is that crash *diagnosis* is off — an emulator's nonzero exit
/// is reported generically ("process exited with code N"), never run through
/// Minecraft's signature table.
pub fn spawn_external(
    app: &tauri::AppHandle,
    exe: &std::path::Path,
    args: &[String],
    cwd: &std::path::Path,
    pack_id: String,
    shown: discord::Game,
) -> Result<RunningGame, InstallFailure> {
    let mut command = Command::new(exe);
    command.args(args).current_dir(cwd);
    command.stdout(Stdio::piped()).stderr(Stdio::piped());
    command.stdin(Stdio::null());

    let child = command.spawn().map_err(|e| {
        InstallFailure::message(format!(
            "No se pudo iniciar el emulador ({}): {e}",
            exe.display()
        ))
    })?;

    Ok(wire_child(app, child, pack_id, None, shown))
}

/// The shared post-spawn wiring: pipe both streams into one log tail, emit
/// Running, and start the exit watcher. `diagnose` gates crash-signature
/// matching to the Minecraft arm.
fn wire_child(
    app: &tauri::AppHandle,
    mut child: Child,
    pack_id: String,
    details: Option<serde_json::Value>,
    shown: discord::Game,
) -> RunningGame {
    let pid = child.id();
    let since = now_ms();

    // One buffer fed by BOTH readers: a modded crash prints its cause on stderr
    // and its context on stdout, and classifying half of it gets it wrong.
    let tail = LogTail::new();

    let run = Run { pack_id, run_id: uuid::Uuid::new_v4().to_string(), details };
    let event = RunEvent { run: run.clone(), state: GameStatePayload::Running { pid, since } };
    let _ = app.emit(EVENT_GAME_STATE, &event);
    discord::game_started(&run.run_id, shown, since);
    let (done, drained) = mpsc::channel();
    if let Some(stdout) = child.stdout.take() {
        pump(app.clone(), stdout, "info", tail.clone(), done.clone(), run.clone());
    }
    if let Some(stderr) = child.stderr.take() {
        pump(app.clone(), stderr, "error", tail.clone(), done.clone(), run.clone());
    }
    drop(done);
    let stopped = Arc::new(AtomicBool::new(false));
    let child = Arc::new(Mutex::new(child));
    watch_exit(app.clone(), Arc::clone(&child), tail, run, since, stopped.clone(), drained);
    RunningGame { pid, since, child, event, stopped, lease: None, session: None }
}

fn output_lines(input: impl std::io::Read) -> impl Iterator<Item = String> {
    BufReader::new(input).split(b'\n').map_while(Result::ok)
        .map(|bytes| String::from_utf8_lossy(&bytes).trim_end_matches('\r').to_owned())
}

/// One reader thread per stream. std::thread rather than a tokio task: this is
/// a blocking read that lives for the whole session, which is precisely what an
/// async runtime's worker threads must not be used for.
fn pump<R: std::io::Read + Send + 'static>(
    app: tauri::AppHandle,
    stream: R,
    level: &'static str,
    tail: LogTail,
    done: mpsc::Sender<()>,
    run: Run,
) {
    std::thread::spawn(move || {
        let _done = done;
        for line in output_lines(stream) {
            tail.push(&line);
            // Minecraft writes its own severity into the line; trusting the
            // stream alone would mark every log4j INFO on stderr as an error.
            let level = if line.contains("/ERROR]") || line.contains("Exception") {
                "error"
            } else if line.contains("/WARN]") {
                "warn"
            } else {
                level
            };
            super::progress::run_log(&app, level, &line, &run);
        }
    });
}

/// Reports the exit code as `GameState`. A non-zero exit is `crashed` even when
/// the player closed the window, because the game itself does not distinguish
/// the two and pretending otherwise hides real crashes.
fn watch_exit(
    app: tauri::AppHandle,
    child: Arc<Mutex<Child>>,
    tail: LogTail,
    run: Run,
    since: u64,
    stopped: Arc<AtomicBool>,
    drained: mpsc::Receiver<()>,
) {
    std::thread::spawn(move || {
        loop {
            let exit_code = {
                let Ok(mut guard) = child.lock() else { return };
                match guard.try_wait() {
                    Ok(Some(status)) => Some(status.code().unwrap_or(-1)),
                    Ok(None) => None,
                    Err(_) => return,
                }
            };

            if let Some(code) = exit_code {
                discord::game_ended(&run.run_id);
                // All senders are dropped at EOF. A descendant can inherit the pipe.
                let _ = drained.recv_timeout(std::time::Duration::from_secs(2));
                let requested = stopped.load(Ordering::Acquire);
                let payload = if code == 0 || requested {
                    GameStatePayload::Idle
                } else {
                    GameStatePayload::Crashed {
                        exit_code: code,
                        // Signature matching is Minecraft-only; an external game's
                        // nonzero exit is reported generically (null diagnosis).
                        diagnosis: if run.details.is_some() {
                            diagnose_crash(code, &tail.snapshot())
                        } else {
                            None
                        },
                    }
                };
                log(
                    &app,
                    if code == 0 || requested { "info" } else { "error" },
                    "app",
                    &format!("El juego terminó con código {code}."),
                );
                let _ = app.emit(EVENT_GAME_STATE, RunEvent { run: run.clone(), state: payload });

                // Record playtime: best-effort, never fail the exit path.
                let elapsed = now_ms().saturating_sub(since);
                crate::settings::add_playtime(&app, &run.pack_id, elapsed);

                return;
            }
            // Polling rather than a blocking `wait()` so the mutex is free for
            // `kill()` between checks; a blocking wait would hold it forever.
            std::thread::sleep(std::time::Duration::from_millis(400));
        }
    });
}

/// Emitted before the (potentially slow) verify-and-install pass that precedes
/// every launch, so the UI can disable the play button immediately.
pub fn emit_preparing(app: &tauri::AppHandle) {
    let _ = app.emit(EVENT_GAME_STATE, GameStatePayload::Preparing);
}

pub fn emit_idle(app: &tauri::AppHandle) {
    let _ = app.emit(EVENT_GAME_STATE, GameStatePayload::Idle);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn malformed_line_does_not_hide_later_output() {
        assert_eq!(super::output_lines(&b"bad\xff\nnext\r\n"[..]).collect::<Vec<_>>(), ["bad�", "next"]);
    }

    #[test]
    fn game_state_matches_the_renderers_union() {
        // types.ts:88 — a discriminated union on `kind`, with camelCase fields.
        let running = serde_json::to_string(&GameStatePayload::Running {
            pid: 42,
            since: 1,
        })
        .unwrap();
        assert!(running.contains(r#""kind":"running""#));
        assert!(running.contains(r#""pid":42"#));

        let crashed = serde_json::to_string(&GameStatePayload::Crashed {
            exit_code: 1,
            diagnosis: None,
        })
        .unwrap();
        assert!(crashed.contains(r#""kind":"crashed""#));
        assert!(crashed.contains(r#""exitCode":1"#));
        // Null, not absent: the renderer's `diagnosis` field is not optional.
        assert!(crashed.contains(r#""diagnosis":null"#));

        let diagnosed = serde_json::to_string(&GameStatePayload::Crashed {
            exit_code: 1,
            diagnosis: super::diagnose_crash(
                1,
                &["java.lang.OutOfMemoryError: Java heap space".to_string()],
            ),
        })
        .unwrap();
        assert!(diagnosed.contains(r#""kind":"out-of-memory""#));

        assert_eq!(
            serde_json::to_string(&GameStatePayload::Idle).unwrap(),
            r#"{"kind":"idle"}"#
        );
    }
}
