//! What the app shows on the player's Discord profile.
//!
//! Discord only takes this from a program on the same machine, over a local
//! pipe. All of it lives on one thread of its own: the library's reads block,
//! and a Discord that stops answering must never hold up a launch.
//!
//! Failure is silent by design. Discord closed, not installed or refusing the
//! connection is an ordinary state, so the thread just tries again later.
//!
//! A game that publishes its own status wins: while one runs the app shows
//! nothing, or the profile would carry two. Teras says so in its jar, see
//! `publishes_own_status`.

use std::path::Path;
use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender};
use std::sync::OnceLock;
use std::time::{Duration, Instant};

use discord_rich_presence::activity::{Activity, Assets, Timestamps};
use discord_rich_presence::{DiscordIpc, DiscordIpcClient};

use crate::install::deps::{self, ModGraph};
use crate::settings::Settings;

/// Application id from discord.com/developers. Public, not a secret. Blank
/// means the app has no Discord application yet and the feature stays off.
const APP_ID: &str = "1588609145513189568";

/// Set to "0" for a game launched with the switch off, so Teras stays quiet too.
pub const GAME_ENV: &str = "BOFFMEDIA_DISCORD";

/// Discord documents five updates every twenty seconds.
const MIN_GAP: Duration = Duration::from_secs(4);
/// Resending the same status is how a restarted Discord is noticed.
const REFRESH: Duration = Duration::from_secs(15);
const MAX_TEXT: usize = 128;

static WORKER: OnceLock<Sender<Event>> = OnceLock::new();

/// A game as Discord should see it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Game {
    pub name: String,
    pub own_status: bool,
}

#[derive(Debug)]
enum Event {
    Settings { enabled: bool, english: bool },
    Started { run: String, game: Game, since_ms: u64 },
    Ended { run: String },
}

/// Called at startup and on every save, so the switch takes effect at once.
pub fn apply(settings: &Settings) {
    let id = option_env!("BOFF_DISCORD_APP_ID").unwrap_or(APP_ID).trim();
    if id.is_empty() {
        return;
    }
    let worker = WORKER.get_or_init(|| {
        let (events, inbox) = mpsc::channel();
        std::thread::spawn(move || run(inbox, Pipe::new(id), MIN_GAP, REFRESH));
        events
    });
    let _ = worker.send(Event::Settings {
        enabled: settings.discord_presence,
        english: settings.locale == "en",
    });
}

pub fn game_started(run: &str, game: Game, since_ms: u64) {
    send(Event::Started { run: run.to_owned(), game, since_ms });
}

pub fn game_ended(run: &str) {
    send(Event::Ended { run: run.to_owned() });
}

fn send(event: Event) {
    if let Some(worker) = WORKER.get() {
        let _ = worker.send(event);
    }
}

