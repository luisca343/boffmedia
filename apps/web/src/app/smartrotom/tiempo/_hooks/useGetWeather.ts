import { useState, useEffect, useCallback } from "react";
import { WingullService } from "@/services/api/smartrotom/wingullService";
import { Weather } from "@boffmedia/shared";

// The nav clock (on every SmartRotom page) and the Tiempo screen both read the weather.
// One module-level cache serves every mount: one request in flight at a time, a fresh
// answer reused for a minute, and a failed one not retried for a minute either, so moving
// between pages does not refetch (and re-report) each time.
const CACHE_MS = 60_000;
let cached: { at: number; data: Weather | null } | null = null;
let inflight: Promise<Weather | null> | null = null;
let reported = false;

// No weather is a normal state, not an error: the game server has not reported any yet
// (local dev, server offline). The UI already shows the clock without it, so say it once.
function reportUnavailable(reason: string) {
  if (reported || process.env.NODE_ENV === "production") return;
  reported = true;
  console.info(`[tiempo] Weather unavailable (${reason}); the clock runs without it.`);
}

function loadWeather(force = false): Promise<Weather | null> {
  if (!force && cached && Date.now() - cached.at < CACHE_MS) return Promise.resolve(cached.data);
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      // Only a network error throws; an HTTP error resolves to `{ success: false }`.
      const res = await WingullService.getWeather();
      if (res.success && res.data) {
        cached = { at: Date.now(), data: res.data };
        return res.data;
      }
      reportUnavailable(res.message || res.error || `HTTP ${res.statusCode}, no data`);
    } catch (error) {
      reportUnavailable((error as Error).message);
    } finally {
      inflight = null;
    }
    cached = { at: Date.now(), data: null };
    return null;
  })();
  return inflight;
}

export default function useGetWeather() {
  const [weatherData, setWeatherData] = useState<Weather>({
    weather: "",
    changeTime: 0,
    minecraftTime: 0,
  });
  const [changeTime, setChangeTime] = useState(0);
  const [minecraftTime, setMinecraftTime] = useState(0);
  // Lets screens tell "still loading" from "the server never answered".
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  const fetchWeatherData = useCallback(async (force = false) => {
    const data = await loadWeather(force);
    if (!data) {
      setStatus((prev) => (prev === "ready" ? prev : "error"));
      return;
    }
    setWeatherData(data);
    setChangeTime(data.changeTime);
    setMinecraftTime(data.minecraftTime);
    setStatus("ready");
  }, []);

  const refreshWeather = useCallback(() => {
    setStatus((prev) => (prev === "error" ? "loading" : prev));
    fetchWeatherData(true);
  }, [fetchWeatherData]);

  useEffect(() => {
    fetchWeatherData();

    const timer = setInterval(() => {
      setMinecraftTime((prevTime) => (prevTime + 20) % 24000);
    }, 1000);

    return () => clearInterval(timer);
  }, [fetchWeatherData]);

  return {
    weatherData,
    changeTime,
    minecraftTime,
    refreshWeather,
    status,
  };
}
