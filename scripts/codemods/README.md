# UI prop codemods

Renames JSX props and literal values on `@boffmedia/ui` components, one map per phase. Built on the
TypeScript compiler API (root `typescript` only, no new dependency). Edits are text-range splices from the
AST: formatting and comments outside the renamed token stay byte-identical. Idempotent (a second run reports 0).

## Run

```
node scripts/codemods/rename-ui-props.mjs --map p1 --dry [--root <dir>]...   # counts + report, writes nothing
node scripts/codemods/rename-ui-props.mjs --map p1 [--root <dir>]...         # rewrites in place
```

`--map p1` loads `maps/p1-primitives.mjs` (or pass a path). `--root` is repeatable; default is
`apps/web/src apps/desktop/src packages/tools packages/ui/src`. Output: per root, per file, per rule, total,
then the report. Run order per phase: `--dry`, compare with the plan, write, `pnpm type-check`, fix the report by hand, `--dry` again (expect 0).

## Scope

`.ts/.tsx` under the roots, on components imported from `@boffmedia/ui` (any subpath, aliases and `UI.Chip`
namespaces included), from relative `primitives` paths (or any sibling import inside `packages/ui/src/primitives`),
plus the kit files listed in the map's `kits` (matched by relative or `@/` import of the kit file, by name through
`@boffmedia/ui`, and locally inside the kit file itself). Skipped: `node_modules`, `dist`, `.next`, `.git`,
`packages/shared/src`, `apps/web/src/components/smartrotom/ui`, `apps/web/src/components/ui/primitives`, `.d.ts`, `.env*`.

## Map format (`maps/*.mjs`)

`export const components = { Name: { attrs, values, liveFromTone, objectKeys } }` and `export const kits = [{ file, attrs }]`.

- `attrs: { old: 'new' }` renames the attribute.
- `values: { finalAttr: { oldValue: 'new' | null } }` rewrites string-literal values; keyed by the attribute's
  name AFTER `attrs`; `null` drops the attribute.
- `liveFromTone: true` turns `tone="live"` into bare `live`.
- `objectKeys` only drives reporting (see below).
- `kits`: every capitalised export of `file` gets `attrs` at its call sites. Prop declarations inside the kit
  (type, destructuring) are NOT touched: fix by hand.

## Reported, not rewritten (file:line, shape, rule)

- `computed` / `conditional`: a non-literal value on a prop with a value map (`tone={t}`, `tone={c ? 'live' : 'new'}`).
- `spread`: `{...props}` on a component that has rules (it may carry an old prop name; `Input`-style kit
  components show up here because of the kit `ariaLabel` rule).
- `object-key`: `desc`/`sub` keys of option objects passed to `OptionGroup`/`RadioGroup`, plus option arrays
  of such objects declared elsewhere in the same file (candidates).

Not handled at all: barrel re-exports of kit files under another path, components re-exported under another
name, type-level names (`BadgeTone`), default imports. `pnpm type-check` catches these once the old names leave the types.

## Fixtures

`__fixtures__/sample.tsx` covers every phase 1 rewrite kind and report shape. Never run a write pass on it in place:
copy it to a temp directory and use `--root <tmp>`.

## Map p2 / engine options (`maps/p2-kits.mjs`)

Phase 2 (kit consolidation) adds opt-in per-component keys. Maps without them (p1) behave exactly as before.

