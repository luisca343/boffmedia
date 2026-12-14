"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import {
  AnimationAction, AnimationClip, AnimationMixer, Box3, DirectionalLight, Group, HemisphereLight, Material, Mesh,
  MeshStandardMaterial, Object3D, PerspectiveCamera, Scene, SkinnedMesh, SRGBColorSpace, Texture, TextureLoader, TOUCH,
  Vector3, WebGLRenderer,
} from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js"
import type { ModelEntry } from "./model-catalog"

export type ModelViewerEntry = Pick<ModelEntry, "parts" | "bounds" | "clips">

export interface ModelViewerProps {
  entry: ModelViewerEntry
  /** Maps a root-relative asset path (/smartrotom/models/v2/assets/...) to a fetchable URL. */
  assetUrl?: (path: string) => string
  /** Clip key from entry.clips. Falls back to "idle", then to the first clip. */
  clip?: string
  /** false freezes the animation and lets the render loop idle. Defaults to true. */
  playing?: boolean
  label: string
  loading: string
  error: string
  /** WebGL is unavailable, or the context was lost for good. The host should show its sprite. */
  onUnsupported?: () => void
  /** A variant failed to load (network, decode). */
  onError?: (error: unknown) => void
  /**
   * Fires on every status change. "ready" means the current variant has rendered, so a host can
   * keep its own placeholder (e.g. the sprite) on screen until then and cross-fade.
   */
  onStatusChange?: (status: ModelViewerStatus) => void
  /**
   * Fires each time a variant is put on screen, with the entry it was loaded for. Unlike
   * onStatusChange (which only fires when the status changes, so stays silent when one model
   * replaces another), this tells a host that swaps entries which one is showing now.
   */
  onShown?: (entry: ModelViewerEntry) => void
  /**
   * Where the model sits in the frame. "center" (default) centres its framing box. "bottom" keeps
   * the same size but lowers the image so the centre of the model's feet rests near the bottom
   * edge — for hosts that draw a floor under the canvas. A number puts the feet at that height
   * instead, in clip space (-1 bottom edge, 1 top edge), for a floor drawn higher up the canvas.
   * Never pushes any part of the framing box out of the frame.
   */
  anchor?: "center" | "bottom" | number
  /** false hides the built-in loading/error text, for hosts that draw their own. Defaults to true. */
  showStatus?: boolean
  /** Orbits the camera slowly around the model. Defaults to false. The host owns reduced motion. */
  autoRotate?: boolean
  /**
   * Controlled turn of the model around its vertical axis, in degrees. Leave undefined (default) for
   * the classic behaviour. When set, the framing also leaves room for the model's whole turning
   * circle, so no yaw pushes it out of the frame.
   */
  yawDeg?: number
  /**
   * Adds host objects next to the model. Receives a group in the model's own space (same units as
   * the GLB, origin where the model's origin is) that stays put while yawDeg turns the model, and is
   * framed with it; returns an optional cleanup.
   * Pass a stable (memoised) function: a new identity re-runs it. Defaults to none.
   */
  decorate?: (parent: Object3D) => void | (() => void)
}

export type ModelViewerStatus = "loading" | "ready" | "error" | "lost"

const directUrl = (path: string) => path
const CROSSFADE_SECONDS = 0.25
const RESTORE_TIMEOUT_MS = 3000
const MAX_DELTA = 0.1
const CAMERA_DIRECTION = new Vector3(1.5, 1.1, -3.4).normalize()
/**
 * Breathing room around the projected framing box (1 = corners touch the canvas edge). The box is
 * measured on the loaded pose, so this also absorbs how far the animation strays from it.
 */
const FIT_MARGIN = 1.1

