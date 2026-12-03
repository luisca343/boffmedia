import { ASSET, staticAsset } from '@/lib/assets';
import { MHWILDS_ICON_ASSETS } from "@boffmedia/tools-mhwilds/ui/mh-icons";
import type { GameEntry } from "./types";

export const mhwilds: GameEntry = {
  slug: "mhwilds",
  nameKey: "games.mhwilds.name",

  // Sidebar
  icon: staticAsset(ASSET.boffmedia.img, "games/mhwilds/icon.webp"),
  color: "from-warning-hover to-warning",
  bg: "bg-warning-soft",

  // Landing page
  logo: staticAsset(ASSET.boffmedia.img, "games/mhwilds/icon.webp"),
  bannerImage: staticAsset(ASSET.boffmedia.img, "games/mhwilds/banner.webp"),
  navHref: "/mhwilds",

  externalLinks: [
    { key: "officialWebsite", href: "https://www.monsterhunter.com/", desc: "monsterhunter.com" },
    { key: "redditCommunity", href: "https://www.reddit.com/r/MonsterHunter/", desc: "Comunidad de Reddit" },
    { key: "wiki", href: "https://monsterhunter.fandom.com/wiki/Monster_Hunter_Wilds", desc: "Wiki de MH Wilds" },
    { key: "videos", href: "https://www.youtube.com/results?search_query=monster+hunter+wilds", desc: "Guías y gameplay" },
  ],

  categories: [
    {
      key: "tools",
      nameKey: "games.mhwilds.name",
      href: "/mhwilds",
      tools: [
        {
          key: "buildPlanner",
          toolId: "mhwilds.planner",
          nameKey: "games.mhwilds.tools.planner",
          href: "/mhwilds/builds/planner",
          sidebarIcon: "sword",
          bleed: true,
          landing: {
            icon: staticAsset(ASSET.boffmedia.img, "games/mhwilds/long-sword.webp"),
            iconSrc: MHWILDS_ICON_ASSETS.tools.planner,
            fallbackIcon: "shield",
            fallbackIconColor: "text-warning-hover",
            color: "from-warning-hover to-emerald-600",
            features: ["optimizer", "calculator", "comparison"],
            featured: true,
            isNew: true,
            popularity: "high",
            heroImage: staticAsset(ASSET.boffmedia.img, "games/mhwilds/gemma.webp"),
          },
        },
        {
          key: "weaponTrees",
          toolId: "mhwilds.tree",
          nameKey: "games.mhwilds.tools.weaponTree",
          href: "/mhwilds/tree",
          sidebarIcon: "tree",
          bleed: true,
          landing: {
            icon: staticAsset(ASSET.boffmedia.img, "games/mhwilds/charge-blade.webp"),
            iconSrc: MHWILDS_ICON_ASSETS.tools.weaponTree,
            fallbackIcon: "sword",
            fallbackIconColor: "text-secondary-hover",
            color: "from-secondary-hover to-indigo-600",
            features: ["trees", "comparison", "stats"],
            featured: false,
            isNew: false,
            popularity: "high",
          },
        },
        {
          key: "armor",
          toolId: "mhwilds.armor",
          nameKey: "games.mhwilds.tools.armor",
          href: "/mhwilds/armor",
          sidebarIcon: "shield",
          bleed: true,
          landing: {
            icon: staticAsset(ASSET.boffmedia.img, "games/mhwilds/chest.webp"),
            iconSrc: MHWILDS_ICON_ASSETS.tools.armor,
            fallbackIcon: "shield",
            fallbackIconColor: "text-warning-hover",
            color: "from-warning-hover to-amber-700",
            features: ["sets", "skills", "defense"],
            featured: false,
            isNew: true,
            popularity: "high",
          },
        },
        {
          key: "materials",
          toolId: "mhwilds.wishlist",
          nameKey: "games.mhwilds.tools.materials",
          href: "/mhwilds/wishlist",
          sidebarIcon: "list",
          bleed: true,
          landing: {
            icon: staticAsset(ASSET.boffmedia.img, "games/mhwilds/icon.webp"),
            iconSrc: MHWILDS_ICON_ASSETS.tools.materials,
            fallbackIcon: "list",
            fallbackIconColor: "text-warning-hover",
            color: "from-warning-hover to-emerald-700",
            features: ["tracker", "calculator", "locations"],
            featured: false,
            isNew: true,
            popularity: "medium",
          },
        },
        {
          key: "bestiary",
          toolId: "mhwilds.bestiary",
          nameKey: "games.mhwilds.tools.bestiary",
          href: "/mhwilds/monsters",
          sidebarIcon: "paw",
          bleed: true,
          landing: {
            icon: staticAsset(ASSET.boffmedia.img, "games/mhwilds/icon.webp"),
            iconSrc: MHWILDS_ICON_ASSETS.tools.bestiary,
            fallbackIcon: "paw",
            fallbackIconColor: "text-warning-hover",
            color: "from-warning-hover to-rose-600",
            features: ["weaknesses", "materials", "locations"],
            featured: false,
            isNew: true,
            popularity: "medium",
          },
        },
      ],
    },
  ],
};
