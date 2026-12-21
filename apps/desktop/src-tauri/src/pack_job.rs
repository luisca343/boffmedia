//! Shared plumbing for the long pack jobs (`.mrpack` export, server `.mrpack`,
//! server ZIP, duplicate): one progress event, one cancel flag per pack, one
//! write-then-rename helper so a failed or cancelled export never leaves a
//! half-written file behind, and a bounded-concurrency map.

use std::collections::HashMap;
use std::future::Future;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde::Serialize;

use crate::install::InstallFailure;

pub const EVENT_PACK_JOB_PROGRESS: &str = "pack-job-progress";

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum JobKind {
    Mrpack,
    ServerMrpack,
    ServerZip,
    Duplicate,
}

impl JobKind {
    pub fn as_str(self) -> &'static str {
        match self {
            JobKind::Mrpack => "mrpack",
            JobKind::ServerMrpack => "serverMrpack",
            JobKind::ServerZip => "serverZip",
            JobKind::Duplicate => "duplicate",
        }
    }

    fn cancel_message(self) -> &'static str {
        match self {
            JobKind::Duplicate => "Copia cancelada.",
            _ => "Exportación cancelada.",
        }
    }
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct ProgressPayload<'a> {
    slug: &'a str,
    job: &'a str,
    done: usize,
    total: usize,
    file: &'a str,
}

/// Which packs have a job running, and the flag that stops it.
#[derive(Clone, Default)]
pub struct PackJobs {
    inner: Arc<Mutex<HashMap<String, Arc<AtomicBool>>>>,
}

impl PackJobs {
    /// Registers a job for `slug`. Refused while another one is running for the
    /// same pack: two exports racing over one instance tree help nobody.
    pub fn start(&self, slug: &str, kind: JobKind) -> Result<JobGuard, InstallFailure> {
        let mut map = self.inner.lock().unwrap_or_else(|p| p.into_inner());
        if map.contains_key(slug) {
            return Err(InstallFailure::message(
                "Este pack ya tiene una tarea en curso. Espera a que termine o cancélala.",
            ));
        }
        let flag = Arc::new(AtomicBool::new(false));
        map.insert(slug.to_string(), flag.clone());
        Ok(JobGuard {
            jobs: self.clone(),
            slug: slug.to_string(),
            kind,
            flag,
        })
    }

    /// Asks the running job for `slug` to stop. No job is not an error: the
    /// click can race the job finishing on its own.
    pub fn cancel(&self, slug: &str) {
        let map = self.inner.lock().unwrap_or_else(|p| p.into_inner());
        if let Some(flag) = map.get(slug) {
            flag.store(true, Ordering::SeqCst);
        }
    }

    #[cfg(test)]
    fn is_running(&self, slug: &str) -> bool {
        self.inner.lock().unwrap().contains_key(slug)
    }
}

/// Unregisters the job on drop, whatever way it exits.
pub struct JobGuard {
    jobs: PackJobs,
    slug: String,
    kind: JobKind,
    flag: Arc<AtomicBool>,
}

impl Drop for JobGuard {
    fn drop(&mut self) {
        let mut map = self.jobs.inner.lock().unwrap_or_else(|p| p.into_inner());
        map.remove(&self.slug);
    }
}

impl JobGuard {
    pub fn kind(&self) -> JobKind {
        self.kind
    }

    pub fn flag(&self) -> Arc<AtomicBool> {
        self.flag.clone()
    }

    pub fn is_cancelled(&self) -> bool {
        self.flag.load(Ordering::SeqCst)
    }

    /// `Err("… cancelada.")` once the player pressed Cancel.
    pub fn check(&self) -> Result<(), InstallFailure> {
        check_flag(&self.flag, self.kind)
    }
}

pub fn check_flag(flag: &AtomicBool, kind: JobKind) -> Result<(), InstallFailure> {
    if flag.load(Ordering::SeqCst) {
        Err(InstallFailure::message(kind.cancel_message()))
    } else {
        Ok(())
    }
}

