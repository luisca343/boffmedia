import {
  BoxGeometry, BufferGeometry, EdgesGeometry, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, Mesh,
  MeshStandardMaterial, type Object3D,
} from "three"

/** Floor squares left bare around the piece's footprint, on every side. */
const FLOOR_MARGIN = 1
/** Gap between the piece's side and the mannequin, in blocks (the canvas's 0.7). */
const MANNEQUIN_GAP = 0.7

/** A box in blocks: x, y, z of its near corner, then its width, height and depth. */
type Cuboid = readonly [x: number, y: number, z: number, w: number, h: number, d: number]

/** The wooden mannequin of the canvas, as parts of one figure whose feet stand at the origin. */
const MANNEQUIN_PARTS: ReadonlyArray<{ box: Cuboid; tone: "dark" | "light" }> = [
  { box: [0.05, 0, 0.1, 0.2, 0.75, 0.25], tone: "dark" }, // right leg
  { box: [0.3, 0, 0.1, 0.2, 0.75, 0.25], tone: "dark" }, // left leg
  { box: [0, 0.75, 0.07, 0.55, 0.7, 0.3], tone: "light" }, // torso
  { box: [-0.2, 0.8, 0.1, 0.18, 0.65, 0.24], tone: "dark" }, // right arm
  { box: [0.57, 0.8, 0.1, 0.18, 0.65, 0.24], tone: "dark" }, // left arm
  { box: [0.03, 1.45, -0.03, 0.5, 0.5, 0.5], tone: "light" }, // head
]
const TONES = { dark: 0xd9b77e, light: 0xe8cd9c }
/** The mannequin's reach beyond its own origin: left arm's far edge, and its depth. */
const MANNEQUIN_WIDTH = 0.57 + 0.18 + 0.2
const MANNEQUIN_DEPTH = 0.5

export interface StageDecorOptions {
  /** Footprint in blocks, from the catalogue (never measured from the model). */
  w: number
  d: number
  /** Show the mannequin beside the piece. */
  escala: boolean
  /** CSS colour of the floor lines (the theme's `--bk-line`), read by the host. */
  lineColor: string
}

/**
 * The procedural scenery of the stage: a block-grid floor under the piece (always) and, when
 * `escala` is on, a wooden mannequin of player height beside it. Built in blocks in the model's own
 * space (feet at y = 0, piece centred on x/z), so it plugs into ModelViewer's `decorate`: no asset
 * file, nothing to download. Returns the function to hand to `decorate` — memoise it on its options.
 */
export function stageDecor({ w, d, escala, lineColor }: StageDecorOptions): (parent: Object3D) => () => void {
  return (parent) => {
    const disposables: Array<{ dispose(): void }> = []
    const scenery = new Group()
    scenery.name = "bidkea-stage-decor"

    // Floor: block edges line up with the footprint's edges, so «3 × 3 bloques» reads as 3 squares.
    // The mannequin (under half a block deep, and d >= 1) always fits inside the footprint's depth.
    const reach = escala ? MANNEQUIN_GAP + MANNEQUIN_WIDTH : 0
    const xs: number[] = []
    for (let x = -w / 2 - FLOOR_MARGIN; x <= w / 2 + FLOOR_MARGIN + reach + 1e-6; x += 1) xs.push(x)
    const zs: number[] = []
    for (let z = -d / 2 - FLOOR_MARGIN; z <= d / 2 + FLOOR_MARGIN + 1e-6; z += 1) zs.push(z)
    const x0 = xs[0]
    const x1 = xs[xs.length - 1]
    const z0 = zs[0]
    const z1 = zs[zs.length - 1]
    const points: number[] = []
    for (const x of xs) points.push(x, 0.002, z0, x, 0.002, z1)
    for (const z of zs) points.push(x0, 0.002, z, x1, 0.002, z)
    const gridGeometry = new BufferGeometry()
    gridGeometry.setAttribute("position", new Float32BufferAttribute(points, 3))
    const gridMaterial = new LineBasicMaterial({ color: lineColor, transparent: true, opacity: 0.85 })
    scenery.add(new LineSegments(gridGeometry, gridMaterial))
    disposables.push(gridGeometry, gridMaterial)

    if (escala) {
      // Beside the piece, on its +x side, centred on its depth.
      const originX = w / 2 + MANNEQUIN_GAP
      const originZ = -MANNEQUIN_DEPTH / 2 + 0.25
      const edgeMaterial = new LineBasicMaterial({ color: 0x6b5632, transparent: true, opacity: 0.55 })
      disposables.push(edgeMaterial)
      const materials = {
        dark: new MeshStandardMaterial({ color: TONES.dark, roughness: 0.9, metalness: 0 }),
        light: new MeshStandardMaterial({ color: TONES.light, roughness: 0.9, metalness: 0 }),
      }
      disposables.push(materials.dark, materials.light)
      const figure = new Group()
      for (const { box: [x, y, z, bw, bh, bd], tone } of MANNEQUIN_PARTS) {
        const geometry = new BoxGeometry(bw, bh, bd)
        disposables.push(geometry)
        const part = new Mesh(geometry, materials[tone])
        part.position.set(x + bw / 2, y + bh / 2, z + bd / 2)
        const edges = new EdgesGeometry(geometry)
        disposables.push(edges)
        part.add(new LineSegments(edges, edgeMaterial))
        figure.add(part)
      }
      figure.position.set(originX, 0, originZ)
      scenery.add(figure)
    }

    parent.add(scenery)
    return () => {
      scenery.removeFromParent()
      for (const item of disposables) item.dispose()
    }
  }
}
