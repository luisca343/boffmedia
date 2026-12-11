"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import { useRotomMode } from "@/components/smartrotom/theme/useRotomTheme";
import { AppQueryProvider as StarBankQueryProvider } from "@/components/smartrotom/behavior/QueryProvider";
import { Sidebar } from "./_components/Sidebar";
import { TabBar, TopBar } from "./_components/TopBar";
import { Button, Ico, ToastHost } from "./_components/ui";
import useStarBank from "./_hooks/useStarBank";
import { useConnection } from "./_hooks/useConnection";
import { fmtTime } from "./_utils/format";

// Every page under `/starbank` calls `useStarBank`/the query hooks, and so does this
// layout (the sidebar and the offline banner need them) — so the provider has to wrap
// this component from the outside, not sit inside its own returned tree.
export default function StarbankLayoutClient({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <StarBankQueryProvider>
      <StarbankLayoutBody>{children}</StarbankLayoutBody>
    </StarBankQueryProvider>
  );
}

/**
 * The offline banner every screen shares: the player sees the last data that loaded, and
 * payments are paused (Pagos reads `useConnection` too). Rendered here once; screens do not repeat it.
 */
function OfflineBanner() {
  const t = useTranslations("starbank");
  const { offline, lastLoadedAt } = useConnection();
  const { refetch, isFetching } = useStarBank();
  if (!offline) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-3 bg-sb-warn-soft px-[var(--sb-px)] py-2.5 text-[0.8125rem] text-sb-fg">
      <Ico name="wifiOff" size={18} className="shrink-0 text-sb-warn" />
      <p className="min-w-[13.75rem] flex-1">
        <b>{t("shell.banner.title")}</b>{" "}
        {lastLoadedAt ? t("shell.banner.bodyAt", { time: fmtTime(new Date(lastLoadedAt)) }) : t("shell.banner.body")}
      </p>
      <Button variant="neutral" size="sm" loading={isFetching} onClick={() => void refetch()}>{t("common.retry")}</Button>
    </div>
  );
}

function StarbankLayoutBody({ children }: Readonly<{ children: React.ReactNode }>) {
  // Light/dark is the platform's choice, not Starbank's.
  const theme = useRotomMode();

  return (
    // `--sb-px` is the horizontal page gutter every screen uses (`px-[var(--sb-px)]`).
    // The shell is a row from 700 px up (sidebar or rail + column) and a column on phones
    // (top bar, content, bottom tab bar). The content column has `min-h-0` so the tab bar
    // stays pinned and only `main` scrolls.
    <div
      className="sb-app relative flex h-[calc(100dvh_-_var(--sr-nav-h,3rem))] w-full min-w-0 flex-col overflow-hidden bg-sb-bg font-sb text-sb-fg [--sb-px:1rem] [font-feature-settings:'cv11','ss01'] min-[700px]:flex-row min-[700px]:[--sb-px:1.5rem] min-[1280px]:[--sb-px:2.5rem]"
      data-theme={theme}
    >
      <React.Suspense fallback={null}>
        <TopBar />
        <Sidebar />
      </React.Suspense>

      <div className="relative z-[1] flex min-h-0 min-w-0 flex-1 flex-col">
        <OfflineBanner />
        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto [scrollbar-color:rgb(var(--sb-border-strong))_transparent] [scrollbar-width:thin]">{children}</main>
        <React.Suspense fallback={null}>
          <TabBar />
        </React.Suspense>
      </div>

      <ToastHost />
    </div>
  );
}
