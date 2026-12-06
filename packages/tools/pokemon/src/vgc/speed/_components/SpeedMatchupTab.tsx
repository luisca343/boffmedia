"use client";

import { useEffect, useMemo, useState } from "react";
import { useVgcT } from "../../i18n";
import type { Translate } from "@boffmedia/ui/i18n";
import { cn } from "@boffmedia/ui/cn";
import { Badge, Button, CAPTION, Chip, IconButton } from "@boffmedia/ui"
import { DkSprite } from "@boffmedia/ui/datakit";
import { spriteUrl, handleSpriteError } from "../../tracker-core/types";
import { SpeedTierEntry } from "../../service";
import { applyMods, compareSpeed, DEFAULT_MODIFIERS, Modifiers } from "../../speedCalc";
import { SpdPanel, SpdInput, SpdMonSearch, SpdModifiers } from "./SpdKit";

interface TeamMember {
  id: string;
  name: string;
  speed: string;
  mods: Modifiers;
}

interface OpponentState {
  name: string;
  speed: string;
  pokemon: SpeedTierEntry | null;
  mods: Modifiers;
}

interface Props {
  speedTiers: SpeedTierEntry[];
  loading: boolean;
  prefillEntry: SpeedTierEntry | null;
  onPrefillConsumed: () => void;
}

function newMember(): TeamMember {
  return { id: crypto.randomUUID(), name: "", speed: "", mods: DEFAULT_MODIFIERS };
}

function calcEffective(speed: string, mods: Modifiers): number | null {
  const v = parseInt(speed, 10);
  if (isNaN(v) || v <= 0) return null;
  return applyMods(v, mods, true);
}

function ResultBadge({ mySpeed, opponentSpeed, t }: { mySpeed: number; opponentSpeed: number; t: Translate }) {
  const result = compareSpeed(mySpeed, opponentSpeed);
  const diff = mySpeed - opponentSpeed;
  const tone = result === "faster" ? "ok" : result === "slower" ? "bad" : "warn";
  const label = result === "faster" ? `▲ ${t("faster")} +${diff}` : result === "slower" ? `▼ ${t("slower")} ${diff}` : `= ${t("tie")}`;
  return <Badge tone={tone} size="lg">{label}</Badge>;
}

