import { Button, StatChip as Kpi } from "@boffmedia/ui"

export const K = ({ n }: { n: string }) => (
  <Kpi value={n} label="n" size="md" tone="ok">
    <Button />
  </Kpi>
)
