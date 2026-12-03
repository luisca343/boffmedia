"use client"

import { useEffect, useState, type CSSProperties } from "react"
import { uiAssetUrl } from "../i18n"
import { PokemonTypeSvgGlyph } from "./custom-icons"

/** Move-damage categories share the type badge, so they share this glyph too. */
const CATEGORIES = new Set(["physical", "special", "status"])

/**
 * The icon files the host serves, white on transparent: one per type, one per damage category.
 * The two sets are cropped differently: the type files are 60px with ~10px of empty margin round
 * a ~40px glyph, so their mask is scaled up until the glyph (not the canvas) fills the box; the
 * category files are 50px and wide but short, so each is scaled as far as its width allows:
 * the physical burst touches both sides, the special and status rings leave ~8% either side.
 */
const CATEGORY_SCALE: Record<string, string> = { physical: "100%", special: "115%", status: "115%" }

function iconFile(key: string): { path: string; scale: string } {
  return CATEGORIES.has(key)
    ? { path: `/smartrotom/img/categories/${key}.png`, scale: CATEGORY_SCALE[key] }
    : { path: `/smartrotom/img/types/${key}.png`, scale: "145%" }
}

// Per URL: has the file loaded, failed, or is it still unknown? Shared by every glyph on the page,
// so each icon is fetched once and later mounts paint the right thing on their first frame.
const loaded = new Map<string, "ok" | "fail" | Promise<void>>()

function probe(url: string): Promise<void> {
  const known = loaded.get(url)
  if (known instanceof Promise) return known
  const p = new Promise<void>((resolve) => {
    const img = new Image()
    img.onload = () => (loaded.set(url, "ok"), resolve())
    img.onerror = () => (loaded.set(url, "fail"), resolve())
    img.src = url
  })
  loaded.set(url, p)
  return p
}

/**
 * A Pokémon type's (or move-damage category's) icon, drawn from the host's icon files and tinted with `currentColor`
 * (the file is used as a mask, so it follows the text colour like the vector glyphs it replaces).
 * Until the file has loaded, or if the host does not serve it, the built-in vector glyph shows.
 */
export function PokemonTypeGlyph({ type, size = 12 }: { type: string; size?: number }) {
  const key = type.toLowerCase()
  const file = iconFile(key)
  const url = uiAssetUrl(file.path)
  const [state, setState] = useState(() => {
    const known = loaded.get(url)
    return known === "ok" || known === "fail" ? known : "pending"
  })

  useEffect(() => {
    const known = loaded.get(url)
    if (known === "ok" || known === "fail") {
      setState(known)
      return
    }
    let live = true
    probe(url).then(() => {
      const next = loaded.get(url)
      if (live && (next === "ok" || next === "fail")) setState(next)
    })
    return () => {
      live = false
    }
  }, [url])

  if (state !== "ok") return <PokemonTypeSvgGlyph type={key} size={size} />

  const mask = `url("${url}") center / ${file.scale} no-repeat`
  const style: CSSProperties = {
    display: "inline-block",
    flexShrink: 0,
    width: size,
    height: size,
    backgroundColor: "currentColor",
    WebkitMask: mask,
    mask,
    // Luminance, not alpha: the files draw inner details (eyes, facets) in darker colours, which
    // an alpha mask would fill in solid. Browsers without mask-mode fall back to the alpha shape.
    maskMode: "luminance",
  }
  return <span aria-hidden="true" style={style} />
}
