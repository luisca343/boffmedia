import { expect, type Locator } from "@playwright/test"

/**
 * Waits until React owns `target`. The server's HTML is visible and clickable
 * before that, so a spec that types or clicks at once on a slow machine acts on
 * a page with no handlers: the form submits natively and the text is lost.
 */
export async function waitForHydration(target: Locator): Promise<void> {
  await expect
    .poll(() => target.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactProps$"))), {
      message: "React never hydrated the page",
      timeout: 30_000,
    })
    .toBe(true)
}
