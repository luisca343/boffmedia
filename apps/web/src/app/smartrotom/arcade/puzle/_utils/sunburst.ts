/**
 * The Puzle picture: a red and gold sunburst drawn here, so the game depends on no
 * outside image host. The sun sits off-centre and every cell of the 3x3 cut carries a
 * different part of it (rays, a ring, a star), so no two tiles look alike.
 */
const SIZE = 360
const CX = 150
const CY = 138
const RAYS = 16

const point = (angle: number, radius: number) =>
  `${(CX + Math.cos(angle) * radius).toFixed(1)},${(CY + Math.sin(angle) * radius).toFixed(1)}`

function rays(): string {
  const far = SIZE * 1.6
  const step = (Math.PI * 2) / RAYS
  return Array.from({ length: RAYS }, (_, i) => {
    const a = i * step
    return `<polygon points="${CX},${CY} ${point(a, far)} ${point(a + step / 2, far)}" fill="${i % 2 ? "#ffb52e" : "#ffd77a"}"/>`
  }).join("")
}

function star(radius: number, inner: number, points: number): string {
  return Array.from({ length: points * 2 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / points
    return point(a, i % 2 ? inner : radius)
  }).join(" ")
}

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">` +
  `<rect width="${SIZE}" height="${SIZE}" fill="#cf261b"/>` +
  `<clipPath id="c"><rect width="${SIZE}" height="${SIZE}"/></clipPath>` +
  `<g clip-path="url(#c)">${rays()}</g>` +
  `<circle cx="${CX}" cy="${CY}" r="96" fill="#cf261b" stroke="#2a1403" stroke-width="8"/>` +
  `<circle cx="${CX}" cy="${CY}" r="72" fill="#fff3c4" stroke="#2a1403" stroke-width="6"/>` +
  `<polygon points="${star(60, 26, 5)}" fill="#cf261b" stroke="#2a1403" stroke-width="5" stroke-linejoin="round"/>` +
  `<circle cx="296" cy="300" r="34" fill="#2a1403"/><circle cx="296" cy="300" r="22" fill="#86dc9b"/>` +
  `<rect x="14" y="286" width="86" height="60" rx="10" fill="#2a1403"/><rect x="24" y="296" width="66" height="40" rx="6" fill="#ffc24a"/>` +
  `</svg>`

export const SOURCE_IMAGE = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
