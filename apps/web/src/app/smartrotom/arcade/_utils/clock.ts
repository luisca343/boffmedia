/**
 * The reset countdown ("12h 24m", "45m", "2d 3h", as `useCountdown` formats it) as the
 * `h:mm` a dot-matrix counter shows. Days fold into hours, so "2d 3h" reads "51:00".
 * Returns `--:--` when there is no countdown.
 */
export function clockFromLabel(label: string | null): string {
  if (!label) return "--:--"
  const num = (unit: string) => Number(new RegExp(`(\\d+)${unit}`).exec(label)?.[1] ?? 0)
  const hours = num("d") * 24 + num("h")
  const minutes = num("m")
  return `${hours}:${String(minutes).padStart(2, "0")}`
}
