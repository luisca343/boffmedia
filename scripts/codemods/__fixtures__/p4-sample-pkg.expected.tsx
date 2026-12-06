// Workspace-package imports (m8): the resolver follows the package name to its source entry and through
// re-exports, so a map component imported by package name is rewritten too.
import { PreviewButton } from "@boffmedia/tools-minecraft/ui"
import { MhSlot } from "@boffmedia/tools-mhwilds/ui/mh-kit"
import { TogglePill } from "@boffmedia/tools-pokemon/vgc/damage-calculator/_components/ui/TogglePill"
import { Chip } from "@boffmedia/ui"
import { SomethingElse } from "@boffmedia/tools-pokemon"

export const Sample = ({ pressed, slot }: { pressed: boolean; slot: number }) => (
  <>
    <PreviewButton selected={pressed} />
    <MhSlot current={slot === 0} />
    <TogglePill selected={pressed} label="a" />
    <SomethingElse on={pressed} />
    <Chip selected={pressed} />
  </>
)
