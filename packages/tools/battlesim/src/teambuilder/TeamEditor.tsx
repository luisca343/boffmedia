"use client";

/**
 * The team editor: header (back · name · status · format · actions), then the panes.
 *
 *   ≥1280   rail 280px · set editor · validity + coverage 300px
 *   901–1279 rail 280px · set editor (validity + coverage in a Disclosure above)
 *   ≤900    six-chip strip pinned under the bar · set editor below
 *   ≤480    the strip becomes a 3×2 sprite grid
 *
 * The open team and the selected slot live in the address (`team`, `slot`),
 * so Back, reload and a shared link all land on the same set.
 *
 * THERE IS NO SAVE BUTTON. Every change is written to the tool store on a
 * ~300 ms debounce (see `useTeamDraft`), so a closed tab, a reload or a crash
 * costs nothing and Back never has to ask. What the header shows instead is
 * where the work IS — on this device, in the queue, or on the account — plus
 * a Sincronizar action for pushing it to the account without waiting for the
 * idle timer. Legality never gates any of it (D12).
 */

import * as React from "react";
import { displayItemName, exportPaste, type TeamRecord } from "@boffmedia/battle-core";
import { Banner, Button, CAPTION, Chip, Disclosure, DISPLAY_VOICE, Icon, IconButton, Input, Menu, Textarea, cn, toast } from "@boffmedia/ui";
import { DkBack, DkSelect, DkTable, useDkNarrow } from "@boffmedia/ui/datakit";

import { BsimSection, BSIM_FOCUS } from "../components/bsim-kit";
import type { TeamSyncResult } from "../sync";
import { useToolT } from "../i18n";
import { BSIM_TEAM_FORMATS } from "../lib/bsim-data";
import { useBsimNav } from "../nav";
import { ImportPasteModal } from "./ImportPasteModal";
import { TB_NS, useTbLabels } from "./labels";
import { isEmptySet } from "./set-defaults";
import { SetEditor } from "./SetEditor";
import { analyseTeam } from "./teamAnalysis";
import { TbIconAction, TbKicker, TbSlotChip, TbSlotRow, TbSyncChip, TbTypeChip, TbValidityChip, type TbSlotMon, type TbValidity } from "./tb-kit";
import { useTeamDraft } from "./useTeamDraft";
import { useTeamValidation } from "./useTeamValidation";
import type { LibraryTeam } from "./library-types";
import type { TeamPatch } from "./useTeams";
import { Dex } from "@pkmn/dex";

export interface TeamEditorProps {
  team: LibraryTeam;
  /** TIER 1 — the local write. Called on every debounced change. */
  onSaveLocal: (patch: Pick<TeamRecord, "name" | "format" | "packed">) => Promise<void>;
  /** TIER 2 — queue this team for the account and flush, reporting what happened. */
  onSync: () => Promise<TeamSyncResult>;
  onMetaChange: (patch: Pick<TeamPatch, "favorite" | "pinned" | "notes">) => Promise<void>;
  onTagsChange: (tags: string[]) => Promise<void>;
  onBackToList: () => void;
}

const clampSlot = (raw: string | undefined) => {
  const n = parseInt(raw ?? "", 10);
  return Number.isNaN(n) ? 0 : Math.max(0, Math.min(5, n));
};

