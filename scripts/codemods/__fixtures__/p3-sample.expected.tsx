import { AvAlert, AvPill, AvProgressBar, AvSectionHead } from "@/app/(boffmedia)/admin/_components/ui/av-kit"
import { AvJobPanel } from "@/app/(boffmedia)/admin/_components/ui/av-data"

const TONES: Record<string, string> = { a: "green" }

export const Sample = ({ on, status, rest }: { on: boolean; status: string; rest: object }) => (
  <>
    {/* literal values */}
    <AvPill tone="ok">a</AvPill>
    <AvPill tone="warn">b</AvPill>
    <AvPill tone="bad">c</AvPill>
    <AvPill tone="neutral">d</AvPill>
    <AvPill tone="neutral">e</AvPill>
    <AvPill tone="accent">f</AvPill>
    {/* ternary and fallback leaves */}
    <AvPill tone={on ? "ok" : "neutral"}>g</AvPill>
    <AvPill tone={status === "x" ? "warn" : on ? "bad" : "neutral"}>h</AvPill>
    <AvPill tone={on ? ("ok") : "neutral"}>i</AvPill>
    {/* computed: reported, never rewritten */}
    <AvPill tone={TONES[status]}>j</AvPill>
    <AvPill tone={status}>k</AvPill>
    {/* spread: reported */}
    <AvPill {...rest}>l</AvPill>
    {/* the other components */}
    <AvProgressBar value={3} tone="bad" />
    <AvAlert tone="bad" title="t">m</AvAlert>
    <AvAlert tone={on ? "warn" : "ok"}>n</AvAlert>
    <AvAlert tone="info">o</AvAlert>
    <AvSectionHead title="t" description="d" />
    <AvJobPanel title="t" description="d">p</AvJobPanel>
  </>
)
