import * as React from "react"

/**
 * Declarative vehicle drawing, ported from the design's vehiculo.js (viewBox 540 x 225). Two body
 * shapes: the Camaro's own, and the shared shape of the other models. Colours are fixed per model
 * and are never presented as paint: the game sends no colour data. An unknown model gets the
 * neutral palette on the shared shape. `decorative` hides it from assistive tech when the name is
 * already printed next to it (rail cards, the ticket).
 */
type Palette = { a: string; b: string; c: string; d: string }

const PALETTE: Record<string, Palette> = {
  camaro: { a: "#ff5142", b: "#c21f35", c: "#721535", d: "#ff9480" },
  hippo: { a: "#e1e8ef", b: "#94a7b9", c: "#47546a", d: "#ffffff" },
  escargot: { a: "#52acf5", b: "#2263a4", c: "#173867", d: "#a8e0ff" },
}

const NEUTRAL: Palette = { a: "#8d93a3", b: "#5b6172", c: "#343a4c", d: "#c4c9d6" }

function Wheel({ x }: { x: number }) {
  return (
    <g transform={`translate(${x}) skewY(-6)`}>
      <circle cy={0} r={37} fill="#060610" />
      <circle r={26} fill="#454957" stroke="#181826" strokeWidth={5} />
      <circle r={21} fill="#10111c" />
      {[0, 1, 2, 3, 4, 5].map((j) => (
        <path key={j} transform={`rotate(${60 * j})`} d="M-3 -23H4L2 -3H-3Z" fill="#9ba0b0" />
      ))}
      <circle r={7} fill="#262836" stroke="#eeeeee" />
    </g>
  )
}

export function VehicleArt({
  model,
  label,
  decorative = false,
  className,
  x,
  y,
  width,
  height,
}: {
  model: string
  label?: string
  decorative?: boolean
  className?: string
  x?: number
  y?: number
  width?: number | string
  height?: number | string
}) {
  const key = model.trim().toLowerCase()
  const known = key in PALETTE
  const p = known ? PALETTE[key] : NEUTRAL
  const camaro = key === "camaro"
  const a11y = decorative ? { "aria-hidden": true as const } : { role: "img" as const, "aria-label": label ?? model }
  return (
    <svg
      {...a11y}
      viewBox="0 0 540 225"
      x={x}
      y={y}
      width={width}
      height={height}
      className={className}
      data-model={known ? key : "neutral"}
    >
      <ellipse cx={273} cy={183} rx={250} ry={27} fill="#080911" fillOpacity={0.6} />
      <path fill="#080910" d="M23 144 427 83 511 139 175 204 21 171Z" />
      <g transform="translate(0 164)">
        <Wheel x={242} />
      </g>
      <g transform="translate(0 131)">
        <Wheel x={463} />
      </g>
      <path fill={p.c} d="M150 107 511 69 518 135 506 143 501 120 485 95 450 95 428 116 422 150 287 175 280 146 263 125 227 125 204 146 199 186 157 199Z" />
      <path fill={p.b} d="M164 109 433 68 511 71 517 122 504 126 497 103 477 89 450 89 425 105 416 144 289 165 278 133 257 115 223 118 201 138 192 172 160 180Z" />
      <path fill={p.a} d="M20 110 190 69 366 48 510 69 454 80 275 102 166 130Z" />
      <path fill={p.d} d="M157 128 267 100 492 72 430 84 272 106 162 133Z" />
      <path fill={p.a} d={camaro ? "M139 84 224 31 352 22 447 78 268 100Z" : "M144 86 198 18 372 10 453 75 270 101Z"} />
      <path fill={p.d} d={camaro ? "M224 31 352 22 390 30 314 39Z" : "M198 18 372 10 417 23 292 34Z"} />
      <path
        fill="#101424"
        d={camaro ? "M150 82 226 36 304 43 257 94Z M273 94 317 43 387 36 432 75Z" : "M155 83 201 24 282 37 248 93Z M264 93 295 37 414 28 441 74Z"}
      />
      <path
        fill="#435972"
        d={camaro ? "M166 79 228 40 294 46 278 59Z M291 76 320 48 361 43Z" : "M166 78 204 32 273 41 262 58Z M280 79 298 42 345 38Z"}
      />
      <path fill={p.b} d="M365 36 376 35 396 85 384 85Z" />
      <path fill="none" stroke={p.c} strokeWidth={2} d="M282 105 297 152 404 134 398 86" />
      <path fill="#101018" d="M363 99 389 95 389 100 364 104Z M254 92 275 81 288 84 287 96 261 101Z" />
      {camaro ? <path fill="#24202c" d="M64 116 171 85 190 88 86 119Z M94 121 198 89 218 92 117 124Z" /> : null}
      <path fill={p.b} d="M20 109 167 130 170 196 21 172Z" />
      <path fill="#0b0b13" d="M24 118 163 137 161 159 24 140Z M42 151 146 166 141 182 46 168Z" />
      <path fill="#fff5ce" d="M29 123 61 127 64 137 29 133Z M119 135 157 140 155 150 117 145Z" />
      <path fill="#ffb24c" d="M85 136 101 138 99 143 84 141Z M171 139 193 133 192 140 171 145Z" />
      <path fill="#161722" d="M19 169 169 192 201 182 199 191 165 203 17 179Z M292 166 420 144 420 151 290 174Z" />
    </svg>
  )
}
