import * as React from "react";
import { cn } from "@/lib/utils";
import { Ico } from "./icons";

/**
 * Steps wrap onto several lines on narrow widths; the connectors only show once there
 * is room for them in one row.
 */
export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div className="my-2 mb-[1.375rem] flex flex-wrap items-center gap-x-3 gap-y-3">
      {steps.map((label, i) => {
        const active = i === current;
        const done = i < current;
        return (
          <React.Fragment key={label}>
            {i > 0 && <div aria-hidden="true" className={cn("hidden h-0.5 min-w-4 flex-1 rounded-full sm:block", done || active ? "bg-sb-cob" : "bg-sb-border")} />}
            <div aria-current={active ? "step" : undefined} className={cn("flex items-center gap-2.5", active ? "text-sb-fg" : "text-sb-fg-muted")}>
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-full text-[0.8125rem] font-semibold",
                  done ? "bg-sb-pos text-white" : active ? "bg-sb-cob text-sb-ink" : "bg-sb-surface-3 text-sb-fg-muted",
                )}
              >
                {done ? <Ico name="check" size={14} /> : i + 1}
              </span>
              <span className="text-[0.8125rem] font-medium">{label}</span>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
}
