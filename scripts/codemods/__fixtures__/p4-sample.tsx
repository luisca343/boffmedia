// Run from a sibling folder of __fixtures__ (see README) so the relative kit imports resolve.
import { TogglePill } from "../../../packages/tools/pokemon/src/vgc/damage-calculator/_components/ui/TogglePill"
import { MhSlot, MhTypeChip } from "../../../packages/tools/mhwilds/src/ui/mh-kit"
import { MewIconButton as IconBtn } from "../../../packages/tools/mewgenics/src/mew-kit"
import { PreviewButton } from "../../../packages/tools/minecraft/src/ui"
import { BxPlate } from "./bx-kit"

export const Sample = ({ pressed, slot, rest }: { pressed: boolean; slot: number; rest: object }) => (
  <>
    {/* on -> selected */}
    <TogglePill on label="a" />
    <TogglePill on={pressed} label="b" />
    <MhTypeChip on={pressed && slot > 1} />
    {/* active -> current (MhSlot) */}
    <MhSlot active={slot === 0} />
    {/* aliased import keeps its local name; active -> selected */}
    <IconBtn active={pressed} label="c" />
    {/* alias import through the minecraft ui barrel */}
    <PreviewButton on={pressed} />
    {/* spread is left alone */}
    <TogglePill {...rest} />
    {/* already renamed, and an unrelated prop named on */}
    <TogglePill selected={pressed} />
    {/* BxPlate keeps active: frozen BattleCanvas passes it, and bx-kit is not in the alias list */}
    <BxPlate active={pressed} />
  </>
)
