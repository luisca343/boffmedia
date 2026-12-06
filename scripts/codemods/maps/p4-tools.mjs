// Phase 4 map: tools refresh (plan codemod, dc14/dc15). Same engine and format as p2-kits.mjs / p3-platform.mjs.
//
// Pressed-state prop renames on the tool kit adapters. Per-component entries (`components` + `uiAliasFiles`),
// NEVER the blanket `kits` list: `kits` applies one spec to every export of a file and would rename
// BxPlate.active, which frozen BattleCanvas passes.
//   TogglePill / MhTypeChip / TbTypeChip / RegionChip / ConsoleChip / PreviewButton   on     -> selected
//   MhItem / MhEquipItem / MewIconButton                                              active -> selected
//   MhSlot                                                                            active -> current
//
// Not covered here (by hand, plan codemod.manual_sites): in-file uses of a kit component inside its own kit
// file, non-exported local components, CritToggle / MoveList / ResultButton / RoundBtn / LegendChip /
// FilterChips / SwitchSegment, BxPlan, the signal -> info / checking -> neutral tone maps. BxPlate `active`
// is UNCHANGED (frozen BattleCanvas passes it).
//
// Run (the write pass belongs to group Z, after every group has finished):
//   node scripts/codemods/rename-ui-props.mjs --map p4 --dry --root packages/tools
//   node scripts/codemods/rename-ui-props.mjs --map p4 --dry --root apps/web/src

export const components = {
  TogglePill: { attrs: { on: 'selected' } },
  MhTypeChip: { attrs: { on: 'selected' } },
  MhItem: { attrs: { active: 'selected' } },
  MhEquipItem: { attrs: { active: 'selected' } },
  MhSlot: { attrs: { active: 'current' } },
  TbTypeChip: { attrs: { on: 'selected' } },
  RegionChip: { attrs: { on: 'selected' } },
  ConsoleChip: { attrs: { on: 'selected' } },
  PreviewButton: { attrs: { on: 'selected' } },
  MewIconButton: { attrs: { active: 'selected' } },
};

export const uiAliases = [];

// Repo-relative, no extension; a relative or '@/' import that RESOLVES to one is handled like '@boffmedia/ui'.
// The first group is the plan's list; the second adds the barrels and re-export files the callers really
// import through (ui/ barrel of the calculator, mewgenics ui.ts, misc ct-kit / my-kit).
export const uiAliasFiles = [
  'packages/tools/pokemon/src/vgc/damage-calculator/_components/ui/TogglePill',
  'packages/tools/mhwilds/src/ui/mh-kit',
  'packages/tools/battlesim/src/teambuilder/tb-kit',
  'packages/tools/misc/src/shared/catalog-chips',
  'packages/tools/minecraft/src/ui/PreviewChrome',
  'packages/tools/minecraft/src/ui',
  'packages/tools/minecraft/src/ui/index',
  'packages/tools/mewgenics/src/mew-kit',
  // barrels / re-exports (additions to the plan list)
  'packages/tools/pokemon/src/vgc/damage-calculator/_components/ui',
  'packages/tools/mewgenics/src/ui',
  'packages/tools/misc/src/biblioteca/ct-kit',
  'packages/tools/misc/src/myrient/my-kit',
];

// Frozen files (spec notes.frozen) are never edited; SmartRotom and the legacy primitives are out of scope.
export const skip = [
  'apps/web/src/app/smartrotom',
  'apps/web/src/components/smartrotom',
  'apps/web/src/components/ui/primitives',
  // battlesim
  'packages/tools/battlesim/src/engine',
  'packages/tools/battlesim/src/pvp/pvpInbox.ts',
  'packages/tools/battlesim/src/pvp/PvpSocketProvider.tsx',
  'packages/tools/battlesim/src/pvp/useOpponentDisconnectCountdown.ts',
  'packages/tools/battlesim/src/usePvPMatchmaking.tsx',
  'packages/tools/battlesim/src/useShowdownBattle.tsx',
  'packages/tools/battlesim/src/useBattleFlow.tsx',
  'packages/tools/battlesim/src/useGameState.tsx',
  'packages/tools/battlesim/src/useBattleHotkeys.ts',
  'packages/tools/battlesim/src/useBSXLayout.ts',
  'packages/tools/battlesim/src/rooms/RoomsProvider.tsx',
  'packages/tools/battlesim/src/play',
  'packages/tools/battlesim/src/lib/BattleAudioProvider.tsx',
  'packages/tools/battlesim/src/lib/battle-layout.tsx',
  'packages/tools/battlesim/src/lib/room-visibility.tsx',
  'packages/tools/battlesim/src/components/BattleCanvas.tsx',
  'packages/tools/battlesim/src/components/PokemonElement.tsx',
  'packages/tools/battlesim/src/components/PokemonImage.tsx',
  'packages/tools/battlesim/src/components/FieldLayer.tsx',
  'packages/tools/battlesim/src/components/Hazard.tsx',
  'packages/tools/battlesim/src/components/SideScreens.tsx',
  'packages/tools/battlesim/src/components/FieldConditions.tsx',
  'packages/tools/battlesim/src/components/replay/Game.tsx',
  // pokemon
  'packages/tools/pokemon/src/vgc/damage-calculator/_lib',
  'packages/tools/pokemon/src/vgc/tracker-core',
  'packages/tools/pokemon/src/ModelViewer.tsx',
  // mhwilds
  'packages/tools/mhwilds/src/planner/_hooks',
  'packages/tools/mhwilds/src/planner/_utils',
  // minecraft
  'packages/tools/minecraft/src/engine',
  'packages/tools/minecraft/src/schematic-compat/_lib',
  'packages/tools/minecraft/src/seeds/_lib',
  'packages/tools/minecraft/src/seeds/_hooks',
  // mewgenics
  'packages/tools/mewgenics/src/cat',
  // hytale
  'packages/tools/hytale/src/worldgen',
  // draw/giveaway engine (phase 2)
  'packages/ui/src/giveaways',
];
