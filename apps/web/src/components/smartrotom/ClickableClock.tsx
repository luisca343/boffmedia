"use client";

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

/** In-game time and weather, read from the server. Not interactive. */
export default function ClickableClock() {
  const { weatherData, minecraftTime, changeTime } = useGetWeather();
  const t = useTranslations("smartrotom.clock");
  const ready = weatherData.weather !== "";

  return (
    <section aria-label={t("label")} className="flex items-end gap-[1.25vw] text-ink">
      <time className="font-display font-bold leading-[0.8] tabular-nums tracking-tight text-[clamp(3.5rem,6.5vw,7.5rem)] text-shadow-border3">
        {ready ? mcTimeToRealTime(minecraftTime) : "--:--"}
      </time>
      {ready && (
        <div className="flex flex-col gap-[0.9vh] pb-[0.5vw]">
          <p className="flex items-center gap-[0.9vw] text-[clamp(1rem,1.35vw,1.625rem)] font-semibold leading-none text-shadow-border2">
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
          <p className="text-[clamp(0.875rem,1.05vw,1.25rem)] font-medium leading-none tracking-wide text-shadow-border1">
            {weatherData.weather === "clear" ? t("rainExpected") : t("clearExpected")}{" "}
            <span className="tabular-nums">{mcTimeToRealTimeWithExtraDays(changeTime)}</span>
          </p>
        </div>
      )}
    </section>
  );
}
