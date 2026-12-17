"use client"

import { useMemo, type ReactNode } from "react"
import type { Network } from "@/app/smartrotom/gobierno/_types/viaria"

/**
 * The decorative ground of the 84 plan: the bay, the river, the field hatching, the tree clusters and the
 * compass-free relief marks. It is the prototype's own static art in its 990 × 540 frame. It is drawn in the
 * same world space as the network, so it scales with the plan and lines up with it on the prototype's data.
 * On another network it is decoration only: nothing here stands for a real place or a real boundary.
 */
export function PlanoTerrain({ net, idPrefix, bay, river }: { net: Network; idPrefix: string; bay: string; river: string }) {
  const treeId = `${idPrefix}-tree`
  const art = useMemo(() => groundArt(net, treeId, bay, river), [net, treeId, bay, river])
  return (
    <g aria-hidden="true" pointerEvents="none">
      <defs>
        <g id={treeId}>
          <path d="M0 -7L-4 1H-2L-5 5H5L2 1H4Z" fill="#739477" opacity=".63" />
          <path d="M0 4v3" stroke="#647956" />
        </g>
      </defs>
      {art}
    </g>
  )
}

/** The prototype's seeded generator, so the hatching and the trees are the same on every render. */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

function groundArt(net: Network, treeId: string, bay: string, river: string) {
  const rand = seeded(17291)
  const out: ReactNode[] = []
  let k = 0

  // Hatched relief, then the tree clusters, one area at a time (order as in the prototype).
  for (const [x, y, w, h] of [
    [43, 37, 240, 150],
    [472, 200, 118, 90],
    [127, 457, 254, 90],
    [748, 18, 120, 54],
    [515, 439, 138, 76],
  ] as const) {
    for (let i = 0; i < 14; i++) {
      out.push(
        <path
          key={`h${k++}`}
          d={`M${x - w + i * 9} ${y + h}q-25 -${h * 0.45} ${w * 0.62} -${h * 0.8}t${w * 0.72} ${h * 0.09}t${w * 0.4} ${h * 0.13}`}
          stroke="#ad9d70"
          strokeWidth=".8"
          opacity=".58"
          fill="none"
        />,
      )
    }
    for (let i = 0; i < 52; i++) {
      const dx = rand() * 2 - 1
      const dy = rand() * 2 - 1
      if (dx * dx + dy * dy < 1) out.push(<use key={`t${k++}`} href={`#${treeId}`} x={x + dx * w * 0.75} y={y + dy * h * 0.76} />)
    }
  }

  // Field marks around each junction (the roundabout keeps its clear centre, as the prototype does).
  for (const n of net.nodes) {
    if (n.roundabout) continue
    for (let i = 0; i < 35; i++) {
      const xx = n.at.x + Math.round(rand() * 10 - 5) * 10
      const yy = n.at.z + Math.round(rand() * 6 - 3) * 9
      const ww = rand() * 5 + 4
      out.push(<rect key={`f${k++}`} transform={`rotate(-16 ${n.at.x} ${n.at.z})`} x={xx} y={yy} width={ww} height={6} fill="#bea480" opacity=".63" />)
    }
  }

  return (
    <g>
      {out}
      {/* The bay and the river run on past the prototype's frame: a frame wider than 990 × 540 (a wide workspace, or
          a plan fitted beside an overlay) must never show where the art ends. */}
      <path d="M-900 470L-25 476Q126 419 204 482T479 520T715 479Q816 458 879 359T1020 217L1900 60V1400H-900Z" fill="#b9dbe1" stroke="#76a8b4" strokeWidth="2" />
      <path d="M520 -700L497 -40Q432 69 526 145T546 254Q469 306 541 374T567 515" fill="none" stroke="#7eaebb" strokeWidth="24" />
      <path d="M520 -700L497 -40Q432 69 526 145T546 254Q469 306 541 374T567 515" fill="none" stroke="#b9dbe1" strokeWidth="21" />
      <g fill="#537d85" fontFamily="Newsreader, Georgia, serif" fontSize="17" fontStyle="italic" letterSpacing="3">
        <text x="605" y="506">{bay}</text>
        <text x="525" y="172" transform="rotate(42 525 172)">
          {river}
        </text>
      </g>
      <path fill="none" stroke="#b0a987" strokeWidth="2" d="M0 267L94 306L120 354L98 432M370 104L265 47V0M685 123L643 0M612 332L630 389L709 420L778 380M860 183L995 94" />
    </g>
  )
}
