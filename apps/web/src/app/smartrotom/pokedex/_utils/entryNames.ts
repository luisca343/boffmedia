/**
 * Species / form labels that survive a missing catalogue.
 *
 * The `pixelmon_*` and `form_*` keys live in the route-scoped `forms.json`, which only
 * loads under /smartrotom/pokedex. The sidebar also renders elsewhere (the style
 * guide mounts it), so these check `t.has` and fall back to the raw species name
 * instead of logging a missing-key error per sprite.
 */
type Translator = {
  (key: string, values?: Record<string, string | number>): string
  has: (key: string) => boolean
}

export function speciesLabel(t: Translator, name: string): string {
  const key = `pixelmon_${name.toLocaleLowerCase().replace(" ", "_")}`
  return t.has(key) ? t(key) : name
}

export function entryLabel(t: Translator, name: string, form: string): string {
  const species = speciesLabel(t, name)
  if (!form || form === "base") return species
  const formKey = `form_${form}`
  const formName = t.has(formKey) ? t(formKey) : form
  return t.has("form") ? t("form", { pokemon: species, form: formName }).trim() : `${species} ${formName}`.trim()
}
