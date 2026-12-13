import QRCode from "qrcode"
import { env } from "@/config/env.public"

/**
 * A REAL QR code: the module matrix of `text`, error correction M.
 *
 * Only the library's matrix function is used — the drawing stays ours (one inline SVG
 * `<path>` in the Carné), so there is no `toString`/`innerHTML` and nothing for
 * `check-html-sinks` to flag. `true` = a dark module. The matrix is square, side `21 + 4k`
 * (the QR version), and does NOT include the quiet zone: the caller adds four modules of margin.
 */
export function qrModules(text: string): boolean[][] {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: "M" })
  const size = modules.size
  const rows: boolean[][] = []
  for (let r = 0; r < size; r++) {
    const row: boolean[] = []
    for (let c = 0; c < size; c++) row.push(!!modules.get(r, c))
    rows.push(row)
  }
  return rows
}

/**
 * What the carné's QR carries: the absolute link to a trainer's passport, which a phone camera
 * opens straight into the read-only visitor book. The site address is `NEXT_PUBLIC_URL`; without
 * it, the page's own origin (a trailing slash on either is dropped).
 */
export function passportUrl(uuid: string): string {
  const origin = env.NEXT_PUBLIC_URL || (typeof window !== "undefined" ? window.location.origin : "")
  return `${origin.replace(/\/+$/, "")}/smartrotom/pasaporte/${uuid}`
}
