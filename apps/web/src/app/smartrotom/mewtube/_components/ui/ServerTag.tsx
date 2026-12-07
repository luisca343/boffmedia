import { cx } from "./cx"

/**
 * The sentence-case meta label that marks something of the server ("Replay del
 * servidor", "Canal del servidor"). No dot, no caps (Tube-Kit rule). The caller
 * passes the translated words.
 */
export function ServerTag({ label, className }: { label: string; className?: string }) {
  return <span className={cx("font-mtb text-mtb-meta font-semibold text-mtb-accent-text", className)}>{label}</span>
}