/// True when the Teras in this instance publishes a status itself: its jar
/// carries a Discord application id. An older Teras, or one built without the
/// id, still gets the app's "Jugando a".
pub fn publishes_own_status(mods_dir: &Path, graph: &ModGraph) -> bool {
    graph
        .jars
        .iter()
        .filter(|jar| jar.enabled && jar.provides.iter().any(|id| id == "teras"))
        .filter_map(|jar| Path::new(&jar.path).file_name())
        .any(|file| {
            deps::mod_property(&mods_dir.join(file), "teras", "discordAppId")
                .is_some_and(|id| !id.trim().is_empty())
        })
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct Status {
    text: String,
    since_s: Option<i64>,
}

#[derive(Default)]
struct Model {
    enabled: bool,
    english: bool,
    games: Vec<(String, Game, u64)>,
}

impl Model {
    fn apply(&mut self, event: Event) {
        match event {
            Event::Settings { enabled, english } => {
                self.enabled = enabled;
                self.english = english;
            }
            Event::Started { run, game, since_ms } => self.games.push((run, game, since_ms)),
            Event::Ended { run } => self.games.retain(|(id, ..)| *id != run),
        }
    }

    fn status(&self) -> Option<Status> {
        if !self.enabled || self.games.iter().any(|(_, game, _)| game.own_status) {
            return None;
        }
        Some(match self.games.last() {
            Some((_, game, since_ms)) => Status {
                text: clip(&if self.english {
                    format!("Playing {}", game.name)
                } else {
                    format!("Jugando a {}", game.name)
                }),
                since_s: Some((since_ms / 1000) as i64),
            },
            None => Status {
                text: if self.english { "In the library" } else { "En la biblioteca" }.to_owned(),
                since_s: None,
            },
        })
    }
}

fn clip(text: &str) -> String {
    if text.chars().count() <= MAX_TEXT {
        return text.to_owned();
    }
    let mut out: String = text.chars().take(MAX_TEXT - 1).collect();
    out.push('…');
    out
}

trait Link {
    /// False when Discord did not take it.
    fn show(&mut self, status: &Status) -> bool;
    fn hide(&mut self);
}

fn run(inbox: Receiver<Event>, mut link: impl Link, min_gap: Duration, refresh: Duration) {
    let mut model = Model::default();
    let mut shown: Option<Status> = None;
    let mut failed = false;
    let mut last: Option<Instant> = None;
    loop {
        let wanted = model.status();
        let wait = match &wanted {
            None => {
                if shown.take().is_some() {
                    link.hide();
                }
                refresh
            }
            Some(status) => {
                let gap = if failed || shown.as_ref() == Some(status) { refresh } else { min_gap };
                let left = last.map_or(Duration::ZERO, |at| gap.saturating_sub(at.elapsed()));
                if left.is_zero() {
                    failed = !link.show(status);
                    shown = (!failed).then(|| status.clone());
                    last = Some(Instant::now());
                    refresh
                } else {
                    left
                }
            }
        };
        match inbox.recv_timeout(wait) {
            Ok(event) => {
                model.apply(event);
                while let Ok(event) = inbox.try_recv() {
                    model.apply(event);
                }
            }
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => return,
        }
    }
}

struct Pipe {
    id: &'static str,
    client: Option<DiscordIpcClient>,
}

impl Pipe {
    fn new(id: &'static str) -> Self {
        Self { id, client: None }
    }

    fn publish(&mut self, status: &Status) -> Option<()> {
        if self.client.is_none() {
            let mut client = DiscordIpcClient::new(self.id);
            client.connect().ok()?;
            self.client = Some(client);
        }
        let client = self.client.as_mut()?;
        let mut activity = Activity::new()
            .details(status.text.as_str())
            .assets(Assets::new().large_image("logo").large_text("Boffmedia"));
        if let Some(since) = status.since_s {
            activity = activity.timestamps(Timestamps::new().start(since));
        }
        client.set_activity(activity).ok()?;
        // The library sends and never reads. Left alone the replies pile up in
        // the pipe, and a refusal would pass for a success.
        let (opcode, reply) = client.recv().ok()?;
        (opcode == 1 && reply["evt"] != "ERROR").then_some(())
    }
}

impl Link for Pipe {
    fn show(&mut self, status: &Status) -> bool {
        let sent = self.publish(status).is_some();
        if !sent {
            self.client = None;
        }
        sent
    }

    /// Hanging up is what clears the profile.
    fn hide(&mut self) {
        if let Some(mut client) = self.client.take() {
            let _ = client.close();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::{Arc, Mutex};

    #[test]
    #[ignore = "shows a status on the Discord open on this computer"]
    fn a_real_discord_accepts_both_statuses() {
        let mut pipe = Pipe::new(APP_ID);
        let library = Status { text: "En la biblioteca".into(), since_s: None };
        let playing = Status { text: "Jugando a Wingull 2".into(), since_s: Some(1_700_000_000) };
        assert!(pipe.show(&library));
        assert!(pipe.show(&playing));
        pipe.hide();
    }

    fn on() -> Event {
        Event::Settings { enabled: true, english: false }
    }

    fn started(run: &str, name: &str, own_status: bool) -> Event {
        Event::Started {
            run: run.into(),
            game: Game { name: name.into(), own_status },
            since_ms: 1_700_000_000_500,
        }
    }

    fn text(model: &Model) -> Option<String> {
        model.status().map(|status| status.text)
    }

    #[test]
    fn follows_the_game_and_returns_to_the_library() {
        let mut model = Model::default();
        assert_eq!(text(&model), None, "nothing before the settings are read");
        model.apply(on());
        assert_eq!(text(&model).as_deref(), Some("En la biblioteca"));
        model.apply(started("a", "Pokémon Esmeralda", false));
        assert_eq!(text(&model).as_deref(), Some("Jugando a Pokémon Esmeralda"));
        assert_eq!(model.status().unwrap().since_s, Some(1_700_000_000));
        model.apply(Event::Ended { run: "a".into() });
        assert_eq!(text(&model).as_deref(), Some("En la biblioteca"));
    }

    #[test]
    fn a_game_with_its_own_status_silences_the_app_until_it_closes() {
        let mut model = Model::default();
        model.apply(on());
        model.apply(started("wingull", "Wingull 2", true));
        model.apply(started("other", "Otro", false));
        assert_eq!(text(&model), None);
        model.apply(Event::Ended { run: "wingull".into() });
        assert_eq!(text(&model).as_deref(), Some("Jugando a Otro"));
    }

    #[test]
    fn the_switch_and_the_language_apply_at_once() {
        let mut model = Model::default();
        model.apply(started("a", "Pack", false));
        model.apply(Event::Settings { enabled: true, english: true });
        assert_eq!(text(&model).as_deref(), Some("Playing Pack"));
        model.apply(Event::Settings { enabled: false, english: true });
        assert_eq!(text(&model), None);
    }

    #[test]
    fn a_long_name_is_clipped_by_characters() {
        let clipped = clip(&"ñ".repeat(300));
        assert_eq!(clipped.chars().count(), MAX_TEXT);
        assert!(clipped.ends_with('…'));
    }

    #[test]
    fn only_a_teras_with_an_application_id_silences_the_app() {
        use std::io::Write;
        let dir = std::env::temp_dir().join(format!("boff-discord-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let put = |file: &str, properties: &str| {
            let _ = std::fs::remove_file(dir.join("teras.jar"));
            let _ = std::fs::remove_file(dir.join("teras.jar.disabled"));
            let mut jar = zip::ZipWriter::new(std::fs::File::create(dir.join(file)).unwrap());
            jar.start_file("META-INF/neoforge.mods.toml", zip::write::SimpleFileOptions::default()).unwrap();
            write!(jar, "[[mods]]\nmodId = \"teras\"\n{properties}").unwrap();
            jar.finish().unwrap();
            publishes_own_status(&dir, &deps::scan(&dir))
        };
        let with_id = "[modproperties.teras]\ndiscordAppId = \"123\"\n";
        assert!(put("teras.jar", with_id));
        assert!(!put("teras.jar.disabled", with_id));
        assert!(!put("teras.jar", "[modproperties.teras]\ndiscordAppId = \"\"\n"));
        assert!(!put("teras.jar", ""));
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[derive(Clone, Default)]
    struct Fake {
        log: Arc<Mutex<Vec<String>>>,
        refuse: Arc<Mutex<usize>>,
    }

    impl Link for Fake {
        fn show(&mut self, status: &Status) -> bool {
            let mut refuse = self.refuse.lock().unwrap();
            if *refuse > 0 {
                *refuse -= 1;
                self.log.lock().unwrap().push("refused".into());
                return false;
            }
            self.log.lock().unwrap().push(status.text.clone());
            true
        }
        fn hide(&mut self) {
            self.log.lock().unwrap().push("hidden".into());
        }
    }

    fn drive(fake: &Fake, gap_ms: u64, refresh_ms: u64, script: impl FnOnce(&Sender<Event>)) -> Vec<String> {
        let (events, inbox) = mpsc::channel();
        let link = fake.clone();
        let worker = std::thread::spawn(move || {
            run(inbox, link, Duration::from_millis(gap_ms), Duration::from_millis(refresh_ms))
        });
        script(&events);
        drop(events);
        worker.join().unwrap();
        let log = fake.log.lock().unwrap().clone();
        log
    }

    #[test]
    fn a_burst_of_changes_sends_only_the_last() {
        let log = drive(&Fake::default(), 200, 60_000, |events| {
            events.send(on()).unwrap();
            std::thread::sleep(Duration::from_millis(60));
            events.send(started("a", "Uno", false)).unwrap();
            std::thread::sleep(Duration::from_millis(20));
            events.send(started("b", "Dos", false)).unwrap();
            std::thread::sleep(Duration::from_millis(400));
        });
        assert_eq!(log, ["En la biblioteca", "Jugando a Dos"]);
    }

    #[test]
    fn discord_opening_later_is_picked_up() {
        let fake = Fake::default();
        *fake.refuse.lock().unwrap() = 2;
        let log = drive(&fake, 5, 50, |events| {
            events.send(on()).unwrap();
            std::thread::sleep(Duration::from_millis(400));
        });
        assert_eq!(log[..3], ["refused", "refused", "En la biblioteca"]);
    }

    #[test]
    fn switching_off_hides_what_was_showing_once() {
        let log = drive(&Fake::default(), 5, 60_000, |events| {
            events.send(on()).unwrap();
            std::thread::sleep(Duration::from_millis(60));
            events.send(Event::Settings { enabled: false, english: false }).unwrap();
            std::thread::sleep(Duration::from_millis(60));
            events.send(Event::Settings { enabled: false, english: true }).unwrap();
            std::thread::sleep(Duration::from_millis(60));
        });
        assert_eq!(log, ["En la biblioteca", "hidden"]);
    }
}
