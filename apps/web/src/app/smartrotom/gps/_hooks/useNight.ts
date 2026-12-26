import { useCallback, useEffect, useState } from "react"

const STORAGE_KEY = "smartrotom.gps.night"

/** The day or night map. Remembered on this computer, read after mount so the first render agrees with the server's. */
export function useNight(): [boolean, (night: boolean) => void] {
  const [night, setNight] = useState(false)
  useEffect(() => {
    try {
      setNight(window.localStorage.getItem(STORAGE_KEY) === "1")
    } catch {
      // A blocked store only means the day map.
    }
  }, [])
  const change = useCallback((next: boolean) => {
    setNight(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0")
    } catch {
      // The switch still works for this visit.
    }
  }, [])
  return [night, change]
}
