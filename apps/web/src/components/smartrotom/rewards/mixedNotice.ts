// NPC-008. The notification and the inbox use the same confirmed display fields.
export type Extra =
  | { tipo: "titulo"; nombre: string; previo: boolean }
  | { tipo: "dinero"; cantidad: number }
  | { tipo: "objeto"; nombre: string; cantidad: number; estado: "pendiente" | "entregando" | "recogido" }
  | { tipo: "revision" }
type App = { name: string; estado: string }
type Line = { tipo: string; nombre: string; estado: string; cantidad?: number }
const nb = "\u00a0"
const ya = (l: Line) => l.estado === "ya_tenido"
const accion = (l: Line) => l.estado === "por_recoger" || l.estado === "sin_sitio"
export function allPrevious(apps: App[], extras: Extra[]) {
  return (
    !!(apps.length || extras.length) &&
    apps.every((a) => a.estado === "ya_tenido") &&
    extras.every((e) => e.tipo === "revision" || (e.tipo === "titulo" && e.previo))
  )
}
/** Translator of `smartrotom.rewards.parcel`. */
export type ParcelText = (key: string, values?: Record<string, string | number>) => string
const nombre = (l: Line, t: ParcelText) =>
  l.tipo === "titulo"
    ? t("titleNamed", { n: l.nombre })
    : l.tipo === "saldo"
      ? l.nombre
      : l.tipo === "objeto"
        ? l.nombre + ((l.cantidad ?? 1) > 1 ? `${nb}×${nb}${l.cantidad}` : "")
        : l.nombre
function lista(ls: Line[], t: ParcelText, idioma: string) {
  const n = ls.map((l) => nombre(l, t))
  return new Intl.ListFormat(idioma).format(n.length > 3 ? [...n.slice(0, 2), t("more", { n: n.length - 2 })] : n)
}

/** Aviso breve y campana. Solo con entrega confirmada; null si no hay nada que avisar. */
function aviso(entrega: { estado: string; lineas: Line[] }, idioma: string, t: ParcelText) {
  if (entrega?.estado !== "confirmada") return null
  const todas = entrega.lineas.filter((l) => l.estado !== "revision")
  if (!todas.length) return null
  const nuevas = todas.filter((l) => !ya(l))
  if (!nuevas.length) return { breve: false, titulo: t("mission"), cuerpo: t("had", { n: lista(todas, t, idioma) }), boton: null }
  const obj = nuevas.filter((l) => l.tipo === "objeto"),
    fuera = nuevas.filter((l) => l.estado === "sin_sitio"),
    puestas = nuevas.filter((l) => !accion(l))
  const boton = obj.length ? t("goBox") : fuera.length ? t("makeRoom") : null
  const sitio = fuera.length ? t("noRoom", { n: lista(fuera, t, idioma) }) : ""
  let titulo, cuerpo
  if (obj.length === nuevas.length) {
    titulo = obj.length > 1 ? t("items", { n: obj.length }) : (obj[0].cantidad ?? 1) > 1 ? t("stack") : t("oneItem")
    cuerpo = t(obj.length === 1 && obj[0].cantidad === 1 ? "waits" : "waitMany", { n: lista(obj, t, idioma) })
  } else if (nuevas.every((l) => l.tipo === "app")) {
    titulo = t("got", { n: lista(nuevas, t, idioma) })
    cuerpo = !fuera.length
      ? nuevas.length === 1
        ? t("appOn")
        : t("appsOn")
      : puestas.length
        ? t(puestas.length === 1 ? "inside" : "insideMany", { n: lista(puestas, t, idioma) }) + " " + sitio
        : nuevas.length === 1
          ? t("fullOne")
          : t("fullMany")
  } else if (nuevas.length === 1) {
    const l = nuevas[0]
    titulo = l.tipo === "titulo" ? t("newTitle", { n: l.nombre }) : t("received", { n: nombre(l, t) })
    cuerpo = l.tipo === "titulo" ? t("wear") : t("balance")
  } else {
    titulo = t("several", { n: nuevas.length })
    cuerpo = [
      puestas.length && t(puestas.length === 1 ? "yours" : "yoursMany", { n: lista(puestas, t, idioma) }),
      obj.length && t("inBox", { n: obj.length }),
      sitio,
    ]
      .filter(Boolean)
      .join(" ")
  }
  return { breve: true, titulo, cuerpo, boton }
}

export function mixedNotice(apps: App[], extras: Extra[], locale: string, hide: boolean, t: ParcelText) {
  const lineas: Line[] = apps.map((a) => ({ tipo: "app", nombre: a.name, estado: a.estado }))
  const past: string[] = []
  for (const e of extras) {
    if (e.tipo === "titulo")
      lineas.push({ tipo: "titulo", nombre: e.nombre, estado: e.previo ? "ya_tenido" : "concedido" })
    if (e.tipo === "dinero") {
      const amount = hide ? "•••••" : String(e.cantidad).replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f")
      lineas.push({ tipo: "saldo", nombre: amount + nb + "₽", estado: "ingresado" })
    }
    if (e.tipo === "objeto") {
      if (e.estado === "pendiente")
        lineas.push({ tipo: "objeto", nombre: e.nombre, estado: "por_recoger", cantidad: e.cantidad })
      else
        past.push(
          t(e.estado === "recogido" ? "collected" : "delivering", { n: e.nombre }),
        )
    }
  }
  const msg = aviso({ estado: "confirmada", lineas }, locale, t)
  return {
    title: msg?.titulo ?? t("mission"),
    body: [msg?.cuerpo, ...past].filter(Boolean).join(" "),
    box: msg?.boton === t("goBox"),
    apps: msg?.boton === t("makeRoom"),
    action: msg?.boton,
  }
}
