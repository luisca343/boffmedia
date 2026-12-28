"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useBoffSession } from "@/services/useBoffSession";
import { ModerationService } from "@/services/api/boffmedia/moderationService";
import { USER_ROLES } from "@boffmedia/shared/roles";
import { AvShell, type AvNavGroup } from "../_components/ui/av-shell";
import type { IconName } from "@boffmedia/ui";
import { GamesAdmin } from "../_sections/games-admin";
import { EventsAdmin } from "../_sections/events-admin";
import { TeamsAdmin } from "../_sections/teams-admin";
import { AchievementsAdmin } from "../_sections/achievements-admin";
import { TournamentsAdmin } from "../_sections/tournaments-admin";
import { PacksAdmin } from "../_sections/packs-admin";
import { DesktopReleasesAdmin } from "../_sections/desktop-releases-admin";
import { SecurityAdmin } from "../_sections/security-admin";
import { ModerationAdmin } from "../_sections/moderation-admin";
import { RandomizerAdmin } from "../_sections/randomizer-admin";
import { TcgpSync } from "../_sections/tcgp-admin/TcgpSync";
import { VgcMetaPanel } from "../_sections/vgc-admin/VgcMetaPanel";
import { MhwildsAnatomyAdmin } from "../_sections/mhwilds-anatomy-admin";
import MangaDownloader from "../_sections/manga-admin/MangaDownloader";
import MangaLibrary from "../_sections/manga-admin/MangaLibrary";
import MangaConfig from "../_sections/manga-admin/MangaConfig";
import { ToolAccessAdmin } from "../_sections/tool-access-admin";
import { AuditAdmin } from "../_sections/audit-admin";
import { ChangelogAdmin } from "../_sections/changelog-admin";
import UnauthorizedPage from "@/components/boffmedia/ui/layout/Unauthorized";

const NAV_META: {
  labelKey: string;
  items: { id: string; labelKey: string; icon: IconName }[];
}[] = [
  {
    labelKey: "portal",
    items: [
      { id: "games", labelKey: "games", icon: "gamepad" },
      { id: "events", labelKey: "events", icon: "calendar" },
      { id: "teams", labelKey: "teams", icon: "users" },
      { id: "achievements", labelKey: "achievements", icon: "trophy" },
      { id: "tournaments", labelKey: "tournaments", icon: "sword" },
      { id: "moderation", labelKey: "moderation", icon: "flag" },
      { id: "changelog", labelKey: "changelog", icon: "megaphone" },
    ],
  },
  {
    labelKey: "app",
    items: [
      { id: "packs", labelKey: "packs", icon: "cube" },
      { id: "releases", labelKey: "releases", icon: "upload" },
      { id: "randomizer", labelKey: "randomizer", icon: "dice" },
    ],
  },
  {
    labelKey: "account",
    items: [
      { id: "security", labelKey: "security", icon: "key" },
      { id: "audit", labelKey: "audit", icon: "history" },
    ],
  },
  {
    labelKey: "tools",
    items: [
      { id: "tools", labelKey: "toolAccess", icon: "sliders" },
      { id: "tcgp", labelKey: "tcgp", icon: "cards" },
      { id: "vgc-meta", labelKey: "vgcMeta", icon: "chart" },
      { id: "mhwilds-anatomy", labelKey: "mhwildsAnatomy", icon: "crosshair" },
    ],
  },
  {
    labelKey: "manga",
    items: [
      { id: "manga-downloader", labelKey: "mangaDownloader", icon: "download" },
      { id: "manga-library", labelKey: "mangaLibrary", icon: "book" },
      { id: "manga-config", labelKey: "mangaConfig", icon: "settings" },
    ],
  },
];

