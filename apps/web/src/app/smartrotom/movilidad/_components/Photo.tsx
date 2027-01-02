import Image from "next/image"
import { Vehicle } from "@/components/smartrotom/vial"
import { findModel } from "@/components/smartrotom/vial/models"

/** The thumbnail of a model the dealer sells in one of its finishes. */
export function FinishPhoto({ id, finish, label = "" }: { id: string; finish: string; label?: string }) {
  const name = id + (finish === "stock" ? "" : finish)
  return /^[a-z0-9_]+$/.test(name) ? <Image unoptimized src={`/smartrotom/garaje/${name}.png`} width={512} height={512} alt={label} /> : null
}

/** The box a side picture is drawn in, and the share of its real size it keeps while it fits. */
export type SideBox = { width: number; height: number; scale: number }

/** A model seen from the side, so a scooter stays small beside a van; the long ones shrink to the box. */
export function SidePhoto({ model, box }: { model: string; box: SideBox }) {
  return <Vehicle model={model} view="side" scale={(width, height) => Math.min(box.scale, box.width / width, box.height / height)} />
}

/**
 * The large picture of a card: of the model, or of one of the finishes the dealer sells. The Luxon is the only one with
 * a large picture of every painted finish, and its picture as a model is blue: as the standard finish it shows its own.
 */
export function CardPhoto({ model, name, finish }: { model: string; name: string; finish?: string }) {
  const painted = finish !== undefined && (finish !== "stock" || model === "luxon")
  if (!painted && findModel(model)) return <Vehicle model={model} alt={name} />
  if (model === "luxon" && finish && /^_[a-z]+$/.test(finish)) return <Image src={`/smartrotom/garaje/luxon${finish}-tres.png`} width={1500} height={1000} alt={name} />
  return <FinishPhoto id={model} finish={finish ?? "stock"} label={name} />
}
