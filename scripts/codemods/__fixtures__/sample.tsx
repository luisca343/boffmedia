import { Badge as B, Chip, IconButton, StatChip, ToolStrip, Select, Banner, OptionGroup } from "@boffmedia/ui"
import * as UI from "@boffmedia/ui"
import { Other } from "./other"

const opts = [{ id: "a", desc: "x" }]

export function Demo({ t, flag, p }: any) {
  return (
    <div>
      {/* keep me */}
      <B tone="default">a</B>
      <B tone='new'>b</B>
      <B tone="live" />
      <B tone={flag ? "live" : "new"} />
      <B tone={p} {...p} />
      <Chip on={flag} />
      <IconButton name="x" label={t("a")} />
      <StatChip variant="chip" tone="used" />
      <StatChip
        variant="tile"
      />
      <ToolStrip sub={<i />} tone="sub" />
      <Select ariaLabel="s" hint="h" />
      <UI.Banner tone={"error"} />
      <Banner tone="success" />
      <OptionGroup ariaLabel="g" options={[{ id: 1, desc: "d" }]} />
      <Other tone="default" on />
    </div>
  )
}
