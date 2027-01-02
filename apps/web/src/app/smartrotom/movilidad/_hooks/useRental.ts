import { useDispatch } from "@/app/smartrotom/trabajos/_hooks/useDispatch"
import { read } from "@/app/smartrotom/trabajos/_components/model"
import { liveContract } from "../_utils/rental"

/**
 * The player's rental, its prices and its points. Prices are only on screen while the player looks for a rental; a
 * running one is always followed.
 */
export function useRental(enabled: boolean, watching: boolean) {
  return useDispatch({
    reading: read.rent,
    enabled,
    follow: (frame) => watching || liveContract(frame) !== null,
    whole: (answer) => answer.now !== undefined,
  })
}

export type Rental = ReturnType<typeof useRental>
