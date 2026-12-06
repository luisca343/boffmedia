"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useCameraGalleryStore, type Screenshot } from "@/stores/cameraGalleryStore";
import { Button, Field, Icon, Modal, ModalFoot } from "../ui";

export function GalleryPicker({
  open,
  onOpenChange,
  onSendImage,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSendImage: (screenshot: Screenshot, caption?: string) => void;
}) {
  const t = useTranslations("chatapp");
  const { gallery } = useCameraGalleryStore();
  const [selected, setSelected] = useState<Screenshot | null>(null);
  const [caption, setCaption] = useState("");
  if (!open) return null;

  const close = () => {
    onOpenChange(false);
    setSelected(null);
    setCaption("");
  };
  const send = () => {
    if (!selected) return;
    onSendImage(selected, caption.trim() || undefined);
    close();
  };

  return (
    <Modal
      title={t("gallery.title")}
      icon="image"
      wide
      onClose={close}
      foot={
        selected ? (
          <ModalFoot>
            <Button variant="ghost" onClick={() => setSelected(null)}>{t("gallery.chooseOther")}</Button>
            <Button variant="accent" onClick={send}><Icon name="send" size={16} /> {t("gallery.send")}</Button>
          </ModalFoot>
        ) : undefined
      }
    >
      {gallery.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center text-ca-meta">
          <Icon name="camera" size={34} className="opacity-50" />
          <p className="text-[0.84375rem]">{t("gallery.noCaptures")}</p>
        </div>
      ) : selected ? (
        <div className="flex flex-col gap-3">
          <div className="overflow-hidden rounded-ca-lg bg-ca-950">
            <img src={selected.image} alt="" className="max-h-[21.25rem] w-full object-contain" />
          </div>
          <Field value={caption} onChange={(e) => setCaption(e.target.value)} placeholder={t("gallery.addComment")} aria-label={t("gallery.addComment")} />
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-1.5">
          {gallery.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-label={t("gallery.selectCapture")}
              onClick={() => setSelected(s)}
              className="relative aspect-square overflow-hidden rounded-ca-md bg-ca-800 transition-[box-shadow] hover:shadow-[inset_0_0_0_2px_rgb(var(--ca-accent))]"
            >
              <img src={s.image} alt="" className="h-full w-full object-cover" />
              {!!s.entities?.length && (
                <span aria-hidden="true" className="absolute left-1 top-1 rounded bg-black/50 px-1.5 py-px font-ca-mono text-[0.6875rem] text-ca-online">SCAN</span>
              )}
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
