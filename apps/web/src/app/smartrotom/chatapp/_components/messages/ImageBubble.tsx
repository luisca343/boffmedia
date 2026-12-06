"use client";
import { useState } from "react";
import { toast } from "react-toastify";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useCameraGalleryStore } from "@/stores/cameraGalleryStore";
import { Icon, IconButton } from "../ui";
import type { ImageMessageData, PokemonEntity } from "../../_types/Chat";

const SPRITE = (dex: number) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${dex}.png`;

export function ImageBubble({
  data,
  out,
  time,
  onOpen,
}: {
  data: ImageMessageData;
  out: boolean;
  time: string;
  onOpen?: () => void;
}) {
  const t = useTranslations("chatapp");
  const [open, setOpen] = useState(false);
  const { addScreenshot } = useCameraGalleryStore();
  const meta = data.meta;
  const entities = meta?.entities ?? [];
  const scanned = !!meta?.location || entities.length > 0;

  const save = (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      addScreenshot(data.imageUrl, meta?.location as never, meta?.entities);
      toast.success(t("message.imageSaved"));
    } catch {
      toast.error(t("message.imageSaveError"));
    }
  };

  return (
    <div className={cn("w-[20rem] max-w-full overflow-hidden rounded-[10px] shadow-ca-bubble", out ? "bg-ca-bubble-out" : "bg-ca-bubble-in")}>
      <div className="group relative aspect-[16/10] overflow-hidden bg-ca-950">
        <button type="button" onClick={onOpen} aria-label={meta?.caption || t("message.openImage")} className="block h-full w-full cursor-pointer">
          <img src={data.imageUrl} alt="" className="h-full w-full object-cover" />
        </button>
        {scanned && (
          <div aria-hidden="true" className="pointer-events-none absolute left-2 top-2 flex items-center gap-[0.3125rem] rounded-full border border-ca-online/40 bg-black/80 px-2 py-[3px] font-ca-mono text-[0.6875rem] tracking-[.06em] text-ca-online backdrop-blur-sm">
            <Icon name="sparkles" size={11} /> {t("message.scanned")}
          </div>
        )}
        <IconButton
          icon="download"
          size="sm"
          iconSize={15}
          onClick={save}
          title={t("message.saveToGallery")}
          className="absolute right-2 top-2 bg-black/55 text-white opacity-0 backdrop-blur-sm hover:bg-black/70 hover:text-white focus-visible:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
        />
      </div>

      {meta?.caption && <div className="px-[0.6875rem] pt-[0.4375rem] text-[0.8625rem] text-ca-bubble-in-text">{meta.caption}</div>}

      {scanned && (
        <>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((s) => !s)}
            className="flex w-full items-center justify-between gap-2 border-t border-ca-500/20 px-[0.6875rem] py-2 text-[0.78125rem] text-ca-300 hover:bg-ca-500/10"
          >
            <span className="flex items-center gap-[0.4375rem]">
              <Icon name="cube" size={14} /> {t("message.scanDetails", { count: entities.length })}
            </span>
            <Icon name="chevdown" size={15} className={cn("transition-transform", open && "rotate-180")} />
          </button>
          {open && (
            <div className="flex flex-col gap-2 px-[0.6875rem] pb-2.5 pt-1 text-[0.75rem]">
              {meta?.location && (
                <div className="flex items-start gap-2 text-ca-300">
                  <Icon name="mappin" size={14} className="mt-px flex-none text-ca-accent-soft" />
                  <div>
                    <div className="font-ca-mono text-ca-100">
                      X {meta.location.playerPosition.x.toFixed(1)} · Y {meta.location.playerPosition.y.toFixed(1)} · Z {meta.location.playerPosition.z.toFixed(1)}
                    </div>
                    {meta.location.lookingAt?.block && (
                      <div className="mt-0.5 text-ca-meta">{t("message.lookingAt", { block: meta.location.lookingAt.block.replace("minecraft:", "") })}</div>
                    )}
                  </div>
                </div>
              )}
              {entities.map((e, i) => {
                const isPokemon = e.type === "pokemon";
                const dex = (e as PokemonEntity).dex;
                return (
                  <div key={i} className="flex items-center gap-[0.5625rem] rounded-ca-md bg-ca-500/10 p-1.5">
                    <div className="grid h-[2.125rem] w-[2.125rem] flex-none place-items-center rounded-ca-md bg-ca-500/[.12]">
                      {isPokemon ? (
                        <img src={SPRITE(dex)} alt="" className="h-[1.875rem] w-[1.875rem] [image-rendering:pixelated]" />
                      ) : (
                        <Icon name="users" size={16} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[0.78125rem] font-semibold text-ca-100">
                        {isPokemon ? (e as PokemonEntity).species : (e as { name: string }).name}
                        {isPokemon && (e as PokemonEntity).form === "Shiny" ? " ✦" : ""}
                      </div>
                      <div className="font-ca-mono text-[0.6875rem] text-ca-meta">
                        {isPokemon ? `#${String(dex).padStart(3, "0")} · ${(e as PokemonEntity).form || "Normal"}` : "NPC"} · cob. {e.coverage}%
                      </div>
                    </div>
                    <div className="ml-auto font-ca-mono text-[0.6875rem] text-ca-accent-soft">{e.distance}m</div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      <div className={cn("px-3 pb-2 pt-0 text-right text-[0.6875rem]", out ? "text-ca-bubble-out-text/75" : "text-ca-meta")}>{time}</div>
    </div>
  );
}
