/** Why an order was not carried out, beside the control that gave it. */
export function Problem({ children }: { children: string | null }) {
  return children ? (
    <p role="alert" className="vi-problem">
      {children}
    </p>
  ) : null
}
