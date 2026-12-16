"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { intlLocale } from "@boffmedia/ui/locale";
import { useGetNotes } from "@/hooks/documents/useGetNotes";
import { getWaypoints, readPlayerPosition, type PlayerPosition, type Waypoint } from "@/services/mcef/mcefApi";
import type { RotomMessage } from "@boffmedia/shared";
import { ChatAppService } from "@/services/api/smartrotom/chatAppService";
import { WingullService } from "@/services/api/smartrotom/wingullService";
import { orThrow, userMessageFrom } from "@/services/boffAPI";
import { useCameraGalleryStore, type Screenshot } from "@/stores/cameraGalleryStore";
import { EMOJI_SET, STICKERS } from "../../_data/pickers";
import { MONEY_BALANCE_KEY, useMoneyBalance } from "../../_hooks/useMoneyBalance";
import {
  MONEY_CONCEPT_MAX,
  amountBlocker,
  cleanAmountInput,
  cleanConcept,
  formatYen,
  moneyFailure,
  parseAmount,
  settleTicket,
  ticketFor,
  type MoneyFailure,
} from "../../_utils/money";
import { MEET_TEXT_MAX, buildMeet, dayOffset, dayOptions, localDate, type MeetPlace } from "../../_utils/meet";
import {
  activeBox,
  boxEntries,
  buildPoke,
  filledBoxes,
  pokeName,
  stepBox,
  teamSlots,
  type PcEntry,
  type PokePick,
  type TrayMon,
} from "../../_utils/poke";
import { buildDocument, buildImage, buildSticker, buildWaypoint, type Outgoing } from "../../_utils/payloads";
import { Ic } from "../ui";
import { PokeSprite, coordsText, usePokeAssets } from "../conversation/cards";

/** The tray shell inside the dock: title, close, body. It never resizes the controls under it. */
export function TrayPanel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const t = useTranslations("chatapp");
  return (
    <div className="tray scroll">
      <div className="th">
        <h3>{title}</h3>
        <button type="button" className="ibtn sm" aria-label={t("common.close")} onClick={onClose}>
          <Ic name="x" className="s" />
        </button>
      </div>
      <div className="tb">{children}</div>
    </div>
  );
}

// ---- emojis and stickers --------------------------------------------------------------------------

export function EmojiTray({ onEmoji, onSticker }: { onEmoji: (emoji: string) => void; onSticker: (out: Outgoing) => void }) {
  const t = useTranslations("chatapp");
  const [tab, setTab] = useState<"emoji" | "sticker">("emoji");
  return (
    <>
      <div className="segs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "emoji"} onClick={() => setTab("emoji")}>
          {t("composer.tabs.emoji")}
        </button>
        <button type="button" role="tab" aria-selected={tab === "sticker"} onClick={() => setTab("sticker")}>
          {t("composer.tabs.sticker")}
        </button>
      </div>
      {tab === "emoji" ? (
        <div className="egrid">
          {EMOJI_SET.map((e) => (
            <button key={e} type="button" aria-label={t("tray.insert", { emoji: e })} onClick={() => onEmoji(e)}>
              {e}
            </button>
          ))}
        </div>
      ) : (
        <div className="sgrid">
          {STICKERS.map((s) => (
            <button key={s.path} type="button" aria-label={t("tray.sendSticker", { name: s.name })} onClick={() => onSticker(buildSticker(s.path))}>
              <img src={s.path} alt="" />
            </button>
          ))}
        </div>
      )}
    </>
  );
}

// ---- capture --------------------------------------------------------------------------------------

