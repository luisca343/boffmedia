'use client';

import { useId, useMemo, useState } from 'react';
import { useVgcT } from "../../i18n";
import { cn } from '@boffmedia/ui/cn';
import { CAPTION, CARD_HIT, Chip, Icon } from "@boffmedia/ui"
import { calcStat, importPaste } from '@boffmedia/battle-core';
import { Dex } from '@pkmn/dex';
import type { MatchSlot, TeamPreset } from '../../tracker-core/types';
import { spriteUrl, handleSpriteError } from '../../tracker-core/types';
import { useLegalPokemon } from '../../damage-calculator/_hooks/useLegalPokemon';
import { calcSpeedStat, applyMods, compareSpeed } from '../../speedCalc';
import { SpeedFlagChips } from '../../_components/SpeedFlagChips';

interface Props {
  slots: MatchSlot[];
  regulationId: string;
  teamPreset?: TeamPreset | null;
}

const EV_PRESETS = [
  { label: '0N', evs: 0, nature: 1.0 },
  { label: '0+', evs: 0, nature: 1.1 },
  { label: '252N', evs: 252, nature: 1.0 },
  { label: '252+', evs: 252, nature: 1.1 },
] as const;

function natureMultiplier(nature?: string) {
  if (!nature) return 1.0;
  const info = Dex.natures.get(nature);
  if (info.exists && info.plus === 'spe') return 1.1;
  if (info.exists && info.minus === 'spe') return 0.9;
  return 1.0;
}

