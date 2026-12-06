import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./Button";

type Props = {
  accent?: boolean;
  /** Grow to fill the row (default). Set false for auto width. */
  grow?: boolean;
  children: ReactNode;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children">;

/**
 * Thin wrapper kept for compatibility: a `Button size="sm"`. New code uses Button directly.
 */
export function MiniButton({ accent, grow = true, className, children, ...rest }: Props) {
  return (
    <Button size="sm" variant={accent ? "accent" : "neutral"} className={cn("gap-1.5", grow && "flex-1", className)} {...rest}>
      {children}
    </Button>
  );
}
