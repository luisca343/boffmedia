// Phase 2 map: kit consolidation (plan codemod_map, dd13/dd20/dd21, am2).
// Same format as p1-primitives.mjs, plus the opt-in keys the p2 engine understands:
//   rename: 'New'                    JSX tag (opening + closing) and the import specifier become New. A
//                                    specifier from '@boffmedia/ui' is renamed in place; from any other ui
//                                    module/alias it is removed and New is added to the '@boffmedia/ui' import.
//                                    An aliased import (`Old as X`) keeps X in JSX. If New is already bound to
//                                    something else in the file: REPORT `collision`, no edits for that component.
//                                    Never applied inside packages/ui/src (definitions are edited by hand).
//   boolToEnum: { prop: [target, v]} bare `prop` / prop={true} -> target="v"; prop={false} -> removed; other
//                                    expressions are REPORTED (`computed`)
//   addIfMissing: { prop: 'src' }    after all rewrites, insert ` prop=src` after the tag name when the element
//                                    has no such attribute; with a spread it is REPORTED (`spread`) instead
//   valuesDeep: true                 value maps also reach string leaves of ternaries, parentheses and the
//                                    operands of `??` / `||`; any other non-literal leaf is REPORTED (`computed`)
//   reportRename: 'New'              no rewrite: every import, JSX use and identifier reference is REPORTED
//                                    (`import-ref` / `jsx-ref` / `identifier-ref`) for a by-hand replacement
// Map level: uiAliases (import specifiers handled exactly like '@boffmedia/ui'), uiAliasFiles (repo-relative
// paths without extension; any relative or '@/' import that RESOLVES to one is handled the same way, so
// `./TxSection` inside the web twin folder is covered), skip (extra skipped paths).

export const components = {
  DkSeg: { rename: 'Seg' },
  // am2: DkStat `small` (stacked tile) is dropped and maps to size="md" (StatChip's own default is "sm"),
  // so a missing size also becomes "md". Both rules agree: every DkStat ends up with size="md".
  DkStat: {
    rename: 'StatChip',
    values: { tone: { pos: 'ok', neg: 'bad' } },
    valuesDeep: true,
    boolToEnum: { small: ['size', 'md'] },
    addIfMissing: { size: '"md"' },
  },
  DkEmpty: { rename: 'Empty', attrs: { lead: 'description' }, addIfMissing: { size: '"panel"' } },
  DkSkel: { rename: 'Skeleton', addIfMissing: { h: '{62}' } },
  DkSkelList: { rename: 'SkeletonStack' },
  DkCopy: { rename: 'CopyButton' },
  DkTitle: { attrs: { sub: 'description' } },
  DkPin: { attrs: { on: 'checked' } },
  TxSection: { attrs: { hint: 'description' } },
  DkBarList: { objectKeys: { lead: 'leading' } },
  // removed without a mechanical replacement (reported, fixed by hand)
  DkChip: { reportRename: 'Badge tone="neutral" + Icon' },
  useDkToast: { reportRename: 'toast() from @boffmedia/ui' },
  DkSegProps: { reportRename: 'SegProps' },
  DkSegOption: { reportRename: 'SegOption' },
  DkTone: { reportRename: 'Tone' },
};

export const uiAliases = ['@/components/boffmedia/ui/tools/datakit', '@/components/boffmedia/ui/tools'];

export const uiAliasFiles = [
  'apps/web/src/components/boffmedia/ui/tools/datakit',
  'apps/web/src/components/boffmedia/ui/tools/TxSection',
  'apps/web/src/components/boffmedia/ui/tools',
];

export const skip = ['apps/web/src/app/smartrotom', 'apps/web/src/components/smartrotom'];
