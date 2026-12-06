// Phase 1 map: primitives vocabulary (plan rename_map, dd22).
// components[Name] = {
//   attrs:   { oldAttr: 'newAttr' }          rename the JSX attribute
//   values:  { finalAttr: { old: 'new'|null } } rewrite string-literal values; keyed by the attribute's
//                                             FINAL name (after attrs); null drops the whole attribute
//   liveFromTone: true                        tone="live" becomes the bare boolean attribute `live`
//   objectKeys: { oldKey: 'newKey' }          REPORT-only: object-literal keys in option arrays
// }
const ARIA = { ariaLabel: 'aria-label' };

export const components = {
  Chip: { attrs: { on: 'selected' } },
  Toggle: { attrs: { on: 'checked', ...ARIA } },
  FeatureToggle: { attrs: { on: 'checked', ...ARIA } },
  Disclosure: { attrs: { sub: 'description' } },
  Empty: { attrs: { lead: 'description' } },
  ErrorState: { attrs: { lead: 'description' } },
  LoadingState: { attrs: { lead: 'description' } },
  DropZone: { attrs: { hint: 'description' } },
  ToolHeader: { attrs: { sub: 'description' } },
  ToolTitle: { attrs: { sub: 'description' } },
  ToolStrip: { attrs: { sub: 'secondRow', tone: 'surface' }, values: { surface: { sub: 'recessed' } } },
  ToolHeaderButton: { attrs: { tone: 'variant' } },
  Pagination: { attrs: { page: 'current', ...ARIA } },
  IconButton: { attrs: { label: 'aria-label' } },
  Badge: { values: { tone: { default: 'neutral', new: 'accent' } }, liveFromTone: true },
  Banner: { values: { tone: { success: 'ok', error: 'bad' } } },
  ConfirmDialog: { values: { tone: { warning: 'warn', error: 'bad' } } },
  StatChip: {
    attrs: { variant: 'size' },
    values: { tone: { used: 'neutral' }, size: { chip: null, tile: 'md' } },
  },
  IconBox: { values: { tone: { muted: 'neutral' } } },
  Select: { attrs: ARIA },
  OptionGroup: { attrs: ARIA, objectKeys: { desc: 'description', sub: 'description' } },
  RadioGroup: { attrs: ARIA, objectKeys: { desc: 'description' } },
  Menu: { attrs: ARIA },
  Popover: { attrs: ARIA },
  HoverCard: { attrs: ARIA },
  SearchInput: { attrs: ARIA },
  Slider: { attrs: ARIA },
  Tabs: { attrs: ARIA },
};

// Kit files that declare their own `ariaLabel` prop (kit_aria_label_declarations). Every capitalised
// export of each file gets { ariaLabel -> aria-label } at its call sites. The declarations themselves
// (prop type, destructuring) are NOT rewritten: fix them by hand.
const kitFiles = [
  'packages/ui/src/datakit/DkControls.tsx',
  'packages/ui/src/datakit/DkSelect.tsx',
  'packages/ui/src/datakit/DkTable.tsx',
  'packages/ui/src/datakit/DkCharts.tsx',
  'apps/web/src/components/boffmedia/ui/catalog/CtAtoms.tsx',
  'packages/tools/battlesim/src/teambuilder/tb-kit.tsx',
  'packages/tools/pokemon/src/vgc/damage-calculator/_components/ui/controls.tsx',
  'packages/tools/pokemon/src/vgc/damage-calculator/_components/ui/NumberStepper.tsx',
  'packages/tools/pokemon/src/vgc/damage-calculator/_components/ui/Combobox.tsx',
  'packages/tools/pokemon/src/pmdsky/wm-kit.tsx',
  'packages/tools/mewgenics/src/codex/controls.tsx',
];

export const kits = kitFiles.map((file) => ({ file, attrs: ARIA }));
