'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useVgcNav } from "../../routing";
import { useVgcT } from "../../i18n";
import { cn } from '@boffmedia/ui/cn';
import { Button, CAPTION, Chip, Icon, ToolHeaderButton } from "@boffmedia/ui"
import { DkApp, DkBar, DkBody, DkSub, DkBack, DkTitle, DkSpacer } from '@boffmedia/ui/datakit';
import { usePokemonSearch } from '../../tracker-core/hooks/usePokemonSearch';
import {
  computeSeriesResult,
  seriesScore,
  slotsForGame,
  spriteUrl,
  handleSpriteError,
  isLead,
} from '../../tracker-core/types';
import type { Series, SeriesGame, MatchNote, MatchResult, MatchSlot, OutcomeTag, TeamPreset } from '../../tracker-core/types';
import { TeamPanel } from '../match/TeamPanel';
import { SpeedTierWidget } from '../match/SpeedTierWidget';
import { SeriesNotesPanel } from './SeriesNotesPanel';
import { TrPickChip, TrSub, TR_OUTCOME_ORDER, TR_OUTCOME_TONE, TR_RESULT_TONE, HDR_INPUT_UNDERLINE } from '../_components/ui/tr-ui';

interface Props {
  series: Series;
  sessionId: string;
  regulationId: string;
  teamPreset?: TeamPreset | null;
  onSave: (series: Series) => Promise<void>;
}

