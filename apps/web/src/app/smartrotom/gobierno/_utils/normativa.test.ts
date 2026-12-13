import { describe, expect, it } from "vitest"
import type { Titulo } from "../_types"
import { articleHref, articleNumbers, hasArticleErrors, searchArticles, titleOfArticle, validateArticle } from "./normativa"

const art = (number: string, name: string, text: string, sanction: string | null = null) => ({ id: 1, titleNumber: 1, titleName: "T", number, name, text, sanction, updatedAt: "" })
const titles: Titulo[] = [
  { number: 1, name: "De la convivencia", articles: [art("1.1", "Cofres", "Los cofres ajenos no se abren sin permiso.", "500 ₽"), art("1.2", "Horario", "El mercado cierra de noche.")] },
  { number: 2, name: "Del suelo", articles: [art("2.1", "Embargo", "Una parcela puede embargarse por impago.")] },
]
const ok = { number: "3.1", name: "Vallas", text: "Las vallas respetan el lindero de la parcela.", sanction: "" }

describe("searchArticles", () => {
  it("matches across titles, ignoring accents and case", () => {
    expect(searchArticles(titles, "COFRES").map((h) => h.article.number)).toEqual(["1.1"])
    expect(searchArticles(titles, "parcela impago").map((h) => h.article.number)).toEqual(["2.1"])
    expect(searchArticles(titles, "500").map((h) => h.article.number)).toEqual(["1.1"])
  })
  it("matches nothing for an empty or unmatched query", () => {
    expect(searchArticles(titles, "  ")).toEqual([])
    expect(searchArticles(titles, "zzz")).toEqual([])
  })
})

describe("validateArticle", () => {
  const taken = articleNumbers(titles)
  it("accepts a complete article", () => {
    expect(hasArticleErrors(validateArticle(ok, taken))).toBe(false)
  })
  it("refuses a malformed or duplicate number", () => {
    expect(validateArticle({ ...ok, number: "3.a" }, taken).number).toBe("format")
    expect(validateArticle({ ...ok, number: "1.1" }, taken).number).toBe("taken")
    expect(validateArticle({ ...ok, number: "1234.56789" }, taken).number).toBe("long")
  })
  it("does not check the number when editing", () => {
    expect(validateArticle({ ...ok, number: "1.1" }, taken, { edit: true }).number).toBeUndefined()
  })
  it("requires a name for a new title only", () => {
    expect(validateArticle(ok, taken, { newTitle: true }).titleName).toBe("short")
    expect(validateArticle({ ...ok, titleName: "De las obras" }, taken, { newTitle: true }).titleName).toBeUndefined()
  })
})

describe("article lookups", () => {
  it("finds the title of an article and builds its link", () => {
    expect(titleOfArticle(titles, "2.1")?.number).toBe(2)
    expect(titleOfArticle(titles, "9.9")).toBeNull()
    expect(titleOfArticle(titles, null)).toBeNull()
    expect(articleHref("2.1")).toBe("/smartrotom/gobierno/normativa?a=2.1")
  })
})
