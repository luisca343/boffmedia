import { Badge } from "@boffmedia/ui"
import { DkSeg, DkSprite } from "@boffmedia/ui/datakit"

export const Row = () => (
  <Badge tone="ok">
    <DkSeg options={[]} value="" onChange={() => {}} />
    <DkSprite name="x" />
  </Badge>
)
