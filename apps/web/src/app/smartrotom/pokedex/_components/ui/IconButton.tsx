import { Button, type ButtonProps } from "./Button"

/**
 * A square button for one glyph. The accessible name is required: there is no label to
 * fall back on. `pressed` makes it a toggle (aria-pressed) and shows the soft look.
 */
export function IconButton({
  pressed,
  variant = "neutral",
  size = "md",
  ...rest
}: ButtonProps & { "aria-label": string; pressed?: boolean }) {
  return (
    <Button
      {...(rest as ButtonProps)}
      variant={pressed ? "soft" : variant}
      size={size}
      iconOnly
      aria-pressed={pressed}
    />
  )
}
