"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import type { GarageVehicle } from "../_types/vehicle"
import { VehicleArt } from "./VehicleArt"
import { GjEmptyState } from "./ui"

/** Gradient and pattern ids are per instance, so two scenes on one page never share a definition. */
function Palm({ x, y, k }: { x: number; y: number; k: number }) {
  const fronds = [-158, -125, -91, -55, -20, 15, 51]
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`} fill="#353056">
      <path d="M-18 280Q24 130 0 0Q41 140 0 280Z" />
      {fronds.map((a) => (
        <path key={a} transform={`rotate(${a})`} d="M0 0Q64 -52 127 26L91 9 81 0 83 9 60 0 51 -13 53 -2 28 -4Z" />
      ))}
    </g>
  )
}

/**
 * The night workshop (design 81, taller.js): shutter, open bay onto a sunset, palms, the tool
 * board, and the active vehicle standing on the floor with its shadow. The scene is one declarative
 * SVG at 960 x 555, so its units are CSS pixels at the design size. The sign is drawn into the scene.
 */
export function Workshop({ vehicle, children }: { vehicle: GarageVehicle | null; children?: React.ReactNode }) {
  const t = useTranslations("garaje")
  const uid = React.useId().replace(/:/g, "")
  const sky = `${uid}-sky`
  const floor = `${uid}-floor`
  const lines = `${uid}-lines`
  return (
    <div className="relative h-full min-h-[260px] w-full overflow-hidden bg-gj-ink">
      <svg aria-hidden className="absolute inset-0 h-full w-full" viewBox="0 0 960 555" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id={sky} x2="0" y2="1">
            <stop stopColor="#6859aa" />
            <stop offset=".38" stopColor="#ff8984" />
            <stop offset=".75" stopColor="#ffcf83" />
          </linearGradient>
          <linearGradient id={floor} x2="0" y2="1">
            <stop stopColor="#684164" />
            <stop offset="1" stopColor="#191d46" />
          </linearGradient>
          <pattern id={lines} width="3" height="4" patternUnits="userSpaceOnUse">
            <path d="M0 0H3" stroke="#241635" strokeOpacity=".14" />
          </pattern>
        </defs>
        <rect width="960" height="555" fill={`url(#${sky})`} />
        <circle cx="586" cy="228" r="118" fill="#fff2b0" />
        <path fill="#ffb28b" d="M358 192h314v3H358zm88 23h282v5H446zm0 22h288v8H446zm0 21h288v12H446z" />
        <g fill="#ffe1ae" opacity=".68">
          <path d="M0 165h102l12-12h63l30 7h115l31 6H0ZM630 125h81l14-7h53l13 6h92l21 5H630ZM260 214h82l10-6h72l18 6h73l24 3H260Z" />
        </g>
        <path fill="#c76983" d="M0 210 119 188 284 257 409 295 514 301 631 283 745 225 828 203 960 189V352H0Z" />
        <path fill="#875480" d="M0 255 148 228 242 268 430 316 623 314 812 253 960 212V364H0Z" />
        <path fill="#503e71" d="M0 338V228H44V213H82V239H125V287H171V270H207V300H252V267H267V247H279V268H288V303H335V289H353V314H628V295H669V263H696V300H712V275H754V240H798V279H816V230H834V199H853V225H885V246H960V338Z" />
        <path fill="#ffb175" d="M187 278h10v4h-10zm84 2h10v5h-10zm0 14h10v5h-10zm459-10h15v6h-15zm35-36h22v4h-22zm0 10h22v4h-22zm70-20h7v5h-7zm12 0h7v5h-7z" />
        <rect y="324" width="960" height="50" fill="#bd7890" />
        <path fill="#fac495" d="M464 325h198v4H464zm45 8h196v3H509zm-20 8h157v5H489zm75 11h156v7H564z" />
        <Palm x={108} y={186} k={0.81} />
        <Palm x={207} y={252} k={0.44} />
        <Palm x={809} y={191} k={0.8} />
        <Palm x={735} y={252} k={0.44} />
        <g stroke="#272343" fill="none">
          <path strokeWidth="4" d="M-4 90Q402 234 959 30M592 0Q794 119 1000 91" />
          <path strokeWidth="3" d="M-6 112Q426 242 963 41" />
          <path strokeWidth="9" d="M0 343H960M0 364H960M68 348V390M179 348V390M786 348V390M880 348V390" />
        </g>
        <path fill="#211e40" d="M0 0H960V41H0ZM0 0H64V389H0ZM884 0H960V391H884Z" />
        <path stroke="#47345e" strokeWidth="5" fill="none" d="M0 11H960M0 23H960M0 35H960M49 32V366M899 32V366" />
        <path fill="#fff4cc" d="M67 28h251v6H67zm561 0h220v6H628Z" />
        <g transform="rotate(-6 190 118)">
          <text x="52" y="146" fontSize="92" fontFamily="'Luckiest Guy', cursive" fill="#191C39" stroke="#191C39" strokeWidth="16" strokeLinejoin="round">
            GARAJE
          </text>
          <text x="52" y="146" fontSize="92" fontFamily="'Luckiest Guy', cursive" fill="#FFF5DA">
            GARAJE
          </text>
          <path d="M44 150Q170 166 332 136" fill="none" stroke="#191C39" strokeWidth="16" strokeLinecap="round" />
          <path d="M44 150Q170 166 332 136" fill="none" stroke="#FFDC49" strokeWidth="7" strokeLinecap="round" />
        </g>
        <path fill={`url(#${floor})`} d="M0 374H960V555H0Z" />
        <path fill="#ae5971" d="M66 374H882L960 406H0Z" />
        <path stroke="#fa9a7a" strokeWidth="3" strokeOpacity=".52" fill="none" d="M0 420H960M0 469H960M0 537H960M92 375 -90 530M262 375 26 555M401 375 308 555M551 375 651 555M701 375 935 555M875 375 1100 555" />
        <path fill="#211d3c" d="M0 295H123V416H0ZM0 284H131V296H0ZM860 327H960V421H860Z" />
        <path stroke="#be4057" strokeWidth="13" fill="none" d="M0 307H115M0 327H115M0 347H115M0 367H115M0 387H115" />
        <path stroke="#ffe0a6" strokeWidth="3" fill="none" d="M33 305H87M33 325H87M33 345H87M33 365H87M33 385H87" />
        <rect width="960" height="555" fill={`url(#${lines})`} />
        {vehicle ? <VehicleArt model={vehicle.model} decorative x={140} y={254} width={680} height={283} /> : null}
      </svg>
      {vehicle ? null : (
        <div className="absolute inset-0 grid place-items-center p-6">
          <GjEmptyState title={t("workshop.emptyTitle")} body={t("workshop.emptyBody")} className="max-w-md bg-gj-paper" />
        </div>
      )}
      {children}
    </div>
  )
}