export function SpeedMatchupTab({ speedTiers, loading, prefillEntry, onPrefillConsumed }: Props) {
  const t = useVgcT("speedComparison");

  const [opponent, setOpponent] = useState<OpponentState>({ name: "", speed: "", pokemon: null, mods: DEFAULT_MODIFIERS });
  const [team, setTeam] = useState<TeamMember[]>([newMember(), newMember(), newMember()]);

  useEffect(() => {
    if (prefillEntry) {
      setOpponent({ name: prefillEntry.name, speed: String(prefillEntry.speedTiers.max), pokemon: prefillEntry, mods: DEFAULT_MODIFIERS });
      onPrefillConsumed();
    }
  }, [prefillEntry]);

  const opponentEffective = useMemo(() => calcEffective(opponent.speed, opponent.mods), [opponent.speed, opponent.mods]);

  const selectPokemon = (p: SpeedTierEntry) =>
    setOpponent((prev) => ({ ...prev, name: p.name, speed: String(p.speedTiers.max), pokemon: p }));

  const clearOpponent = () => setOpponent({ name: "", speed: "", pokemon: null, mods: DEFAULT_MODIFIERS });

  const updateMember = (id: string, update: Partial<Omit<TeamMember, "id">>) =>
    setTeam((prev) => prev.map((m) => (m.id === id ? { ...m, ...update } : m)));
  const addMember = () => team.length < 6 && setTeam((prev) => [...prev, newMember()]);
  const removeMember = (id: string) => setTeam((prev) => prev.filter((m) => m.id !== id));

  const refSpeeds = useMemo(() => {
    const p = opponent.pokemon;
    if (!p) return [];
    const chips: { label: string; value: number }[] = [
      { label: "0/N", value: p.speedTiers.min },
      { label: "0/+", value: p.speedTiers.minPlus },
      { label: "252/N", value: p.speedTiers.max },
      { label: "252/+", value: p.speedTiers.maxPlus },
    ];
    if (p.speedTiers.scarf !== null) {
      chips.push({ label: "Scarf", value: p.speedTiers.scarf });
      if (p.speedTiers.scarfPlus !== null) chips.push({ label: "Scarf+", value: p.speedTiers.scarfPlus });
    }
    return chips;
  }, [opponent.pokemon]);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_2fr]">
      {/* Opponent */}
      <SpdPanel icon="target" title={t("opponentTitle")} bodyClassName="grid gap-[0.875rem]">
        <SpdMonSearch
          speedTiers={speedTiers}
          loading={loading}
          selectedName={opponent.name}
          onSelect={selectPokemon}
          onClear={clearOpponent}
          placeholder={t("opponentSearch")}
        />

        {refSpeeds.length > 0 && (
          <div className="grid gap-[0.375rem]">
            <span className={cn(CAPTION, "text-txt-dim")}>{t("referenceSpeed")}</span>
            <div className="flex flex-wrap gap-1.5">
              {refSpeeds.map((chip) => (
                <Chip
                  key={chip.label}
                  selected={opponent.speed === String(chip.value)}
                  onClick={() => setOpponent((prev) => ({ ...prev, speed: String(chip.value) }))}
                >
                  {chip.label}: {chip.value}
                </Chip>
              ))}
            </div>
          </div>
        )}

        <div className="grid gap-[0.375rem]">
          <span className={cn(CAPTION, "text-txt-dim")}>{t("opponentManual")}</span>
          <SpdInput icon="bolt" type="number" value={opponent.speed} onChange={(v) => setOpponent((prev) => ({ ...prev, speed: v }))} placeholder={t("opponentSpeedPlaceholder")} className="w-full" />
        </div>

        <div className="grid gap-[0.375rem]">
          <span className={cn(CAPTION, "text-txt-dim")}>{t("opponentModifiers")}</span>
          <SpdModifiers modifiers={opponent.mods} onChange={(m) => setOpponent((prev) => ({ ...prev, mods: m }))} />
        </div>

        <div className="border border-solid border-line bg-base px-4 py-4 text-center">
          <div className={cn(CAPTION, "mb-1 text-txt-dim")}>{t("effectiveSpeed")}</div>
          <div className="font-display text-44 font-extrabold italic leading-none tabular-nums text-txt">{opponentEffective !== null ? opponentEffective : "—"}</div>
          {opponent.name && <div className="mt-1.5 font-mono text-11 text-txt-muted">{opponent.name}</div>}
        </div>
      </SpdPanel>

      {/* My team */}
      <SpdPanel
        icon="users"
        title={`${t("myTeamTitle")} (${team.length}/6)`}
        aside={
          <Button size="sm" voice="quiet" variant="ghost" onClick={() => setTeam(team.map((m) => ({ ...m, name: "", speed: "", mods: DEFAULT_MODIFIERS })))} className="hover:text-bad">
            {t("clearTeam")}
          </Button>
        }
        bodyClassName="p-0"
      >
        <div className="divide-y divide-[color-mix(in_srgb,var(--line)_60%,transparent)]">
          {team.map((member, idx) => {
            const effective = calcEffective(member.speed, member.mods);
            return (
              <div key={member.id} className="grid gap-2.5 px-[0.875rem] py-3">
                <div className="flex items-center gap-2">
                  <span className="w-4 flex-none text-center font-mono text-11 text-txt-dim">{idx + 1}</span>
                  <SpdInput value={member.name} onChange={(v) => updateMember(member.id, { name: v })} placeholder={t("teamMemberName")} className="flex-1" />
                  <SpdInput type="number" value={member.speed} onChange={(v) => updateMember(member.id, { speed: v })} placeholder={t("teamMemberSpeed")} className="w-28" />
                  <IconButton name="x" size="sm" voice="quiet" variant="ghost" aria-label={t("removeMember")} onClick={() => removeMember(member.id)} className="flex-none hover:text-bad" />
                </div>
                <div className="flex flex-wrap items-center gap-3 pl-6">
                  <span className={cn(CAPTION, "text-txt-dim")}>{t("effectiveSpeed")}</span>
                  <span className="min-w-[2.5rem] font-mono text-18 font-bold tabular-nums text-txt">
                    {effective !== null ? effective : <span className="text-15 text-txt-dim">—</span>}
                  </span>
                  {opponentEffective !== null && effective !== null && <ResultBadge mySpeed={effective} opponentSpeed={opponentEffective} t={t} />}
                  {opponentEffective === null && <span className="font-mono text-11 italic text-txt-dim">{t("noOpponent")}</span>}
                  {member.name && (
                    <DkSprite src={spriteUrl(member.name)} alt={member.name} size={22} onError={handleSpriteError} className="ml-auto" />
                  )}
                </div>
                <div className="pl-6">
                  <SpdModifiers modifiers={member.mods} onChange={(m) => updateMember(member.id, { mods: m })} />
                </div>
              </div>
            );
          })}
        </div>
        {team.length < 6 && (
          <div className="border-t border-solid border-line px-[0.875rem] py-3">
            <Button size="sm" voice="quiet" variant="ghost" icon="plus" onClick={addMember}>
              {t("addMember")}
            </Button>
          </div>
        )}
      </SpdPanel>
    </div>
  );
}