export function SeriesWorkspace({ series: initialSeries, sessionId, regulationId, teamPreset, onSave }: Props) {
  const t = useVgcT("tracker");
  const router = useVgcNav();
  const { search } = usePokemonSearch(regulationId);

  const [series, setSeries] = useState<Series>(initialSeries);
  const [activeGame, setActiveGame] = useState<1 | 2 | 3>(1);
  const [opponentNameInput, setOpponentNameInput] = useState(initialSeries.opponentName ?? '');
  const [roundInput, setRoundInput] = useState(initialSeries.roundNumber !== undefined ? String(initialSeries.roundNumber) : '');
  const [archetypeInput, setArchetypeInput] = useState(initialSeries.opponentArchetype ?? '');
  const [isCompleted, setIsCompleted] = useState(!!initialSeries.completedAt);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(null);

  const scheduleAutosave = useCallback(
    (updated: Series) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => onSave(updated), 3_000);
    },
    [onSave],
  );

  useEffect(() => () => { if (saveTimer.current) clearTimeout(saveTimer.current); }, []);

  const update = useCallback(
    (patch: Partial<Series>) => {
      setSeries((prev) => {
        const next = { ...prev, ...patch };
        scheduleAutosave(next);
        return next;
      });
    },
    [scheduleAutosave],
  );

  const updateGame = useCallback(
    (gameNumber: 1 | 2 | 3, patch: Partial<SeriesGame>) => {
      setSeries((prev) => {
        const games = prev.games.map((g) => (g.gameNumber === gameNumber ? { ...g, ...patch } : g));
        const updatedResult = computeSeriesResult(games);
        const next: Series = {
          ...prev,
          games,
          seriesResult: updatedResult,
          completedAt: updatedResult && !prev.completedAt ? Date.now() : prev.completedAt,
        };
        scheduleAutosave(next);
        return next;
      });
    },
    [scheduleAutosave],
  );

  const handleGameOutcomeTag = (gameNumber: 1 | 2 | 3, tag: OutcomeTag) => {
    const game = series.games.find((g) => g.gameNumber === gameNumber);
    if (!game) return;
    updateGame(gameNumber, { outcomeTag: tag === game.outcomeTag ? undefined : tag });
  };

  const handleGameTurnCount = (gameNumber: 1 | 2 | 3, value: string) => {
    const n = parseInt(value, 10);
    updateGame(gameNumber, { turnCount: isNaN(n) || n < 1 ? undefined : n });
  };

  const handleGameResult = (gameNumber: 1 | 2 | 3, result: MatchResult) => {
    const game = series.games.find((g) => g.gameNumber === gameNumber);
    if (!game) return;
    updateGame(gameNumber, { result: result === game.result ? undefined : result });
  };

  const handleMySlots = (gameNumber: 1 | 2 | 3, slots: MatchSlot[]) => updateGame(gameNumber, { mySlots: slots });

  const handleOpponentSlots = (gameNumber: 1 | 2 | 3, slots: MatchSlot[]) => {
    updateGame(gameNumber, { opponentSlots: slots });
    setSeries((prev) => {
      const merged = prev.opponentTeam.slots.map((s) => {
        const updated = slots.find((u) => u.slotIndex === s.slotIndex);
        if (updated?.speciesId && !s.speciesId) return { ...updated, role: 'unknown' as const };
        return s;
      });
      const next = { ...prev, opponentTeam: { ...prev.opponentTeam, slots: merged } };
      scheduleAutosave(next);
      return next;
    });
  };

  const handleAddGameNote = (gameNumber: 1 | 2 | 3, text: string) => {
    const game = series.games.find((g) => g.gameNumber === gameNumber);
    if (!game) return;
    const note: MatchNote = { id: crypto.randomUUID(), text, createdAt: Date.now(), phase: game.completedAt ? 'post' : 'live' };
    updateGame(gameNumber, { notes: [...game.notes, note] });
  };

  const handleAddSeriesNote = (text: string) => {
    const note: MatchNote = { id: crypto.randomUUID(), text, createdAt: Date.now(), phase: 'series' };
    update({ notes: [...series.notes, note] });
  };

  const handleAddNote = (text: string) => {
    const game = series.games.find((g) => g.gameNumber === activeGame);
    if (game && !game.completedAt && !series.completedAt) handleAddGameNote(activeGame, text);
    else handleAddSeriesNote(text);
  };

  const handleFinishGame = (gameNumber: 1 | 2 | 3) => {
    updateGame(gameNumber, { completedAt: Date.now() });
    const { wins, losses } = seriesScore(series.games.map((g) => (g.gameNumber === gameNumber ? { ...g, completedAt: Date.now() } : g)));
    const nextGame = gameNumber < 3 ? ((gameNumber + 1) as 2 | 3) : null;
    if (nextGame && wins < 2 && losses < 2) {
      const alreadyExists = series.games.some((g) => g.gameNumber === nextGame);
      if (!alreadyExists) {
        const newGame: SeriesGame = {
          id: crypto.randomUUID(),
          gameNumber: nextGame,
          mySlots: slotsForGame(series.myTeam.slots),
          opponentSlots: slotsForGame(series.opponentTeam.slots),
          notes: [],
        };
        setSeries((prev) => {
          const next = { ...prev, games: [...prev.games, newGame] };
          scheduleAutosave(next);
          return next;
        });
        setActiveGame(nextGame);
      }
    }
  };

  const handleFinishSeries = async () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    const finished: Series = { ...series, completedAt: series.completedAt ?? Date.now() };
    await onSave(finished);
    setSeries(finished);
    setIsCompleted(true);
  };

  const handleBack = () => {
    if (saveTimer.current) { clearTimeout(saveTimer.current); onSave(series); }
    router.push(`/pokemon/vgc/tracker/${sessionId}`);
  };

  const { wins, losses } = seriesScore(series.games);
  const currentGame = series.games.find((g) => g.gameNumber === activeGame);

  return (
    <DkApp>
      <DkBar>
        <DkBack onClick={handleBack} label={t('nav.backToSession')} />
        <DkTitle label={t('workspace.seriesTitle')} />
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1">
            <span className="text-12 text-txt-muted">{t('workspace.roundPrefix')}</span>
            <input value={roundInput} onChange={(e) => setRoundInput(e.target.value)} onBlur={() => { const n = parseInt(roundInput, 10); update({ roundNumber: isNaN(n) ? undefined : n }); }} placeholder="—" className={cn(HDR_INPUT_UNDERLINE, 'w-8 text-center font-mono text-13')} />
          </span>
          <span className="text-txt-dim">·</span>
          <input value={opponentNameInput} onChange={(e) => setOpponentNameInput(e.target.value)} onBlur={() => update({ opponentName: opponentNameInput.trim() || undefined })} placeholder={t('placeholders.rivalName')} className={cn(HDR_INPUT_UNDERLINE, 'min-w-0 max-w-[10rem] flex-1 py-[2px] text-13')} />
          <span className="text-txt-dim">·</span>
          <input value={archetypeInput} onChange={(e) => setArchetypeInput(e.target.value)} onBlur={() => update({ opponentArchetype: archetypeInput.trim() || undefined })} placeholder={t('archetype.placeholder')} className={cn(HDR_INPUT_UNDERLINE, 'min-w-0 max-w-[7.5rem] flex-1 py-[2px] text-12 text-txt-muted')} />
        </div>
        <DkSpacer />
        <span className="inline-flex items-center gap-[0.375rem]">
          <span className={cn('font-mono text-24 font-bold tabular-nums leading-none', wins > losses ? 'text-ok' : wins < losses ? 'text-bad' : 'text-txt')}>{wins}</span>
          <span className="text-14 text-txt-dim">–</span>
          <span className={cn('font-mono text-24 font-bold tabular-nums leading-none', losses > wins ? 'text-bad' : losses < wins ? 'text-ok' : 'text-txt')}>{losses}</span>
        </span>
        {!isCompleted ? (
          <ToolHeaderButton variant="primary" icon="check" label={t('buttons.finish')} onClick={handleFinishSeries} />
        ) : (
          <span className="inline-flex items-center gap-1 text-12 text-ok">
            <Icon name="check" size={13} /> {t('indicators.saved')}
          </span>
        )}
      </DkBar>

      {/* Game tabs */}
      <DkSub>
        <div className="flex flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {([1, 2, 3] as const).map((n) => {
            const game = series.games.find((g) => g.gameNumber === n);
            const unlocked = !!game;
            const active = activeGame === n;
            const done = !!game?.completedAt;
            return (
              <GameTab
                key={n}
                active={active}
                unlocked={unlocked}
                onClick={() => setActiveGame(n)}
              >
                {!unlocked ? <Icon name="lock" size={11} /> : done ? <Icon name="check" size={11} className="text-ok" /> : null}
                {t('workspace.game', { n })}
                {game?.result && (
                  <span className={game.result === 'win' ? 'text-ok' : game.result === 'loss' ? 'text-bad' : 'text-warn'}>
                    {t(`result.${game.result}Short`)}
                  </span>
                )}
              </GameTab>
            );
          })}
          {currentGame && !currentGame.completedAt && series.seriesResult === undefined && (
            <Button size="sm" voice="quiet" icon="check" onClick={() => handleFinishGame(activeGame)} className="ml-auto flex-none">
              {t('workspace.endGame', { n: activeGame })}
            </Button>
          )}
        </div>
      </DkSub>

      <DkBody pad>
        {currentGame ? (
          <div className="grid grid-cols-1 items-start gap-[1.125rem] min-[760px]:grid-cols-2 min-[1100px]:grid-cols-[minmax(17.5rem,22.5rem)_minmax(0,1fr)_minmax(17.5rem,22.5rem)]">
            <div className="grid min-w-0 gap-3">
              <TeamPanel label={t('labels.myTeam')} slots={currentGame.mySlots} editable={false} tone="var(--accent-bright)" onSlotChange={(slots) => handleMySlots(activeGame, slots)} />
              <SpeedTierWidget slots={currentGame.mySlots} regulationId={regulationId} teamPreset={teamPreset} />
              {activeGame > 1 && <PreviousGameRecap games={series.games} upToGame={activeGame} side="my" />}
            </div>

            <div className="min-w-0 max-[1100px]:order-3 max-[1100px]:col-span-full min-[1100px]:h-[calc(var(--tool-vh,100dvh)*0.7)]">
              <SeriesNotesPanel
                games={series.games}
                seriesNotes={series.notes}
                currentGameNumber={activeGame}
                isGameCompleted={!!currentGame.completedAt}
                isSeriesCompleted={isCompleted}
                onAddNote={handleAddNote}
              />
            </div>

            <div className="grid min-w-0 gap-3">
              <TeamPanel label={t('labels.opponent')} slots={currentGame.opponentSlots} editable tone="var(--info)" search={search} onSlotChange={(slots) => handleOpponentSlots(activeGame, slots)} />
              <SpeedTierWidget slots={currentGame.opponentSlots} regulationId={regulationId} />

              <div className="border border-solid border-line bg-panel px-[0.875rem] py-[0.75rem]">
                <TrSub>{t('workspace.game', { n: activeGame })}</TrSub>
                <div className="flex gap-2">
                  {(['win', 'loss', 'draw'] as MatchResult[]).map((r) => (
                    <TrPickChip key={r} selected={currentGame.result === r} tone={TR_RESULT_TONE[r]} onClick={() => handleGameResult(activeGame, r)} className="flex-1 justify-center">
                      {t(`result.${r}Short`)}
                    </TrPickChip>
                  ))}
                </div>
              </div>

              <div className="border border-solid border-line bg-panel px-[0.875rem] py-[0.75rem]">
                <TrSub>{t('outcomeTag.label')}</TrSub>
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {TR_OUTCOME_ORDER.map((tag) => (
                    <TrPickChip key={tag} selected={currentGame.outcomeTag === tag} tone={TR_OUTCOME_TONE[tag]} onClick={() => handleGameOutcomeTag(activeGame, tag)}>
                      {t(`outcomeTag.${tag}`)}
                    </TrPickChip>
                  ))}
                </div>
                <div className="flex items-center justify-between">
                  <TrSub className="mb-0">{t('turnCount.label')}</TrSub>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={currentGame.turnCount ?? ''}
                    onChange={(e) => handleGameTurnCount(activeGame, e.target.value)}
                    placeholder="—"
                    className="w-16 border border-solid border-line-2 bg-base px-2 py-1 text-center font-mono text-13 text-txt outline-none focus:border-accent"
                  />
                </div>
              </div>
              {activeGame > 1 && <PreviousGameRecap games={series.games} upToGame={activeGame} side="opponent" />}
            </div>
          </div>
        ) : (
          <div className="grid place-items-center py-16 font-mono text-13 text-txt-muted">{t('workspace.noGameData')}</div>
        )}
      </DkBody>
    </DkApp>
  );
}

