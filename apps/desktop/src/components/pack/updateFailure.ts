import { UNEXPECTED_FAILURE } from "../../runtime";

/** What a failed update leaves on its row until the file changes. Session only. */
export type OpError = { code?: string; message: string; fromCheck?: true };

/** Reads the shape asFailure produces (a plain object) or a thrown Error. */
export function toOpError(err: unknown): OpError {
  const e = err as { code?: unknown; message?: unknown } | null | undefined;
  return {
    code: typeof e?.code === "string" && e.code ? e.code : undefined,
    message: typeof e?.message === "string" ? e.message : "",
  };
}

/** The line the player reads. A known code gets its own text; otherwise the
 *  backend's message, unless it is empty or only asFailure's placeholder. */
export function failureReason(error: OpError, t: (key: string) => string): string {
  if (error.code === "file_in_use") return t("errFileInUse");
  if (error.code === "cf_session") return t("errCfSession");
  if (error.code === "cf_unavailable") return t("errCfUnavailable");
  if (error.code === "cf_restricted") return t("errCfRestricted");
  if (error.code === "cf_invalid") return t("errCfInvalid");
  const message = error.message.trim();
  if (message && message !== UNEXPECTED_FAILURE) return message;
  return t("updateError");
}
