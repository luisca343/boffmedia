import { describe, expect, it } from "vitest"
import type { WordlePokemon } from "../_hooks/useGetWordlePokemon"
import {
  dailyTarget,
  newDaily,
  newPractice,
  normalise,
  practiceTarget,
  restoreState,
  sortPool,
  submitGuess,
  suggest,
  typeStatuses,
  type SquirdleState,
} from "./game"

const mk = (label: string, type1: string, type2 = "", gen = 1): WordlePokemon => ({
  name: `${label.toLowerCase()}_base`,
  transName: label,
  gen,
  type1,
  type2,
  height: 1,
  weight: 1,
})

// The canvas's cast, enough of it to port the cases of test-games.js.
const POOL: WordlePokemon[] = [
  mk("Charizard", "fire", "flying"),
  mk("Salamence", "dragon", "flying", 3),
  mk("Excadrill", "ground", "steel", 5),
  mk("Garchomp", "dragon", "ground", 4),
  mk("Dragonite", "dragon", "flying"),
  mk("Hydreigon", "dark", "dragon", 5),
  mk("Tyranitar", "rock", "dark", 2),
  mk("Dragapult", "dragon", "ghost", 8),
  mk("Pikachu", "electric"),
  mk("Charmander", "fire"),
]
const sorted = sortPool(POOL)
const GARCHOMP = "garchomp_base"

/** The canvas starts mid-game: three guesses already in. */
const preset = (patch: Partial<SquirdleState> = {}): SquirdleState => ({
  target: GARCHOMP,
  guesses: ["charizard_base", "salamence_base", "excadrill_base"],
  fin: null,
  practice: false,
  ...patch,
})

describe("submitGuess: rejected input", () => {
  it("invalid: a name that is not in the list and has nothing to complete", () => {
    const r = submitGuess(preset(), "zzz", POOL)
    expect(r.outcome).toBe("invalid")
    expect(r.state.guesses).toHaveLength(3)
  })

  it("repeated: a name already tried", () => {
    const r = submitGuess(preset(), "charizard", POOL)
    expect(r.outcome).toBe("repeated")
    expect(r.state.guesses).toHaveLength(3)
  })

  it("repeated ignores accents and case", () => {
    expect(submitGuess(preset(), "CHARIZARD", POOL).outcome).toBe("repeated")
  })

  it("partial-fill: a half-typed name fills the field and guesses nothing", () => {
    const r = submitGuess(preset(), "drago", POOL)
    expect(r.outcome).toBe("partial-fill")
    expect(r.fill).toBe("Dragonite")
    expect(r.state.guesses).toHaveLength(3)
    expect(r.reto).toBeUndefined()
  })

  it("partial-fill takes the highlighted suggestion", () => {
    // "dra" lists Dragapult then Dragonite (alphabetical, both start with it).
    expect(submitGuess(preset(), "dra", POOL, 0).fill).toBe("Dragapult")
    const r = submitGuess(preset(), "dra", POOL, 1)
    expect(r.outcome).toBe("partial-fill")
    expect(r.fill).toBe("Dragonite")
  })

  it("a round that is over ignores the press", () => {
    const over = preset({ fin: "won" })
    const r = submitGuess(over, "Dragonite", POOL)
    expect(r.state).toBe(over)
  })
})

describe("submitGuess: playing on", () => {
  it("the first full name after the partial fill is guess four", () => {
    const filled = submitGuess(preset(), "drago", POOL).fill!
    const r = submitGuess(preset(), filled, POOL)
    expect(r.outcome).toBe("added")
    expect(r.state.guesses).toHaveLength(4)
    expect(r.state.fin).toBeNull()
  })

  it("six guesses are still playing", () => {
    let state = preset()
    for (const name of ["Dragonite", "Hydreigon", "Tyranitar"]) state = submitGuess(state, name, POOL).state
    expect(state.guesses).toHaveLength(6)
    expect(state.fin).toBeNull()
  })

  it("the seventh miss ends the day: lost, reveal, reto fallado, no mark", () => {
    let state = preset()
    for (const name of ["Dragonite", "Hydreigon", "Tyranitar"]) state = submitGuess(state, name, POOL).state
    const r = submitGuess(state, "Dragapult", POOL)
    expect(r.outcome).toBe("lost")
    expect(r.state.fin).toBe("lost")
    expect(r.state.guesses).toHaveLength(7)
    expect(r.reto).toBe("fallado")
    expect(r.mark).toBeUndefined()
  })
})

describe("daily win", () => {
  it("settles the reto and offers the attempt count as the mark", () => {
    const r = submitGuess(preset(), "Garchomp", POOL)
    expect(r.outcome).toBe("won")
    expect(r.state.fin).toBe("won")
    expect(r.reto).toBe("resuelto")
    expect(r.mark).toBe(4)
  })

  it("a win on the first guess is one attempt", () => {
    const r = submitGuess(newDaily(GARCHOMP), "garchomp", POOL)
    expect(r.mark).toBe(1)
  })
})

describe("practice", () => {
  it("a win in practice leaves the reto and the mark alone", () => {
    const r = submitGuess(newPractice(GARCHOMP), "Garchomp", POOL)
    expect(r.outcome).toBe("won")
    expect(r.state.fin).toBe("won")
    expect(r.reto).toBeUndefined()
    expect(r.mark).toBeUndefined()
  })

  it("a loss in practice leaves the reto alone too", () => {
    let state = newPractice(GARCHOMP)
    for (const name of ["Charizard", "Salamence", "Excadrill", "Dragonite", "Hydreigon", "Tyranitar"]) {
      state = submitGuess(state, name, POOL).state
    }
    const r = submitGuess(state, "Dragapult", POOL)
    expect(r.outcome).toBe("lost")
    expect(r.reto).toBeUndefined()
    expect(r.mark).toBeUndefined()
  })

  it("starts empty and tagged as practice", () => {
    const s = newPractice("pikachu_base")
    expect(s).toEqual({ target: "pikachu_base", guesses: [], fin: null, practice: true })
  })
})

