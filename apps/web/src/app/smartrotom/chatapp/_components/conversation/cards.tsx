"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { minecraftAvatarUrl } from "@boffmedia/asset-paths";
import { intlLocale } from "@boffmedia/ui/locale";
import { addWaypoint } from "@/services/mcef/mcefApi";
import { usePokemonStore } from "@/stores/pokemonStore";
import { useSpriteManifestStore } from "@/stores/spriteManifestStore";
import { getSpriteUrl } from "@/utils/spriteUtils";
import type { DocumentMessageData, ImageMessageData, VideoMessageData, WaypointMessageData } from "../../_types/Chat";
import { cn } from "@/lib/utils";
import { countParts, dayOffset, myAnswer, type MeetAnswer, type MeetAnswers, type MeetData } from "../../_utils/meet";
import { formatYen, type MoneyData } from "../../_utils/money";
import { isGovernmentSpeaker, parseAnnouncement } from "../../_utils/megafonia";
import { isShinyPalette, pokeName, typesFor, type PokeData } from "../../_utils/poke";
import { Ic } from "../ui";

const MINUS = "\u2212";
const num = (n: number) => (n < 0 ? MINUS + Math.abs(Math.round(n)) : String(Math.round(n)));

/** «X −118 · Y 71 · Z 402». */
export const coordsText = (p: { x: number; y: number; z: number }) => `X ${num(p.x)} · Y ${num(p.y)} · Z ${num(p.z)}`;

