/** Whether crash advice tells the player to repair the pack. The crash card adds
 *  one line saying a copy of mods and config is saved first, only when it does. */
export function mentionsRepair(text: string): boolean {
  return /\b(repara|reparar|repair)\b/i.test(text)
}
