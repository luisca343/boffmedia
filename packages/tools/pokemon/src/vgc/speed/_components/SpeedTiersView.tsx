"use client";

import { Suspense, useState, useEffect } from "react";
import { useVgcNav, VgcRoot } from "../../routing";
import { useVgcT } from "../../i18n";
import { DkApp, DkBody, DkSelect } from "@boffmedia/ui/datakit";
import { ToolHeader } from "@boffmedia/ui";
import { HeaderTabs } from "../../../header-tabs";
import { VgcService, ChampionsRegulation, SpeedTierEntry } from "../../service";
import { SpeedTiersTab } from "../_components/SpeedTiersTab";
import { SpeedMatchupTab } from "../_components/SpeedMatchupTab";

type Tab = "tiers" | "matchup";

function cleanRegName(name: string): string {
  return name.replace(/\[Gen 9 Champions\]\s*/i, "");
}

function SpeedPageContent() {
  const t = useVgcT("speed");
  const { query: searchParams } = useVgcNav();
  const router = useVgcNav();
  const { path: pathname } = useVgcNav();

  const tab = (searchParams.get("tab") as Tab | null) ?? "tiers";

  const [regulations, setRegulations] = useState<ChampionsRegulation[]>([]);
  const [selectedReg, setSelectedReg] = useState("vgc2026regma");
  const [speedTiers, setSpeedTiers] = useState<SpeedTierEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // Cross-tab prefill: entry selected in Tiers tab → sent to Matchup tab
  const [prefillEntry, setPrefillEntry] = useState<SpeedTierEntry | null>(null);

  useEffect(() => {
    VgcService.getChampionsRegulations()
      .then((res) => {
        const regs = res.data ?? [];
        setRegulations(regs);
        if (regs.length > 0 && !regs.find((r) => r.id === selectedReg)) {
          setSelectedReg(regs[0].id);
        }
      })
      .catch(() => {});
    // selectedReg intentionally excluded — only run on mount

  }, []);

  useEffect(() => {
    setLoading(true);
    setError(false);
    VgcService.getChampionsSpeedTiers(selectedReg)
      .then((res) => setSpeedTiers(res.data ?? []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [selectedReg]);

  const setTab = (next: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "tiers") params.delete("tab");
    else params.set("tab", next);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  };

  const handleSelectForMatchup = (entry: SpeedTierEntry) => {
    setPrefillEntry(entry);
    setTab("matchup");
  };

  const regList: ChampionsRegulation[] =
    regulations.length > 0
      ? regulations
      : (["vgc2026regma", "vgc2026regmabo3", "bssregma"].map((id) => ({ id, name: id })) as ChampionsRegulation[]);

  return (
    <DkApp className="min-w-0">
      <ToolHeader
        density="bar"
        title={t("barTitle")}
        tabs={
          <HeaderTabs
            aria-label={t("barTitle")}
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "tiers", label: t("tabs.tiers") },
              { value: "matchup", label: t("tabs.matchup") },
            ]}
          />
        }
        context={
          <DkSelect
            value={selectedReg}
            label={t("regulation")}
            className="w-full sm:w-auto"
            minWidth="10rem"
            onChange={setSelectedReg}
            options={regList.map((r) => ({ value: r.id, label: cleanRegName(r.name) }))}
          />
        }
      />

      <DkBody>
        {tab === "tiers" ? (
          <SpeedTiersTab speedTiers={speedTiers} loading={loading} error={error} onSelectForMatchup={handleSelectForMatchup} />
        ) : (
          <SpeedMatchupTab speedTiers={speedTiers} loading={loading} prefillEntry={prefillEntry} onPrefillConsumed={() => setPrefillEntry(null)} />
        )}
      </DkBody>
    </DkApp>
  );
}

function SpeedScreen() {
  return (
    <Suspense>
      <SpeedPageContent />
    </Suspense>
  );
}

/**
 * The registry mounts this component straight out of the manifest, so it brings
 * its own router root. Under a host that already provided one (apps/web wraps
 * its routes in `VgcNavProvider`) this is a pass-through — see `VgcRoot`.
 */
export function SpeedTiersView() {
  return (
    <VgcRoot initialHref="/pokemon/vgc/speed">
      <SpeedScreen />
    </VgcRoot>
  )
}
