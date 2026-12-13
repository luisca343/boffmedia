import QRCode from "qrcode"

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
