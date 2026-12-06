import * as React from "react"
import { cn } from "../cn"
import { CAPTION_11 } from "./caption"
import { Icon } from "./icon"
import { INPUT_BARE, type InputSize } from "./input"

/** The inside frame mirrors the Input chassis: same height and chamfer per size,
 *  with the label cell's padding on the same 10 / 12 / 16px steps. */
const INSIDE_SIZE: Record<InputSize, { frame: string; cell: string }> = {
  sm: { frame: "h-control-sm chamfer-8", cell: "px-2.5" },
  md: { frame: "h-control-md chamfer-8", cell: "px-3" },
  lg: { frame: "h-control-lg chamfer-12", cell: "px-4" },
}

export interface FieldProps {
  label?: React.ReactNode
  hint?: React.ReactNode
  error?: React.ReactNode
  /** `top` (default) stacks the label over the control; `inside` puts it in a
   *  cell at the control's left edge, for filter bars. */
  labelPosition?: "top" | "inside"
  /** Height scale of the `inside` frame (32 / 40 / 48px), matching the control
   *  scale; the control inside should carry the same `size`. Ignored when the
   *  label is on top. */
  size?: InputSize
  className?: string
  children: React.ReactNode
}

/** Props a control might already carry. The first three give it an accessible
 *  name: if any is present the child is left alone — an explicit name at the
 *  call site is a deliberate choice and outranks the one derived here. The last
 *  two are merged with (description) or yield to (invalid state) what is set. */
type ControlProps = {
  "aria-label"?: unknown
  "aria-labelledby"?: unknown
  label?: unknown
  "aria-describedby"?: string
  "aria-invalid"?: boolean | "true" | "false" | "grammar" | "spelling"
  id?: string
  className?: string
}

/**
 * A labelled form control.
 *
 * The label is applied to the CHILD as `aria-label` rather than rendered as a
 * floating `<label>` and hoped for. That distinction is the whole point of this
 * component, and getting it wrong is invisible: a `<label>` with no `htmlFor`,
 * rendered as a SIBLING of its control rather than wrapping it, is associated
 * with nothing at all. The text appears on screen, review passes, and the input
 * is announced as unnamed. There were 153 of those before this changed.
 *
 * **Why `aria-label` and not `htmlFor`.** `htmlFor` needs an `id` on the
 * control's ROOT element. Children here range from bare `<input>`s to
 * composites that spread props onto a wrapper, and an id that lands on a
 * wrapper associates the label with nothing — silently, the exact failure this
 * component exists to prevent — and ~150 call sites are too much blast radius
 * to audit for it. `Select` already solved naming exactly this way (it derives
 * its own `aria-label` from its `label` prop before delegating here), so this is
 * the codebase's existing answer rather than a new one. (`useId` itself is fine
 * in Server Components; the hint/error id below relies on that.)
 *
 * What that trades away: clicking the label text does not focus the control,
 * unless the child has an explicit `id` (an `Input` / `Textarea` forwards it to
 * the native element): then the label is a `<label htmlFor>` and `aria-label`
 * is not added.
 */