/** Sections built on AvFrame: they fill the viewport and scroll inside. */
const FRAMED = new Set([
  "manga-config",
  "manga-library",
  "manga-downloader",
  "mhwilds-anatomy",
  "vgc-meta",
  "tcgp",
  "tools",
  "security",
  "audit",
  "changelog",
  "moderation",
  "tournaments",
  "releases",
  "randomizer",
  "packs", "games", "events", "teams", "achievements",
]);

const VALID_SECTIONS = NAV_META.flatMap((g) => g.items.map((i) => i.id));

function AdminContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session, status } = useBoffSession();
  const t = useTranslations("admin.nav");

  const roles = session?.user?.roles ?? [];
  const isSuperAdmin = roles.includes(USER_ROLES.BOFF_ADMIN);
  const canManageChangelog =
    isSuperAdmin || roles.includes(USER_ROLES.BOFF_ADMIN_CONTENT);
  const rawSection = searchParams.get("section");
  const allowedSections = isSuperAdmin ? VALID_SECTIONS : ["changelog"];
  const section = allowedSections.includes(rawSection ?? "")
    ? (rawSection as string)
    : isSuperAdmin
      ? "games"
      : "changelog";

  // Open reports, shown beside Moderation. Asked again on every section change,
  // so the figure is right after working through the queue.
  const [openReports, setOpenReports] = useState(0);
  useEffect(() => {
    if (!isSuperAdmin) return;
    let live = true;
    ModerationService.queue({ status: "open", limit: 1 })
      .then((res) => {
        if (live && res.success) setOpenReports(res.data?.total ?? 0);
      })
      // The count is a hint: failing to load it must not disturb the console.
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [isSuperAdmin, section]);

  const nav: AvNavGroup[] = NAV_META.map((g) => {
    let items = g.items
      .filter((i) => isSuperAdmin || i.id === "changelog")
      .map((i) => ({
        id: i.id,
        label: t(i.labelKey),
        icon: i.icon,
        badge:
          i.id === "moderation" && openReports > 0 ? (
            <>
              <span aria-hidden>{openReports}</span>
              <span className="sr-only">{t("pendingReports", { count: openReports })}</span>
            </>
          ) : undefined,
      }));

    // Filter out audit if user doesn't have permission
    if (g.labelKey === "account" && !isSuperAdmin) {
      items = items.filter((i) => i.id !== "audit");
    }

    return { label: t(g.labelKey), items };
  }).filter((group) => group.items.length > 0);

  const navigate = (id: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("section", id);
    router.replace(`?${params.toString()}`, { scroll: false });
  };

  if (!canManageChangelog) {
    return <UnauthorizedPage />;
  }

  return (
    <AvShell
      nav={nav}
      section={section}
      onNavigate={navigate}
      loading={status === "loading"}
      fluid={FRAMED.has(section)}
    >
      {section === "games" && <GamesAdmin />}
      {section === "events" && <EventsAdmin />}
      {section === "teams" && <TeamsAdmin />}
      {section === "achievements" && <AchievementsAdmin />}
      {section === "tournaments" && <TournamentsAdmin />}
      {section === "packs" && <PacksAdmin />}
      {section === "releases" && <DesktopReleasesAdmin />}
      {section === "randomizer" && <RandomizerAdmin />}
      {section === "tools" && <ToolAccessAdmin />}
      {section === "tcgp" && <TcgpSync />}
      {section === "vgc-meta" && <VgcMetaPanel />}
      {section === "mhwilds-anatomy" && <MhwildsAnatomyAdmin />}
      {section === "manga-downloader" && <MangaDownloader />}
      {section === "manga-library" && <MangaLibrary />}
      {section === "manga-config" && <MangaConfig />}
      {section === "moderation" && <ModerationAdmin />}
      {section === "security" && <SecurityAdmin />}
      {section === "audit" && <AuditAdmin />}
      {section === "changelog" && <ChangelogAdmin />}
    </AvShell>
  );
}

export function AdminConsole() {
  return (
    <Suspense>
      <AdminContent />
    </Suspense>
  );
}
