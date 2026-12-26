import { useCallback, useState } from "react"
import type { Done } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"

/** Gives an order and keeps the sentence of its refusal, to be shown where the order was given. */
export function useOrder() {
  const [problem, setProblem] = useState<string | null>(null)
  const give = useCallback(async <T,>(order: Promise<Done<T>>, then?: (data: T) => void) => {
    setProblem(null)
    const result = await order
    if (result.ok) then?.(result.data)
    else setProblem(result.message)
  }, [])
  return { problem, give, clear: useCallback(() => setProblem(null), []) }
}
