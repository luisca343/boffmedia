import { cn } from "@/lib/utils";

type Props = {
  on: boolean;
  onClick?: () => void;
  className?: string;
  disabled?: boolean;
  /** Accessible name when no visible label is associated. */
  "aria-label"?: string;
  "aria-labelledby"?: string;
};

/** iOS-style on/off switch (42×24, so the hit area clears 24px). Give it a name. */
export function Toggle({ on, onClick, className, disabled, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledby}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex-none rounded-full p-0.5 transition-colors duration-200 disabled:pointer-events-none disabled:opacity-50",
        on ? "bg-ca-accent" : "bg-ca-600",
        className,
      )}
      style={{ width: 42, height: 24 }}
    >
      <span
        className="block h-5 w-5 rounded-full bg-white transition-transform duration-200"
        style={{ transform: on ? "translateX(18px)" : "none" }}
      />
    </button>
  );
}
