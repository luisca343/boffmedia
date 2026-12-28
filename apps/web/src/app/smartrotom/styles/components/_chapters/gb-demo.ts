// Muestras de Gobierno: adaptador de ensayo. NUNCA importar desde código de producción.
// Datos sintéticos de la maqueta 84 (inicio-84.json), convertidos al dominio de red viaria.
// Las coordenadas X/Y de la maqueta pasan a X/Z del mundo. No son datos reales.

import {
  ASSET_KINDS,
  ASSET_STATES,
  type Asset,
  type AuditEntry,
  type Cause,
  type Issue,
  type IssuePriority,
  type IssueState,
  type Network,
  type Node,
  type Point,
  type Road,
  type Roundabout,
  type Segment,
  type Sign,
  type SignDirection,
  type Work,
  type WorkState,
} from "@/app/smartrotom/gobierno/_types/viaria"

// ── conversion to the domain ────────────────────────────────────────────────
// Synthetic. The mock-up's X/Y become the world's X/Z, one to one: the lengths are the mock-up's own
// `len` in blocks, and the path geometry is only the drawing. No real map, no real identifiers.

interface Raw {
  demo: boolean
  schema: number
  fixture: string
  rev: number
  nodes: { name: string; x: number; y: number; code: string; road: string; visible: boolean }[]
  roads: { a: number; b: number; len: number; d: string; closed: boolean; broken: boolean; via: number; manual: boolean }[]
  routes: { code: string; name: string; cat: number; speed: number; owner: number }[]
  assets: { kind: number; link: number; pos: number; state: number; sign: number; dir: number }[]
  rings: { id: number; arms: Record<string, { open: boolean; dest: number }> }[]
  signs: { name: string; via: string; rows: [string, number, number][]; id: number }[]
  issues: { name: string; link: number; asset: number; cut?: boolean; state: number; priority: number; info: string }[]
  works: { name: string; link: number; issue: number; state: number; closes: boolean; start: string; end: string; reason: string }[]
  log: { rev: number; who: string; time: string; what: string; where: string; why: string; before: string; after: string; link: number }[]
  // Catalogue dictionaries of the mock-up. The domain uses its own enumerations (see _types/viaria).
  types: string[]
  cls: string[]
  owners: string[]
  health: string[]
  issueState: string[]
  workState: string[]
  priorities: string[]
  from: number
  to: number
}