export function CapturaTray({ onSend }: { onSend: (out: Outgoing) => void }) {
  const t = useTranslations("chatapp");
  const gallery = useCameraGalleryStore((s) => s.gallery);
  const [sel, setSel] = useState<Screenshot | null>(null);
  const [caption, setCaption] = useState("");
  return (
    <>
      {gallery.length === 0 ? (
        <p className="note">{t("tray.noCaptures")}</p>
      ) : (
        <div className="ggrid">
          {gallery.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={sel?.id === g.id}
              aria-label={g.entities?.length ? t("tray.captureScanned") : t("gallery.selectCapture")}
              onClick={() => setSel(g)}
            >
              <img src={g.image} alt="" />
            </button>
          ))}
        </div>
      )}
      <div className="frow tfoot">
        <label className="grow">
          <span className="sr">{t("tray.comment")}</span>
          <span className="field">
            <input type="text" placeholder={t("gallery.addComment")} value={caption} onChange={(e) => setCaption(e.target.value)} />
          </span>
        </label>
        <button type="button" className="btn pri" disabled={!sel} onClick={() => sel && onSend(buildImage(sel, caption.trim() || undefined))}>
          {t("tray.sendCapture")}
        </button>
      </div>
      <p className="reason" style={{ margin: 0 }}>
        {t("tray.captureNote")}
      </p>
    </>
  );
}

// ---- place ----------------------------------------------------------------------------------------

/** The player's position and saved map points, read in the game only (shared by Lugar and Quedada). */
function usePlaceSources(inGame: boolean) {
  const [here, setHere] = useState<PlayerPosition | null>(null);
  const [points, setPoints] = useState<Waypoint[] | null>(null);

  useEffect(() => {
    if (!inGame) return;
    let live = true;
    void readPlayerPosition().then((r) => live && r.data && !r.error && setHere(r.data));
    void getWaypoints().then((r) => live && setPoints(r.success ? (r.waypoints ?? []) : []));
    return () => {
      live = false;
    };
  }, [inGame]);
  return { here, points };
}

