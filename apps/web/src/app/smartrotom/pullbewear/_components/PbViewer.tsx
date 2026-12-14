"use client"

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import type { Group, Mesh, Texture } from "three"
import type { SkinViewer } from "skinview3d"
import { ASSET, staticAsset } from "@/lib/assets"
import type { PbGarment } from "../_types"
import { PbIcon } from "./ui/PbIcon"

/** How far each turn button rotates the figure. */
const TURN = Math.PI / 4
/** The figure starts a little turned, so a garment reads as a volume and not as a flat front. */
const START_YAW = -0.5

export interface PbViewerProps {
  /** The pieces to wear, in any order. Empty shows the bare skin. */
  garments: PbGarment[]
  /** The player's skin image; `null` wears the neutral mannequin. */
  skinUrl: string | null
  /** Shown while the model loads and when 3D is not available (a garment's still). */
  fallback?: ReactNode
  /** Whether `fallback` is a picture of the garment, so the tag may say «Imagen». Default `true`. */
  fallbackIsImage?: boolean
}

type Engine = Awaited<ReturnType<typeof createEngine>>

/**
 * A grey 64x64 skin laid out on the standard UV islands (base layer only), so the figure reads as
 * a mannequin. Drawn, not shipped: there is no asset to keep in step.
 */
function mannequinSkin(): HTMLCanvasElement {
  const canvas = document.createElement("canvas")
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.fillStyle = "#b9b9b3"
    for (const [x, y, w, h] of [
      [0, 0, 32, 16], // head
      [16, 16, 24, 16], // body
      [40, 16, 16, 16], // right arm
      [0, 16, 16, 16], // right leg
      [16, 48, 32, 16], // left leg and left arm
    ]) {
      ctx.fillRect(x, y, w, h)
    }
  }
  return canvas
}

/** The viewer, the loaders and the three namespace, imported once and only in the browser. */
async function createEngine(canvas: HTMLCanvasElement, width: number, height: number) {
  const [{ SkinViewer: Viewer }, THREE, { OBJLoader }] = await Promise.all([
    import("skinview3d"),
    import("three"),
    import("three/addons/loaders/OBJLoader.js"),
  ])
  // Drawn on demand (after a load, a turn, a drag or a resize), never in a loop: a still figure costs nothing.
  const viewer: SkinViewer = new Viewer({ canvas, width, height, renderPaused: true, zoom: 0.8 })
  viewer.controls.enableZoom = false
  viewer.controls.enablePan = false
  viewer.controls.enableDamping = false
  viewer.controls.minPolarAngle = Math.PI / 2
  viewer.controls.maxPolarAngle = Math.PI / 2
  viewer.playerWrapper.rotation.y = START_YAW
  return { viewer, THREE, OBJLoader }
}

interface Piece {
  group: Group
  texture: Texture
}

function disposePiece(piece: Piece) {
  piece.group.traverse((o) => {
    const mesh = o as { geometry?: { dispose(): void }; material?: { dispose(): void } }
    mesh.geometry?.dispose()
    mesh.material?.dispose()
  })
  piece.texture.dispose()
  piece.group.removeFromParent()
}

/**
 * Wears garments on the player's own skin: skinview3d draws the player, and each garment's OBJ is
 * a child of the player's `skin` group. Armourer's Workshop exports have the shoulder line at the
 * origin with +y up (the same frame as the skin group's), their front on +x and their width on z,
 * where the player has front on +z and width on x: a quarter turn about y puts every piece on the
 * right body part, facing the right way. They must go on `playerObject.skin`: that group sits 8
 * units above the player object's own origin, so on the object itself every piece lands a head
 * too low.
 *
 * Loading and failure are states, not exceptions: until the model is ready `fallback` stays; no
 * WebGL, a missing OBJ or a context that cannot start say so and keep `fallback`; a skin that
 * cannot be read puts the mannequin on and says so. Nothing here blocks buying.
 */