export function TeamEditor({ team, onSaveLocal, onSync, onMetaChange, onTagsChange, onBackToList }: TeamEditorProps) {
  const t = useToolT(TB_NS);
  const labels = useTbLabels();
  const nav = useBsimNav();
  // Rebuilt every render on purpose: the hook keeps it in a ref, so a fresh
  // object costs nothing and neither half can go stale.
  const draft = useTeamDraft(team, { saveLocal: onSaveLocal, sync: onSync });
  const validation = useTeamValidation(draft.format, draft.packed);
  const twoPane = useDkNarrow(1279);
  const strip = useDkNarrow(900);
  const tiny = useDkNarrow(480);
  // Below ~600px the host bar wraps onto two rows, and its height is no longer
  // `--tool-bar-h`; a strip pinned under that value slides beneath the bar.
  // There is no token for the wrapped height, so the strip scrolls instead.
  const pinStrip = !useDkNarrow(600);

  const slot = clampSlot(nav.params.slot);
  const selectSlot = (i: number) => nav.replace("hub", { ...nav.params, tab: "equipos", slot: String(i) });

  const [importOpen, setImportOpen] = React.useState(false);
  const [renaming, setRenaming] = React.useState(false);
  const [nameDraft, setNameDraft] = React.useState(draft.name);
  const [notesDraft, setNotesDraft] = React.useState(team.notes ?? "");
  const [tagDraft, setTagDraft] = React.useState("");

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "")) return;
      const number = Number(event.key);
      if (number >= 1 && number <= 6) {
        event.preventDefault();
        selectSlot(number - 1);
      } else if (event.key === "ArrowUp" && slot > 0) {
        event.preventDefault();
        selectSlot(slot - 1);
      } else if (event.key === "ArrowDown" && slot < 5) {
        event.preventDefault();
        selectSlot(slot + 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [nav, slot]);

  const formatOptions = React.useMemo(() => {
    const opts = BSIM_TEAM_FORMATS.map((f) => ({ value: f.value, label: f.label }));
    if (!opts.some((o) => o.value === draft.format)) opts.unshift({ value: draft.format, label: draft.format });
    return opts;
  }, [draft.format]);

  /* ── Actions ───────────────────────────────────────────────────────────── */
  // Nothing to confirm: the store already has everything, and unmounting this
  // editor is itself one of the upload triggers.
  const leave = () => onBackToList();

  // The battle reads the team back out of the store, so the debounced write has
  // to have landed before the screen changes.
  const play = async () => {
    await draft.flushLocal();
    nav.push("play", { format: draft.format, team: team.clientId });
  };

  const doExport = async () => {
    const paste = exportPaste(draft.sets.filter((s) => !isEmptySet(s)));
    try {
      await navigator.clipboard.writeText(paste);
      toast.success(t("toast.exported"));
    } catch {
      toast.error(t("toast.exportFailed"));
    }
  };

  const startRename = () => {
    setNameDraft(draft.name);
    setRenaming(true);
  };
  const commitRename = () => {
    const next = nameDraft.trim();
    if (next) draft.setName(next);
    setRenaming(false);
  };

  const addTag = async () => {
    const next = tagDraft.trim().toLowerCase();
    if (!next || (team.tags ?? []).includes(next)) return;
    await onTagsChange([...(team.tags ?? []), next]);
    setTagDraft("");
  };

  /* ── Derived ───────────────────────────────────────────────────────────── */
  const problems = React.useMemo(
    () =>
      validation.problems.map((text) => {
        const at = draft.sets.findIndex((s) => s.species && (text.includes(s.species) || (s.name && text.includes(s.name))));
        return { text, slot: at === -1 ? null : at };
      }),
    [validation.problems, draft.sets],
  );
  const flagged = React.useMemo(() => new Set(problems.map((p) => p.slot).filter((s): s is number => s !== null)), [problems]);
  const analysis = React.useMemo(() => analyseTeam(draft.sets), [draft.sets]);

  const validityState: TbValidity = !draft.packed ? "neutral" : validation.checking || validation.ok === null ? "checking" : validation.ok ? "ok" : "bad";
  const validityText =
    validityState === "neutral"
      ? t("validity.empty")
      : validityState === "checking"
        ? t("validity.checking")
        : validityState === "ok"
          ? t("validity.ok")
          : t("validity.problems", { count: validation.problems.length });

  const filledSlots = draft.sets.filter((set) => !isEmptySet(set)).length;

  const monOf = (i: number): TbSlotMon | null => {
    const s = draft.sets[i];
    if (!s?.species) return null;
    const sp = Dex.species.get(s.species);
    // The item through the dex, not the raw field: a packed team stores the
    // id, so the rail read "lightball" beside a set editor showing "Light Ball".
    const item = s.item ? Dex.items.get(s.item) : null;
    return { name: sp.exists ? sp.name : s.species, types: sp.exists ? [...sp.types] : [], item: s.item ? displayItemName(item ?? { id: s.item, name: s.item }) : undefined };
  };

  /**
   * A slot's accessible name.
   *
   * The red bar on a flagged row and the red square on a flagged chip were
   * colour and nothing else — a reader who cannot see them had no way to know
   * which of the six slots the validity list was pointing at.
   */
  const slotLabel = (i: number, mon: TbSlotMon | null) => {
    const base = mon ? `${t("editor.slotN", { n: i + 1 })}: ${mon.name}` : t("editor.slotN", { n: i + 1 });
    return flagged.has(i) ? `${base} · ${t("hasProblem")}` : base;
  };

  // Every state named once, and each of them is something the store or the
  // outbox reported — see `TbSyncState`, which is the kit's shared vocabulary
  // since T5. The hint spells out what it means for the player's data, because
  // "Pendiente" on its own does not.
  //
  // `synced` reads two ways, and the difference is `serverConfirmed`: without a
  // receipt from a flush this session it says "Saved" (it is on this device),
  // and with one it says "Synced" (it is on this device AND in the account).
  // These were two separate states until T5, which over-claimed in the other
  // direction — a team safely on the server showed "Saved" after every reload,
  // because nothing had confirmed it in THAT session.
  const syncedKey = draft.serverConfirmed ? "synced" : "saved";
  const syncWord = {
    synced: t(`sync.${syncedKey}`),
    syncing: t("sync.syncing"),
    queued: t("sync.pending"),
    retrying: t("sync.pending"),
    stuck: t("sync.error"),
    conflict: t("sync.conflict"),
    rejected: t("sync.error"),
    "local-only": t("sync.localOnly"),
  }[draft.syncState];
  const syncHint = {
    synced: t(`sync.${syncedKey}Hint`),
    syncing: t("sync.syncingHint"),
    queued: t("sync.pendingHint"),
    retrying: t("sync.pendingHint"),
    stuck: t("sync.errorHint"),
    conflict: t("sync.conflictHint"),
    rejected: t("sync.errorHint"),
    "local-only": t("sync.localOnlyHint"),
  }[draft.syncState];

  const hasEmpty = draft.sets.some((s) => isEmptySet(s));
  const slotActions = (i: number, filled: boolean) => (
    <div role="group" aria-label={t("editor.slotN", { n: i + 1 })} className="flex items-center gap-1">
      <TbIconAction name="chevron" flip label={t("editor.moveUp")} disabled={i === 0} onClick={() => { draft.moveSlot(i, -1); selectSlot(i - 1); }} />
      <TbIconAction name="chevronDown" label={t("editor.moveDown")} disabled={i === 5} onClick={() => { draft.moveSlot(i, 1); selectSlot(i + 1); }} />
      <TbIconAction name="copy" label={t("editor.duplicateSlot")} disabled={!filled || !hasEmpty} onClick={() => { const at = draft.duplicateSlot(i); if (at !== null) selectSlot(at); }} />
      <TbIconAction name="trash" label={t("editor.removeSlot")} disabled={!filled} danger onClick={() => draft.removeSlot(i)} />
    </div>
  );

  /* ── Pieces ────────────────────────────────────────────────────────────── */
  const validityPanel = (
    <div className="grid gap-3">
      <div className="flex items-center gap-2">
        <TbValidityChip state={validityState}>{validityText}</TbValidityChip>
        <span className="font-mono text-10/none text-txt-dim">{formatOptions.find((o) => o.value === draft.format)?.label}</span>
      </div>
      <ul aria-live="polite" aria-atomic="false" className="m-0 grid list-none gap-[0.375rem] p-0">
        {problems.length === 0 && draft.packed && validityState === "ok" && (
          <li className="font-body text-13 leading-[1.45] text-txt-dim">{t("validity.none")}</li>
        )}
        {problems.map((p, i) => (
          <li key={i} className="grid gap-[3px] border-l-2 border-solid border-bad pl-[0.5625rem]">
            {p.slot !== null ? (
              <button
                type="button"
                onClick={() => selectSlot(p.slot as number)}
                aria-label={t("validity.goTo", { n: p.slot + 1 })}
                className={cn(CAPTION, "m-0 w-fit border-0 bg-transparent p-0 text-left font-bold text-bad hover:underline", BSIM_FOCUS)}
              >
                {t("validity.slot", { n: p.slot + 1 })} · {draft.sets[p.slot].species}
              </button>
            ) : (
              <TbKicker className="text-bad">{t("validity.team")}</TbKicker>
            )}
            <span className="font-body text-13 leading-[1.4] text-txt-muted">{p.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );

  const coveragePanel =
    analysis.members === 0 ? (
      <p className="m-0 font-body text-13 leading-[1.45] text-txt-dim">{t("coverage.emptyLead")}</p>
    ) : (
      <div className="grid gap-2">
        <p className="m-0 font-body text-13 leading-[1.4] text-txt-dim">{t("coverage.lead")}</p>
        <DkTable
          compact
          aria-label={t("editor.analysis")}
          columns={[
            // Four columns in a ~268px body: the type column takes only what its
            // tag needs, the three counts are a fixed 52px, centred, with tight
            // padding and the narrower caps tracking so "Resiste" / "Inmune" fit.
            { key: "type", label: t("coverage.type"), className: "!px-1.5" },
            { key: "weak", label: t("coverage.weak"), w: "3.25rem", align: "center", className: "!px-0 tracking-caps" },
            { key: "resist", label: t("coverage.resist"), w: "3.25rem", align: "center", className: "!px-0 tracking-caps" },
            { key: "immune", label: t("coverage.immune"), w: "3.25rem", align: "center", className: "!px-0 tracking-caps" },
          ]}
        >
          <tbody>
            {analysis.rows.map((row) => {
              const hot = row.weak >= Math.max(2, Math.ceil(analysis.members / 2));
              return (
                <tr key={row.type}>
                  <th scope="row" className="!px-1.5">
                    <TbTypeChip type={row.type} small label={labels.type(row.type)} />
                  </th>
                  <td className="mono !px-0 text-center tabular-nums">
                    <span className={cn(row.weak ? (hot ? "font-bold text-bad" : "text-txt") : "text-txt-dim")}>{row.weak || "·"}</span>
                  </td>
                  <td className="mono !px-0 text-center tabular-nums">
                    <span className={cn(row.resist ? "text-ok" : "text-txt-dim")}>{row.resist || "·"}</span>
                  </td>
                  <td className="mono !px-0 text-center tabular-nums">
                    <span className={cn(row.immune ? "text-info" : "text-txt-dim")}>{row.immune || "·"}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </DkTable>
      </div>
    );

  // The rail is a STABLE list: every row is the same height whether or not it
  // is the selected one. The slot actions used to hang off the selected row as
  // an `aside`, which grew that row by ~32px and shoved every row below it
  // down — clicking through the six slots made the whole list dance. They live
  // in one fixed place instead, directly above the set they act on.
  const railVertical = (
    <nav aria-label={t("editor.railAria")} className="grid content-start gap-2">
      {draft.sets.map((_, i) => {
        const mon = monOf(i);
        return (
          <TbSlotRow
            key={i}
            order={i + 1}
            mon={mon}
            selected={i === slot}
            flag={flagged.has(i)}
            onSelect={() => selectSlot(i)}
            addLabel={t("editor.add")}
            aria-label={slotLabel(i, mon)}
          />
        );
      })}
    </nav>
  );

  const railStrip = (
    <nav
      aria-label={t("editor.railAria")}
      className={cn(
        "z-section -mx-[var(--dk-pad)] border-b border-solid border-line bg-base px-[var(--dk-pad)] py-2",
        pinStrip && "sticky top-[calc(var(--tool-sticky-top,0px)+var(--tool-bar-h,3.25rem))]",
        "grid gap-[0.375rem]",
        tiny ? "grid-cols-3" : "grid-cols-6",
      )}
    >
      {draft.sets.map((_, i) => {
        const mon = monOf(i);
        return (
          <TbSlotChip
            key={i}
            order={i + 1}
            name={mon?.name}
            selected={i === slot}
            flag={flagged.has(i)}
            compact={tiny}
            onSelect={() => selectSlot(i)}
            aria-label={slotLabel(i, mon)}
          />
        );
      })}
    </nav>
  );

  // The 1024–1279 disclosure deliberately does NOT use `Disclosure`'s `badge`:
  // that slot is drawn accent-on-accent-soft whatever it says, so an ILLEGAL
  // team announced itself in the brand colour here while the same state was red
  // one breakpoint up. The state goes in `sub`, where it is neutral text, and
  // the coloured chip is the first thing inside the panel. `icon` matches the
  // section this collapses into.
  const centre = (
    <div className="grid min-w-0 content-start gap-4">
      {twoPane && (
        <Disclosure icon="shield" title={t("validity.title")} description={validityText}>
          <div className="grid gap-5 pt-3">
            {validityPanel}
            <div className="grid gap-2">
              <TbKicker>{t("editor.analysis")}</TbKicker>
              {coveragePanel}
            </div>
          </div>
        </Disclosure>
      )}
      {/* The slot actions, at every breakpoint, in the one place that does not
          move: above the set they act on. Reordering or removing a Pokémon is
          an action ON the open set, so this is also where it belongs. */}
      <div className="flex items-center gap-3">
        <TbKicker>{t("editor.slotN", { n: slot + 1 })}</TbKicker>
        <span className="flex-1" />
        {slotActions(slot, Boolean(draft.sets[slot]?.species))}
      </div>
      <SetEditor
        key={`${team.clientId}-${slot}`}
        set={draft.sets[slot]}
        slotIndex={slot}
        format={draft.format}
        onChange={(next) => draft.updateSet(slot, next)}
      />
    </div>
  );

  const nameBlock = renaming ? (
    <Input
      autoFocus
      value={nameDraft}
      aria-label={t("editor.nameAria")}
      onChange={(e) => setNameDraft(e.target.value)}
      onBlur={commitRename}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commitRename();
        } else if (e.key === "Escape") {
          e.preventDefault();
          setRenaming(false);
        }
      }}
      className={cn("h-control-md min-w-0 flex-1 py-0 font-display text-[clamp(1.125rem,2.4vw,1.5rem)] font-extrabold italic uppercase leading-none")}
    />
  ) : (
    <button
      type="button"
      onClick={startRename}
      onKeyDown={(e) => {
        if (e.key === "Enter") startRename();
      }}
      title={t("editor.renameHint")}
      aria-label={`${t("editor.nameAria")}: ${draft.name}`}
      className={cn("group flex min-h-control-sm min-w-0 flex-1 items-center gap-2 border-0 bg-transparent p-0 text-left", BSIM_FOCUS)}
    >
      <h2 className={cn(DISPLAY_VOICE, "m-0 truncate text-[clamp(1.375rem,3vw,1.875rem)] text-txt")}>{draft.name}</h2>
      <Icon name="edit" size={14} className="flex-none text-txt-dim opacity-0 transition-opacity duration-fast group-hover:opacity-100 group-focus-visible:opacity-100" />
    </button>
  );

  return (
    <div className="grid content-start gap-4">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-solid border-line pb-3">
        <DkBack onClick={leave} label={t("backToList")} />
        <div className="flex min-w-0 flex-1 basis-[13.75rem] items-center gap-2">
          {nameBlock}
          <IconButton size="sm" voice="quiet" name="star" variant={team.favorite ? "pri" : "ghost"} aria-label={t(team.favorite ? "meta.unfavorite" : "meta.favorite")} onClick={() => void onMetaChange({ favorite: !team.favorite })} className={team.favorite ? "text-accent" : undefined} />
          <IconButton size="sm" voice="quiet" name="bookmark" variant={team.pinned ? "pri" : "ghost"} aria-label={t(team.pinned ? "meta.unpin" : "meta.pin")} onClick={() => void onMetaChange({ pinned: !team.pinned })} className={team.pinned ? "text-info" : undefined} />
          <TbSyncChip state={draft.syncState} title={syncHint}>
            {syncWord}
          </TbSyncChip>
        </div>
        <DkSelect value={draft.format} options={formatOptions} onChange={draft.setFormat} aria-label={t("formatLabel")} minWidth="160px" />
        <div className="flex items-center gap-2">
          {strip ? (
            <Menu
              align="end"
              size="sm"
              aria-label={t("more")}
              label={t("more")}
              items={[
                { label: t("export"), icon: "download", onSelect: () => void doExport() },
                { label: t("import"), icon: "upload", onSelect: () => setImportOpen(true) },
              ]}
            />
          ) : (
            <>
              <Button size="sm" voice="quiet" icon="download" onClick={() => void doExport()}>
                {t("export")}
              </Button>
              <Button size="sm" voice="quiet" icon="upload" onClick={() => setImportOpen(true)}>
                {t("import")}
              </Button>
            </>
          )}
          <Button size="sm" voice="quiet" icon="sword" onClick={() => void play()} disabled={!draft.packed} title={draft.packed ? undefined : t("playDisabled")}>
            {t("play")}
          </Button>
          {/* Not a save — the store already has it. This is the "send it to my
              account NOW" button, for a player who does not want to wait for
              the idle flush or for the editor to close. Never gated on
              legality (D12); the binding check is the server's. */}
          <Button
            size="sm"
            voice="quiet"
            variant="pri"
            icon="refresh"
            onClick={() => void draft.syncNow()}
            loading={draft.syncState === "syncing"}
            disabled={draft.syncState === "local-only"}
            title={draft.syncState === "local-only" ? t("sync.localOnlyHint") : undefined}
          >
            {t("sync.action")}
          </Button>
        </div>
      </header>

      {draft.remoteChanged && (
        <Banner
          tone="warn"
          actions={
            <Button size="sm" voice="quiet" onClick={draft.loadRemote}>
              {t("remote.load")}
            </Button>
          }
        >
          {t("remote.changed")}
        </Banner>
      )}

      <section className="grid gap-2 border border-solid border-line bg-panel p-3">
        <div className="flex flex-wrap items-center gap-2">
          <TbKicker>{t("meta.notes")}</TbKicker>
          <span className="font-mono text-10 text-txt-dim">{t("meta.teamProgress", { filled: filledSlots, total: 6 })}</span>
        </div>
        <Textarea
          value={notesDraft}
          aria-label={t("meta.notes")}
          placeholder={t("meta.notesPh")}
          onChange={(event) => setNotesDraft(event.target.value)}
          onBlur={() => void onMetaChange({ notes: notesDraft.trim() || undefined })}
          className="min-h-[4.5rem]"
        />
        <div className="flex flex-wrap items-center gap-1">
          {(team.tags ?? []).map((tag) => (
            <Chip key={tag} size="sm" className="pr-0">
              <span className="normal-case">{tag}</span>
              <IconButton
                name="x"
                size="sm"
                voice="quiet"
                variant="ghost"
                aria-label={t("a11y.removeTag", { tag })}
                onClick={() => void onTagsChange((team.tags ?? []).filter((item) => item !== tag))}
              />
            </Chip>
          ))}
          <Input
            size="sm"
            value={tagDraft}
            placeholder={t("tags.placeholder")}
            aria-label={t("tags.addAria")}
            onChange={(event) => setTagDraft(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void addTag(); } }}
            className="max-w-[13rem]"
          />
          <Button size="sm" variant="ghost" voice="quiet" icon="plus" onClick={() => void addTag()}>{t("tags.add")}</Button>
        </div>
      </section>

      {strip ? (
        <>
          {railStrip}
          {centre}
        </>
      ) : twoPane ? (
        <div className="grid grid-cols-[17.5rem_minmax(0,1fr)] min-[1600px]:grid-cols-[18.75rem_minmax(0,1fr)] min-[2240px]:grid-cols-[20rem_minmax(0,1fr)] items-start gap-4">
          {railVertical}
          {centre}
        </div>
      ) : (
        <div className="grid grid-cols-[17.5rem_minmax(0,1fr)_18.75rem] min-[1600px]:grid-cols-[18.75rem_minmax(0,1fr)_21.875rem] min-[2240px]:grid-cols-[20rem_minmax(0,1fr)_25rem] items-start gap-4">
          {railVertical}
          {centre}
          <div className="grid content-start gap-4">
            <BsimSection icon="shield" title={t("validity.title")} aside={<TbValidityChip state={validityState}>{validityText}</TbValidityChip>}>
              {validityPanel}
            </BsimSection>
            <BsimSection icon="target" title={t("editor.analysis")}>
              {coveragePanel}
            </BsimSection>
          </div>
        </div>
      )}

      <ImportPasteModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        note={t("importModal.replaceNote")}
        onImport={(sets) => {
          draft.replaceSets(sets);
          selectSlot(0);
          toast.success(t("toast.imported"));
        }}
      />
    </div>
  );
}