export function LugarTray({ inGame, onSend }: { inGame: boolean; onSend: (out: Outgoing) => void }) {
  const t = useTranslations("chatapp");
  const { here, points } = usePlaceSources(inGame);

  return (
    <>
      <button
        type="button"
        className="pick"
        disabled={!inGame || !here}
        onClick={() => here && onSend(buildWaypoint({ name: t("tray.herePlace"), x: here.x, y: here.y, z: here.z, dimension: here.dimension }))}
      >
        <Ic name="compass" />
        <span className="tx">
          <b>{t("tray.here")}</b>
          <span>{!inGame ? t("tray.onlyInGame") : here ? coordsText(here) : t("tray.locating")}</span>
        </span>
      </button>
      <span className="lbl" style={{ margin: "4px 0 0" }}>
        {t("tray.mapPoints")}
      </span>
      {!inGame && <p className="note">{t("tray.mapPointsInGame")}</p>}
      {inGame && points && points.length === 0 && <p className="note">{t("tray.noMapPoints")}</p>}
      {inGame && points && points.length > 0 && (
        <div className="pgrid">
          {points.map((p) => (
            <button
              key={`${p.name}-${p.x}-${p.z}`}
              type="button"
              className="pick"
              onClick={() => onSend(buildWaypoint({ name: p.name, x: p.x, y: p.y, z: p.z, dimension: p.dimension, color: p.color }))}
            >
              <Ic name="mappin" />
              <span className="tx">
                <b>{p.name}</b>
                <span className="mono">{coordsText(p)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

// ---- quedada --------------------------------------------------------------------------------------

const DAY_PILLS = 5;
const DEFAULT_TIME = "21:00";

/** Plan, day and hour (pills + native inputs), place from the player's points or position. The hint holds its space. */
export function QuedadaTray({ inGame, onSend }: { inGame: boolean; onSend: (out: Outgoing) => void }) {
  const t = useTranslations("chatapp");
  const locale = intlLocale(useLocale());
  const { here, points } = usePlaceSources(inGame);
  const days = useMemo(() => dayOptions(new Date(), DAY_PILLS), []);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(days[0]);
  const [time, setTime] = useState(DEFAULT_TIME);
  const [place, setPlace] = useState<(MeetPlace & { id: string }) | null>(null);

  const pillLabel = (d: string) => {
    const [y, m, day] = d.split("-").map(Number);
    const at = new Date(y, m - 1, day);
    const off = dayOffset(at, new Date());
    return off === 0 ? t("format.today") : off === 1 ? t("meet.tomorrow") : at.toLocaleDateString(locale, { weekday: "short", day: "numeric" });
  };
  const choose = (id: string, p: { name: string; x: number; y: number; z: number; dimension?: string }) =>
    setPlace({ id, name: p.name, x: p.x, y: p.y, z: p.z, dimension: p.dimension || "minecraft:overworld" });

  const out = buildMeet({ title, date, time, place });

  return (
    <>
      <label>
        <span className="lbl">{t("meet.plan")}</span>
        <span className="field">
          <input type="text" maxLength={MEET_TEXT_MAX} placeholder={t("meet.planPlaceholder")} value={title} onChange={(e) => setTitle(e.target.value)} />
        </span>
      </label>
      <div>
        <span className="lbl">{t("meet.when")}</span>
        <div className="meetwhen">
          <div className="segs" role="group" aria-label={t("meet.day")}>
            {days.map((d) => (
              <button key={d} type="button" aria-pressed={date === d} onClick={() => setDate(d)}>
                {pillLabel(d)}
              </button>
            ))}
          </div>
          <label className="field">
            <span className="sr">{t("meet.dateInput")}</span>
            <input type="date" min={localDate(new Date())} value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="field">
            <span className="sr">{t("meet.timeInput")}</span>
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
        </div>
      </div>
      <div>
        <span className="lbl">{t("meet.where")}</span>
        <div className="pgrid">
          <button
            type="button"
            className="pick"
            aria-pressed={place?.id === "here"}
            disabled={!inGame || !here}
            onClick={() => here && choose("here", { name: t("tray.herePlace"), ...here })}
          >
            <Ic name="compass" />
            <span className="tx">
              <b>{t("tray.here")}</b>
              <span>{!inGame ? t("tray.onlyInGame") : here ? coordsText(here) : t("tray.locating")}</span>
            </span>
          </button>
          {inGame &&
            points?.map((p) => {
              const id = `${p.name}-${p.x}-${p.z}`;
              return (
                <button key={id} type="button" className="pick" aria-pressed={place?.id === id} onClick={() => choose(id, p)}>
                  <Ic name="mappin" />
                  <span className="tx">
                    <b>{p.name}</b>
                    <span className="mono">{coordsText(p)}</span>
                  </span>
                </button>
              );
            })}
        </div>
        {!inGame && <p className="note" style={{ marginTop: 6 }}>{t("tray.mapPointsInGame")}</p>}
        {inGame && points && points.length === 0 && <p className="note" style={{ marginTop: 6 }}>{t("tray.noMapPoints")}</p>}
      </div>
      <div className="frow tfoot" style={{ justifyContent: "flex-end", alignItems: "center" }}>
        <p className="reason" aria-hidden={!!out} style={{ visibility: out ? "hidden" : "visible" }}>
          {t("meet.needs")}
        </p>
        <button type="button" className="btn pri" disabled={!out} onClick={() => out && onSend(out)}>
          {t("meet.propose")}
        </button>
      </div>
    </>
  );
}

// ---- pokémon --------------------------------------------------------------------------------------

type PokeSource = "team" | "pc";

/** The player's own team and PC, read through the self-only routes (never the public team route). */
function usePokeLists(uuid: string, source: PokeSource) {
  const team = useQuery({
    queryKey: ["chatapp", "poke", "team", uuid],
    queryFn: () => orThrow(WingullService.getTeam(uuid)),
    enabled: !!uuid && source === "team",
    retry: 1,
    staleTime: 0,
    gcTime: 0,
  });
  const pc = useQuery({
    queryKey: ["chatapp", "poke", "pc", uuid],
    queryFn: () => orThrow(WingullService.getPC(uuid)),
    enabled: !!uuid && source === "pc",
    retry: 1,
    staleTime: 0,
    gcTime: 0,
  });
  return source === "team" ? team : pc;
}

/** Equipo / PC: pick one Pokémon of your own and share its ficha. The server reads and stores the snapshot. */
export function PokemonTray({ myUuid, onSend }: { myUuid: string; onSend: (out: Outgoing) => void }) {
  const t = useTranslations("chatapp");
  usePokeAssets();
  const [source, setSource] = useState<PokeSource>("team");
  const [box, setBox] = useState<number | null>(null);
  const [pick, setPick] = useState<PokePick | null>(null);
  const q = usePokeLists(myUuid, source);

  const slots = useMemo(() => (source === "team" ? teamSlots(q.data as TrayMon[] | undefined) : []), [source, q.data]);
  const entries = useMemo(() => (source === "pc" ? ((q.data as PcEntry[] | undefined) ?? []) : []), [source, q.data]);
  const boxes = useMemo(() => filledBoxes(entries), [entries]);
  const shownBox = activeBox(boxes, box);
  const shown = shownBox == null ? [] : boxEntries(entries, shownBox);

  const loading = !q.data && !q.isError;
  const pickable = source === "team" ? slots.some(Boolean) : shown.length > 0;
  const isPicked = (p: PokePick) => JSON.stringify(pick) === JSON.stringify(p);

  const reason = loading
    ? t("poke.loading")
    : q.isError
      ? t("poke.unavailableShort")
      : !pickable
        ? source === "team"
          ? t("poke.emptyTeam")
          : t("poke.emptyPc")
        : !pick
          ? t("poke.pickOne")
          : null;

  const switchTo = (s: PokeSource) => {
    setSource(s);
    setPick(null);
  };
  const monLine = (m: TrayMon) => t("poke.level", { level: m.level });

  return (
    <>
      <div className="segs" role="group" aria-label={t("poke.source")}>
        <button type="button" aria-pressed={source === "team"} onClick={() => switchTo("team")}>
          {t("poke.team")}
        </button>
        <button type="button" aria-pressed={source === "pc"} onClick={() => switchTo("pc")}>
          {t("poke.pc")}
        </button>
      </div>
      {loading && <p className="note">{t("poke.loading")}</p>}
      {q.isError && (
        <div className="frow" style={{ alignItems: "center" }}>
          <p className="note grow" style={{ margin: 0 }}>
            {userMessageFrom(q.error, t("poke.unavailable"))}
          </p>
          <button type="button" className="btn sm" onClick={() => void q.refetch()}>
            {t("common.retry")}
          </button>
        </div>
      )}
      {source === "team" && q.data && (
        <div className="pgrid">
          {slots.map((m, i) => {
            const p: PokePick = { source: "team", slot: i };
            return m ? (
              <button key={i} type="button" className="pick" aria-pressed={isPicked(p)} onClick={() => setPick(p)}>
                <PokeSprite dex={m.dex} form={m.form} palette={m.palette} />
                <span className="tx">
                  <b>{pokeName(m)}</b>
                  <span>{monLine(m)}</span>
                </span>
              </button>
            ) : (
              <button key={i} type="button" className="pick" disabled>
                <span className="spf" aria-hidden="true">
                  <Ic name="pokeball" />
                </span>
                <span className="tx">
                  <b>{t("poke.emptySlot")}</b>
                  <span>{t("poke.slot", { n: i + 1 })}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
      {source === "pc" && q.data && boxes.length > 0 && shownBox != null && (
        <>
          <div className="frow" style={{ alignItems: "center", justifyContent: "space-between" }}>
            <button type="button" className="ibtn sm" aria-label={t("poke.prevBox")} disabled={boxes.length < 2} onClick={() => { setBox(stepBox(boxes, shownBox, -1)); setPick(null); }}>
              <Ic name="back" className="s" />
            </button>
            <span className="lbl" style={{ margin: 0 }} aria-live="polite">
              {t("poke.box", { n: shownBox + 1 })}
            </span>
            <button type="button" className="ibtn sm" aria-label={t("poke.nextBox")} disabled={boxes.length < 2} onClick={() => { setBox(stepBox(boxes, shownBox, 1)); setPick(null); }}>
              <Ic name="next" className="s" />
            </button>
          </div>
          <div className="pgrid">
            {shown.map((e) => {
              const m = e.pokemon!;
              const p: PokePick = { source: "pc", slot: e.index, box: e.box };
              return (
                <button key={`${e.box}-${e.index}`} type="button" className="pick" aria-pressed={isPicked(p)} onClick={() => setPick(p)}>
                  <PokeSprite dex={m.dex} form={m.form} palette={m.palette} />
                  <span className="tx">
                    <b>{pokeName(m)}</b>
                    <span>{monLine(m)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
      {source === "pc" && q.data && boxes.length === 0 && <p className="note">{t("poke.emptyPc")}</p>}
      <p className="reason" style={{ margin: 0 }}>
        {t("poke.readOnly")}
      </p>
      <div className="frow tfoot" style={{ justifyContent: "flex-end", alignItems: "center" }}>
        <p className="reason" aria-hidden={!reason} style={{ visibility: reason ? "visible" : "hidden" }}>
          {reason ?? t("poke.pickOne")}
        </p>
        <button type="button" className="btn pri" disabled={!pick || !pickable} onClick={() => pick && onSend(buildPoke(pick))}>
          {t("poke.share")}
        </button>
      </div>
    </>
  );
}

// ---- note -----------------------------------------------------------------------------------------

type NoteRow = { id: number | string; title: string; snippet?: string };

export function NotaTray({ onSend }: { onSend: (out: Outgoing) => void }) {
  const t = useTranslations("chatapp");
  const { notes, isLoading } = useGetNotes();
  const list = (notes as NoteRow[] | null | undefined) ?? [];
  return (
    <>
      {isLoading && <p className="note">{t("notePicker.loading")}</p>}
      {!isLoading && list.length === 0 && <p className="note">{t("tray.noNotes")}</p>}
      {list.length > 0 && (
        <div className="pgrid">
          {list.map((n) => (
            <button
              key={n.id}
              type="button"
              className="pick"
              onClick={() => onSend(buildDocument({ id: String(n.id), title: n.title, content: n.snippet ?? "" }))}
            >
              <Ic name="note" />
              <span className="tx">
                <b>{n.title || t("notePicker.untitled")}</b>
                <span>{n.snippet}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      <p className="reason" style={{ margin: 0 }}>
        {t("tray.notesNote")}
      </p>
    </>
  );
}

// ---- money ----------------------------------------------------------------------------------------

type MoneyFail = { kind: MoneyFailure; message: string };

/**
 * Dinero, in two steps. 1: amount and concept against the player's personal balance. 2: the summary
 * and «Confirmar envío». One Idempotency-Key belongs to one ticket (same amount and concept): a retry
 * after a timeout sends the same key, so the server never moves the money twice. The card is NOT
 * written here: it arrives only from the server's answer (`onSent`), once the money moved.
 */
export function MoneyTray({ chatId, myUuid, peerName, onSent }: { chatId: number; myUuid: string; peerName: string; onSent: (row: RotomMessage) => void }) {
  const t = useTranslations("chatapp");
  const locale = intlLocale(useLocale());
  const qc = useQueryClient();
  const balance = useMoneyBalance(myUuid);
  const [step, setStep] = useState<"edit" | "review">("edit");
  const [amountRaw, setAmountRaw] = useState("");
  const [concept, setConcept] = useState("");
  const [pending, setPending] = useState(false);
  const [fail, setFail] = useState<MoneyFail | null>(null);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const bal = balance.isError ? null : balance.data;
  const amount = parseAmount(amountRaw);
  const blocker = amountBlocker(amountRaw, bal);
  const sent = cleanConcept(concept);
  const after = amount != null && typeof bal === "number" ? bal - amount : null;

  const reasonOf = () => {
    switch (blocker) {
      case "empty":
        return t("money.needsAmount");
      case "zero":
        return t("money.amountInvalid");
      case "balanceLoading":
        return t("money.balanceLoading");
      case "balanceUnknown":
        return balance.isError ? t("money.balanceFailed") : t("money.noAccount");
      case "over":
        return t("money.over", { balance: formatYen(bal as number, locale) });
      default:
        return null;
    }
  };
  const reason = reasonOf();

  const review = () => {
    if (blocker || amount == null) return;
    ticketFor(chatId, amount, sent);
    setFail(null);
    setStep("review");
  };

  const confirm = async () => {
    if (inFlight.current || blocker || amount == null) return;
    inFlight.current = true;
    setPending(true);
    setFail(null);
    const ticket = ticketFor(chatId, amount, sent);
    try {
      const saved = await ChatAppService.sendMoney(chatId, { amount, ...(sent ? { concept: sent } : {}) }, ticket.key);
      settleTicket(chatId);
      void qc.invalidateQueries({ queryKey: MONEY_BALANCE_KEY });
      void qc.invalidateQueries({ queryKey: ["starbank"] });
      onSent(saved);
    } catch (e) {
      const kind = moneyFailure(e);
      // A refusal means nothing moved: the next try is a new ticket. An unanswered request keeps its key.
      if (kind === "funds" || kind === "blocked") settleTicket(chatId);
      if (kind === "funds") void qc.invalidateQueries({ queryKey: MONEY_BALANCE_KEY });
      if (mounted.current) setFail({ kind, message: userMessageFrom(e, "") });
    } finally {
      inFlight.current = false;
      if (mounted.current) setPending(false);
    }
  };

  const failText = (f: MoneyFail) =>
    f.kind === "funds"
      ? t("money.errFunds")
      : f.kind === "blocked"
        ? t("toast.blockedSend")
        : f.kind === "offline"
          ? t("money.errOffline")
          : f.message || t("money.errOther");
  const canRetry = fail?.kind === "offline" || fail?.kind === "other";
  const btn = { minWidth: 148 } as const;

  if (step === "review" && amount != null) {
    return (
      <>
        <div className="sum">
          <span>{t("money.youSend")}</span>
          <span className="amt">{formatYen(amount, locale)}</span>
          <span>
            {t("money.toPrefix")} <b>{peerName}</b> · {sent || t("money.noConcept")}
          </span>
          <span style={{ color: "var(--txt3)", fontSize: 12.5 }}>
            {after != null ? t("money.after", { balance: formatYen(after, locale) }) : null} {t("money.irreversible")}
          </span>
        </div>
        <p className="reason fail" role="alert" style={{ visibility: fail ? "visible" : "hidden" }}>
          <Ic name="warning" className="s" />
          <span>{fail ? failText(fail) : ""}</span>
        </p>
        <div className="frow tfoot" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="btn" style={btn} disabled={pending} onClick={() => setStep("edit")}>
            {t("money.change")}
          </button>
          <button type="button" className="btn pri" style={btn} disabled={pending || !!blocker} onClick={() => void confirm()}>
            {pending && <span className="spin" aria-hidden="true" />}
            {pending ? t("money.sending") : canRetry ? t("common.retry") : t("money.confirm")}
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="frow">
        <label style={{ width: 150 }}>
          <span className="lbl">{t("money.amount")}</span>
          <span className="field">
            <input type="text" inputMode="numeric" autoComplete="off" placeholder="0" value={amountRaw} onChange={(e) => setAmountRaw(cleanAmountInput(e.target.value))} />
            <span className="mono">¥</span>
          </span>
        </label>
        <label className="grow">
          <span className="lbl">{t("money.concept")}</span>
          <span className="field">
            <input type="text" maxLength={MONEY_CONCEPT_MAX} placeholder={t("money.conceptPlaceholder")} value={concept} onChange={(e) => setConcept(e.target.value)} />
          </span>
        </label>
      </div>
      <div className="frow tfoot" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <span className="kv" style={{ fontSize: 13, color: "var(--txt2)" }}>
          {t("money.fromAccount")} <span className="mono">{typeof bal === "number" ? formatYen(bal, locale) : "…"}</span>
        </span>
        <button type="button" className="btn pri" style={btn} disabled={!!blocker} onClick={review}>
          {t("money.review")}
        </button>
      </div>
      <p className="reason" style={{ margin: 0, minHeight: "1.4em", visibility: reason ? "visible" : "hidden" }}>
        {reason ?? t("money.needsAmount")}
      </p>
    </>
  );
}