const RAW: Raw = {
  "demo": true,
  "fixture": "gobierno-84",
  "schema": 1,
  "rev": 17,
  "nodes": [
    {
      "name": "Tulipán",
      "x": 120,
      "y": 354,
      "code": "W-34",
      "road": "Costa",
      "visible": true
    },
    {
      "name": "Rotonda Sur",
      "x": 365,
      "y": 309,
      "code": "W-34",
      "road": "Costa",
      "visible": true
    },
    {
      "name": "Villa Oeste",
      "x": 370,
      "y": 104,
      "code": "W-34",
      "road": "Costa",
      "visible": true
    },
    {
      "name": "Puente",
      "x": 612,
      "y": 332,
      "code": "W-21",
      "road": "Sierra",
      "visible": true
    },
    {
      "name": "Mirador",
      "x": 685,
      "y": 123,
      "code": "W-21",
      "road": "Sierra",
      "visible": true
    },
    {
      "name": "Puerto",
      "x": 842,
      "y": 393,
      "code": "W-08",
      "road": "Puerto",
      "visible": true
    },
    {
      "name": "Faro",
      "x": 860,
      "y": 183,
      "code": "W-08",
      "road": "Puerto",
      "visible": true
    }
  ],
  "roads": [
    {
      "a": 0,
      "b": 1,
      "len": 420,
      "d": "M120 354C190 354 207 320 256 320L312 320Q341 320 365 309",
      "closed": false,
      "broken": false,
      "via": 0,
      "manual": false
    },
    {
      "a": 1,
      "b": 2,
      "len": 360,
      "d": "M365 309C365 271 313 253 313 208S370 156 370 104",
      "closed": false,
      "broken": false,
      "via": 0,
      "manual": false
    },
    {
      "a": 1,
      "b": 3,
      "len": 300,
      "d": "M365 309C453 287 535 332 612 332",
      "closed": false,
      "broken": false,
      "via": 1,
      "manual": false
    },
    {
      "a": 3,
      "b": 4,
      "len": 270,
      "d": "M612 332Q687 303 654 240C615 180 685 194 685 123",
      "closed": false,
      "broken": false,
      "via": 1,
      "manual": false
    },
    {
      "a": 4,
      "b": 2,
      "len": 410,
      "d": "M685 123C599 123 586 79 518 79S441 104 370 104",
      "closed": false,
      "broken": false,
      "via": 0,
      "manual": false
    },
    {
      "a": 3,
      "b": 5,
      "len": 390,
      "d": "M612 332L669 332C725 332 742 393 842 393",
      "closed": false,
      "broken": false,
      "via": 2,
      "manual": false
    },
    {
      "a": 4,
      "b": 6,
      "len": 240,
      "d": "M685 123Q722 123 760 166Q778 183 860 183",
      "closed": true,
      "broken": false,
      "via": 2,
      "manual": true
    },
    {
      "a": 6,
      "b": 5,
      "len": 310,
      "d": "M860 183C860 234 786 233 786 277S842 344 842 393",
      "closed": false,
      "broken": true,
      "via": 2,
      "manual": false
    }
  ],
  "routes": [
    {
      "code": "W-34",
      "name": "Costa de Teras",
      "cat": 0,
      "speed": 60,
      "owner": 0
    },
    {
      "code": "W-21",
      "name": "Sierra del Mirador",
      "cat": 2,
      "speed": 40,
      "owner": 0
    },
    {
      "code": "W-08",
      "name": "Camino del Puerto",
      "cat": 3,
      "speed": 30,
      "owner": 1
    }
  ],
  "assets": [
    {
      "kind": 0,
      "link": 0,
      "pos": 64,
      "state": 0,
      "sign": 1,
      "dir": 0
    },
    {
      "kind": 1,
      "link": 1,
      "pos": 68,
      "state": 0,
      "sign": 0,
      "dir": 0
    },
    {
      "kind": 2,
      "link": 2,
      "pos": 20,
      "state": 0,
      "sign": 0,
      "dir": 0
    },
    {
      "kind": 3,
      "link": 3,
      "pos": 35,
      "state": 1,
      "sign": 0,
      "dir": 0
    },
    {
      "kind": 7,
      "link": 4,
      "pos": 33,
      "state": 2,
      "sign": 0,
      "dir": 0
    },
    {
      "kind": 0,
      "link": 5,
      "pos": 55,
      "state": 0,
      "sign": 2,
      "dir": 0
    },
    {
      "kind": 4,
      "link": 6,
      "pos": 50,
      "state": 0,
      "sign": 0,
      "dir": 0
    },
    {
      "kind": 8,
      "link": 7,
      "pos": 73,
      "state": 0,
      "sign": 0,
      "dir": 0
    },
    {
      "kind": 0,
      "link": 2,
      "pos": 62,
      "state": 0,
      "sign": 3,
      "dir": 0
    }
  ],
  "rings": [
    {
      "id": 1,
      "arms": {
        "0": {
          "open": true,
          "dest": 0
        },
        "1": {
          "open": true,
          "dest": 2
        },
        "2": {
          "open": true,
          "dest": 3
        }
      }
    }
  ],
  "signs": [
    {
      "name": "Salida de Tulipán",
      "via": "W-34",
      "rows": [
        [
          "Villa Oeste",
          780,
          0
        ],
        [
          "Puente",
          720,
          2
        ],
        [
          "Mirador",
          990,
          2
        ]
      ],
      "id": 1
    },
    {
      "name": "Acceso al puerto",
      "via": "W-08",
      "rows": [
        [
          "Puerto",
          390,
          0
        ],
        [
          "Tulipán",
          720,
          1
        ]
      ],
      "id": 2
    },
    {
      "name": "Rotonda Sur",
      "via": "W-21",
      "rows": [
        [
          "Mirador",
          570,
          0
        ],
        [
          "Villa Oeste",
          360,
          1
        ]
      ],
      "id": 3
    }
  ],
  "issues": [
    {
      "name": "Hundimiento de la calzada",
      "link": 7,
      "asset": -1,
      "cut": true,
      "state": 1,
      "priority": 0,
      "info": "Falta firme en el acceso al puerto. Paso interrumpido."
    },
    {
      "name": "Señal desaparecida",
      "link": 4,
      "asset": 4,
      "state": 0,
      "priority": 1,
      "info": "No se localiza el panel direccional en la inspección."
    },
    {
      "name": "Barrera deformada",
      "link": 3,
      "asset": 3,
      "state": 0,
      "priority": 1,
      "info": "Revisar el quitamiedos de la curva."
    }
  ],
  "works": [
    {
      "name": "Renovación del firme",
      "link": 1,
      "issue": -1,
      "state": 0,
      "closes": true,
      "start": "2026-12-18",
      "end": "2026-12-20",
      "reason": "Sustituir el pavimento junto a la rotonda."
    }
  ],
  "log": [
    {
      "rev": 17,
      "who": "Inspección · demo",
      "time": "10:46",
      "what": "Corte físico detectado",
      "where": "Faro – Puerto",
      "why": "Hundimiento de la calzada",
      "before": "Transitable",
      "after": "Corte físico",
      "link": 7
    },
    {
      "rev": 16,
      "who": "Administración · demo",
      "time": "09:15",
      "what": "Cierre administrativo",
      "where": "Mirador – Faro",
      "why": "Control de acceso",
      "before": "Abierto",
      "after": "Cerrado",
      "link": 6
    }
  ],
  "types": [
    "Pórtico",
    "Señal de límite",
    "Ceda el paso",
    "Quitamiedos",
    "Iluminación",
    "Paso de peatones",
    "Semáforo",
    "Señal de dirección",
    "Puente",
    "Túnel",
    "Firme",
    "Baliza"
  ],
  "cls": [
    "Autopista",
    "Nacional",
    "Comarcal",
    "Rural",
    "Urbana"
  ],
  "owners": [
    "Gobierno de Teras",
    "Municipio",
    "Concesión privada"
  ],
  "health": [
    "Operativo",
    "Dañado",
    "Ausente",
    "Retirado"
  ],
  "issueState": [
    "Pendiente",
    "En revisión",
    "Resuelta"
  ],
  "workState": [
    "Programada",
    "En curso",
    "En pausa",
    "Finalizada",
    "Cancelada"
  ],
  "priorities": [
    "Urgente",
    "Alta",
    "Normal"
  ],
  "from": 0,
  "to": 2
};