- `rename: 'New'`: the JSX tag (opening and closing, `UI.Old` namespace form too) and the import specifier become
  `New`. A specifier from exactly `@boffmedia/ui` is renamed in place (dropped if `New` is already imported there).
  From any other ui module (`@boffmedia/ui/datakit`, a `uiAliases` path) it is removed (comma and whitespace
  included; the whole declaration when it was the only specifier) and `New` is appended to the first non-type
  `import { ... } from "@boffmedia/ui"` (multi-line clauses keep indentation and trailing comma), or a new import is
  inserted after the last import (file's quote char, semicolons and newline style). `Old as X` keeps `X` in JSX
  and becomes `New as X`. If `New` is already bound to something else at top level: `collision` is reported and
  nothing is edited for that component in that file. Entries with `rename` are never applied inside `packages/ui/src`.
- `boolToEnum: { small: ['size', 'md'] }`: bare `small` / `small={true}` becomes `size="md"`, `small={false}` is
  removed, any other expression is reported (`computed`).
- `addIfMissing: { size: '"md"', h: '{62}' }`: inserts ` size="md"` right after the tag name when no such attribute
  exists after the other rewrites. With a spread present it is reported (`spread`) instead.
- `valuesDeep: true`: `values` also reach string leaves inside ternaries, parentheses and both operands of
  `??` / `||`; any other non-literal leaf is reported (`computed`).
- `reportRename: 'New'`: no rewrite; every import specifier (`import-ref`), JSX use (`jsx-ref`) and other identifier
  (`identifier-ref`) is reported. Non-JSX references to a `rename` component are reported as `identifier-ref` too.
- Map level: `uiAliases: [specifier]` (treated exactly like `@boffmedia/ui`), `uiAliasFiles: [repo-relative path
  without extension]` (any relative or `@/` import that resolves to it counts), `skip: [path]` (extra skipped paths).
- Object-literal keys (`objectKeys`) are reported, never rewritten.

Phase 2 specifics: `DkStat` `small` maps to `size="md"` (not `sm`, amendment am2), and every `DkStat` gets
`size="md"` because `StatChip` defaults to `sm`. Showcase strings such as `code="<DkSeg ...>"` are not JSX and are
not touched.

Run (write only after the kit components are gone; dry first):

```
node scripts/codemods/rename-ui-props.mjs --map p2 --dry   # all four default roots
node scripts/codemods/rename-ui-props.mjs --map p2         # rewrites in place
```

The output ends with `reports per root`. A second run must report 0 changes (reports remain until fixed by hand).

### p2 fixtures

`__fixtures__/p2-sample*.tsx` each have a `.expected.tsx` twin (several files because the import cases
exclude each other: in-place, move to an existing import, no ui import, alias, multi-line, collision, merge).
Check (copy only the inputs to a temp dir, never write in place):

```
T=$(mktemp -d)
for f in scripts/codemods/__fixtures__/p2-sample*.tsx; do case $f in *.expected.tsx) ;; *) cp "$f" "$T";; esac; done
node scripts/codemods/rename-ui-props.mjs --map p2 --root "$T"
for f in "$T"/p2-sample*.tsx; do diff "$f" "scripts/codemods/__fixtures__/$(basename "$f" .tsx).expected.tsx"; done   # empty
node scripts/codemods/rename-ui-props.mjs --map p2 --root "$T" | grep "total changes"                             # 0 in 0 files
```

## Map p3 (`maps/p3-platform.mjs`)

Phase 3 (platform refresh). No new engine options: it uses `values` + `valuesDeep`, `attrs` and `uiAliasFiles`
(the admin kit files `av-kit` and `av-data`, matched by relative or `@/` import).

| Component | Rewrite |
|---|---|
| `AvPill`, `AvProgressBar` | `tone`: `green` -> `ok`, `amber` -> `warn`, `rose` -> `bad`, `muted` / `default` -> `neutral` |
| `AvAlert` | `tone`: `error` -> `bad`, `warning` -> `warn`, `success` -> `ok` |
| `AvSectionHead`, `AvJobPanel` | `desc` -> `description` |

A tone that comes from a map lookup (`STATUS_TONE[x]`) or a variable is reported as `computed`; those maps are
fixed by hand (`Record<string, Tone>`, or `statusBadge()` from `events/status-map`). A `&&` operand is neither
rewritten nor reported (the engine reaches ternaries, parentheses and `??` / `||` only): `pnpm type-check` finds
those once `av-kit` narrows `tone` to `Tone`. The by-hand renames (`on` -> `checked`, `active` -> `selected` /
`current`, `deltaTone`) are listed in the plan's `codemod.manual_sites`.

The write pass has run and `--dry` now reports 0 changes; the 9 remaining `computed` reports are map lookups already typed as `Tone` by hand.

```
node scripts/codemods/rename-ui-props.mjs --map p3 --dry --root apps/web/src
node scripts/codemods/rename-ui-props.mjs --map p3 --root apps/web/src
```

Fixture: `__fixtures__/p3-sample.tsx` and `p3-sample.expected.tsx` (literals, ternaries, computed and spread
reports, attribute rename, alias import). Check with the same recipe as p2 (copy the input to a temp dir):

```
T=$(mktemp -d); cp scripts/codemods/__fixtures__/p3-sample.tsx "$T"
node scripts/codemods/rename-ui-props.mjs --map p3 --root "$T"
diff "$T/p3-sample.tsx" scripts/codemods/__fixtures__/p3-sample.expected.tsx    # empty
node scripts/codemods/rename-ui-props.mjs --map p3 --root "$T" | grep "total changes"   # 0 in 0 files
```

## Map p4 (`maps/p4-tools.mjs`)

Phase 4 (tools refresh). No new engine options: per-component `attrs` plus `uiAliasFiles` (never the blanket
`kits` list, which would rename `BxPlate.active` that frozen `BattleCanvas` passes). `skip` lists the frozen files.

| Component | Rewrite |
|---|---|
| `TogglePill`, `MhTypeChip`, `TbTypeChip`, `RegionChip`, `ConsoleChip`, `PreviewButton` | `on` -> `selected` |
| `MhItem`, `MhEquipItem`, `MewIconButton` | `active` -> `selected` |
| `MhSlot` | `active` -> `current` |

Matched through the kit files in `uiAliasFiles` (relative or `@/` import that resolves to one, barrels and the misc
`ct-kit` / `my-kit` re-exports included). In-file uses inside a kit's own file and the by-hand sites are listed in the
plan's `codemod.manual_sites`. The write pass belongs to group Z, which then deletes the deprecated `on` / `active`
aliases from the kit adapters; `--dry` must report 0 after that.

```
node scripts/codemods/rename-ui-props.mjs --map p4 --dry --root packages/tools
node scripts/codemods/rename-ui-props.mjs --map p4 --dry --root apps/web/src
node scripts/codemods/rename-ui-props.mjs --map p4 --dry --root apps/desktop/src
```

Fixture: `__fixtures__/p4-sample.tsx` and `p4-sample.expected.tsx` (on / active renames, `MhSlot` -> `current`, aliased
import, barrel import, spread report, `BxPlate.active` left alone). Its kit imports are relative, so check it from a
sibling folder of `__fixtures__` (same depth), then remove the folder:

```
T=scripts/codemods/__p4-check; mkdir $T; cp scripts/codemods/__fixtures__/p4-sample.tsx $T/
node scripts/codemods/rename-ui-props.mjs --map p4 --root "$T"
diff $T/p4-sample.tsx scripts/codemods/__fixtures__/p4-sample.expected.tsx    # empty
node scripts/codemods/rename-ui-props.mjs --map p4 --root "$T" | grep "total changes"   # 0 in 0 files
rm -r $T
```

### Workspace-package imports

A specifier that names a workspace package (`@boffmedia/tools-*`, or a sub-path such as
`@boffmedia/tools-mhwilds/ui/mh-kit`) is resolved through the package's own `package.json` (`exports`,
including `./*` patterns, else `types` / `main`), read once from every `packages/**` package. The imported
name is then followed through `export { X } from` and `export * from` chains; if any file on the chain is in the
map's `uiAliasFiles`, the import binds like a relative one. Fixture: `__fixtures__/p4-sample-pkg.tsx` and
`p4-sample-pkg.expected.tsx` (copy into a sibling folder of `__fixtures__`, run `--map p4`, diff, remove). Before
this resolver such imports reported 0 changes.