/// Emits `pack-job-progress`, at most ~20 per second so a 10k-file copy does
/// not flood IPC. `force` bypasses the throttle for the first and last tick.
pub struct Progress {
    app: tauri::AppHandle,
    slug: String,
    job: &'static str,
    last: Option<Instant>,
}

impl Progress {
    pub fn new(app: &tauri::AppHandle, slug: &str, kind: JobKind) -> Self {
        Self {
            app: app.clone(),
            slug: slug.to_string(),
            job: kind.as_str(),
            last: None,
        }
    }

    pub fn tick(&mut self, done: usize, total: usize, file: &str, force: bool) {
        let now = Instant::now();
        if !force {
            if let Some(last) = self.last {
                if now.duration_since(last) < Duration::from_millis(50) {
                    return;
                }
            }
        }
        self.last = Some(now);
        use tauri::Emitter as _;
        let _ = self.app.emit(
            EVENT_PACK_JOB_PROGRESS,
            ProgressPayload {
                slug: &self.slug,
                job: self.job,
                done,
                total,
                file,
            },
        );
    }
}

#[tauri::command]
pub fn pack_job_cancel(jobs: tauri::State<'_, PackJobs>, slug: String) {
    jobs.cancel(&slug);
}

fn part_path(target: &Path) -> PathBuf {
    let mut name = target.file_name().map(|n| n.to_os_string()).unwrap_or_default();
    name.push(".part");
    target.with_file_name(name)
}

/// Runs `write` against `<target>.part` and renames it onto `target` only when
/// it succeeds. On error or cancel the `.part` is deleted and `target` (which
/// may be an earlier export the player chose to overwrite) is left untouched.
pub async fn write_then_rename<T, F, Fut>(target: &Path, write: F) -> Result<T, InstallFailure>
where
    F: FnOnce(std::fs::File) -> Fut,
    Fut: Future<Output = Result<T, InstallFailure>>,
{
    let part = part_path(target);
    let file = std::fs::File::create(&part)
        .map_err(|e| InstallFailure::message(format!("No se pudo crear el archivo: {e}")))?;
    // `write` owns the file, so it is closed by the time its future resolves.
    match write(file).await {
        Ok(value) => match std::fs::rename(&part, target) {
            Ok(()) => Ok(value),
            Err(e) => {
                let _ = std::fs::remove_file(&part);
                Err(InstallFailure::message(format!(
                    "No se pudo guardar el archivo: {e}"
                )))
            }
        },
        Err(e) => {
            let _ = std::fs::remove_file(&part);
            Err(e)
        }
    }
}

