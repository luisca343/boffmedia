"use client";
import { useCallback, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";
import type { BlockedPlayer } from "@boffmedia/shared";
import { ChatAppService } from "@/services/api/smartrotom/chatAppService";

/** The players I blocked live in react-query under this key; block and unblock invalidate it. */
export const BLOCKS_KEY = ["chatapp", "blocks"] as const;

/**
 * The block list plus «Bloquear» / «Desbloquear». Both resolve true when the server accepted it and
 * toast the outcome (the failure toast keeps the dialog or strip where it was). Every component that
 * calls it shares one cached list.
 */
export function useBlocks() {
  const t = useTranslations("chatapp");
  const qc = useQueryClient();
  const query = useQuery({ queryKey: BLOCKS_KEY, queryFn: () => ChatAppService.getBlocks(), staleTime: 60_000 });
  const blocked: BlockedPlayer[] = query.data ?? [];
  const blockedSet = useMemo(() => new Set(blocked.map((b) => b.uuid)), [blocked]);

  const blockM = useMutation({ mutationFn: (uuid: string) => ChatAppService.blockPlayer(uuid) });
  const unblockM = useMutation({ mutationFn: (uuid: string) => ChatAppService.unblockPlayer(uuid) });

  const block = useCallback(
    async (uuid: string, name: string): Promise<boolean> => {
      try {
        await blockM.mutateAsync(uuid);
        await qc.invalidateQueries({ queryKey: BLOCKS_KEY });
        toast.success(t("block.done", { name }));
        return true;
      } catch {
        toast.error(t("block.failed"));
        return false;
      }
    },
    [blockM, qc, t],
  );

  const unblock = useCallback(
    async (uuid: string, name: string): Promise<boolean> => {
      try {
        await unblockM.mutateAsync(uuid);
        await qc.invalidateQueries({ queryKey: BLOCKS_KEY });
        toast.success(t("block.undone", { name }));
        return true;
      } catch {
        toast.error(t("block.undoFailed"));
        return false;
      }
    },
    [unblockM, qc, t],
  );

  return {
    blocked,
    blockedSet,
    isLoading: query.isLoading,
    isBlocked: (uuid: string | undefined) => !!uuid && blockedSet.has(uuid),
    block,
    unblock,
    pending: blockM.isPending || unblockM.isPending,
  };
}
