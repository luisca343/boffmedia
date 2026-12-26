import * as React from "react"

/** What stands along a road. The names are the inventory's own. */
export type RoadsideKind =
  | "gantry" | "directionSign" | "speedLimit" | "yield" | "guardrail" | "lighting" | "crossing" | "signal" | "bridge" | "tunnel" | "pavement" | "beacon"

const RED = "#be1230"
const FACE = "#f4f1ea"
const INK = "#15181a"
const STEEL = "#57523f"
const steel = { fill: "none", stroke: STEEL, strokeWidth: 3.4 } as const

const PICTURE: Record<Exclude<RoadsideKind, "speedLimit">, React.ReactNode> = {
  gantry: (
    <>
      <rect x="2" y="9" width="44" height="30" rx="5" fill="#0b438f" />
      <rect x="4.2" y="11.2" width="39.6" height="25.6" rx="3.4" fill="none" stroke="#fff" strokeWidth="1.8" />
      <path d="M13 31V21M13 16l-4.5 6h9ZM22 21h15M22 28h11" stroke="#fff" strokeWidth="2.6" fill="#fff" />
    </>
  ),
  directionSign: (
    <>
      <path d="M3 13h31l11 11-11 11H3Z" fill="#0b438f" />
      <path d="M6 16h26.7l8 8-8 8H6ZM11 24h17" fill="none" stroke="#fff" strokeWidth="2" />
    </>
  ),
  yield: <path d="M4 7h40L24 43Z" fill={FACE} stroke={RED} strokeWidth="5.5" strokeLinejoin="round" />,
  guardrail: <path d="M3 18h42M3 25h42M10 14v24M24 14v24M38 14v24" {...steel} />,
  lighting: (
    <>
      <path d="M14 44V12q0-6 6-6h10M10 44h8" {...steel} />
      <path d="M27 6h12l2 6H25Z" fill="#e0a92e" stroke={STEEL} strokeWidth="2" />
    </>
  ),
  crossing: (
    <>
      <rect x="4" y="4" width="40" height="40" rx="4" fill="#0b438f" />
      <path d="M24 9L39 36H9Z" fill="#fff" />
      <path d="M17 32h2M23 32h2M29 32h2" stroke={INK} strokeWidth="3" />
      <circle cx="24" cy="19" r="2.2" fill={INK} />
      <path d="M24 21v5l-3 4M24 26l3 4" stroke={INK} strokeWidth="2" fill="none" />
    </>
  ),
  signal: (
    <>
      <rect x="15" y="4" width="18" height="38" rx="5" fill={INK} />
      <circle cx="24" cy="12" r="4.6" fill={RED} />
      <circle cx="24" cy="23" r="4.6" fill="#e0a92e" />
      <circle cx="24" cy="34" r="4.6" fill="#23845a" />
    </>
  ),
  bridge: <path d="M3 18h42M7 18v18M41 18v18M7 36q17-24 34 0" {...steel} />,
  tunnel: (
    <>
      <path d="M5 42V24a19 19 0 0 1 38 0v18Z" fill="#8d8f84" stroke={STEEL} strokeWidth="2.6" />
      <path d="M12 42V25a12 12 0 0 1 24 0v17Z" fill={INK} />
    </>
  ),
  pavement: (
    <>
      <path d="M17 5h14l12 38H5Z" fill="#4a4f54" />
      <path d="M24 9v5M24 20v6M24 32v7" stroke="#fff" strokeWidth="2.6" />
    </>
  ),
  beacon: (
    <>
      <path d="M17 44V10h14v34Z" fill={FACE} stroke={STEEL} strokeWidth="2.4" />
      <path d="M17 16h14v7H17ZM17 30h14v7H17Z" fill={RED} />
    </>
  ),
}

/** A small picture of a sign or a piece of road equipment. It only draws: its name stands beside it. */
export function RoadsidePicture({ kind, limit, className }: { kind: RoadsideKind; limit?: number | null; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 48 48" className={className ? `vl-roadside ${className}` : "vl-roadside"}>
      {kind === "speedLimit" ? (
        <>
          <circle cx="24" cy="24" r="21" fill={FACE} stroke={RED} strokeWidth="5.5" />
          {limit ? (
            <text x="24" y="31" textAnchor="middle" fontSize={limit > 99 ? 15 : 19} fill={INK}>
              {limit}
            </text>
          ) : (
            <path d="M15 24h18" stroke={INK} strokeWidth="4" />
          )}
        </>
      ) : (
        PICTURE[kind]
      )}
    </svg>
  )
}
