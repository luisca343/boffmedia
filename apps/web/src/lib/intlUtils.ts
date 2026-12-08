/**
 * Utilities for handling item names and descriptions using translation keys
 */

/** A next-intl translator; `has` lets the lookup try several keys without logging misses. */
type Translator = ((key: string) => string) & { has?: (key: string) => boolean }

/** Item ids are stored as the game knows them (`pixelmon:potion`, `fire_stone`), but
 *  items.json files many names under a family (`items.evolution.*`, `items.pixelmon.*`).
 *  Try the literal key first, then each family. */
const ITEM_FAMILIES = ["pixelmon", "evolution", "teras"]

function itemKeys(itemId: string, suffix: "name" | "description"): string[] {
  const bare = itemId.split(":").pop() || itemId
  return [
    `items.${itemId.replace(":", ".")}_${suffix}`,
    ...ITEM_FAMILIES.map((family) => `items.${family}.${bare}_${suffix}`),
  ]
}

const titleCase = (id: string) =>
  (id.split(":").pop() || id)
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ")

/**
 * Gets a localized item name. Pass the ROOT translator (`useTranslations()`): the
 * names live in the root `items` and `pokedex` namespaces.
 *
 * @param itemId The item identifier (can be in format "namespace:item_name")
 */
export const getItemName = (t: Translator, itemId: string, itemType = ''): string => {
  if (itemType === "pokemon") {
    const species = itemId.split(" ")[0]
    const key = `pokedex.pixelmon_${species.toLowerCase()}`
    return !t.has || t.has(key) ? t(key) : species
  }
  if (!t.has) return t(itemKeys(itemId, "name")[0])
  const key = itemKeys(itemId, "name").find((k) => t.has!(k))
  // No name anywhere: a readable id beats a raw translation key.
  return key ? t(key) : titleCase(itemId)
}

/**
 * Gets a localized item description. Pass the ROOT translator, as for getItemName.
 *
 * @param itemId The item identifier (can be in format "namespace:item_name")
 */
export const getItemDescription = (t: Translator, itemId: string): string => {
  const keys = itemKeys(itemId, "description")
  if (!t.has) return t(keys[0])
  const key = keys.find((k) => t.has!(k))
  return key ? t(key) : "No hay información disponible para este objeto."
}

  /**
   * Safely gets a translation with fallback
   * Use this when you need to handle translation key errors gracefully
   * 
   * @param t Translation function from next-intl
   * @param key The translation key to retrieve
   * @param fallback Fallback text if translation is missing
   * @returns The translated text or fallback
   */
  export const safeTranslate = (
    t: (key: string) => string, 
    key: string, 
    fallback: string
  ): string => {
    try {
      const translated = t(key);
      // Check for empty translation or if it's the same as the key (indicating no translation)
      return translated && translated !== key ? translated : fallback;
    } catch (error) {
      return fallback;
    }
  };

  /*
    * Gets a localized item rarity using the translation function
    * 
    * @param t Translation function from next-intl
    * @param rarity The item rarity (e.g., "common", "rare", "legendary")
    * @returns Localized item rarity
    */
  export const getItemRarity = (t: (key: string) => string, rarity: string): string => {
    try {
      return t(`items.rarity.${rarity.toLowerCase()}`);
    } catch (error) {
      console.warn(`Translation not found for item rarity: ${rarity}`);
      return rarity.charAt(0).toUpperCase() + rarity.slice(1);
    }
  }
    