// Phase 3 map: platform refresh (plan codemod, dd10/dd28). Same engine and format as p2-kits.mjs.
//
// The admin kit (av-kit / av-data) keeps its component names; only the prop VALUES and one prop name move:
//   AvPill / AvProgressBar  tone: green -> ok, amber -> warn, rose -> bad, muted | default -> neutral
//                           (accent / ok / warn / bad / info are already Tone words and stay)
//   AvAlert                 tone: error -> bad, warning -> warn, success -> ok (info stays)
//   AvSectionHead / AvJobPanel   desc -> description
// `valuesDeep` reaches string leaves of ternaries and `??` / `||` operands. A tone that comes from a map
// lookup (`STATUS_TONE[x]`) is REPORTED as `computed`: those maps become `Record<string, Tone>` by hand
// (dd10), or go through `statusBadge()` (dd7), in the admin workers' files.
//
// Not covered here (by hand, plan codemod.manual_sites): LzWishStar on -> checked, BlogCatChip / RankedMetric
// active -> selected, AvPipeline active -> current, NavDropdown active -> current, AvSwitchRow on/hint ->
// checked/description, StatTileData deltaTone, EventStatusChip (no call site passes a tone string).
//
// Run (the write pass belongs to group Z, after every group has finished):
//   node scripts/codemods/rename-ui-props.mjs --map p3 --dry --root apps/web/src

const PILL_TONES = { green: 'ok', amber: 'warn', rose: 'bad', muted: 'neutral', default: 'neutral' };

export const components = {
  AvPill: { values: { tone: PILL_TONES }, valuesDeep: true },
  AvProgressBar: { values: { tone: PILL_TONES }, valuesDeep: true },
  AvAlert: { values: { tone: { error: 'bad', warning: 'warn', success: 'ok' } }, valuesDeep: true },
  AvSectionHead: { attrs: { desc: 'description' } },
  AvJobPanel: { attrs: { desc: 'description' } },
};

export const uiAliases = [];

export const uiAliasFiles = [
  'apps/web/src/app/(boffmedia)/admin/_components/ui/av-kit',
  'apps/web/src/app/(boffmedia)/admin/_components/ui/av-data',
];

export const skip = [
  'apps/web/src/app/smartrotom',
  'apps/web/src/components/smartrotom',
  'apps/web/src/components/ui/primitives',
];
