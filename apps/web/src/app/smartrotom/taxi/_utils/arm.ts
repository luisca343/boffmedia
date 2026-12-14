/**
 * The two-press pay button. The first press arms it, the second pays. The window to confirm
 * depends on how it was pressed:
 *
 *  - pointer: arming lasts 4 s, then lapses on its own;
 *  - keyboard: arming waits until focus leaves the button — a timeout would race a screen
 *    reader reading the new label.
 *
 * A second press within 450 ms of the first does not pay: a double click or a held Enter is
 * one intention, not two.
 */
export const ARM_WINDOW_MS = 4000
export const DOUBLE_PRESS_MS = 450

export interface ArmState {
  armed: boolean
  viaKeyboard: boolean
  armedAt: number
  /** The press that produced this state confirmed the payment. Read it once. */
  fire: boolean
}

export type ArmAction =
  | { type: "press"; viaKeyboard: boolean; now: number }
  | { type: "blur" }
  | { type: "timeout" }
  | { type: "reset" }

export const ARM_IDLE: ArmState = { armed: false, viaKeyboard: false, armedAt: 0, fire: false }

export function armReducer(state: ArmState, action: ArmAction): ArmState {
  switch (action.type) {
    case "press":
      if (!state.armed) return { armed: true, viaKeyboard: action.viaKeyboard, armedAt: action.now, fire: false }
      if (action.now - state.armedAt < DOUBLE_PRESS_MS) return { ...state, fire: false }
      return { ...ARM_IDLE, fire: true }
    case "blur":
      return state.armed && state.viaKeyboard ? { ...ARM_IDLE } : { ...state, fire: false }
    case "timeout":
      return state.armed && !state.viaKeyboard ? { ...ARM_IDLE } : { ...state, fire: false }
    case "reset":
      return { ...ARM_IDLE }
  }
}
