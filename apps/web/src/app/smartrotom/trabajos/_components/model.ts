export type Section = "parcel" | "freight" | "bus" | "private" | "rent"
export const read = { parcel: "view", freight: "freight:view", bus: "bus:list:0", private: "private:list:0", rent: "rent:view" }
type Ticket = {
  id: string; step: string; parcel: string; origin: string; destination: string; ready: boolean
  minutes: number; metres: number; gross: number; last: string; pending: boolean; receipt?: number
}
type Price = { model: string; fee: number; deposit: number; extension: number; maximum: number; fuel: number }
export type Frame = {
  message?: string; job?: Ticket; history?: Ticket[]; origin?: number[] | string; destination?: number[]; route?: string
  lines?: string[]; actions?: Record<string, string>; id?: string; version?: number
  model?: string; target?: string; coords?: number[]; state?: string; lots?: string[]; details?: string[]
  gross?: number; minutes?: number; metres?: number; slots?: number
  offer?: { id: string; price: Price; bay: string; capacity: Record<string,string>; expires: number }
  contract?: { id: string; price: Price; location: string; state: string; until: number; arrival: number; extending: boolean; claimUntil: number }
  balance?: number; stations?: {id: string; model: string; coords: number[]}[]; now?: number
}
export type Action = { cmd: string; label: string; literal?: boolean; amount?: number }
export function options(section: Section, f: Frame, landPilot = false): Action[] {
  const out: Action[] = []
  const add = (cmd: string, label: string, amount?: number) => out.push({ cmd, label, amount })
  if (section === "private" || section === "bus") {
    for (const [key,label] of Object.entries(f.actions ?? {})) {
      out.push({ cmd: section + ":" + (key === "new" ? "form" : key), label, literal: true })
    }
  } else if (section === "parcel") {
    const j = f.job
    if (j && !j.pending) {
      const act = (key: string) => add(key + ":" + j.id, key)
      switch (j.step) {
        case "OFFER": act("accept"); break
        case "PICKUP": if (j.ready) act("load"); act("cancel"); break
        case "TRANSIT":
          if (f.route === "VALID") act("unload")
          if (f.route === "DETOUR") act("detour")
          act("return"); break
        case "RETURNING": act("unload"); break
        case "DELIVERED": case "DEPOSITED": act("park")
      }
    }
    add("history","history")
  } else if (section === "freight") {
    const act = (key: string) => add(["freight",key,f.id,f.version].join(":"),key)
    if (!f.id || !["OFFER","READY","WAIT","TRANSIT"].includes(f.state ?? "")) {
      for (const key of ["transporygoncargo","wailordviveres","elgyemcaja","elgyemplataforma","elgyemfrigo"]) add("freight:offer:"+key,key)
    } else if (f.version != null) {
      switch (f.state) {
        case "OFFER": act("accept"); break
        case "READY": act("load"); act("cancel"); break
        case "WAIT": act("cancel"); break
        case "TRANSIT": act("deliver"); act("swap"); act("return")
      }
    }
  } else {
    const {contract:c,offer:o} = f
    if (!c || ["DONE","FAILED"].includes(c.state)) {
      add("rent:quote:vespiquen","vespiquen")
      if (!landPilot) add("rent:quote:wailord","wailord")
      if (o && f.balance != null && f.now != null && f.now < o.expires) add("rent:sign:"+o.id,"sign",o.price.fee+o.price.deposit)
    } else if (["ACTIVE","RETURN","RESCUE"].includes(c.state)) {
      add("rent:return:"+c.id,"giveBack")
      if (c.arrival > 0) add("rent:overflow:"+c.id,"overflow")
      if (c.state === "ACTIVE" && !c.extending && c.arrival === 0 && f.now != null && c.until-f.now <= 300)
        add("rent:extend:"+c.id+":"+c.until,"extend",c.price.extension)
    } else if (c.state === "CLAIM") add("rent:claim:"+c.id,"claim")
    else if (c.state === "COLLECTING") add("rent:finish:"+c.id,"finish")
    if (!landPilot || c?.price.model === "wailord") add("rent:land","land")
  }
  return out
}
