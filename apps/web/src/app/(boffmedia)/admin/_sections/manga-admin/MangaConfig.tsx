"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Empty, Input, LoadingState, Select, StatusTag, Table, Toggle } from "@boffmedia/ui";
import { apiAuthedAutoGET, apiAuthedAutoPATCH, apiAuthedAutoPOST } from "@/services/boffAPI";
import { AvFrame } from "../../_components/ui/av-frame";
import { formatAdminDate } from "../../_components/ui/av-kit";

type SeriesStatus = "ongoing" | "completed" | "hiatus";

interface SeriesConfig {
  sourceUrl?: string;
  status?: SeriesStatus;
  lastChecked?: string;
}

interface MangaConfigData {
  cron: { enabled: boolean; schedule: string };
  series: Record<string, SeriesConfig>;
}

const STATUSES: SeriesStatus[] = ["ongoing", "completed", "hiatus"];

/** The schedules worth a name; any other expression is typed by hand. */
const PRESETS: Record<string, string> = {
  sixHours: "0 */6 * * *",
  twice: "0 9,21 * * *",
  daily: "0 3 * * *",
  weekly: "0 3 * * 1",
};

/** One setting: what it does on the left, its control on the right. */
function SettingRow({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-solid border-line py-3.5">
      <div className="min-w-0 flex-[1_1_16rem]">
        <p className="font-body text-14 font-semibold text-txt">{title}</p>
        <p className="mt-0.5 font-body text-13 leading-snug text-txt-muted">{hint}</p>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

const GROUP = "border-b border-solid border-line-2 pb-2.5 font-display text-20 font-bold normal-case not-italic leading-tight text-txt";

export default function MangaConfig() {
  const t = useTranslations("admin.manga.config");
  const [config, setConfig] = useState<MangaConfigData | null>(null);
  const [loading, setLoading] = useState(true);
  const [cronSchedule, setCronSchedule] = useState("");
  const [savingCron, setSavingCron] = useState(false);
  const [triggering, setTriggering] = useState(false);
  const [triggerMessage, setTriggerMessage] = useState<string | null>(null);

  useEffect(() => {
    apiAuthedAutoGET<MangaConfigData>("/boffmedia/herramientas/scrape/manga/config").then((res) => {
      if (res.success && res.data) {
        setConfig(res.data);
        setCronSchedule(res.data.cron.schedule);
      }
      setLoading(false);
    });
  }, []);

  async function handleCronToggle() {
    if (!config) return;
    setSavingCron(true);
    const res = await apiAuthedAutoPATCH<MangaConfigData>("/boffmedia/herramientas/scrape/manga/config", {
      cron: { ...config.cron, enabled: !config.cron.enabled },
    });
    if (res.success && res.data) setConfig(res.data);
    setSavingCron(false);
  }

  async function handleSaveSchedule() {
    if (!config || !cronSchedule.trim()) return;
    setSavingCron(true);
    const res = await apiAuthedAutoPATCH<MangaConfigData>("/boffmedia/herramientas/scrape/manga/config", {
      cron: { ...config.cron, schedule: cronSchedule.trim() },
    });
    if (res.success && res.data) setConfig(res.data);
    setSavingCron(false);
  }

  async function handleRunNow() {
    setTriggering(true);
    setTriggerMessage(null);
    const res = await apiAuthedAutoPOST<{ message: string }>("/boffmedia/herramientas/scrape/manga/cron/run", {});
    setTriggerMessage(res.success ? t("runStarted") : t("runError"));
    setTriggering(false);
  }

  async function handleStatusChange(slug: string, status: SeriesStatus) {
    if (!config) return;
    const res = await apiAuthedAutoPATCH<{ slug: string; status: SeriesStatus }>(
      `/boffmedia/herramientas/scrape/manga/series/${encodeURIComponent(slug)}/status`,
      { status },
    );
    if (res.success) {
      setConfig((prev) =>
        prev ? { ...prev, series: { ...prev.series, [slug]: { ...(prev.series[slug] ?? {}), status } } } : prev,
      );
    }
  }

  const seriesEntries = Object.entries(config?.series ?? {});

  const lastChecked = seriesEntries.map(([, c]) => c.lastChecked ?? "").sort().pop();
  const preset = Object.keys(PRESETS).find((k) => PRESETS[k] === cronSchedule.trim()) ?? "custom";
  const dirty = !!config && cronSchedule.trim() !== config.cron.schedule;

  return (
    <AvFrame
      title={t("title")}
      meta={config && (
        <>
          {config.cron.enabled
            ? <StatusTag tone="ok" icon="clock">{t("cronOn")}</StatusTag>
            : <StatusTag icon="pause">{t("cronOff")}</StatusTag>}
          {lastChecked && <span>{t("checked", { date: formatAdminDate(lastChecked, { time: true }) })}</span>}
          {triggerMessage && <span role="status">{triggerMessage}</span>}
        </>
      )}
      actions={
        <Button icon="refresh" onClick={handleRunNow} loading={triggering} disabled={triggering || loading}>
          {triggering ? t("running") : t("runNow")}
        </Button>
      }
      footer={dirty && (
        <>
          <StatusTag tone="warn" icon="edit">{t("unsaved")}</StatusTag>
          <div className="ml-auto flex items-center gap-2">
            <Button onClick={() => setCronSchedule(config.cron.schedule)} disabled={savingCron}>{t("discard")}</Button>
            <Button variant="pri" icon="check" onClick={handleSaveSchedule} loading={savingCron} disabled={savingCron || !cronSchedule.trim()}>
              {t("save")}
            </Button>
          </div>
        </>
      )}
    >
      {loading ? (
        <LoadingState size="panel" />
      ) : (
        <>
          <h3 className={GROUP}>{t("autoUpdate")}</h3>
          <SettingRow title={t("cronTask")} hint={t("cronDesc")}>
            <Toggle checked={!!config?.cron.enabled} onChange={handleCronToggle} aria-label={t("cronTask")} />
          </SettingRow>
          <SettingRow title={t("cronExpr")} hint={t("cronHint")}>
            <Select
              aria-label={t("cronExpr")}
              value={preset}
              onChange={(v) => { if (v !== "custom") setCronSchedule(PRESETS[v]); }}
              options={[...Object.keys(PRESETS), "custom"].map((v) => ({ value: v, label: t(`preset_${v}`) }))}
              className="w-56"
            />
            <Input
              aria-label={t("cronExact")}
              value={cronSchedule}
              onChange={(e) => setCronSchedule(e.target.value)}
              placeholder="0 3 * * *"
              className="w-40 font-mono"
            />
          </SettingRow>

          <h3 className={`${GROUP} mt-8`}>{t("seriesStatus")}</h3>
          {seriesEntries.length === 0 ? (
            <Empty size="panel" icon="book" title={t("noSeries")} />
          ) : (
            <Table
              dense
              foldBelow="lg"
              className="mt-4"
              rowKey={(_, i) => seriesEntries[i][0]}
              columns={[
                { key: "series", label: t("colSeries"), className: "py-2 font-semibold", fold: "title" },
                { key: "checks", label: t("colChecks"), width: "16%", fold: "hide" },
                { key: "last", label: t("colLast"), width: "22%", className: "whitespace-nowrap", fold: "meta" },
                { key: "status", label: t("colStatus"), width: "11rem", fold: "value" },
              ]}
              rows={seriesEntries.map(([slug, cfg]) => {
                const status = cfg.status ?? "ongoing";
                // Same rule as the task: a series that is over, paused or without a source is skipped.
                const checks = status === "ongoing" && !!cfg.sourceUrl;
                return {
                  series: slug,
                  checks: <span className={checks ? undefined : "text-txt-dim"}>{checks ? t("yes") : t("no")}</span>,
                  last: cfg.lastChecked
                    ? formatAdminDate(cfg.lastChecked, { time: true })
                    : <span className="text-txt-dim">{t("never")}</span>,
                  status: (
                    <Select
                      size="sm"
                      aria-label={t("statusOf", { name: slug })}
                      value={status}
                      options={STATUSES.map((s) => ({ value: s, label: t(`status_${s}`) }))}
                      onChange={(v) => handleStatusChange(slug, v as SeriesStatus)}
                      className="w-32"
                    />
                  ),
                };
              })}
            />
          )}
        </>
      )}
    </AvFrame>
  );
}
