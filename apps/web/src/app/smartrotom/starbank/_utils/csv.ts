import type { Movement } from "../_types"

/** Column headers and the direction words, already translated by the caller. */
export interface CsvLabels {
  ref: string
  date: string
  account: string
  counterparty: string
  concept: string
  kind: string
  amount: string
  balance: string
  in: string
  out: string
  internal: string
}

/**
 * One CSV field. Quotes it when it holds a quote, a comma, a semicolon or a line break, and
 * neutralises a leading `=`, `+`, `-`, `@`, tab or CR with a single quote so a spreadsheet never
 * reads a player-written concept as a formula. Only text goes through here: the amount and balance
 * columns are numbers and are written as they are (a negative amount legitimately starts with `-`).
 */
export function csvField(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",;\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

const pad = (n: number) => String(n).padStart(2, "0")

/** `YYYY-MM-DD HH:mm` in the player's local time. */
function localStamp(iso: string): string {
  const d = new Date(iso)
  if (isNaN(+d)) return ""
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Header row plus one row per movement, CRLF-separated. An empty set is just the header row. */
export function movementsToCsv(rows: readonly Movement[], labels: CsvLabels): string {
  const head = [labels.ref, labels.date, labels.account, labels.counterparty, labels.concept, labels.kind, labels.amount, labels.balance].map(csvField).join(",")
  const body = rows.map((m) => {
    const kind = m.internal ? labels.internal : m.direction === "in" ? labels.in : labels.out
    const signed = m.direction === "in" ? m.amount : -m.amount
    return [
      csvField(m.ref),
      csvField(localStamp(m.date)),
      csvField(m.accountName),
      csvField(m.counterparty),
      csvField(m.reason),
      csvField(kind),
      String(m.internal ? m.amount : signed),
      String(m.balanceAfter),
    ].join(",")
  })
  return [head, ...body].join("\r\n")
}

/** `starbank-movimientos-<first day>_<last day>.csv`, from the exported rows themselves. */
export function csvFilename(rows: readonly Movement[]): string {
  if (rows.length === 0) return "starbank-movimientos.csv"
  const times = rows.map((m) => +new Date(m.date)).filter((n) => !isNaN(n))
  if (times.length === 0) return "starbank-movimientos.csv"
  const day = (ms: number) => {
    const d = new Date(ms)
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  }
  const a = day(Math.min(...times))
  const b = day(Math.max(...times))
  return a === b ? `starbank-movimientos-${a}.csv` : `starbank-movimientos-${a}_${b}.csv`
}

/** Saves the CSV through a temporary link. A BOM leads it so Excel reads the accents as UTF-8. */
export function downloadCsv(filename: string, csv: string): void {
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }))
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
