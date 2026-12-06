import { DkBarList, DkChip, DkEmpty, DkPin, DkSeg, DkSkel, DkSkelList, DkStat, DkTitle, Icon } from "@boffmedia/ui"
import type { DkSegOption } from "@boffmedia/ui"

const options: DkSegOption[] = [{ value: "a", label: "A" }]
const Picker = DkSeg
const bars = [{ name: "x", pct: 1, lead: <i /> }]

export function Demo({ a, b, t, p, x, pinned, rows }: any) {
  return (
    <div>
      {/* keep me */}
      <DkSeg options={options} value="a" onChange={() => {}} />
      <DkSeg options={options} value="a" onChange={() => {}}></DkSeg>
      <DkStat value="1" label="a" small tone="pos" />
      <DkStat value="2" label="b" />
      <DkStat value="3" label="c" small={true} tone="neg" />
      <DkStat value="4" label="d" small={false} />
      <DkStat value="5" label="e" tone={a ? "pos" : b ? "neg" : "neutral"} />
      <DkStat value="6" label="f" tone={t ?? "pos"} />
      <DkStat value="7" label="g" tone={(a && "accent") || "neg"} />
      <DkStat value="8" label="h" tone={t} />
      <DkStat value="9" label="i" small={x} />
      <DkStat {...p} />
      <DkStat value="10" label="j" size="sm" tone="accent" />
      <DkEmpty icon="inbox" title="t" lead="x">
        kids
      </DkEmpty>
      <DkEmpty icon="inbox" title="t" size="inline" />
      <DkPin on={pinned} />
      <DkPin on />
      <DkSkel />
      <DkSkel h={40} className="a" />
      <DkSkelList rows={rows} h={30} />
      <DkTitle title="x" sub="y" />
      <DkBarList items={[{ name: "n", pct: 2, lead: <Icon name="x" /> }]} />
      <DkChip icon="users">3</DkChip>
    </div>
  )
}