/// Runs `f` over `items` with at most `limit` in flight, returning the results
/// in input order. `on_done(index)` fires as each one finishes (completion
/// order). Stops early with `None` when `cancel` is set.
pub async fn map_bounded<T, R, F, Fut>(
    items: Vec<T>,
    limit: usize,
    cancel: &AtomicBool,
    f: F,
    mut on_done: impl FnMut(usize),
) -> Option<Vec<R>>
where
    T: Send + 'static,
    R: Send + 'static,
    F: Fn(T) -> Fut + Clone + Send + 'static,
    Fut: Future<Output = R> + Send + 'static,
{
    let sem = Arc::new(tokio::sync::Semaphore::new(limit.max(1)));
    let mut set = tokio::task::JoinSet::new();
    let count = items.len();
    for (index, item) in items.into_iter().enumerate() {
        let sem = sem.clone();
        let f = f.clone();
        set.spawn(async move {
            let _permit = sem.acquire_owned().await.ok();
            (index, f(item).await)
        });
    }
    let mut out: Vec<Option<R>> = (0..count).map(|_| None).collect();
    while let Some(joined) = set.join_next().await {
        if cancel.load(Ordering::SeqCst) {
            set.abort_all();
            return None;
        }
        let Ok((index, value)) = joined else { continue };
        out[index] = Some(value);
        on_done(index);
    }
    if cancel.load(Ordering::SeqCst) {
        return None;
    }
    out.into_iter().collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir() -> PathBuf {
        let d = std::env::temp_dir().join(format!("boff-pack-job-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&d).unwrap();
        d
    }

    #[tokio::test]
    async fn a_successful_write_lands_on_the_target_and_leaves_no_part() {
        let dir = temp_dir();
        let target = dir.join("out.mrpack");
        write_then_rename(&target, |mut f| async move {
            use std::io::Write as _;
            f.write_all(b"ok").unwrap();
            Ok(())
        })
        .await
        .unwrap();
        assert_eq!(std::fs::read(&target).unwrap(), b"ok");
        assert!(!part_path(&target).exists());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[tokio::test]
    async fn a_failed_write_removes_the_part_and_leaves_no_target() {
        let dir = temp_dir();
        let target = dir.join("out.mrpack");
        let r: Result<(), _> = write_then_rename(&target, |mut f| async move {
            use std::io::Write as _;
            f.write_all(b"half").unwrap();
            Err(InstallFailure::message("Exportación cancelada."))
        })
        .await;
        assert!(r.is_err());
        assert!(!target.exists());
        assert!(!part_path(&target).exists());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[tokio::test]
    async fn a_failed_write_keeps_an_earlier_export_intact() {
        let dir = temp_dir();
        let target = dir.join("out.mrpack");
        std::fs::write(&target, b"old").unwrap();
        let r: Result<(), _> =
            write_then_rename(&target, |_f| async move { Err(InstallFailure::message("x")) }).await;
        assert!(r.is_err());
        assert_eq!(std::fs::read(&target).unwrap(), b"old");
        assert!(!part_path(&target).exists());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_second_job_for_the_same_pack_is_refused_and_the_guard_unregisters() {
        let jobs = PackJobs::default();
        let guard = jobs.start("local-a", JobKind::Mrpack).unwrap();
        assert!(jobs.start("local-a", JobKind::ServerZip).is_err());
        assert!(jobs.start("local-b", JobKind::Duplicate).is_ok());
        assert!(jobs.is_running("local-a"));
        drop(guard);
        assert!(!jobs.is_running("local-a"));
        assert!(jobs.start("local-a", JobKind::Mrpack).is_ok());
    }

    #[test]
    fn cancel_flips_the_flag_and_check_reports_the_job_specific_message() {
        let jobs = PackJobs::default();
        let export = jobs.start("a", JobKind::Mrpack).unwrap();
        let copy = jobs.start("b", JobKind::Duplicate).unwrap();
        assert!(export.check().is_ok());
        jobs.cancel("a");
        jobs.cancel("nobody");
        assert_eq!(export.check().unwrap_err().message, "Exportación cancelada.");
        assert!(copy.check().is_ok());
        jobs.cancel("b");
        assert_eq!(copy.check().unwrap_err().message, "Copia cancelada.");
    }

    #[tokio::test]
    async fn map_bounded_preserves_order_and_respects_the_limit() {
        let running = Arc::new(std::sync::atomic::AtomicUsize::new(0));
        let peak = Arc::new(std::sync::atomic::AtomicUsize::new(0));
        let cancel = AtomicBool::new(false);
        let (r, p) = (running.clone(), peak.clone());
        let out = map_bounded(
            (0..20u64).collect::<Vec<_>>(),
            3,
            &cancel,
            move |n| {
                let (r, p) = (r.clone(), p.clone());
                async move {
                    let now = r.fetch_add(1, Ordering::SeqCst) + 1;
                    p.fetch_max(now, Ordering::SeqCst);
                    // Earlier items sleep longest, so completion order is the
                    // reverse of input order.
                    tokio::time::sleep(Duration::from_millis(20 - n)).await;
                    r.fetch_sub(1, Ordering::SeqCst);
                    n * 2
                }
            },
            |_| {},
        )
        .await
        .unwrap();
        assert_eq!(out, (0..20u64).map(|n| n * 2).collect::<Vec<_>>());
        assert!(peak.load(Ordering::SeqCst) <= 3);
    }

    #[tokio::test]
    async fn map_bounded_stops_when_cancelled() {
        let cancel = AtomicBool::new(true);
        let out = map_bounded(vec![1, 2, 3], 2, &cancel, |n| async move { n }, |_| {}).await;
        assert!(out.is_none());
    }
}
