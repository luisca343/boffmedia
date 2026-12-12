"use client";

import { useRotomRequest } from "@/hooks/useRotomRequest";
import { DocumentsService } from "@/services/api/smartrotom/documentsService";
import type { Document } from "@boffmedia/shared";

/** Why an open note could not be shown. `denied` is the «Sin acceso» state (403/404). */
export type NoteLoadProblem = "denied" | "session" | "error";

export function problemOfStatus(statusCode: number | null, hasError: boolean): NoteLoadProblem | null {
  if (statusCode === 403 || statusCode === 404) return "denied";
  if (statusCode === 401) return "session";
  return hasError ? "error" : null;
}

// Loads a note's full content (previews omit it for list perf).
export function useNoteContent(id: number | null) {
  const req = useRotomRequest<Document>(DocumentsService.getDocument, id ?? 0);
  const problem = id ? problemOfStatus(req.statusCode, !!req.error) : null;
  return {
    note: id ? req.data : undefined,
    isLoading: req.isLoading,
    refetch: req.refetch,
    /** 403/404 -> "denied" (sin acceso), 401 -> "session" (sesión caducada), else "error". */
    problem,
    denied: problem === "denied",
  };
}
