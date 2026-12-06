import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "./Icon";

type Size = "sm" | "md" | "lg";

const SIZE: Record<Size, string> = {
  sm: "h-8 w-8",
  md: "h-10 w-10",
  lg: "h-12 w-12",
};

type Props = {
  icon: IconName;
  iconSize?: number;
  active?: boolean;
  /** Square at 32 / 40 / 48. Default md. */
  size?: Size;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children">;

/** Round icon-only control. Size with `size`, never with className heights. */
export function IconButton({ icon, iconSize = 19, active, size = "md", className, type = "button", title, ...rest }: Props) {
  return (
    <button
      type={type}
      title={title}
      aria-label={title}
      className={cn(
        "grid flex-none place-items-center rounded-full transition-[background-color,color,transform] duration-[120ms] active:scale-[.92] disabled:pointer-events-none disabled:opacity-50",
        SIZE[size],
        active ? "bg-ca-accent/[.14] text-ca-accent-soft" : "text-ca-300 hover:bg-ca-500/[.16] hover:text-ca-100",
        className,
      )}
      {...rest}
    >
      <Icon name={icon} size={iconSize} />
    </button>
  );
}
