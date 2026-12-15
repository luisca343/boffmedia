import type { ReactNode } from "react"

export interface AccountCardProps {
  kicker: string
  children: ReactNode
}

/** One of the inset slates inside the Cuenta panel. */
export function AccountCard({ kicker, children }: AccountCardProps) {
  return (
    <div className="rounded-[10px] border-2 border-ar-line bg-ar-bg p-3.5">
      <div className="mb-1.5 font-ar text-[13px] font-bold text-ar-dim">{kicker}</div>
      {children}
    </div>
  )
}
