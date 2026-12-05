import { ASSET, staticAsset } from '@/lib/assets';
import type { GameEntrySource } from "./types";

export const otros: GameEntrySource = {
  slug: "otros",
  nameKey: "games.otros.name",

  icon: "",
  color: "from-secondary-hover to-indigo-600",
  bg: "bg-indigo-900",

  logo: "",
  bannerImage: staticAsset(ASSET.boffmedia.img, "games/otros/banner.webp"),
  navHref: "/otros",

  externalLinks: [
    { key: "steamCommunity", href: "https://steamcommunity.com/", desc: "steamcommunity.com" },
    { key: "humbleBundle", href: "https://www.humblebundle.com/", desc: "humblebundle.com" },
    { key: "boffmediaGuides", href: "https://boffmedia.com/guias", desc: "Guías y tutoriales" },
  ],

  categories: [
    {
      key: "all",
      nameKey: "games.otros.categories.all",
      href: "/otros",
      tools: [
        {
          key: "sorteos",
          toolId: "misc.sorteos",
          href: "/otros/sorteos",
          sidebarIcon: "star",
          landing: {
            icon: "",
            fallbackIcon: "gift",
            fallbackIconColor: "text-secondary-hover",
            color: "from-secondary-hover to-indigo-600",
            features: ["raffles", "tickets", "results"],
            featured: true,
          },
        },
        {
          key: "keys",
          toolId: "misc.keys",
          href: "/otros/keys",
          sidebarIcon: "gamepad",
          // Boffmedia's own key inventory: the BOFF_ADMIN gate comes from the
          // manifest's `requiredRoles`.
          landing: {
            icon: "",
            fallbackIcon: "key",
            fallbackIconColor: "text-secondary-hover",
            color: "from-secondary-hover to-cyan-600",
            features: ["library", "validator", "history"],
            featured: false,
          },
        },
        {
          key: "steamfree",
          toolId: "misc.steamfree",
          href: "/otros/steamfree",
          sidebarIcon: "gift",
          landing: {
            icon: "",
            fallbackIcon: "gift",
            fallbackIconColor: "text-secondary-hover",
            color: "from-secondary-hover to-emerald-600",
            features: ["live", "countdown", "claim"],
            featured: false,
          },
        },
        {
          key: "mewgenics",
          toolId: "misc.mewgenics-codex",
          href: "/otros/mewgenics",
          sidebarIcon: "paw",
          // Full-bleed full-height master-detail codex.
          bleed: true,
          landing: {
            icon: "",
            fallbackIcon: "paw",
            fallbackIconColor: "text-secondary-hover",
            color: "from-secondary-hover to-rose-600",
            features: ["database", "search", "crosslinks"],
            featured: false,
          },
        },
        {
          key: "biblioteca",
          toolId: "misc.biblioteca",
          href: "/otros/biblioteca",
          sidebarIcon: "book",
          landing: {
            icon: "",
            fallbackIcon: "book",
            fallbackIconColor: "text-secondary-hover",
            color: "from-secondary-hover to-sky-600",
            features: [],
          },
        },
        {
          key: "myrient",
          toolId: "misc.myrient",
          href: "/otros/myrient",
          sidebarIcon: "download",
          landing: {
            icon: "",
            fallbackIcon: "download",
            fallbackIconColor: "text-secondary-hover",
            color: "from-secondary-hover to-teal-600",
            features: [],
          },
        },
        {
          key: "mewgenicsBuilder",
          toolId: "misc.mewgenics-builder",
          href: "/otros/mewgenics/builder",
          sidebarIcon: "paw",
          // Three columns inside a fixed frame (manifest `layout: "viewport"`).
          bleed: true,
          landing: {
            icon: "",
            fallbackIcon: "paw",
            fallbackIconColor: "text-secondary-hover",
            color: "from-secondary-hover to-pink-600",
            features: [],
          },
        },
      ],
    },
  ],
};
