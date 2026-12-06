import * as React from "react"
import { cn } from "../cn"
import {
  BTN_BASE,
  BTN_BOX,
  BTN_VARIANTS,
  BTN_VOICE,
  type ButtonSize,
  type ButtonVariant,
  type ButtonVoice,
} from "./button"
import { Icon, type IconName } from "./icon"

export interface IconButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> {
  name: IconName
  /** Required: an icon-only control has no other accessible name. */
  "aria-label": string
  variant?: ButtonVariant
  size?: ButtonSize
  voice?: ButtonVoice
}

/** The glyph fills more of the box than a label-adjacent icon does: there is no
 *  text beside it to set the optical weight. */
const GLYPH_PX: Record<ButtonSize, number> = { sm: 15, md: 18, lg: 20 }

/** Square sides ride the same control scale as Button heights (32 / 40 / 48). */
const SQUARE: Record<ButtonSize, string> = {
  sm: "size-control-sm",
  md: "size-control-md",
  lg: "size-control-lg",
}

export function IconButton({
  name,
  "aria-label": ariaLabel,
  variant = "default",
  size = "md",
  voice = "loud",
  type = "button",
  className,
  ...props
}: IconButtonProps) {
  const glyph = GLYPH_PX[size]

  return (
    <button
      className={cn(
        BTN_BASE,
        BTN_VARIANTS[variant] || BTN_VARIANTS.default,
        // Square: the shared box class carries the chamfer token, the horizontal
        // padding it also carries is replaced by a matching width and height.
        BTN_BOX[size] || BTN_BOX.md,
        SQUARE[size] || SQUARE.md,
        "px-0",
        // Quiet is square (chamfer-0) and sets a 14px type size that no glyph uses.
        voice === "quiet" && BTN_VOICE.quiet,
        // An icon-only control is chrome — it carries no label to justify full
        // text weight — so the resting glyph stays muted. Any explicit variant
        // other than `default` means the caller wants the emphasis, and keeps it.
        variant === "default" && "text-txt-muted",
        className,
      )}
      type={type}
      aria-label={ariaLabel}
      title={ariaLabel}
      {...props}
    >
      <Icon name={name} size={glyph} />
    </button>
  )
}