const SPRITE = (dex: number) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${dex}.png`;

/** Seconds as «3 min 4 s» / «45 s» through the translator's two keys. */
export function durationText(secs: number, t: (k: string, v?: Record<string, number>) => string) {
  return secs >= 60 ? t("card.durationMinSec", { min: Math.floor(secs / 60), sec: secs % 60 }) : t("card.durationSec", { sec: secs });
}

// ---- capture ------------------------------------------------------------------------------------

export function CaptureCard({ data, foot, onOpen }: { data: ImageMessageData; foot: ReactNode; onOpen: () => void }) {
  const t = useTranslations("chatapp");
  const [open, setOpen] = useState(false);
  const meta = data.meta;
  const entities = meta?.entities ?? [];
  const scanned = !!meta?.location || entities.length > 0;
  const caption = meta?.caption ?? "";
  const block = meta?.location?.lookingAt?.block?.replace("minecraft:", "").replace(/_/g, " ");

  return (
    <div className="card">
      <button type="button" className="shot" aria-label={t("message.openImage")} onClick={onOpen}>
        <img src={data.imageUrl} alt={caption} />
        {scanned && (
          <span className="tag">
            <Ic name="scan" className="xs" />
            {t("card.scanned")}
          </span>
        )}
      </button>
      <div className="pad">
        {caption && <span>{caption}</span>}
        {scanned && (
          <button type="button" className="kv" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            <Ic name="cube" className="s" />
            <span style={{ flex: 1 }}>{t("card.scanDetails", { count: entities.length })}</span>
            <Ic name={open ? "up" : "down"} className="s" />
          </button>
        )}
      </div>
      {open && scanned && (
        <div className="scan">
          {meta?.location && <span className="mono">{coordsText(meta.location.playerPosition)}</span>}
          {block && <span>{t("card.lookingAt", { block })}</span>}
          {entities.map((e, i) => (
            <div key={i} className="ent">
              {e.type === "pokemon" ? <img src={SPRITE(e.dex)} alt="" /> : <Ic name="user" />}
              <b>{e.type === "pokemon" ? e.species : e.name}</b>
              <span className="mono">{Math.round(e.distance)} m</span>
              <span className="mono">{Math.round(e.coverage)} %</span>
            </div>
          ))}
        </div>
      )}
      <div className="foot">{foot}</div>
    </div>
  );
}

// ---- place --------------------------------------------------------------------------------------

function dimensionLabel(dim: string | undefined, t: (k: string) => string) {
  if (!dim || dim === "minecraft:overworld") return t("card.dimOverworld");
  if (dim === "minecraft:the_nether") return t("card.dimNether");
  if (dim === "minecraft:the_end") return t("card.dimEnd");
  return dim.replace("minecraft:", "");
}

export function PlaceCard({
  data,
  foot,
  outOfGame,
  onFlash,
}: {
  data: WaypointMessageData;
  foot: ReactNode;
  outOfGame: boolean;
  onFlash: (text: string) => void;
}) {
  const t = useTranslations("chatapp");
  const copy = () => {
    void navigator.clipboard?.writeText(`${Math.round(data.x)} ${Math.round(data.y)} ${Math.round(data.z)}`);
    onFlash(t("card.coordsCopied"));
  };
  const addToMap = async () => {
    const r = await addWaypoint({ name: data.name, x: data.x, y: data.y, z: data.z, color: data.color, dimension: data.dimension });
    onFlash(r.success ? (r.exists ? t("card.alreadyOnMap") : t("card.addedToMap", { name: data.name })) : t("card.addToMapFailed"));
  };
  return (
    <div className="card">
      <div className="plot">
        <span className="pinm">
          <Ic name="mappin" />
        </span>
        <span className="cd">{dimensionLabel(data.dimension, t)}</span>
      </div>
      <div className="pad">
        <span className="kind">
          <Ic name="mappin" className="xs" />
          {t("card.place")}
        </span>
        <span className="ttl">{data.name}</span>
        <span className="coords">{coordsText(data)}</span>
        <div className="acts">
          <button type="button" className="btn sm" onClick={copy}>
            <Ic name="copy" className="s" />
            {t("card.copy")}
          </button>
          <button type="button" className="btn sm" disabled={outOfGame} onClick={() => void addToMap()}>
            <Ic name="plus" className="s" />
            {t("card.addToMap")}
          </button>
        </div>
        {outOfGame && (
          <p className="reason" style={{ margin: 0 }}>
            {t("card.mapOnlyInGame")}
          </p>
        )}
      </div>
      <div className="foot">{foot}</div>
    </div>
  );
}

// ---- quedada ------------------------------------------------------------------------------------

const HEADS_SHOWN = 6;

/** A proposed plan: when, where, who goes, and the viewer's Voy / No puedo (aria-pressed, same size in every state). */
export function MeetCard({
  data,
  answers,
  myUuid,
  nameOf,
  canAnswer,
  foot,
  onAnswer,
}: {
  data: MeetData;
  answers: MeetAnswers;
  myUuid: string;
  nameOf: (uuid: string) => string;
  /** False while the row has no server id yet. */
  canAnswer: boolean;
  foot: ReactNode;
  onAnswer: (answer: MeetAnswer) => void;
}) {
  const t = useTranslations("chatapp");
  const locale = intlLocale(useLocale());
  const at = new Date(data.startsAt);
  const off = dayOffset(at, new Date());
  const day =
    off === 0
      ? t("format.today")
      : off === 1
        ? t("meet.tomorrow")
        : at.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });
  const time = at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  const mine = myAnswer(answers, myUuid);
  const { yes, no } = countParts(answers);
  const count = [yes > 0 && t("meet.going", { count: yes }), no > 0 && t("meet.cannot", { count: no })].filter(Boolean).join(" · ");
  const heads = answers.yes.slice(0, HEADS_SHOWN);

  return (
    <div className="card">
      <div className="pad">
        <span className="kind">
          <Ic name="calendar" className="xs" />
          {t("meet.kind")}
        </span>
        <span className="ttl">{data.title}</span>
        <span className="kv">
          <Ic name="clock" className="s" />
          <span>
            {day}, {time}
          </span>
        </span>
        <span className="kv">
          <Ic name="mappin" className="s" />
          <span>
            {data.place.name} · <span className="mono">{coordsText(data.place)}</span>
          </span>
        </span>
        <div className="going">
          <span className="hs">
            {heads.map((u) => (
              <span key={u} className="av s20">
                <img src={minecraftAvatarUrl(u)} alt={nameOf(u)} />
              </span>
            ))}
          </span>
          <span>{count || t("meet.nobody")}</span>
        </div>
        <div className="rsvp" role="group" aria-label={t("meet.yourAnswer")}>
          <button type="button" className="btn sm" aria-pressed={mine === "yes"} disabled={!canAnswer} onClick={() => onAnswer("yes")}>
            <Ic name="check" className="s" />
            {t("meet.yes")}
          </button>
          <button type="button" className="btn sm" aria-pressed={mine === "no"} disabled={!canAnswer} onClick={() => onAnswer("no")}>
            {t("meet.no")}
          </button>
        </div>
      </div>
      <div className="foot">{foot}</div>
    </div>
  );
}

// ---- money --------------------------------------------------------------------------------------

/** The receipt of a Starbank transfer, the same for both players. The server writes it once the money moved. */
export function MoneyCard({ data, fromName, toName, at, foot }: { data: MoneyData; fromName: string; toName: string; at: string; foot: ReactNode }) {
  const t = useTranslations("chatapp");
  const locale = intlLocale(useLocale());
  const time = new Date(at).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  return (
    <div className="card">
      <div className="rcpt">
        <span className="kind">
          <Ic name="coin" className="xs" />
          {t("money.kind")}
        </span>
        <span className="amt">{formatYen(data.amount, locale)}</span>
        <span className="rw">
          <span>{t("money.from")}</span>
          <b>{fromName}</b>
        </span>
        <span className="rw">
          <span>{t("money.to")}</span>
          <b>{toName}</b>
        </span>
        <span className="rw">
          <span>{t("money.concept")}</span>
          <b>{data.concept || t("money.noConcept")}</b>
        </span>
        <span className="rw">
          <span>{t("money.state")}</span>
          <b>{t("money.done", { time })}</b>
        </span>
      </div>
      <div className="pad">
        <div className="acts">
          <Link className="btn sm" href="/smartrotom/starbank/transacciones">
            <Ic name="link" className="s" />
            {t("money.openBank")}
          </Link>
        </div>
      </div>
      <div className="foot">{foot}</div>
    </div>
  );
}

// ---- ficha (Pokémon) ----------------------------------------------------------------------------

let assetsAsked = false;

/** The sprite manifest and the species table the ficha reads; fetched once, the first time one is on screen. */
export function usePokeAssets() {
  const manifest = useSpriteManifestStore((s) => s.manifest);
  const fetchManifest = useSpriteManifestStore((s) => s.fetchManifest);
  const loaded = usePokemonStore((s) => s.allPokemon.length > 0);
  const fetchAllPokemon = usePokemonStore((s) => s.fetchAllPokemon);
  useEffect(() => {
    if (assetsAsked) return;
    assetsAsked = true;
    if (!manifest) void fetchManifest();
    if (!loaded) void fetchAllPokemon();
  }, [manifest, loaded, fetchManifest, fetchAllPokemon]);
}

/** A Pokémon sprite from the manifest (re-read when it lands); a pokeball while there is none. */
export function PokeSprite({ dex, form, palette }: { dex: number; form?: string; palette?: string }) {
  const manifest = useSpriteManifestStore((s) => s.manifest);
  const [failed, setFailed] = useState(false);
  const src = manifest ? getSpriteUrl({ id: dex, form: form || "base", palette: palette || "none" }) : null;
  if (!src || failed) {
    return (
      <span className="spf" aria-hidden="true">
        <Ic name="pokeball" />
      </span>
    );
  }
  return <img className="sp" src={src} alt="" onError={() => setFailed(true)} />;
}

/** One type, translated through the shared type names. */
function TypeChip({ type }: { type: string }) {
  const tp = useTranslations("pokedex");
  const key = `type_${type}`;
  return <span className="tag">{tp.has(key) ? tp(key) : type}</span>;
}

/** A Pokémon the sender shared: the snapshot taken when it was sent, read-only. «Ver en el PC» is the owner's. */
export function PokeCard({ data, myUuid, ownerName, foot }: { data: PokeData; myUuid: string; ownerName: string; foot: ReactNode }) {
  const t = useTranslations("chatapp");
  const tp = useTranslations("pokedex");
  usePokeAssets();
  const speciesByDex = usePokemonStore((s) => s.pokemonByDex);
  const mine = data.ownerUuid === myUuid;
  const types = typesFor(data, speciesByDex);
  const natureKey = `nature_${data.nature.toLowerCase()}`;
  const nature = data.nature && tp.has(natureKey) ? tp(natureKey) : data.nature;
  const shiny = isShinyPalette(data.palette);

  return (
    <div className="card">
      <div className="pad">
        <span className="kind">
          <Ic name="pokeball" className="xs" />
          {mine ? t("poke.kindMine") : t("poke.kindOf", { name: ownerName })}
        </span>
        <div className="pk">
          <PokeSprite dex={data.dex} form={data.form} palette={data.palette} />
          <span style={{ display: "flex", flexDirection: "column", gap: 5, minWidth: 0 }}>
            <span className="ttl">
              {pokeName(data)}
              {shiny && (
                <>
                  {" "}
                  <Ic name="sparkles" className="xs" />
                  <span className="sr">{t("poke.shiny")}</span>
                </>
              )}
            </span>
            <span className="kv">{nature ? t("poke.levelNature", { level: data.level, nature }) : t("poke.level", { level: data.level })}</span>
            {types.length > 0 && (
              <span className="types">
                {types.map((ty) => (
                  <TypeChip key={ty} type={ty} />
                ))}
              </span>
            )}
          </span>
        </div>
        {data.ability && <span className="kv">{t("poke.ability", { ability: data.ability })}</span>}
        {data.moves.length > 0 && (
          <div className="moves">
            {data.moves.map((m, i) => (
              <span key={`${m}-${i}`}>{m}</span>
            ))}
          </div>
        )}
        <p className="reason" style={{ margin: 0 }}>
          {t("poke.readOnly")}
        </p>
        {mine && (
          <div className="acts">
            <Link className="btn sm" href="/smartrotom/pc">
              <Ic name="link" className="s" />
              {t("poke.openPc")}
            </Link>
          </div>
        )}
      </div>
      <div className="foot">{foot}</div>
    </div>
  );
}

/** The own row of a ficha until the server's snapshot replaces it (or while it is being resent). */
export function PokePendingCard({ foot }: { foot: ReactNode }) {
  const t = useTranslations("chatapp");
  return (
    <div className="card">
      <div className="pad">
        <span className="kind">
          <Ic name="pokeball" className="xs" />
          {t("poke.kindMine")}
        </span>
        <div className="pk">
          <span className="spf" aria-hidden="true">
            <Ic name="pokeball" />
          </span>
          <span className="kv">{t("poke.pending")}</span>
        </div>
      </div>
      <div className="foot">{foot}</div>
    </div>
  );
}

// ---- note ---------------------------------------------------------------------------------------

export function NoteCard({ data, foot }: { data: DocumentMessageData; foot: ReactNode }) {
  const t = useTranslations("chatapp");
  const excerpt = (data.content ?? "").slice(0, 160);
  return (
    <div className="card">
      <div className="pad">
        <span className="kind">
          <Ic name="note" className="xs" />
          {t("card.note")}
        </span>
        <span className="ttl">{data.title || t("card.untitled")}</span>
        {excerpt && <span style={{ color: "var(--txt2)" }}>{excerpt}</span>}
        <div className="acts">
          <Link className="btn sm" href={`/smartrotom/notas?nota=${data.documentId}`}>
            <Ic name="link" className="s" />
            {t("card.openNote")}
          </Link>
        </div>
      </div>
      <div className="foot">{foot}</div>
    </div>
  );
}

// ---- video --------------------------------------------------------------------------------------

export function VideoCard({ data, foot }: { data: VideoMessageData; foot: ReactNode }) {
  const t = useTranslations("chatapp");
  return (
    <div className="card">
      <a className="vthumb" href={data.url} target="_blank" rel="noopener noreferrer" aria-label={t("card.openVideo")}>
        <img src={`https://i.ytimg.com/vi/${data.videoId}/hqdefault.jpg`} alt="" />
        <span className="pl">
          <Ic name="play" />
        </span>
      </a>
      <div className="pad">
        <span className="ttl">{data.title || t("card.video")}</span>
        <span className="kv">
          <Ic name="link" className="s" />
          YouTube
        </span>
      </div>
      <div className="foot">{foot}</div>
    </div>
  );
}

