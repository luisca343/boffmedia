"use client";

import { motion, useReducedMotion } from "framer-motion";
import useGetWeather from "@/app/smartrotom/tiempo/_hooks/useGetWeather";
import {
  getDayNightIcon,
  getDaySection,
  getWeatherIcon,
  getWeatherName,
} from "@/lib/minecraftWeather";
import { mcTimeToRealTime, mcTimeToRealTimeWithExtraDays } from "@/lib/utils";
import { useTranslations } from "next-intl";

// The home writes straight on the wallpaper, in the same outlined white the app labels
// use — no card. Glyphs get a hard 1px drop so the coloured icons read on bright sky.
const GLYPH = "flex items-center [&_svg]:h-[1.1em] [&_svg]:w-[1.1em] [&_svg]:drop-shadow-[0_1.5px_0_rgba(0,0,0,0.85)]";
const LINE_1 = "text-[clamp(1rem,1.35vw,1.625rem)]";
const LINE_2 = "text-[clamp(0.875rem,1.05vw,1.25rem)]";
// Placeholder bar: the same outlined-white language as the text it stands in for.
const BAR = "block h-[0.8em] bg-white/45 shadow-[0_1.5px_0_rgba(0,0,0,0.35)]";

/**
 * In-game time and weather, read from the server. Not interactive.
 * Three states, all the same size so nothing below moves: loading (dim time, pulsing
 * bars), ready (the weather fades in), error (says so, with a retry).
 */
export default function ClickableClock() {
  const { weatherData, minecraftTime, changeTime, status, refreshWeather } = useGetWeather();
  const t = useTranslations("smartrotom.clock");
  const reduceMotion = useReducedMotion();
  const ready = status === "ready";

  return (
    <section aria-label={t("label")} aria-busy={status === "loading"} className="flex items-end gap-[1.25vw] text-ink">
      <time
        className={`font-display font-bold leading-[0.8] tabular-nums tracking-tight text-[clamp(3.5rem,6.5vw,7.5rem)] text-shadow-border3 transition-opacity duration-300 ${
          ready ? "" : "opacity-50"
        }`}
      >
        {ready ? mcTimeToRealTime(minecraftTime) : "--:--"}
      </time>
      <div className="flex flex-col gap-[0.9vh] pb-[0.5vw]">
        {ready ? (
          <motion.div
            className="flex flex-col gap-[0.9vh]"
            initial={reduceMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className={`flex items-center gap-[0.9vw] ${LINE_1} font-semibold leading-none text-shadow-border2`}>
              <span className={GLYPH}>
                {getDayNightIcon(minecraftTime)}
                <span className="ml-[0.35em]">{getDaySection(minecraftTime)}</span>
              </span>
              <span aria-hidden className="h-[0.9em] w-[3px] bg-ink [box-shadow:0_0_0_1.5px_#000]" />
              <span className={GLYPH}>
                {getWeatherIcon(weatherData.weather)}
                <span className="ml-[0.35em]">{getWeatherName(weatherData.weather)}</span>
              </span>
            </p>
            <p className={`${LINE_2} font-medium leading-none tracking-wide text-shadow-border1`}>
              {weatherData.weather === "clear" ? t("rainExpected") : t("clearExpected")}{" "}
              <span className="tabular-nums">{mcTimeToRealTimeWithExtraDays(changeTime)}</span>
            </p>
          </motion.div>
        ) : status === "error" ? (
          <div role="alert" className="flex flex-col items-start gap-[0.9vh]">
            <p className={`${LINE_1} font-semibold leading-none text-shadow-border2`}>{t("unavailable")}</p>
            <button
              type="button"
              onClick={refreshWeather}
              className={`${LINE_2} font-medium leading-none tracking-wide underline decoration-2 underline-offset-4 text-shadow-border1 hover:decoration-sr-accent focus-visible:outline-none focus-visible:decoration-sr-accent`}
            >
              {t("retry")}
            </button>
          </div>
        ) : (
          <div aria-hidden className="flex flex-col gap-[0.9vh] motion-safe:animate-pulse">
            <span className={`${LINE_1} leading-none`}>
              <span className={`${BAR} w-[11em]`} />
            </span>
            <span className={`${LINE_2} leading-none`}>
              <span className={`${BAR} w-[13em]`} />
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
