// Route-local Pokédex primitive library. Import from the barrel, never a deep
// path. Presentational only — props in, no data-fetching. Built on the `pk-*`
// design tokens (tailwind.config.ts) + data-driven inline colours.
export { TypeChip, TypeChips, TypeGlyph, useTypeLabel, type TypeChipSize } from "./TypeChip"
export { StatusPill } from "./StatusPill"
export { TypeFilter } from "./TypeFilter"
export { PokeballIcon } from "./PokeballIcon"
export { Button, buttonClass, PRESSED, type ButtonProps, type ButtonVariant, type ButtonSize } from "./Button"
export { IconButton } from "./IconButton"
export { Input, inputClass, type InputProps, type InputSize } from "./Input"
export { FilterChip } from "./FilterChip"
export { Segmented, SegmentButton, segmentClass, type SegmentedOption, type SegmentedVariant } from "./Segmented"
