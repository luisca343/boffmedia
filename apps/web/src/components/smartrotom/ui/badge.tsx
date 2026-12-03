import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  cn(
    "inline-flex items-center justify-center gap-1",
    "font-display font-bold not-italic leading-none tabular-nums",
    "text-[0.6875rem] px-2 py-1 border border-solid transition-colors",
  ),
  {
    variants: {
      variant: {
        default: "bg-sr-accent border-sr-accent text-sr-accent-ink",
        neutral: "bg-sr-panel-2 border-sr-line text-sr-txt",
        button:
          "cut cut-edge-slant [--cut:5px] bg-sr-accent-soft border-sr-accent-line [--cut-line:var(--sr-accent-line)] text-sr-accent-bright cursor-pointer hover:bg-sr-accent hover:text-sr-accent-ink hover:border-sr-accent hover:[--cut-line:var(--sr-accent)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function SmartRotomBadge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { SmartRotomBadge, badgeVariants }
