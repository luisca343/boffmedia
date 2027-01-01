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
export const T = {
  es: {
    titulo: (n: string) => `el título «${n}»`,
    nuevoTitulo: (n: string) => `Nuevo título: «${n}»`,
    conseguido: (n: string) => `Has conseguido ${n}`,
    recibido: (n: string) => `Has recibido ${n}`,
    varios: (n: number) => `Has recibido ${n} premios`,
    unObjeto: "Tienes un objeto por recoger",
    lote: "Tienes objetos por recoger",
    objetos: (n: number) => `Tienes ${n} objetos por recoger`,
    mision: "Misión completada",
    tenias: (n: string) => `Ya tenías ${n}.`,
    mas: (n: number) => `${n} más`,
    contigo: (n: string) => `Ya es tuyo: ${n}.`,
    contigos: (n: string) => `Ya son tuyos: ${n}.`,
    app: "Ya está en tu escritorio.",
    apps: "Ya están en tu escritorio.",
    saldo: "Ya está en tu cuenta.",
    lucir: "Ya es tuyo.",
    caja: (n: number) => (n === 1 ? "Un objeto te espera en la Caja." : `${n} objetos te esperan en la Caja.`),
    espera: (n: string) => `${n}. Te espera en la Caja.`,
    esperan: (n: string) => `${n}. Te esperan en la Caja.`,
    sitio: (n: string) => `Falta sitio en el escritorio para ${n}.`,
    dentro: (n: string) => `${n} ya está en tu escritorio.`,
    dentros: (n: string) => `${n} ya están en tu escritorio.`,
    lleno: "No queda sitio en el escritorio. Te espera en Ajustes.",
    llenos: "No queda sitio en el escritorio. Te esperan en Ajustes.",
    irCaja: "Ir a la Caja",
    hacerSitio: "Hacer sitio",
  },
  en: {
    titulo: (n: string) => `the title “${n}”`,
    nuevoTitulo: (n: string) => `New title: “${n}”`,
    conseguido: (n: string) => `You got ${n}`,
    recibido: (n: string) => `You received ${n}`,
    varios: (n: number) => `You received ${n} rewards`,
    unObjeto: "You have an item to collect",
    lote: "You have items to collect",
    objetos: (n: number) => `You have ${n} items to collect`,
    mision: "Mission complete",
    tenias: (n: string) => `You already had ${n}.`,
    mas: (n: number) => `${n} more`,
    contigo: (n: string) => `Now yours: ${n}.`,
    contigos: (n: string) => `Now yours: ${n}.`,
    app: "It is on your home screen.",
    apps: "They are on your home screen.",
    saldo: "It is in your account.",
    lucir: "It is now yours.",
    caja: (n: number) => (n === 1 ? "One item is waiting in the Box." : `${n} items are waiting in the Box.`),
    espera: (n: string) => `${n}. Waiting for you in the Box.`,
    esperan: (n: string) => `${n}. Waiting for you in the Box.`,
    sitio: (n: string) => `There’s no room on your home screen for ${n}.`,
    dentro: (n: string) => `${n} is on your home screen.`,
    dentros: (n: string) => `${n} are on your home screen.`,
    lleno: "Your home screen is full. It is waiting in Settings.",
    llenos: "Your home screen is full. They are waiting in Settings.",
    irCaja: "Go to the Box",
    hacerSitio: "Make room",
  },
}
const nombre = (l: Line, t: typeof T.es) =>
  l.tipo === "titulo"
    ? t.titulo(l.nombre)
    : l.tipo === "saldo"
      ? l.nombre
      : l.tipo === "objeto"
        ? l.nombre + ((l.cantidad ?? 1) > 1 ? `${nb}×${nb}${l.cantidad}` : "")
        : l.nombre
function lista(ls: Line[], t: typeof T.es, idioma: string) {
  const n = ls.map((l) => nombre(l, t))
  return new Intl.ListFormat(idioma).format(n.length > 3 ? [...n.slice(0, 2), t.mas(n.length - 2)] : n)
}

/** Aviso breve y campana. Solo con entrega confirmada; null si no hay nada que avisar. */
function aviso(entrega: { estado: string; lineas: Line[] }, idioma: "es" | "en") {
  if (entrega?.estado !== "confirmada") return null
  const t = T[idioma],
    todas = entrega.lineas.filter((l) => l.estado !== "revision")
  if (!todas.length) return null
  const nuevas = todas.filter((l) => !ya(l))
  if (!nuevas.length) return { breve: false, titulo: t.mision, cuerpo: t.tenias(lista(todas, t, idioma)), boton: null }
  const obj = nuevas.filter((l) => l.tipo === "objeto"),
    fuera = nuevas.filter((l) => l.estado === "sin_sitio"),
    puestas = nuevas.filter((l) => !accion(l))
  const boton = obj.length ? t.irCaja : fuera.length ? t.hacerSitio : null
  const sitio = fuera.length ? t.sitio(lista(fuera, t, idioma)) : ""
  let titulo, cuerpo
  if (obj.length === nuevas.length) {
    titulo = obj.length > 1 ? t.objetos(obj.length) : (obj[0].cantidad ?? 1) > 1 ? t.lote : t.unObjeto
    cuerpo = (obj.length === 1 && obj[0].cantidad === 1 ? t.espera : t.esperan)(lista(obj, t, idioma))
  } else if (nuevas.every((l) => l.tipo === "app")) {
    titulo = t.conseguido(lista(nuevas, t, idioma))
    cuerpo = !fuera.length
      ? nuevas.length === 1
        ? t.app
        : t.apps
      : puestas.length
        ? (puestas.length === 1 ? t.dentro : t.dentros)(lista(puestas, t, idioma)) + " " + sitio
        : nuevas.length === 1
          ? t.lleno
          : t.llenos
  } else if (nuevas.length === 1) {
    const l = nuevas[0]
    titulo = l.tipo === "titulo" ? t.nuevoTitulo(l.nombre) : t.recibido(nombre(l, t))
    cuerpo = l.tipo === "titulo" ? t.lucir : t.saldo
  } else {
    titulo = t.varios(nuevas.length)
    cuerpo = [
      puestas.length && (puestas.length === 1 ? t.contigo : t.contigos)(lista(puestas, t, idioma)),
      obj.length && t.caja(obj.length),
      sitio,
    ]
      .filter(Boolean)
      .join(" ")
  }
  return { breve: true, titulo, cuerpo, boton }
}

export function mixedNotice(apps: App[], extras: Extra[], locale: string, hide: boolean) {
  const language = locale.startsWith("en") ? "en" : "es"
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
          e.nombre +
            (e.estado === "recogido"
              ? language === "es"
                ? " · Recogido."
                : " · Collected."
              : language === "es"
                ? " · Se está entregando."
                : " · Delivering."),
        )
    }
  }
  const msg = aviso({ estado: "confirmada", lineas }, language)
  const t = T[language]
  return {
    title: msg?.titulo ?? t.mision,
    body: [msg?.cuerpo, ...past].filter(Boolean).join(" "),
    box: msg?.boton === t.irCaja,
    apps: msg?.boton === t.hacerSitio,
    action: msg?.boton,
  }
}
