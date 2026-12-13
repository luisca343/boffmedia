/**
 * The book's keyboard contract as a PURE decision.
 *
 * `PassportBook` owns the single `document` keydown listener (MCEF often leaves focus on
 * `<body>`, so a listener on the book root would miss keys) and asks this module what the key
 * means. Nothing here touches the DOM.
 *
 *   →  ←  Home  End      turn / jump to the cover / jump to the back cover
 *   1 … 9                jump to chapter n
 *   I                    toggle the UV lamp
 *   Esc                  close the stamp slip (the modal dialogs own their own Esc)
 *   r o t o m            typed in a row: back to the cover
 *
 * Never acted on: keys typed into inputs, anything with Alt/Ctrl/Meta, everything while a
 * dialog is open (ModalShell owns Esc, the Tab trap and focus restore), and turns / digits
 * while there is no passport (the book is locked to the cover).
 */

export type KeyAction =
  | { type: "next" }
  | { type: "prev" }
  | { type: "home" }
  | { type: "end" }
  | { type: "lamp" }
  | { type: "cover" }
  | { type: "closeSlip" }
  | { type: "chapter"; n: number }
  | { type: "none" }

export interface KeyContext {
  shift?: boolean
  alt?: boolean
  ctrl?: boolean
  meta?: boolean
  /** `event.target.tagName`. */
  targetTag?: string | null
  /** `event.target.isContentEditable`. */
  editable?: boolean
  /** A ModalShell dialog (menu, sheet, replay) is open. */
  overlayOpen?: boolean
  /** The trainer has a passport. False = locked to the cover. */
  issued?: boolean
  /** The rotom buffer BEFORE this key (see `nextRotomBuffer`). */
  buffer?: string
}

const NONE: KeyAction = { type: "none" }
const FIELD_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"])

export const ROTOM = "rotom"

/** The last five printable characters typed, lower-cased. A match resets the buffer. */
export function nextRotomBuffer(buffer: string, key: string): string {
  if (key.length !== 1) return buffer
  const next = (buffer + key.toLowerCase()).slice(-ROTOM.length)
  return next === ROTOM ? "" : next
}

export function keyAction(key: string, ctx: KeyContext = {}): KeyAction {
  if (ctx.targetTag && FIELD_TAGS.has(ctx.targetTag.toUpperCase())) return NONE
  if (ctx.editable) return NONE
  if (ctx.alt || ctx.ctrl || ctx.meta) return NONE
  if (ctx.overlayOpen) return NONE

  if (key === "Escape") return { type: "closeSlip" }

  if (key.length === 1 && ((ctx.buffer ?? "") + key.toLowerCase()).slice(-ROTOM.length) === ROTOM) {
    return { type: "cover" }
  }

  if (key === "i" || key === "I") return { type: "lamp" }

  if (!ctx.issued) return NONE

  switch (key) {
    case "ArrowRight":
      return { type: "next" }
    case "ArrowLeft":
      return { type: "prev" }
    case "Home":
      return { type: "home" }
    case "End":
      return { type: "end" }
  }

  if (key.length === 1 && key >= "1" && key <= "9") return { type: "chapter", n: Number(key) }

  return NONE
}