export function Field({ label, hint, error, labelPosition = "top", size = "md", className, children }: FieldProps) {
  // Exactly one element child, or there is nothing to clone: a Field wrapping
  // several controls has no single thing the label belongs to, and guessing
  // would name the wrong one.
  const only = React.Children.count(children) === 1 ? children : null
  const child = React.isValidElement<ControlProps>(only) ? only : null
  const alreadyNamed =
    child != null &&
    (child.props["aria-label"] !== undefined ||
      child.props["aria-labelledby"] !== undefined ||
      child.props.label !== undefined)

  // Only when `label` is a string: a ReactNode cannot become an `aria-label`,
  // and those call sites keep exactly today's behaviour rather than being handed
  // a wrong name.
  //
  // And not when the child carries an explicit `id`: then the label is a real
  // `<label htmlFor>` for it, which names the control AND makes a click on the
  // text focus it, so `aria-label` would only say it twice.
  const explicitId = child?.props.id
  const forExplicit = explicitId ? explicitId : undefined
  const insideMode = labelPosition === "inside" && child != null && Boolean(label)
  // Inside, the cell is a real <label htmlFor>, so the name is never repeated as aria-label.
  const applied = child != null && typeof label === "string" && !alreadyNamed && !forExplicit && !insideMode

  const hintId = React.useId()
  const controlId = React.useId()
  const inside = insideMode
  const childId = child?.props.id ?? controlId
  const described = Boolean(hint || error)

  // One clone carrying everything the wrapper knows about its control: the
  // derived name (when it applies), the hint/error text as its description and
  // the invalid state. Each is merged with, never written over, what the call
  // site already set — an explicit `aria-describedby` keeps its own ids too.
  const labelled =
    child != null && (applied || described || inside)
      ? React.cloneElement(child, {
          ...(applied && { "aria-label": label as string }),
          ...(inside && { id: childId, className: cn(child.props.className, INPUT_BARE) }),
          ...(described && {
            "aria-describedby": [child.props["aria-describedby"], hintId].filter(Boolean).join(" "),
          }),
          ...(error && child.props["aria-invalid"] === undefined && { "aria-invalid": true }),
        })
      : children

  const errorFrame =
    "[&_input]:border-bad [&_textarea]:border-bad [&_select]:border-bad [&_input]:[--cut-line:var(--bad)] [&_textarea]:[--cut-line:var(--bad)] [&_select]:[--cut-line:var(--bad)]"

  return (
    <div
      className={cn(
        "group grid content-start gap-[0.4375rem]",
        // The cut stroke is painted from --cut-line, not from the border, so an
        // invalid control has to recolour both or its corner stays grey. In
        // `inside` mode the wrapper draws the frame instead (below).
        error && !inside && errorFrame,
        // Inside: one column that may shrink, so a max-w / narrow wrapper bounds the frame.
        inside && "grid-cols-[minmax(0,1fr)]",
        className,
      )}
    >
      {label && !inside && (
        // Kept as a `<label>` rather than demoted to a `<span>`: it is still the
        // element this text is meant to be.
        //
        // `aria-hidden` ONLY when the text was actually applied to the control
        // above, or this would hide the one thing naming the field.
        <label
          htmlFor={forExplicit}
          aria-hidden={applied || undefined}
          className={cn(CAPTION_11, "text-txt-muted duration-fast ease-std group-focus-within:text-accent-bright")}
        >
          {label}
        </label>
      )}
      {inside ? (
        <div
          className={cn(
            "flex items-stretch border border-solid border-line-2 bg-base [[data-theme=light]_&]:bg-panel",
            INSIDE_SIZE[size].frame,
            // The control dims itself (disabled:opacity-disabled); the label cell follows it.
            // Variant order matters: Tailwind 3 applies stacked variants right to left, so the
            // child selector goes FIRST to compile to `:has(:disabled) > label`.
            "[&>label]:has-[:disabled]:opacity-disabled has-[:disabled]:cursor-not-allowed",
            "cut-tag cut-tag-edge [--cut-line:var(--line-2)] transition-[border-color,background] duration-fast ease-std",
            "focus-within:border-accent focus-within:[--cut-line:var(--accent)]",
            error && "border-bad [--cut-line:var(--bad)] focus-within:border-bad focus-within:[--cut-line:var(--bad)]",
          )}
        >
          <label
            htmlFor={childId}
            className={cn(
              CAPTION_11,
              "flex items-center shrink-0 whitespace-nowrap bg-panel-2 border-r border-solid border-line-2 text-txt-muted",
              INSIDE_SIZE[size].cell,
              // panel-2 is #f5f6f8 on the #fff value area in light (1.07:1): step down to base-2.
              "[[data-theme=light]_&]:bg-base-2",
              "transition-colors duration-fast ease-std",
              "group-focus-within:bg-accent-tint group-focus-within:border-accent group-focus-within:text-accent-bright",
              error && "bg-bad-tint [[data-theme=light]_&]:bg-bad-tint border-bad text-bad-text group-focus-within:bg-bad-tint group-focus-within:border-bad group-focus-within:text-bad-text",
            )}
          >
            {label}
          </label>
          {labelled}
        </div>
      ) : (
        labelled
      )}
      {described && (
        <p
          id={hintId}
          className={cn(
            "font-body text-13 leading-[1.4]",
            error ? "flex items-center gap-1.5 text-bad-text" : "text-txt-muted",
          )}
        >
          {error ? <Icon name="alert" size={14} aria-hidden /> : null}
          {error || hint}
        </p>
      )}
    </div>
  )
}
