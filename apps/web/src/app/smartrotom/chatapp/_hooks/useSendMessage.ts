import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";
import type { RotomMessage } from "@boffmedia/shared";
import { getSmartRotomUser } from "@/lib/utils";
import { useGuardedSubmit } from "@/components/smartrotom/behavior/useGuardedSubmit";
import { ChatAppService } from "@/services/api/smartrotom/chatAppService";
import type { Screenshot } from "@/stores/cameraGalleryStore";
import type { ChatMessageVM } from "../_types/view";
import { newClientKey, tempId } from "../_utils/thread";
import { buildDocument, buildImage, buildSticker, buildText, buildWaypoint, type Outgoing } from "../_utils/payloads";

/**
 * Send handlers shared by Notas' SendToChat and today's Conversation: an optimistic row (`onSent`)
 * followed by `createMessage`. The ChatApp thread itself sends through useThread instead.
 * `onSettled(clientKey, saved)` receives the stored row once the server accepted it.
 */
export function useSendMessage(
  chatId: number,
  session: unknown,
  onSent: (m: ChatMessageVM) => void,
  onSettled?: (clientKey: string, saved: RotomMessage) => void,
) {
  const t = useTranslations("chatapp");
  const uuid = getSmartRotomUser(session).uuid;

  // The send is awaited (not fire-and-forget) so the guard can keep a second
  // Enter/click from posting the same message twice while the first is in flight.
  const { submit, isPending: isSending } = useGuardedSubmit(async (out: Outgoing, fail: string) => {
    const clientKey = newClientKey();
    onSent({ id: tempId(clientKey), clientKey, content: out.content, createdAt: new Date().toISOString(), uuid, chatId, type: out.type, status: "sent" });
    try {
      // Mutations reject on any HTTP failure, so reaching the next line means the server stored it.
      const saved = await ChatAppService.createMessage(chatId, { message: out.message, uuid, type: out.apiType });
      onSettled?.(clientKey, saved);
      return true;
    } catch (e) {
      console.error(fail, e);
      toast.error(fail);
      return false;
    }
  });

  // Resolves true once the server accepted it, false when it failed, undefined when ignored (in flight).
  const push = useCallback((out: Outgoing, fail = t("toast.sendFailed")) => submit(out, fail), [submit, t]);

  const sendText = useCallback(
    (raw: string) => {
      const out = buildText(raw, t("message.youtubeTitle"));
      if (!out) return;
      return push(out, out.type === "video" ? t("toast.sendVideoFailed") : undefined);
    },
    [push, t],
  );

  const sendSticker = useCallback((path: string) => push(buildSticker(path)), [push]);

  const sendWaypoint = useCallback(
    (w: { name: string; x: number; y: number; z: number; dimension?: string; color?: string }) => {
      push(buildWaypoint(w), t("toast.sendWaypointFailed"));
    },
    [push, t],
  );

  const sendDocument = useCallback(
    (d: { id: string; title: string; content: string }) => push(buildDocument(d), t("toast.sendDocumentFailed")),
    [push, t],
  );

  const sendImage = useCallback(
    (screenshot: Screenshot, caption?: string) => {
      push(buildImage(screenshot, caption), t("toast.sendImageFailed"));
    },
    [push, t],
  );

  return { sendText, sendSticker, sendWaypoint, sendDocument, sendImage, isSending };
}
