import { AvAlert, AvPill, AvProgressBar, AvSectionHead } from "@/app/(boffmedia)/admin/_components/ui/av-kit"
import { AvJobPanel } from "@/app/(boffmedia)/admin/_components/ui/av-data"

const TONES: Record<string, string> = { a: "green" }

export const Sample = ({ on, status, rest }: { on: boolean; status: string; rest: object }) => (
  <>
    {/* literal values */}
    <AvPill tone="green">a</AvPill>
    <AvPill tone="amber">b</AvPill>
    <AvPill tone="rose">c</AvPill>
    <AvPill tone="muted">d</AvPill>
    <AvPill tone="default">e</AvPill>
    <AvPill tone="accent">f</AvPill>
    {/* ternary and fallback leaves */}
    <AvPill tone={on ? "green" : "muted"}>g</AvPill>
    <AvPill tone={status === "x" ? "amber" : on ? "rose" : "default"}>h</AvPill>
    <AvPill tone={on ? ("green") : "muted"}>i</AvPill>
    {/* computed: reported, never rewritten */}
    <AvPill tone={TONES[status]}>j</AvPill>
    <AvPill tone={status}>k</AvPill>
    {/* spread: reported */}
    <AvPill {...rest}>l</AvPill>
    {/* the other components */}
    <AvProgressBar value={3} tone="rose" />
    <AvAlert tone="error" title="t">m</AvAlert>
    <AvAlert tone={on ? "warning" : "success"}>n</AvAlert>
    <AvAlert tone="info">o</AvAlert>
    <AvSectionHead title="t" desc="d" />
    <AvJobPanel title="t" desc="d">p</AvJobPanel>
  </>
)
