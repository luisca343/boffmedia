import { MARKERS, toMarkerKey } from "../../_utils/colors";

// `.dab`: the marker stroke, 9x17 and tilted. A note, folder or tag with no colour shows an
// outlined stroke (`.dab.none`) so "no colour" is a shape, not an absence.
export function Dab({ color, className = "" }: { color: string | null | undefined; className?: string }) {
  const key = toMarkerKey(color);
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-[17px] w-[9px] flex-none -rotate-[8deg] rounded-[3px_5px_4px_6px] ${
        key ? "" : "shadow-[inset_0_0_0_1.5px_var(--nt-line2)]"
      } ${className}`}
      style={key ? { background: `rgb(${MARKERS[key].rgb})` } : undefined}
    />
  );
}
