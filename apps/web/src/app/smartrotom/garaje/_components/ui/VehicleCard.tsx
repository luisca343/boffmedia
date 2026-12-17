import * as React from "react"
import { cn } from "@/lib/utils"
import type { GarageVehicle } from "../../_types/vehicle"
import { VehicleArt } from "../VehicleArt"
import { GjFlagIcon } from "./icons"
import { GjStatus } from "./Status"

/**
 * One plaza in the rail (design 81): the car's thumbnail, its name and state, and the plaza number
 * on the right. The selected plaza is yellow; selection is `aria-pressed`, and the marked state is
 * its own flag glyph with a name, so the card says selected, marked and status apart.
 */
export function GjVehicleCard({
  plot,
  vehicle,
  statusLabel,
  markedLabel,
  selected,
  onSelect,
  className,
}: {
  plot: string
  vehicle: GarageVehicle
  statusLabel: string
  markedLabel: string
  selected: boolean
  onSelect: (ref: string) => void
  className?: string
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onSelect(vehicle.ref)}
      className={cn(
        "flex h-[106px] w-[clamp(330px,calc((100%-44px)/3),460px)] max-w-full shrink-0 snap-start items-center gap-4 rounded-[16px] border-2 border-solid border-gj-ink px-4 text-left text-gj-ink shadow-[4px_4px_0_0_rgb(var(--gj-ink))] transition-colors",
        selected ? "bg-gj-yellow" : "bg-gj-paper hover:bg-gj-paper-2",
        className,
      )}
    >
      <VehicleArt model={vehicle.model} decorative className="h-[55px] w-[132px] shrink-0" />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate font-gj text-[1.25rem] font-extrabold leading-tight">{vehicle.model}</span>
        <GjStatus tone={vehicle.status} className="text-[0.8125rem] font-semibold">
          {statusLabel}
        </GjStatus>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-2">
        <span className="font-gj-mono text-[0.9375rem] font-bold">{plot}</span>
        {vehicle.marked ? (
          <span role="img" aria-label={markedLabel} className="text-gj-coral">
            <GjFlagIcon className="h-4 w-4" />
          </span>
        ) : null}
      </span>
    </button>
  )
}
