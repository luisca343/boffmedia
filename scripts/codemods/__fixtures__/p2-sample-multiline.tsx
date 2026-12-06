import {
  Icon,
  Button,
} from "@boffmedia/ui"
import {
  DkSprite,
  DkSeg,
  DkSkel,
} from "@boffmedia/ui/datakit"

export const M = () => (
  <>
    <DkSeg options={[]} value="" onChange={() => {}} />
    <DkSkel />
    <DkSprite name="x" />
    <Icon name="x" />
    <Button />
  </>
)