describe("restoreState (a reload cannot restart the daily)", () => {
  const save = (guesses: string[]) => ({ v: 1 as const, day: "2026-12-10", guesses, fin: null })

  it("brings back today's attempts", () => {
    const s = restoreState(GARCHOMP, save(["charizard_base", "salamence_base"]), POOL)
    expect(s.guesses).toEqual(["charizard_base", "salamence_base"])
    expect(s.fin).toBeNull()
    expect(s.practice).toBe(false)
  })

  it("brings back a won day as won, and drops anything after the win", () => {
    const s = restoreState(GARCHOMP, save(["charizard_base", "garchomp_base", "pikachu_base"]), POOL)
    expect(s.guesses).toEqual(["charizard_base", "garchomp_base"])
    expect(s.fin).toBe("won")
  })

  it("brings back a lost day as lost", () => {
    const seven = ["charizard", "salamence", "excadrill", "dragonite", "hydreigon", "tyranitar", "dragapult"].map(
      (n) => `${n}_base`,
    )
    const s = restoreState(GARCHOMP, save(seven), POOL)
    expect(s.fin).toBe("lost")
  })

  it("drops names the pool no longer has and repeated ones", () => {
    const s = restoreState(GARCHOMP, save(["missingno_base", "charizard_base", "charizard_base"]), POOL)
    expect(s.guesses).toEqual(["charizard_base"])
  })

  it("starts fresh with nothing saved", () => {
    expect(restoreState(GARCHOMP, null, POOL)).toEqual(newDaily(GARCHOMP))
  })
})

describe("the daily target", () => {
  it("is the same for everyone on the same day, whatever order the pool came in", () => {
    const shuffled = [...POOL].reverse()
    expect(dailyTarget(sortPool(shuffled), "2026-12-10")?.name).toBe(dailyTarget(sorted, "2026-12-10")?.name)
  })

  it("changes with the day and has none for an empty pool", () => {
    const names = new Set(
      Array.from({ length: 12 }, (_, i) => dailyTarget(sorted, `2026-12-${String(i + 1).padStart(2, "0")}`)?.name),
    )
    expect(names.size).toBeGreaterThan(1)
    expect(dailyTarget([], "2026-12-10")).toBeNull()
  })

  it("sorts by raw name with a plain compare", () => {
    expect(sortPool([{ name: "b_base" }, { name: "B_base" }, { name: "a_base" }]).map((p) => p.name)).toEqual([
      "B_base",
      "a_base",
      "b_base",
    ])
  })
})

describe("practiceTarget", () => {
  it("never returns the current creature", () => {
    for (const r of [0, 0.3, 0.99]) {
      expect(practiceTarget(POOL, GARCHOMP, () => r)?.name).not.toBe(GARCHOMP)
    }
  })

  it("uses the injected random", () => {
    const first = practiceTarget(POOL, null, () => 0)
    const last = practiceTarget(POOL, null, () => 0.999999)
    expect(first?.name).toBe(POOL[0].name)
    expect(last?.name).toBe(POOL[POOL.length - 1].name)
  })

  it("has none for an empty pool", () => {
    expect(practiceTarget([], null, () => 0.5)).toBeNull()
  })
})

describe("suggest", () => {
  it("needs two letters", () => {
    expect(suggest(POOL, "d")).toEqual([])
    expect(suggest(POOL, "dr").length).toBeGreaterThan(0)
  })

  it("lists names that start with the text first, at most six", () => {
    const many = Array.from({ length: 9 }, (_, i) => mk(`Zork${i}`, "fire"))
    expect(suggest(many, "zork")).toHaveLength(6)
    const r = suggest([mk("Mudkip", "water"), mk("Kipmud", "water")], "kip")
    expect(r[0].transName).toBe("Kipmud")
  })

  it("is accent and case insensitive", () => {
    expect(normalise("  Pokémon ")).toBe("pokemon")
    expect(suggest([mk("Flabébé", "fairy")], "FLABE")).toHaveLength(1)
  })

  it("stays quiet when the field holds one exact name", () => {
    expect(suggest(POOL, "Garchomp")).toEqual([])
  })
})

describe("typeStatuses", () => {
  const target = POOL.find((p) => p.name === GARCHOMP)!
  const types = ["dragon", "ground", "fire", "flying", "water"]

  it("starts everything possible", () => {
    expect(Object.values(typeStatuses(types, [], target))).toEqual(types.map(() => "possible"))
  })

  it("marks hits, other-slot hits and misses", () => {
    const s = typeStatuses(types, [POOL.find((p) => p.name === "charizard_base")!], target)
    expect(s.fire).toBe("incorrect")
    expect(s.flying).toBe("incorrect")
    expect(s.water).toBe("possible")
    const t = typeStatuses(types, [POOL.find((p) => p.name === "hydreigon_base")!], target)
    expect(t.dragon).toBe("present")
  })

  it("keeps the strongest finding when two guesses disagree", () => {
    const s = typeStatuses(
      types,
      [POOL.find((p) => p.name === "salamence_base")!, POOL.find((p) => p.name === "hydreigon_base")!],
      target,
    )
    expect(s.dragon).toBe("correct")
  })
})