export function SpeedTierWidget({ slots, regulationId, teamPreset }: Props) {
  const t = useVgcT("tracker");
  const uid = useId();
  const tMods = useVgcT("speed.modifiers");
  const legalPokemon = useLegalPokemon(regulationId);
  const [tailwind, setTailwind] = useState(false);
  const [trickRoom, setTrickRoom] = useState(false);
  const [scarf, setScarf] = useState(false);
  const [slotEvs, setSlotEvs] = useState<Record<number, number>>({});
  const [slotNatures, setSlotNatures] = useState<Record<number, number>>({});
  const [opponentBaseSpeed, setOpponentBaseSpeed] = useState<number | ''>('');
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const actualSets = useMemo(() => {
    if (!teamPreset?.exportString) return [];
    return importPaste(teamPreset.exportString) ?? [];
  }, [teamPreset]);

  const rows = slots
    .filter((s) => !!s.speciesName)
    .map((s) => {
      const baseSpe = legalPokemon.find((p) => p.name === s.speciesName)?.baseStats.spe ?? 0;
      const actualSet = actualSets[s.slotIndex];
      const actualEvs = Number(actualSet?.evs?.spe ?? 0);
      const actualNatureName = actualSet?.nature ?? 'Serious';
      const actualNature = natureMultiplier(actualNatureName);
      const hasPresetOverride = Object.prototype.hasOwnProperty.call(slotEvs, s.slotIndex) || Object.prototype.hasOwnProperty.call(slotNatures, s.slotIndex);
      const evs = slotEvs[s.slotIndex] ?? actualEvs;
      const nature = slotNatures[s.slotIndex] ?? actualNature;
      const stat = calcSpeedStat(baseSpe, evs, nature);
      const realSpeed = actualSet
        ? calcStat(
            teamPreset?.regulationId ?? regulationId,
            'spe',
            baseSpe,
            Number(actualSet.ivs?.spe ?? 31),
            actualEvs,
            Number(actualSet.level ?? 50),
            actualNatureName,
          )
        : null;
      const currentSpeed = realSpeed !== null && !hasPresetOverride ? realSpeed : stat;
      const effective = applyMods(currentSpeed, { boost: 0, tailwind, scarf, paralysis: false });
      return { slotIndex: s.slotIndex, name: s.speciesName!, baseSpe, realSpeed, effective, evs, nature, hasPresetOverride };
    })
    .filter((r) => r.baseSpe > 0)
    .sort((a, b) => (trickRoom ? a.effective - b.effective : b.effective - a.effective));

  if (rows.length === 0) return null;

  const maxEff = Math.max(...rows.map((r) => r.effective));
  const minEff = Math.min(...rows.map((r) => r.effective));

  let opponentSpeed: number | null = null;
  if (typeof opponentBaseSpeed === 'number' && opponentBaseSpeed > 0) {
    opponentSpeed = applyMods(calcSpeedStat(opponentBaseSpeed, 0, 1.0), { boost: 0, tailwind, scarf, paralysis: false });
  }

  return (
    <div className="overflow-hidden border border-solid border-line bg-panel">
      <div className="flex items-center justify-between border-b border-solid border-line px-3 py-[0.375rem]">
        <span className={cn(CAPTION, "text-txt-muted")}>{t('speedWidget.label')}</span>
      </div>

      {/* Modifiers */}
      <div className="border-b border-solid border-line px-3 py-1.5">
        <SpeedFlagChips
          chips={[
            { key: 'tailwind', label: tMods('tailwindShort'), title: tMods('tailwind'), active: tailwind, tone: 'info' },
            { key: 'scarf', label: tMods('scarfShort'), title: tMods('scarf'), active: scarf },
            { key: 'trickroom', label: t('speedWidget.trickroom'), title: t('speedWidget.trickroom'), active: trickRoom, tone: 'warn' },
          ]}
          onToggle={(key) => {
            if (key === 'tailwind') setTailwind((v) => !v);
            if (key === 'scarf') setScarf((v) => !v);
            if (key === 'trickroom') setTrickRoom((v) => !v);
          }}
        />
      </div>

      {/* Opponent speed input */}
      <div className="border-b border-solid border-line px-3 py-[0.375rem]">
        <label htmlFor={`${uid}-opp`} className={cn(CAPTION, "mb-1 block text-txt-muted")}>{t('speedWidget.opponentSpeed')}</label>
        <input
          id={`${uid}-opp`}
          type="number"
          min="0"
          max="999"
          value={opponentBaseSpeed}
          onChange={(e) => setOpponentBaseSpeed(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
          placeholder={t('speedWidget.opponentSpeedPlaceholder')}
          className="w-full border border-solid border-line-2 bg-base px-2 py-1 font-mono text-12 text-txt outline-none transition-[border-color] placeholder:text-txt-dim focus:border-accent"
        />
      </div>

      <div className="border-b border-solid border-line px-3 py-1 font-mono text-10 text-txt-dim">{t('speedWidget.presetHint')}</div>

      {/* Rows */}
      {rows.map((row, i) => {
        const isFirst = i === 0;
        const isLast = i === rows.length - 1;
        const barPct = maxEff > minEff ? ((row.effective - minEff) / (maxEff - minEff)) * 100 : 100;
        const nameColor = isFirst ? 'text-ok' : isLast ? 'text-warn' : 'text-txt';
        const comparisonResult = opponentSpeed ? compareSpeed(row.effective, opponentSpeed) : null;
        const comparisonColor = comparisonResult === 'faster' ? 'text-ok' : comparisonResult === 'tie' ? 'text-warn' : 'text-bad';

        return (
          <div key={row.slotIndex}>
            <div className="group relative isolate flex items-center gap-2 px-3 py-1 transition-colors duration-fast ease-std hover:bg-panel-2">
              <button
                type="button"
                className={CARD_HIT}
                aria-expanded={selectedSlot === row.slotIndex}
                aria-labelledby={`${uid}-${row.slotIndex}`}
                onClick={() => setSelectedSlot(selectedSlot === row.slotIndex ? null : row.slotIndex)}
              />
              <div className="absolute inset-y-0 left-0 bg-panel-2" style={{ width: `${barPct}%` }} />
              <img src={spriteUrl(row.name)} alt="" className="relative h-6 w-6 shrink-0 object-contain" onError={handleSpriteError} />
              <div className="relative min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-[0.375rem]">
                  <span id={`${uid}-${row.slotIndex}`} className={cn('truncate text-12', nameColor)}>{row.name}</span>
                  <span className="shrink-0 border border-solid border-line-2 bg-base px-1 py-px font-mono text-10 text-txt-muted">
                    {row.evs}/{row.nature === 1.1 ? '+' : 'N'}
                  </span>
                </div>
              </div>
              <span className="relative shrink-0 text-right font-mono text-10 leading-[1.15] tabular-nums text-txt-dim">
                <span className="block text-10 uppercase tracking-caps">{t('speedWidget.baseShort')}</span>
                <span className="text-txt-muted">{row.baseSpe}</span>
              </span>
              {row.realSpeed !== null && (
                <span className="relative shrink-0 text-right font-mono text-10 leading-[1.15] tabular-nums text-info">
                  <span className="block text-10 uppercase tracking-caps">{t('speedWidget.realShort')}</span>
                  {row.realSpeed}
                </span>
              )}
              <span className="relative shrink-0 text-right font-mono text-12 leading-[1.15] tabular-nums text-txt">
                <span className="block text-10 uppercase tracking-caps text-txt-dim">
                  {row.realSpeed !== null ? t('speedWidget.currentShort') : t('speedWidget.calculatedShort')}
                </span>
                {row.effective}
              </span>
              {opponentSpeed !== null && (
                <span className={cn('relative shrink-0 font-mono text-10 tabular-nums', comparisonColor)}>
                  {comparisonResult === 'faster' ? '+' : comparisonResult === 'tie' ? '=' : ''}
                  {opponentSpeed}
                </span>
              )}
              {selectedSlot === row.slotIndex && <Icon name="chevronDown" size={14} className="relative text-txt-muted" />}
            </div>

            {selectedSlot === row.slotIndex && (
              <div className="flex flex-wrap gap-1.5 border-t border-solid border-line bg-base px-3 py-2">
                {row.realSpeed !== null && (
                  <Chip
                    selected={!row.hasPresetOverride}
                    tone="info"
                    onClick={() => {
                      setSlotEvs((current) => {
                        const next = { ...current };
                        delete next[row.slotIndex];
                        return next;
                      });
                      setSlotNatures((current) => {
                        const next = { ...current };
                        delete next[row.slotIndex];
                        return next;
                      });
                    }}
                  >
                    {t('speedWidget.realPreset')}
                  </Chip>
                )}
                {EV_PRESETS.map((preset) => (
                  <Chip
                    key={preset.label}
                    selected={row.hasPresetOverride && row.evs === preset.evs && row.nature === preset.nature}
                    onClick={() => {
                      setSlotEvs({ ...slotEvs, [row.slotIndex]: preset.evs });
                      setSlotNatures({ ...slotNatures, [row.slotIndex]: preset.nature });
                    }}
                  >
                    {preset.label}
                  </Chip>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
