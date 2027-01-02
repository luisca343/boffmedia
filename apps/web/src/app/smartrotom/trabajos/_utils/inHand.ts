/**
 * The contract this phone is carrying. The server lists contracts without saying which one is the player's, so the one
 * accepted here is remembered by its number and the server is asked about it. Nothing about it is kept: only the number.
 */
const KEY = "teras.contrato"

export function contractInHand(): string | null {
  try {
    const id = window.localStorage.getItem(KEY)
    return id && /^[0-9a-f-]{36}$/i.test(id) ? id : null
  } catch {
    return null
  }
}

export function holdContract(id: string | null): void {
  try {
    if (id) window.localStorage.setItem(KEY, id)
    else window.localStorage.removeItem(KEY)
  } catch {
    // Without storage the contract is still reachable from Empleo.
  }
}
