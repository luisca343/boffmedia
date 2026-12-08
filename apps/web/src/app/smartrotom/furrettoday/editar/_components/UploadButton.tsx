"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { UploadService } from "@/services/api/smartrotom/uploadService";

import { Button } from "../../_components/ui";

// Mirrors POST /upload/image: jpg, png, gif or webp, 5 MB. The API re-checks
// the extension, the magic bytes and the dimensions; a file that passes here
// can still be refused there, and that refusal is shown under the field.
const TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

/**
 * «Subir imagen»: sends the picked file to the existing upload endpoint and
 * hands the returned `/uploads/...` URL to `onUploaded`, which fills the URL
 * field next to it. The field stays editable, so pasting a URL still works.
 * A failure (wrong type, too big, or the API refusing the file) shows inline
 * under the field and changes nothing.
 */
export function UploadButton({
  onUploaded,
  disabled = false,
  className,
}: {
  onUploaded: (url: string) => void;
  disabled?: boolean;
  className?: string;
}) {
  const t = useTranslations("furrettoday.upload");
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function upload(file: File) {
    if (!TYPES.includes(file.type)) return setError(t("errType"));
    if (file.size > MAX_BYTES) return setError(t("errSize"));
    setError(null);
    setDone(false);
    setBusy(true);
    try {
      const res = await UploadService.uploadContentImage(file, "furrettoday");
      const url = res.data?.url;
      if (res.success === false || !url) {
        setError(res.userMessage || t("errFailed"));
        return;
      }
      onUploaded(url);
      setDone(true);
    } catch {
      setError(t("errFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={["flex flex-col items-start gap-1.5", className ?? ""].join(" ")}>
      <input
        ref={inputRef}
        type="file"
        accept={TYPES.join(",")}
        hidden
        onChange={(e) => {
          const next = e.target.files?.[0];
          e.target.value = "";
          if (next) void upload(next);
        }}
      />
      <Button
        type="button"
        variant="cyan"
        size="sm"
        loading={busy}
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? t("uploading") : t("button")}
      </Button>
      {error ? (
        <p role="alert" className="font-ft-ui text-sm font-bold leading-snug text-ft-bad">
          {error}
        </p>
      ) : done ? (
        <p role="status" className="font-ft-ui text-sm font-semibold leading-snug text-ft-deck">
          {t("done")}
        </p>
      ) : null}
    </div>
  );
}