// ---- call ---------------------------------------------------------------------------------------

export function CallCard({
  id,
  mine,
  secs,
  time,
  outOfGame,
  onCall,
}: {
  id: string;
  mine: boolean;
  secs: number;
  time: string;
  outOfGame: boolean;
  onCall: () => void;
}) {
  const t = useTranslations("chatapp");
  const missed = secs <= 0;
  const title = missed ? (mine ? t("card.callNoAnswer") : t("card.callMissed")) : mine ? t("card.callOutgoing") : t("card.callIncoming");
  return (
    <div className={`card callc${missed ? " missed" : ""}`} style={{ alignSelf: "center", margin: "6px 0" }} data-mid={id}>
      <span className="gl">
        <Ic name="phone" />
      </span>
      <span className="tx">
        <b>{title}</b>
        <span>{missed ? time : `${durationText(secs, t)} · ${time}`}</span>
      </span>
      <button type="button" className="btn sm" disabled={outOfGame} title={outOfGame ? t("call.outOfGame") : t("call.title")} onClick={onCall}>
        {missed && !mine ? t("card.callBack") : t("card.call")}
      </button>
    </div>
  );
}

// ---- announcement (Megafonía) -------------------------------------------------------------------

/** Gobierno's announcement: «Gobierno de Teras» unless another speaker signed it, the text, the time. Read-only, no tools. */
export function AnnouncementCard({ id, content, time, highlighted }: { id: string; content: string; time: string; highlighted?: boolean }) {
  const t = useTranslations("chatapp");
  const { speaker, text } = parseAnnouncement(content);
  const from = speaker && !isGovernmentSpeaker(speaker) ? speaker : t("announcement.from");
  return (
    <article className={cn("card annc", highlighted && "hl")} data-mid={id}>
      <div className="hd">
        <span className="gl">
          <Ic name="megaphone" />
        </span>
        <b>{from}</b>
        <span className="tm">{time}</span>
      </div>
      <p className="tx">{text || t("message.unsupported")}</p>
    </article>
  );
}
