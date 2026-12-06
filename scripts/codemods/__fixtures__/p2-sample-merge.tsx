import { DkSeg, Seg, Icon } from "@boffmedia/ui"
import { DkStat, DkSprite } from "@boffmedia/ui/datakit"

export const G = () => (
  <>
    <DkSeg options={[]} value="" onChange={() => {}} />
    <Seg options={[]} value="" onChange={() => {}} />
    <DkStat value="1" label="a" />
    <DkSprite name="x" />
    <Icon name="x" />
  </>
)
