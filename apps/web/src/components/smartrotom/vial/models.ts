import type { StaticImageData } from "next/image"
import arcanineHero from "./_art/arcanine-hero.png"
import arcanineSide from "./_art/arcanine-side.png"
import orbeetleHero from "./_art/orbeetle-hero.png"
import orbeetleSide from "./_art/orbeetle-side.png"
import skarmlineHero from "./_art/skarmline-hero.png"
import skarmlineSide from "./_art/skarmline-side.png"
import metagrossHero from "./_art/metagross-hero.png"
import metagrossSide from "./_art/metagross-side.png"
import xiaomienshaoHero from "./_art/xiaomienshao-hero.png"
import xiaomienshaoSide from "./_art/xiaomienshao-side.png"
import celereonHero from "./_art/celereon-hero.webp"
import celereonSide from "./_art/celereon-side.webp"
import dailixHero from "./_art/dailix-hero.webp"
import dailixSide from "./_art/dailix-side.webp"
import elgyemHero from "./_art/elgyem-hero.webp"
import elgyemSide from "./_art/elgyem-side.webp"
import luxonHero from "./_art/luxon-hero.webp"
import luxonSide from "./_art/luxon-side.webp"
import meowtaHero from "./_art/meowta-hero.webp"
import meowtaSide from "./_art/meowta-side.webp"
import mudstangHero from "./_art/mudstang-hero.webp"
import mudstangSide from "./_art/mudstang-side.webp"
import ponchuHero from "./_art/ponchu-hero.webp"
import ponchuSide from "./_art/ponchu-side.webp"
import tauranHero from "./_art/tauran-hero.webp"
import tauranSide from "./_art/tauran-side.webp"
import transporygonHero from "./_art/transporygon-hero.webp"
import transporygonSide from "./_art/transporygon-side.webp"
import trueonHero from "./_art/trueon-hero.webp"
import trueonSide from "./_art/trueon-side.webp"
import vespiquenHero from "./_art/vespiquen-hero.webp"
import vespiquenSide from "./_art/vespiquen-side.webp"
import wailordHero from "./_art/wailord-hero.webp"
import wailordSide from "./_art/wailord-side.webp"

export type VehicleView = "hero" | "side"
/**
 * One model of Teras Vehicle Pack. The pictures are renders of the pack's own meshes in a reference finish: the game
 * sends no paint data, so they are never presented as the player's colour. Every `side` picture is drawn at the same
 * scale (90 px per metre), which is what lets the catalogue put them on one floor.
 */
export type VehicleModel = { id: string; full: string; make: string; name: string; short: string; hero: StaticImageData; side: StaticImageData }

const MODELS: readonly VehicleModel[] = [
  { id: "arcanine", full: "Yamaskha Arcanine RK9", make: "Yamaskha", name: "Arcanine RK9", short: "Arcanine", hero: arcanineHero, side: arcanineSide },
  { id: "orbeetle", full: "Vulpswagen Orbeetle", make: "Vulpswagen", name: "Orbeetle", short: "Orbeetle", hero: orbeetleHero, side: orbeetleSide },
  { id: "skarmline", full: "Nidossan Skarmline RT-G R34", make: "Nidossan", name: "Skarmline RT-G R34", short: "Skarmline", hero: skarmlineHero, side: skarmlineSide },
  { id: "metagross", full: "BMew Metagross M8", make: "BMew", name: "Metagross M8", short: "Metagross", hero: metagrossHero, side: metagrossSide },
  { id: "xiaomienshao", full: "Xiaomienshao", make: "", name: "Xiaomienshao", short: "Xiaomienshao", hero: xiaomienshaoHero, side: xiaomienshaoSide },
  { id: "luxon", full: "Kyundai Luxon", make: "Kyundai", name: "Luxon", short: "Luxon", hero: luxonHero, side: luxonSide },
  { id: "tauran", full: "Vulpswagen Tauran", make: "Vulpswagen", name: "Tauran", short: "Tauran", hero: tauranHero, side: tauranSide },
  { id: "trueon", full: "Totoyota Spritzer Trueon", make: "Totoyota", name: "Spritzer Trueon", short: "Trueon", hero: trueonHero, side: trueonSide },
  { id: "celereon", full: "Kyundai Celereon", make: "Kyundai", name: "Celereon", short: "Celereon", hero: celereonHero, side: celereonSide },
  { id: "mudstang", full: "Shelbok Mudstang T.G. 500", make: "Shelbok", name: "Mudstang T.G. 500", short: "Mudstang", hero: mudstangHero, side: mudstangSide },
  { id: "meowta", full: "Mawzda Meowta XM-5", make: "Mawzda", name: "Meowta XM-5", short: "Meowta", hero: meowtaHero, side: meowtaSide },
  { id: "transporygon", full: "Vulpswagen Transporygon", make: "Vulpswagen", name: "Transporygon", short: "Transporygon", hero: transporygonHero, side: transporygonSide },
  { id: "ponchu", full: "Hinorashi Ponchu", make: "Hinorashi", name: "Ponchu", short: "Ponchu", hero: ponchuHero, side: ponchuSide },
  { id: "vespiquen", full: "Vespiquen 125", make: "", name: "Vespiquen 125", short: "Vespiquen 125", hero: vespiquenHero, side: vespiquenSide },
  { id: "elgyem", full: "Isuzubat Elgyem", make: "Isuzubat", name: "Elgyem", short: "Elgyem", hero: elgyemHero, side: elgyemSide },
  { id: "wailord", full: "Yamaskha Wailord", make: "Yamaskha", name: "Wailord", short: "Wailord", hero: wailordHero, side: wailordSide },
  { id: "dailix", full: "Ivecko Dailix 72", make: "Ivecko", name: "Dailix 72", short: "Dailix 72", hero: dailixHero, side: dailixSide },
]

/** By id or by the full name the server sends. Null for a model this build does not know: it gets the silhouette. */
export function findModel(idOrName: string): VehicleModel | null {
  const key = idOrName.trim().toLowerCase()
  return MODELS.find((m) => m.id === key || m.full.toLowerCase() === key) ?? null
}

/** How a model is written: make, name and the short form of narrow rows. An unknown model is only its own name. */
export function modelName(model: string): Pick<VehicleModel, "make" | "name" | "short"> {
  return findModel(model) ?? { make: "", name: model, short: model }
}
