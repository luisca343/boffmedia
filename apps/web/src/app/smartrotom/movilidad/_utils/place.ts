export const SHOPS = ["dealer", "used", "rent"] as const
export type Shop = (typeof SHOPS)[number]

export const SECTIONS = ["go", "vehicles", "get"] as const
export type Section = (typeof SECTIONS)[number]

/** Where the player is inside Movilidad. The URL holds it, so «back» and a link from another app both work. */
export type Place = { section: "go"; job?: boolean } | { section: "vehicles"; records: boolean } | { section: "get"; shop: Shop }

export const MOVILIDAD_PATH = "/smartrotom/movilidad"

const SHOP_NAME: Record<Shop, string> = { dealer: "concesionario", used: "segunda-mano", rent: "alquiler" }

/** An address nobody knows opens the front page, never an error. */
export function readPlace(params: { get: (name: string) => string | null }): Place {
  const view = params.get("ver")
  switch (params.get("seccion")) {
    case "vehiculos":
      return { section: "vehicles", records: view === "recibos" }
    case "conseguir":
      return { section: "get", shop: SHOPS.find((shop) => SHOP_NAME[shop] === view) ?? "dealer" }
    default:
      return view === "encargo" ? { section: "go", job: true } : { section: "go" }
  }
}

export function placeHref(place: Place): string {
  if (place.section === "go") return place.job ? `${MOVILIDAD_PATH}?ver=encargo` : MOVILIDAD_PATH
  if (place.section === "vehicles") return `${MOVILIDAD_PATH}?seccion=vehiculos${place.records ? "&ver=recibos" : ""}`
  return `${MOVILIDAD_PATH}?seccion=conseguir&ver=${SHOP_NAME[place.shop]}`
}

/** What the top bar opens: each section on its first page. */
export function startOf(section: Section): Place {
  return section === "go" ? { section } : section === "vehicles" ? { section, records: false } : { section, shop: "dealer" }
}
