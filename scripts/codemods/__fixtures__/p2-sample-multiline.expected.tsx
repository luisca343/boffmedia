import {
  Icon,
  Button,
  Seg,
  Skeleton,
} from "@boffmedia/ui"
import {
  DkSprite,
} from "@boffmedia/ui/datakit"

export const M = () => (
  <>
    <Seg options={[]} value="" onChange={() => {}} />
    <Skeleton h={62} />
    <DkSprite name="x" />
    <Icon name="x" />
    <Button />
  </>
)