const CATEGORIES = ["autopista", "nacional", "comarcal", "rural", "urbana"] as const
const OWNERS = ["teras", "municipio", "concesion"] as const
const SIGN_DIRECTIONS: readonly SignDirection[] = ["straight", "left", "right", "exit"]
const ISSUE_PRIORITY: readonly IssuePriority[] = ["urgent", "high", "normal"]
const ISSUE_STATE: readonly IssueState[] = ["pending", "review", "resolved"]
const WORK_STATE: readonly WorkState[] = ["scheduled", "active", "paused", "finished", "cancelled"]

/** Samples of an SVG path (absolute M, L, C, S, Q, Z), so the mock-up's curves survive the conversion. */
function samplePath(d: string): Point[] {
  const t = d.match(/[A-Za-z]|-?\d+(?:\.\d+)?/g) ?? []
  const pts: Point[] = []
  let cur: Point = { x: 0, z: 0 }
  let ctrl: Point | null = null
  let cmd = ""
  let i = 0
  const num = () => Number(t[i++])
  const at = (x: number, z: number): Point => ({ x, z })
  const cubic = (p0: Point, c1: Point, c2: Point, p3: Point) => {
    for (let k = 1; k <= 12; k++) {
      const u = k / 12
      const w = 1 - u
      pts.push(at(
        w * w * w * p0.x + 3 * w * w * u * c1.x + 3 * w * u * u * c2.x + u * u * u * p3.x,
        w * w * w * p0.z + 3 * w * w * u * c1.z + 3 * w * u * u * c2.z + u * u * u * p3.z,
      ))
    }
  }
  const quad = (p0: Point, c: Point, p2: Point) => {
    for (let k = 1; k <= 8; k++) {
      const u = k / 8
      const w = 1 - u
      pts.push(at(w * w * p0.x + 2 * w * u * c.x + u * u * p2.x, w * w * p0.z + 2 * w * u * c.z + u * u * p2.z))
    }
  }
  while (i < t.length) {
    if (/[A-Za-z]/.test(t[i])) cmd = t[i++]
    switch (cmd) {
      case "M":
        cur = at(num(), num())
        pts.push(cur)
        cmd = "L"
        ctrl = null
        break
      case "L":
        cur = at(num(), num())
        pts.push(cur)
        ctrl = null
        break
      case "C": {
        const c1 = at(num(), num())
        const c2 = at(num(), num())
        const p = at(num(), num())
        cubic(cur, c1, c2, p)
        cur = p
        ctrl = c2
        break
      }
      case "S": {
        const c1 = ctrl ? at(2 * cur.x - ctrl.x, 2 * cur.z - ctrl.z) : cur
        const c2 = at(num(), num())
        const p = at(num(), num())
        cubic(cur, c1, c2, p)
        cur = p
        ctrl = c2
        break
      }
      case "Q": {
        const c = at(num(), num())
        const p = at(num(), num())
        quad(cur, c, p)
        cur = p
        ctrl = null
        break
      }
      default:
        if (!/[A-Za-z]/.test(t[i])) i++
    }
  }
  return pts
}