/** One game of the series. A locked game is not a control yet: a still chip, dimmed. */
function GameTab({ active, unlocked, onClick, children }: { active: boolean; unlocked: boolean; onClick: () => void; children: ReactNode }) {
  if (!unlocked) {
    return (
      <span className="inline-flex flex-none opacity-disabled">
        <Chip>{children}</Chip>
      </span>
    );
  }
  return (
    <Chip selected={active} onClick={onClick} className="flex-none">
      {children}
    </Chip>
  );
}

function PreviousGameRecap({ games, upToGame, side }: { games: SeriesGame[]; upToGame: number; side: 'my' | 'opponent' }) {
  const t = useVgcT("tracker");
  const prior = games.filter((g) => g.gameNumber < upToGame).sort((a, b) => a.gameNumber - b.gameNumber);
  if (!prior.length) return null;

  return (
    <div className="grid gap-2 border-t border-solid border-line pt-2">
      <TrSub>{t('workspace.previousGames')}</TrSub>
      {prior.map((g) => {
        const slots = side === 'my' ? g.mySlots : g.opponentSlots;
        const leads = slots.filter((s) => s.speciesId && isLead(s.role));
        const backs = slots.filter((s) => s.speciesId && (s.role === 'back1' || s.role === 'back2'));
        const resTone = g.result === 'win' ? 'text-ok' : g.result === 'loss' ? 'text-bad' : 'text-warn';
        return (
          <div key={g.gameNumber} className="flex items-center gap-2">
            <span className={cn(CAPTION, 'w-9 shrink-0 font-bold', resTone)}>
              {g.result ? t(`result.${g.result}Short`) : '—'} {t('workspace.gameAbbr', { n: g.gameNumber })}
            </span>
            <div className="flex items-center gap-[2px]">
              {leads.map((s) => (
                <img key={s.slotIndex} src={spriteUrl(s.speciesName!)} alt={s.speciesName ?? ''} className="h-7 w-7 object-contain" onError={handleSpriteError} />
              ))}
            </div>
            {backs.length > 0 && (
              <>
                <span className="text-10 text-txt-dim">/</span>
                <div className="flex items-center gap-[2px]">
                  {backs.map((s) => (
                    <img key={s.slotIndex} src={spriteUrl(s.speciesName!)} alt={s.speciesName ?? ''} className="h-6 w-6 object-contain opacity-60" onError={handleSpriteError} />
                  ))}
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