/** Reactive prefers-reduced-motion. Defaults to false on the server and before mount. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (notify) => {
      if (typeof matchMedia !== "function") return () => {}
      const query = matchMedia("(prefers-reduced-motion: reduce)")
      query.addEventListener("change", notify)
      return () => query.removeEventListener("change", notify)
    },
    () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  )
}

interface PartRuntime {
  mixer: AnimationMixer
  animations: AnimationClip[]
  current: AnimationAction | null
}

interface Variant {
  root: Group
  parts: PartRuntime[]
  materials: Set<Material>
  textures: Set<Texture>
}

interface Runtime {
  setVariant(variant: Variant | null, shown?: ModelViewerEntry): void
  applyClip(): void
  invalidate(): void
  hasContent(): boolean
  setYaw(): void
  setAutoRotate(): void
  decorate(fn: (parent: Object3D) => void | (() => void)): () => void
}

function disposeVariant(variant: Variant) {
  for (const part of variant.parts) {
    part.mixer.stopAllAction()
    part.mixer.uncacheRoot(part.mixer.getRoot())
  }
  variant.root.removeFromParent()
  variant.root.traverse((node) => {
    if (node instanceof Mesh) node.geometry.dispose()
    if (node instanceof SkinnedMesh) node.skeleton.dispose()
  })
  for (const material of variant.materials) material.dispose()
  for (const texture of variant.textures) {
    texture.dispose()
    if (typeof ImageBitmap !== "undefined" && texture.image instanceof ImageBitmap) texture.image.close()
  }
  variant.materials.clear()
  variant.textures.clear()
}

export function ModelViewer({
  entry, assetUrl = directUrl, clip, playing = true, label, loading, error, onUnsupported, onError,
  onStatusChange, onShown, anchor = "center", showStatus = true, autoRotate = false, yawDeg, decorate,
}: ModelViewerProps) {
  const container = useRef<HTMLDivElement>(null)
  const runtime = useRef<Runtime | null>(null)
  const [status, setStatus] = useState<ModelViewerStatus>("loading")
  const statusListener = useRef(onStatusChange)
  statusListener.current = onStatusChange
  useEffect(() => {
    statusListener.current?.(status)
  }, [status])

  // Latest props, readable from long-lived effects without re-running them.
  const latest = useRef({ entry, assetUrl, clip, playing, onUnsupported, onError, onShown, anchor, autoRotate, yawDeg })
  useEffect(() => {
    latest.current = { entry, assetUrl, clip, playing, onUnsupported, onError, onShown, anchor, autoRotate, yawDeg }
  })

  // Effect A: renderer, scene, camera, controls, observers. Mount-only.
  useEffect(() => {
    const element = container.current
    if (!element) return
    // The canvas is created here (not in JSX) so a StrictMode remount never reuses a context
    // that forceContextLoss() already killed.
    const surface = document.createElement("canvas")
    surface.setAttribute("aria-hidden", "true")
    Object.assign(surface.style, { position: "absolute", inset: "0", display: "block", width: "100%", height: "100%" })
    let renderer: WebGLRenderer
    try {
      renderer = new WebGLRenderer({ canvas: surface, antialias: true, alpha: true })
      if (!renderer.getContext()) throw new Error("No WebGL context")
    } catch {
      latest.current.onUnsupported?.()
      return
    }
    element.appendChild(surface)

    const scene = new Scene()
    const camera = new PerspectiveCamera(38, 1, 0.01, 100)
    const light = new DirectionalLight(0xffffff, 2)
    light.position.set(3, 5, 4)
    scene.add(new HemisphereLight(0xffffff, 0x64748b, 2), light)
    // The model sits in a pivot that yawDeg turns; the host's decoration stands beside it, unturned.
    const pivot = new Group()
    const decoration = new Group()
    scene.add(pivot, decoration)
    const degToRad = Math.PI / 180

    const controls = new OrbitControls(camera, surface)
    controls.enablePan = false
    controls.enableDamping = true
    controls.autoRotate = latest.current.autoRotate
    controls.touches = { ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_ROTATE }
    // OrbitControls sets touch-action: none; restore native vertical scrolling.
    surface.style.touchAction = "pan-y"
    // Wheel zoom only after the user engaged with the viewer, so it never hijacks page scroll.
    controls.enableZoom = false
    const armZoom = () => { controls.enableZoom = true }
    const disarmZoom = () => { controls.enableZoom = false }
    surface.addEventListener("pointerdown", armZoom)
    surface.addEventListener("pointerleave", disarmZoom)
    window.addEventListener("blur", disarmZoom)

    let variant: Variant | null = null
    // The entry whose model is on screen; clips are always resolved against it, never against
    // the (possibly newer) entry prop while its variant is still loading.
    let displayed: ModelViewerEntry | null = null
    let width = 0
    let height = 0
    let pixelRatio = 0
    let fitDistance = 0

    let inView = true
    let pageVisible = !document.hidden
    let interacting = false
    let damping = false
    let dirty = true
    let lost = false
    let lossCount = 0
    let restoreTimer: ReturnType<typeof setTimeout> | undefined
    let looping = false
    let lastTime: number | undefined
    let unsupported = false

    const currentPixelRatio = () => Math.min(window.devicePixelRatio || 1, 2)
    const animated = () => latest.current.playing && !!variant?.parts.some((part) => part.current)
    const shouldRun = () => inView && pageVisible && !lost && !!variant &&
      (animated() || interacting || damping || dirty || controls.autoRotate)

    // Exact box fit: project the 8 bounds corners (already centred on the origin, see setVariant)
    // from CAMERA_DIRECTION and take the nearest distance that keeps every corner inside the
    // frustum. A bounding sphere wastes most of the frame on wide or flat models.
    const probe = new PerspectiveCamera()
    const corner = new Vector3()
    // The box the camera frames: measured on the live skinned mesh when a variant goes on screen,
    // falling back to the build-time bounds (a conservative bone hull) when that measure is empty.
    let framing: { min: number[]; max: number[]; center: number[] } | null = null
    function fitDistance0() {
      const { radius } = latest.current.entry.bounds
      const { min, max, center } = framing ?? latest.current.entry.bounds
      const tanV = Math.tan(camera.fov * Math.PI / 360)
      const tanH = tanV * camera.aspect
      probe.position.copy(CAMERA_DIRECTION)
      probe.lookAt(0, 0, 0)
      probe.updateMatrixWorld(true)
      let distance = 0
      for (let i = 0; i < 8; i += 1) {
        corner.set(
          (i & 1 ? max[0] : min[0]) - center[0],
          (i & 2 ? max[1] : min[1]) - center[1],
          (i & 4 ? max[2] : min[2]) - center[2],
        ).applyMatrix4(probe.matrixWorldInverse)
        // probe sits 1 unit from the origin; corner.z + 1 is how far the corner pokes toward the camera.
        const toward = corner.z + 1
        distance = Math.max(distance, toward + Math.abs(corner.x) / tanH, toward + Math.abs(corner.y) / tanV)
      }
      return Number.isFinite(distance) && distance > 0 ? distance * FIT_MARGIN : Math.max(radius, 0.001) * 3
    }

    function fit() {
      if (!width || !height) return
      const distance = fitDistance0()
      const zoom = fitDistance > 0 ? camera.position.length() / fitDistance : 1
      fitDistance = distance
      camera.position.copy(CAMERA_DIRECTION).multiplyScalar(distance * (zoom > 0 ? zoom : 1))
      camera.near = distance / 100
      camera.far = distance * 100
      controls.minDistance = distance * 0.4
      controls.maxDistance = distance * 2.5
      camera.updateProjectionMatrix()
      controls.update()
      anchorFrame()
    }

    // "bottom" anchor: shift the rendered window (not the camera, so orbiting still pivots on the
    // model) until the centre of the box's floor sits just above the bottom edge, capped so the
    // lowest projected corner never leaves the frame.
    const footPoint = new Vector3()
    function anchorFrame() {
      camera.clearViewOffset()
      const target = latest.current.anchor === "bottom" ? -0.94 : latest.current.anchor
      if (typeof target !== "number" || !width || !height) return
      const { min, max, center } = framing ?? latest.current.entry.bounds
      camera.updateMatrixWorld(true)
      const foot = footPoint.set(0, min[1] - center[1], 0).project(camera).y
      let lowest = foot
      for (let i = 0; i < 8; i += 1) {
        const y = corner.set(
          (i & 1 ? max[0] : min[0]) - center[0],
          (i & 2 ? max[1] : min[1]) - center[1],
          (i & 4 ? max[2] : min[2]) - center[2],
        ).project(camera).y
        lowest = Math.min(lowest, y)
      }
      const shift = Math.max(target - foot, -1 - lowest)
      if (shift < 0) camera.setViewOffset(width, height, 0, (shift * height) / 2, width, height)
    }

    function syncViewport() {
      const nextWidth = element!.clientWidth
      const nextHeight = element!.clientHeight
      if (!nextWidth || !nextHeight) return
      const ratio = currentPixelRatio()
      if (width === nextWidth && height === nextHeight && pixelRatio === ratio) return
      width = nextWidth
      height = nextHeight
      if (pixelRatio !== ratio) renderer.setPixelRatio(ratio)
      pixelRatio = ratio
      camera.aspect = width / height
      // The buffer follows device pixels while the canvas stays CSS-sized.
      renderer.setSize(width, height, false)
      fit()
      invalidate()
    }

    function tick(time: number) {
      if (pixelRatio !== currentPixelRatio()) syncViewport()
      const delta = lastTime === undefined ? 0 : Math.min((time - lastTime) / 1000, MAX_DELTA)
      lastTime = time
      if (variant && latest.current.playing) for (const part of variant.parts) part.mixer.update(delta)
      damping = controls.update()
      if (width && height) renderer.render(scene, camera)
      dirty = false
      if (!shouldRun()) stopLoop()
    }

    function startLoop() {
      if (looping) return
      looping = true
      lastTime = undefined
      renderer.setAnimationLoop(tick)
    }

    function stopLoop() {
      if (!looping) return
      looping = false
      lastTime = undefined
      renderer.setAnimationLoop(null)
    }

    function sync() {
      if (shouldRun()) startLoop()
      else stopLoop()
    }

    function invalidate() {
      dirty = true
      sync()
    }

    function giveUp() {
      if (unsupported) return
      unsupported = true
      stopLoop()
      latest.current.onUnsupported?.()
    }

    function applyClip() {
      if (!variant || !displayed) return
      const { clip: wanted, playing: isPlaying } = latest.current
      const current = displayed
      const chosen = current.clips.find((item) => item.key === wanted)
        ?? current.clips.find((item) => item.key === "idle") ?? current.clips[0]
      const fade = isPlaying ? CROSSFADE_SECONDS : 0
      for (const part of variant.parts) {
        const source = chosen && part.animations.find((animation) => animation.name === chosen.name)
        const next = source ? part.mixer.clipAction(source) : null
        if (next === part.current) continue
        const previous = part.current
        if (next) {
          next.reset().play()
          if (previous && fade > 0) previous.crossFadeTo(next, fade, false)
          else previous?.stop()
        } else if (previous) {
          if (fade > 0) previous.fadeOut(fade)
          else previous.stop()
        }
        part.current = next
        if (!isPlaying) part.mixer.update(0)
      }
      invalidate()
    }

    const onChange = () => invalidate()
    const onStart = () => { interacting = true; sync() }
    const onEnd = () => { interacting = false; invalidate() }
    controls.addEventListener("change", onChange)
    controls.addEventListener("start", onStart)
    controls.addEventListener("end", onEnd)

    const resize = new ResizeObserver(syncViewport)
    resize.observe(element)
    const intersection = typeof IntersectionObserver === "function"
      ? new IntersectionObserver((records) => {
        inView = records[records.length - 1]?.isIntersecting ?? true
        if (inView) dirty = true
        sync()
      }, { threshold: 0 })
      : null
    intersection?.observe(element)
    const onVisibility = () => {
      pageVisible = !document.hidden
      if (pageVisible) dirty = true
      sync()
    }
    document.addEventListener("visibilitychange", onVisibility)

    function onLost(event: Event) {
      event.preventDefault()
      lost = true
      lossCount += 1
      stopLoop()
      setStatus("lost")
      if (lossCount > 1) giveUp()
      else restoreTimer = setTimeout(giveUp, RESTORE_TIMEOUT_MS)
    }
    function onRestored() {
      clearTimeout(restoreTimer)
      if (unsupported) return
      lost = false
      if (variant) {
        for (const texture of variant.textures) texture.needsUpdate = true
        for (const material of variant.materials) material.needsUpdate = true
      }
      setStatus(variant ? "ready" : "loading")
      invalidate()
    }
    surface.addEventListener("webglcontextlost", onLost)
    surface.addEventListener("webglcontextrestored", onRestored)

    // Frames the live model (and, for a host that turns it with yawDeg, its decoration too), then
    // centres both on the origin. Measured with the pivot unturned so the box is the model's own.
    function measure(current: Variant) {
      pivot.rotation.y = 0
      current.root.position.set(0, 0, 0)
      decoration.position.set(0, 0, 0)
      scene.updateMatrixWorld(true)
      const box = new Box3().setFromObject(current.root, true)
      framing = box.isEmpty()
        ? null
        : { min: box.min.toArray(), max: box.max.toArray(), center: box.getCenter(new Vector3()).toArray() }
      if (framing && latest.current.yawDeg !== undefined) {
        // A controlled yaw swings the model through a circle around its own axis: frame that circle
        // together with the decoration (which stays put), not the unturned box.
        const [cx, , cz] = framing.center
        const reach = Math.hypot(Math.max(box.max.x - cx, cx - box.min.x), Math.max(box.max.z - cz, cz - box.min.z))
        const extra = new Box3().setFromObject(decoration)
        const lo = [cx - reach, box.min.y, cz - reach]
        const hi = [cx + reach, box.max.y, cz + reach]
        if (!extra.isEmpty()) {
          lo[0] = Math.min(lo[0], extra.min.x)
          lo[1] = Math.min(lo[1], extra.min.y)
          lo[2] = Math.min(lo[2], extra.min.z)
          hi[0] = Math.max(hi[0], extra.max.x)
          hi[1] = Math.max(hi[1], extra.max.y)
          hi[2] = Math.max(hi[2], extra.max.z)
        }
        framing = { min: lo, max: hi, center: [cx, (lo[1] + hi[1]) / 2, cz] }
      }
      const center = framing?.center ?? latest.current.entry.bounds.center
      current.root.position.set(-center[0], -center[1], -center[2])
      decoration.position.set(-center[0], -center[1], -center[2])
      pivot.rotation.y = (latest.current.yawDeg ?? 0) * degToRad
    }

    runtime.current = {
      setVariant(next, shown) {
        const previous = variant
        variant = next
        displayed = next ? shown ?? latest.current.entry : null
        if (next) pivot.add(next.root)
        if (previous) disposeVariant(previous)
        if (next) {
          // Pose first (clip at t=0), then measure the real skinned mesh once: one pass over the
          // vertices per load, unlike v1's per-frame sampling.
          applyClip()
          for (const part of next.parts) part.mixer.update(0)
          measure(next)
          fit()
          invalidate()
        }
      },
      applyClip,
      invalidate,
      hasContent: () => variant !== null,
      setYaw() {
        pivot.rotation.y = (latest.current.yawDeg ?? 0) * degToRad
        invalidate()
      },
      setAutoRotate() {
        controls.autoRotate = latest.current.autoRotate
        invalidate()
      },
      decorate(fn) {
        const reframe = () => {
          // Only a turning host frames its decoration; everyone else keeps the model's own framing.
          if (variant && latest.current.yawDeg !== undefined) {
            measure(variant)
            fit()
          }
          invalidate()
        }
        const cleanup = fn(decoration)
        reframe()
        return () => {
          if (typeof cleanup === "function") cleanup()
          decoration.clear()
          reframe()
        }
      },
    }
    syncViewport()

    return () => {
      runtime.current = null
      clearTimeout(restoreTimer)
      stopLoop()
      surface.removeEventListener("pointerdown", armZoom)
      surface.removeEventListener("pointerleave", disarmZoom)
      window.removeEventListener("blur", disarmZoom)
      surface.removeEventListener("webglcontextlost", onLost)
      surface.removeEventListener("webglcontextrestored", onRestored)
      document.removeEventListener("visibilitychange", onVisibility)
      resize.disconnect()
      intersection?.disconnect()
      controls.removeEventListener("change", onChange)
      controls.removeEventListener("start", onStart)
      controls.removeEventListener("end", onEnd)
      controls.dispose()
      if (variant) disposeVariant(variant)
      variant = null
      scene.clear()
      renderer.dispose()
      renderer.forceContextLoss()
      surface.remove()
    }
  }, [])

  // Effect B: load the variant whenever its asset URLs change. The previous variant stays
  // on screen until the new one is complete, then it is disposed.
  const assetKey = entry.parts.map((part) => `${part.glb}|${part.tex ?? ""}|${part.opacity}|${part.yaw}`).join(",")
  useEffect(() => {
    if (!runtime.current) return // WebGL unsupported: nothing to load into
    const abort = new AbortController()
    const { signal } = abort
    const shownEntry = latest.current.entry
    const parts = shownEntry.parts
    const url = latest.current.assetUrl
    const loader = new GLTFLoader()
    loader.setMeshoptDecoder(MeshoptDecoder)
    const textureLoader = new TextureLoader()
    textureLoader.setCrossOrigin("anonymous")
    const variant: Variant = { root: new Group(), parts: [], materials: new Set(), textures: new Set() }
    const loadedTextures = new Map<string, Promise<Texture>>()
    if (!runtime.current?.hasContent()) setStatus("loading")

    function loadTexture(path: string) {
      let pending = loadedTextures.get(path)
      if (!pending) {
        pending = textureLoader.loadAsync(url(path)).then((texture) => {
          // Late arrival after abort/unmount: release it instead of leaking.
          variant.textures.add(texture)
          texture.colorSpace = SRGBColorSpace
          texture.flipY = false
          return texture
        })
        loadedTextures.set(path, pending)
      }
      return pending
    }

    function configure(root: Group, override: Texture | null, opacity: number) {
      root.traverse((node) => {
        if (!(node instanceof Mesh)) return
        if (node instanceof SkinnedMesh) node.frustumCulled = false
        for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
          variant.materials.add(material)
          for (const value of Object.values(material)) if (value instanceof Texture) variant.textures.add(value)
          const standard = material as MeshStandardMaterial
          if (override) {
            standard.map = override
            standard.metalness = 0
            // Only opaque parts and opaque materials get cutout; blended materials keep their own alpha.
            if (opacity === 1 && !standard.transparent) standard.alphaTest = 0.35
          }
          if (opacity < 1) {
            standard.opacity = opacity
            standard.transparent = true
            standard.depthWrite = false
          }
          standard.needsUpdate = true
        }
      })
    }

    async function loadPart(part: (typeof parts)[number]) {
      const response = await fetch(url(part.glb), { signal })
      if (!response.ok) throw new Error(`Model HTTP ${response.status}`)
      const gltf = await loader.parseAsync(await response.arrayBuffer(), "")
      const holder = new Group()
      holder.rotation.y = part.yaw
      holder.add(gltf.scene)
      variant.root.add(holder)
      // Track embedded textures now so a later failure in this part still disposes them.
      gltf.scene.traverse((node) => {
        if (!(node instanceof Mesh)) return
        for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
          variant.materials.add(material)
          for (const value of Object.values(material)) if (value instanceof Texture) variant.textures.add(value)
        }
      })
      const override = part.tex ? await loadTexture(part.tex) : null
      configure(gltf.scene, override, part.opacity)
      variant.parts.push({ mixer: new AnimationMixer(gltf.scene), animations: gltf.animations, current: null })
    }

    void Promise.allSettled(parts.map(loadPart)).then((outcomes) => {
      const failed = outcomes.find((outcome) => outcome.status === "rejected")
      if (signal.aborted || !runtime.current) {
        disposeVariant(variant)
        return
      }
      if (failed) {
        disposeVariant(variant)
        runtime.current.setVariant(null)
        setStatus("error")
        latest.current.onError?.((failed as PromiseRejectedResult).reason)
        return
      }
      runtime.current.setVariant(variant, shownEntry)
      setStatus((current) => (current === "lost" ? current : "ready"))
      latest.current.onShown?.(shownEntry)
    })

    return () => {
      abort.abort()
      // Anything still in flight is disposed by the settled handler above; a variant that
      // already went live is owned (and disposed) by the runtime.
    }
  }, [assetKey])

  // Effect C: clip and play/pause.
  useEffect(() => {
    runtime.current?.applyClip()
  }, [clip, entry.clips])
  useEffect(() => {
    runtime.current?.invalidate()
  }, [playing])

  // Effect D: host extras. All three are no-ops while the props keep their defaults.
  useEffect(() => {
    runtime.current?.setYaw()
  }, [yawDeg])
  useEffect(() => {
    runtime.current?.setAutoRotate()
  }, [autoRotate])
  useEffect(() => {
    if (!decorate) return
    return runtime.current?.decorate(decorate)
  }, [decorate])

  return (
    <div style={{ position: "relative", height: "100%", minHeight: 240 }} role="group" aria-label={label}>
      <div ref={container} style={{ position: "absolute", inset: 0, overflow: "hidden" }} />
      {showStatus && status !== "ready" && (
        <span role="status" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>
          {status === "error" ? error : loading}
        </span>
      )}
    </div>
  )
}