// The registers number their records from one, each on its own.
const issueId = (k: number) => String(k + 12)
const workId = (k: number) => String(k + 6)
const assetId = (k: number) => String(k + 21)

function toNetwork(raw: Raw): Network {
  const roads: Road[] = raw.routes.map((r, k) => ({
    id: `r${k}`,
    code: r.code,
    name: r.name,
    category: CATEGORIES[r.cat] ?? "urbana",
    owner: OWNERS[r.owner] ?? "teras",
    requestedSpeed: r.speed,
  }))
  const roadOf = (code: string) => roads.find((r) => r.code === code)?.id ?? roads[0].id

  const nodes: Node[] = raw.nodes.map((n, k) => ({
    id: `n${k}`,
    name: n.name,
    code: n.code,
    roadId: roadOf(n.code),
    at: { x: n.x, z: n.y },
    advertised: n.visible,
    roundabout: false,
  }))

  const segments: Segment[] = raw.roads.map((r, k) => {
    const samples = samplePath(r.d)
    return { id: `s${k}`, roadId: roads[r.via]?.id ?? roads[0].id, from: `n${r.a}`, to: `n${r.b}`, length: r.len, samples }
  })

  // A roundabout is the node every arm of the ring meets. Its arms are the segments that reach each announced node.
  const rings: Roundabout[] = raw.rings.map((ring) => {
    const dests = Object.values(ring.arms).map((a) => a.dest)
    const hub = raw.nodes.findIndex((_, n) => dests.every((dest) => raw.roads.some((r) => (r.a === n && r.b === dest) || (r.b === n && r.a === dest))))
    if (hub >= 0) nodes[hub].roundabout = true
    return {
      id: `rd${ring.id}`,
      nodeId: `n${hub}`,
      arms: Object.entries(ring.arms).map(([, arm]) => {
        const seg = raw.roads.findIndex((r) => (r.a === hub && r.b === arm.dest) || (r.b === hub && r.a === arm.dest))
        return { segmentId: seg >= 0 ? `s${seg}` : "", open: arm.open, announcedNodeId: `n${arm.dest}` }
      }),
    }
  })

  const issues: Issue[] = raw.issues.map((s, k) => ({
    id: issueId(k),
    title: s.name,
    priority: ISSUE_PRIORITY[s.priority] ?? "normal",
    segmentId: `s${s.link}`,
    assetId: s.asset >= 0 ? assetId(s.asset) : null,
    state: ISSUE_STATE[s.state] ?? "pending",
    cutConfirmed: s.cut === true,
    detail: s.info,
  }))

  const works: Work[] = raw.works.map((w, k) => ({
    id: workId(k),
    title: w.name,
    segmentId: `s${w.link}`,
    issueId: w.issue >= 0 ? issueId(w.issue) : null,
    closes: w.closes,
    state: WORK_STATE[w.state] ?? "scheduled",
    startDate: w.start,
    endDate: w.end,
    reason: w.reason,
  }))

  // Every closed road is one cause; a physical cut is its own cause, linked to the issue that confirmed it.
  const causes: Cause[] = []
  raw.roads.forEach((r, k) => {
    const issue = raw.issues.findIndex((s) => s.cut && s.link === k)
    if (r.closed) {
      causes.push({
        id: `mc-${k}`,
        kind: r.manual ? "manual" : "legacy",
        segmentId: `s${k}`,
        direction: "both",
        reason: r.manual ? "Cierre administrativo" : "Cierre heredado, sin procedencia",
        by: r.manual ? "Administración · demo" : "Sin procedencia",
        sourceId: null,
      })
    }
    if (r.broken) {
      causes.push({
        id: `cc-${k}`,
        kind: "cut",
        segmentId: `s${k}`,
        direction: "both",
        reason: issue >= 0 ? raw.issues[issue].info : "Corte físico",
        by: "Inspección · demo",
        sourceId: issue >= 0 ? issueId(issue) : null,
      })
    }
  })

  const assets: Asset[] = raw.assets.map((a, k) => ({
    id: assetId(k),
    kind: ASSET_KINDS[a.kind] ?? "pavement",
    segmentId: `s${a.link}`,
    at: a.pos,
    facing: a.dir === 0 ? "ab" : "ba",
    state: ASSET_STATES[a.state] ?? "operational",
    signId: a.sign > 0 ? String(a.sign) : null,
  }))

  const signs: Sign[] = raw.signs.map((s) => ({
    id: String(s.id),
    name: s.name,
    roadCode: s.via,
    rows: s.rows.map(([destination, distance, dir]) => ({ destination, distance, direction: SIGN_DIRECTIONS[dir] ?? "straight" })),
  }))

  const audit: AuditEntry[] = raw.log.map((l) => ({
    version: l.rev,
    at: `2026-12-17T${l.time}:00`,
    actor: l.who,
    action: raw.roads[l.link].broken ? "issue.cut" : "cause.add.manual",
    targetId: raw.roads[l.link].broken ? issueId(raw.issues.findIndex((s) => s.link === l.link)) : `s${l.link}`,
    reason: l.why,
    changes: [{ field: "state", before: l.before, after: l.after }],
  }))

  return {
    version: raw.rev,
    roads,
    nodes,
    segments,
    causes,
    assets,
    signs,
    roundabouts: rings,
    issues,
    works,
    audit,
  }
}

export interface GbDemo {
  /** Always true: the sample network is synthetic and must never be shown as the real road network. */
  demo: true
  label: string
  scenario: { from: string; to: string }
  network: Network
}

/** The 84 prototype's starting network, converted to the domain. Samples only. */
export const GB_DEMO: GbDemo = {
  demo: true,
  label: "Datos sintéticos de la maqueta 84",
  scenario: { from: `n${RAW.from}`, to: `n${RAW.to}` },
  network: toNetwork(RAW),
}
