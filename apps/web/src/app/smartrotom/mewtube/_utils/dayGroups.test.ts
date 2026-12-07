import { describe, expect, it } from "vitest"
import { groupByDay } from "./dayGroups"

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime()

describe("groupByDay", () => {
  const now = at(2026, 12, 7, 18)

  it("names today and yesterday and dates the rest, keeping the order", () => {
    const items = [
      { id: "a", t: at(2026, 12, 7, 9) },
      { id: "b", t: at(2026, 12, 7, 1) },
      { id: "c", t: at(2026, 12, 6, 23) },
      { id: "d", t: at(2026, 12, 1) },
    ]
    const groups = groupByDay(items, (i) => i.t, now)
    expect(groups.map((g) => g.key)).toEqual(["today", "yesterday", "2026-12-01"])
    expect(groups[0].items.map((i) => i.id)).toEqual(["a", "b"])
  })

  it("puts an entry without a time with the day before it", () => {
    const groups = groupByDay([{ t: at(2026, 12, 6) }, { t: 0 }], (i) => i.t, now)
    expect(groups).toHaveLength(1)
    expect(groups[0].items).toHaveLength(2)
  })
})
