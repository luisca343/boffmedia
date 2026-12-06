import { Button } from "@boffmedia/ui"
import { DkStat as Kpi } from "@/components/boffmedia/ui/tools/datakit"

export const K = ({ n }: { n: string }) => (
  <Kpi value={n} label="n" small tone="pos">
    <Button />
  </Kpi>
)
