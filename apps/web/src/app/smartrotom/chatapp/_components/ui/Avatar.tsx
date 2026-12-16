import type { CSSProperties } from "react";
import { minecraftAvatarUrl } from "@boffmedia/asset-paths";
import { cn } from "@/lib/utils";
import { CHAT_TYPE, type ChatVM } from "../../_types/view";
import { selectPresence, usePresenceStore } from "../../_stores/usePresenceStore";
import { isMegafonia } from "../../_utils/megafonia";
import { Ic, type IconName } from "./Icon";

export type PresenceStatus = "online" | "ingame" | "offline";

/** Presence dot (bottom-right). Ring colour defaults to the panel it sits on. */
export function Presence({ status, className }: { status: PresenceStatus; className?: string }) {
  return (
    <span
      className={cn(
        "absolute bottom-0 right-0 h-[0.8125rem] w-[0.8125rem] rounded-full border-[2.5px] border-ca-panel",
        status === "online" ? "bg-ca-online" : status === "ingame" ? "bg-ca-accent" : "bg-ca-400",
        className,
      )}
    />
  );
}

/** Single source of avatar truth: pixelated round image + optional presence dot. */
export function Avatar({
  src,
  alt = "",
  size = 49,
  presence,
  className,
  imgClassName,
  presenceClassName,
}: {
  src: string;
  alt?: string;
  size?: number;
  presence?: PresenceStatus;
  className?: string;
  imgClassName?: string;
  presenceClassName?: string;
}) {
  return (
    <div className={cn("relative flex-none", className)} style={{ width: size, height: size } as CSSProperties}>
      <img
        src={src}
        alt={alt}
        className={cn("h-full w-full rounded-full bg-ca-800 object-cover [image-rendering:pixelated]", imgClassName)}
      />
      {presence && <Presence status={presence} className={presenceClassName} />}
    </div>
  );
}

// ---- the redesigned `.av` avatars (chatapp.css) ---------------------------------------------------

export type AvSize = "s20" | "s28" | "s36" | "s72" | undefined;

/** Round or square head, flag tile or icon tile, with the optional presence square. */
export function Av({
  size,
  head,
  flag,
  tile,
  presence,
  alt = "",
}: {
  size?: AvSize;
  head?: string;
  flag?: string;
  tile?: IconName;
  presence?: PresenceStatus;
  alt?: string;
}) {
  return (
    <span className={cn("av", size)}>
      {head && <img src={head} alt={alt} />}
      {flag && <span className="flag" style={{ background: flag }} />}
      {tile && (
        <span className="tile">
          <Ic name={tile} />
        </span>
      )}
      {presence && presence !== "offline" && <span className={cn("pr", presence === "online" && "web")} />}
    </span>
  );
}

/** A player's head; `live` adds the presence square from the presence store. */
export function PlayerAv({ uuid, size, live = true, name = "" }: { uuid: string; size?: AvSize; live?: boolean; name?: string }) {
  const presence = usePresenceStore(selectPresence(live ? uuid : undefined));
  return <Av size={size} head={minecraftAvatarUrl(uuid)} presence={live ? presence : undefined} alt={name} />;
}

const FLAG_COLORS = ["#17324f", "#f2c230", "#d2402b", "#f6f4ec", "#2f6fde", "#1b1b1b"];

/** A group's flag: a stable pattern and two colours from its id (the design's six patterns). */
export function flagBackground(seed: number): string {
  const n = Math.abs(Math.trunc(seed)) || 0;
  const a = FLAG_COLORS[n % 6];
  const b = FLAG_COLORS[(n + 1 + (n % 4)) % 6];
  const solid = `linear-gradient(${b}, ${b})`;
  return [
    `linear-gradient(${a} 50%, ${b} 50%)`,
    `linear-gradient(90deg, ${a} 50%, ${b} 50%)`,
    `conic-gradient(${a} 0 25%, ${b} 0 50%, ${a} 0 75%, ${b} 0)`,
    `${solid} center / 46% 46% no-repeat, ${a}`,
    `linear-gradient(135deg, ${a} 50%, ${b} 50%)`,
    `${solid} center / 100% 30% no-repeat, ${solid} center / 30% 100% no-repeat, ${a}`,
  ][(n >> 1) % 6];
}

/** The avatar of a chat: the peer's head (DM), a flag (group), a pin tile (saved messages) or a megaphone tile (Megafonía). */
export function ChatAv({ chat, myUuid, size }: { chat: Pick<ChatVM, "id" | "type" | "name" | "members" | "description">; myUuid: string; size?: AvSize }) {
  const peer = chat.type === CHAT_TYPE.DIRECT ? chat.members.find((m) => m.uuid !== myUuid) : undefined;
  const presence = usePresenceStore(selectPresence(peer?.uuid));
  if (chat.type === CHAT_TYPE.DIRECT && peer) return <Av size={size} head={minecraftAvatarUrl(peer.uuid)} presence={presence} />;
  if (chat.type === CHAT_TYPE.SAVED) return <Av size={size} tile="pin" />;
  if (isMegafonia(chat)) return <Av size={size} tile="megaphone" />;
  return <Av size={size} flag={flagBackground(chat.id)} />;
}