export function PbViewer({ garments, skinUrl, fallback, fallbackIsImage = true }: PbViewerProps) {
  const t = useTranslations("pullbewear.viewer")
  const host = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const engineRef = useRef<Engine | null>(null)
  const pieces = useRef(new Map<string, Promise<Piece>>())
  const wanted = useRef(new Set<string>())

  const [engine, setEngine] = useState<Engine | null>(null)
  const [broken, setBroken] = useState(false)
  const [skinDone, setSkinDone] = useState(false)
  const [skinFailed, setSkinFailed] = useState(false)
  const [piecesDone, setPiecesDone] = useState(false)
  const [attempt, setAttempt] = useState(0)

  const label = useRef(t("figure"))
  const assetKey = garments.map((g) => g.asset).sort().join(",")

  // Start the viewer: a dynamic import, so the 3D code never loads on the server or before the panel opens.
  useEffect(() => {
    const node = host.current
    if (!node) return
    // A fresh canvas per mount: a disposed viewer leaves its canvas without a usable context, which would break a remount (React strict mode).
    const canvas = document.createElement("canvas")
    canvas.className = "pb-vw-c"
    canvas.setAttribute("role", "img")
    canvas.setAttribute("aria-label", label.current)
    canvas.style.visibility = "hidden"
    node.prepend(canvas)
    canvasRef.current = canvas
    let disposed = false
    const { width, height } = node.getBoundingClientRect()
    createEngine(canvas, Math.max(1, Math.round(width)), Math.max(1, Math.round(height)))
      .then((e) => {
        if (disposed) {
          e.viewer.dispose()
          return
        }
        engineRef.current = e
        e.viewer.controls.addEventListener("change", () => e.viewer.render())
        setEngine(e)
      })
      .catch(() => {
        if (!disposed) setBroken(true)
      })

    const observer = new ResizeObserver(([entry]) => {
      const e = engineRef.current
      if (!e || !entry) return
      const w = Math.round(entry.contentRect.width)
      const h = Math.round(entry.contentRect.height)
      if (w > 0 && h > 0) {
        e.viewer.setSize(w, h)
        e.viewer.render()
      }
    })
    observer.observe(node)
    const onRestored = () => engineRef.current?.viewer.render()
    canvas.addEventListener("webglcontextrestored", onRestored)

    const loaded = pieces.current
    return () => {
      disposed = true
      observer.disconnect()
      canvas.removeEventListener("webglcontextrestored", onRestored)
      const e = engineRef.current
      engineRef.current = null
      for (const p of loaded.values()) void p.then(disposePiece, () => undefined)
      loaded.clear()
      e?.viewer.dispose()
      canvas.remove()
      canvasRef.current = null
    }
  }, [])

  // The skin: the player's, or the mannequin when there is none or it cannot be read.
  useEffect(() => {
    if (!engine) return
    let cancelled = false
    setSkinDone(false)
    setSkinFailed(false)
    const { viewer } = engine
    const wearMannequin = () => viewer.loadSkin(mannequinSkin(), { model: "default" })
    const settle = (failed: boolean) => {
      if (cancelled) return
      setSkinFailed(failed)
      setSkinDone(true)
      viewer.render()
    }
    if (!skinUrl) {
      wearMannequin()
      settle(false)
    } else {
      viewer
        .loadSkin(skinUrl, { model: "auto-detect" })
        .then(() => settle(false))
        .catch(() => {
          if (cancelled) return
          wearMannequin()
          settle(true)
        })
    }
    return () => {
      cancelled = true
    }
  }, [engine, skinUrl, attempt])

  // The garments: load what is new, drop what is gone, then draw.
  useEffect(() => {
    if (!engine) return
    let cancelled = false
    const { viewer, THREE, OBJLoader } = engine
    const assets = assetKey ? assetKey.split(",") : []
    wanted.current = new Set(assets)
    setPiecesDone(false)

    for (const [asset, promise] of pieces.current) {
      if (wanted.current.has(asset)) continue
      pieces.current.delete(asset)
      void promise.then((p) => {
        disposePiece(p)
        if (!viewer.disposed) viewer.render()
      }, () => undefined)
    }

    const load = async (asset: string): Promise<Piece> => {
      const url = (ext: string) => staticAsset(ASSET.smartrotom.armourers, "pullbewear", `${asset}.${ext}`)
      const [obj, texture] = await Promise.all([new OBJLoader().loadAsync(url("obj")), new THREE.TextureLoader().loadAsync(url("png"))])
      texture.magFilter = THREE.NearestFilter
      texture.minFilter = THREE.NearestFilter
      texture.colorSpace = THREE.SRGBColorSpace
      obj.traverse((o) => {
        const mesh = o as Mesh
        if (mesh.isMesh) mesh.material = new THREE.MeshLambertMaterial({ map: texture, alphaTest: 0.01 })
      })
      // Export frame -> player frame, (x, y, z) -> (-z, y, x): a quarter turn about y. Settled by render.
      obj.rotation.y = -Math.PI / 2
      const group = new THREE.Group()
      group.add(obj)
      return { group, texture }
    }

    const waiting: Array<Promise<unknown>> = []
    for (const asset of assets) {
      let promise = pieces.current.get(asset)
      if (!promise) {
        promise = load(asset).then((piece) => {
          if (viewer.disposed || !wanted.current.has(asset)) {
            disposePiece(piece)
          } else {
            viewer.playerObject.skin.add(piece.group as never)
          }
          return piece
        })
        pieces.current.set(asset, promise)
      }
      waiting.push(promise)
    }
    Promise.all(waiting)
      .then(() => {
        if (cancelled || viewer.disposed) return
        setPiecesDone(true)
        viewer.render()
      })
      .catch(() => {
        if (!cancelled) setBroken(true)
      })
    return () => {
      cancelled = true
    }
  }, [engine, assetKey])

  const turn = useCallback(
    (dir: 1 | -1) => {
      const e = engineRef.current
      if (!e) return
      e.viewer.playerWrapper.rotation.y += dir * TURN
      e.viewer.render()
    },
    [],
  )

  const ready = Boolean(engine) && skinDone && piecesDone && !broken
  const loading = !ready && !broken
  const mannequin = !skinUrl || skinFailed

  useEffect(() => {
    if (canvasRef.current) canvasRef.current.style.visibility = ready ? "visible" : "hidden"
  }, [ready])

  return (
    <div ref={host} className="pb-vw">
      {!ready ? fallback : null}
      {ready || fallbackIsImage ? (
        <span className="pb-vtag pb-mono">{ready ? (mannequin ? t("tag.mannequin") : t("tag.skin")) : t("tag.image")}</span>
      ) : null}
      {ready ? (
        <div className="pb-vctl">
          <button type="button" className="pb-ib" onClick={() => turn(-1)} aria-label={t("turnLeft")}>
            <PbIcon name="turnLeft" />
          </button>
          <button type="button" className="pb-ib" onClick={() => turn(1)} aria-label={t("turnRight")}>
            <PbIcon name="turnRight" />
          </button>
        </div>
      ) : null}
      {loading ? (
        <div className="pb-vnote" role="status">
          <span className="pb-spinr" aria-hidden="true" />
          <span>{t("loading")}</span>
        </div>
      ) : null}
      {broken ? (
        <div className="pb-vnote" role="status">
          <span>{t("unavailable")}</span>
        </div>
      ) : null}
      {ready && skinFailed ? (
        <div className="pb-vnote skin" role="status">
          <PbIcon name="warn" />
          <span>{t("skinFailed")}</span>
          <button type="button" className="pb-btn sm" onClick={() => setAttempt((n) => n + 1)}>
            {t("retry")}
          </button>
        </div>
      ) : null}
    </div>
  )
}
