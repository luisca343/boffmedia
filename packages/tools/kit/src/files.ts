/**
 * File helpers for tools. Every download goes through the host's `saveFile`,
 * so the desktop shell gets its native save dialog and streaming writes rather
 * than a blob URL in the webview.
 */

import { saveFile, type SaveFileData, type SaveFileResult } from "./host";

export interface DownloadOptions {
  mimeType?: string;
  filters?: Array<{ name: string; extensions: string[] }>;
}

/** Hands `data` to the host's save flow under a suggested name. */
export function downloadFile(name: string, data: SaveFileData, options: DownloadOptions = {}): Promise<SaveFileResult> {
  return saveFile({ suggestedName: name, data, mimeType: options.mimeType, filters: options.filters });
}

/** Saves text, e.g. a JSON export. */
export function downloadText(name: string, text: string, mimeType = "application/json"): Promise<SaveFileResult> {
  return downloadFile(name, new Blob([text], { type: `${mimeType};charset=utf-8` }), { mimeType });
}

/**
 * Opens the system file picker and resolves with the chosen file, or null when
 * the picker is dismissed. Web only: a native host should use its own dialog.
 */
export function readFileInput(accept?: string): Promise<File | null> {
  return new Promise((resolve) => {
    if (typeof document === "undefined") {
      resolve(null);
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    if (accept) input.accept = accept;
    let settled = false;
    const finish = (file: File | null) => {
      if (settled) return;
      settled = true;
      resolve(file);
    };
    input.addEventListener("change", () => finish(input.files?.[0] ?? null));
    input.addEventListener("cancel", () => finish(null));
    input.click();
  });
}

/** Reads a picked file as text. */
export function readFileText(file: File): Promise<string> {
  return file.text();
}
