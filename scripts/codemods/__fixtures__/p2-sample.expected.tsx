import { DkBarList, DkChip, Empty, DkPin, Seg, Skeleton, SkeletonStack, StatChip, DkTitle, Icon } from "@boffmedia/ui"
import type { DkSegOption } from "@boffmedia/ui"

const options: DkSegOption[] = [{ value: "a", label: "A" }]
const Picker = DkSeg
const bars = [{ name: "x", pct: 1, lead: <i /> }]

export function Demo({ a, b, t, p, x, pinned, rows }: any) {
  return (
    <div>
      {/* keep me */}
      <Seg options={options} value="a" onChange={() => {}} />
      <Seg options={options} value="a" onChange={() => {}}></Seg>
      <StatChip value="1" label="a" size="md" tone="ok" />
      <StatChip size="md" value="2" label="b" />
      <StatChip value="3" label="c" size="md" tone="bad" />
      <StatChip size="md" value="4" label="d" />
      <StatChip size="md" value="5" label="e" tone={a ? "ok" : b ? "bad" : "neutral"} />
      <StatChip size="md" value="6" label="f" tone={t ?? "ok"} />
      <StatChip size="md" value="7" label="g" tone={(a && "accent") || "bad"} />
      <StatChip size="md" value="8" label="h" tone={t} />
      <StatChip value="9" label="i" small={x} />
      <StatChip {...p} />
      <StatChip value="10" label="j" size="sm" tone="accent" />
      <Empty size="panel" icon="inbox" title="t" description="x">
        kids
      </Empty>
      <Empty icon="inbox" title="t" size="inline" />
      <DkPin checked={pinned} />
      <DkPin checked />
      <Skeleton h={62} />
      <Skeleton h={40} className="a" />
      <SkeletonStack rows={rows} h={30} />
      <DkTitle title="x" description="y" />
      <DkBarList items={[{ name: "n", pct: 2, lead: <Icon name="x" /> }]} />
      <DkChip icon="users">3</DkChip>
    </div>
  )
}
