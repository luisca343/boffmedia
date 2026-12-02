"use client"
import { TypeBadgeSmall } from "@/components/shared/pokemon/TypeBadge";
import { MoveEffect } from "./MoveEffect";
import { InfoIcon } from "@boffmedia/ui";
import { useTranslations } from "next-intl";
import { useGetMove } from "@/hooks/pokemon/useGetMove";
import { getTranslatedMoveName } from "@/utils/pokemonTranslations";
import { SrPopover, SrPopoverTrigger, SrPopoverContent } from "@/components/smartrotom/chrome/SrPopover";
import { cn } from "@/lib/utils";

const SECTION_TITLE = "font-display text-sm font-bold text-sr-txt mb-2";

export default function MoveDataElement({id, isFullPage = false} : {id: string, isFullPage?: boolean}){
    const t = useTranslations("pokedex");
    const tc = useTranslations("smartrotom.ficus.card");
    const { move } = useGetMove(id);

    if(!move) return (
        <div className="flex items-center p-2">
            <div className="text-sr-txt-muted text-sm motion-safe:animate-pulse">{tc("move.loading")}</div>
        </div>
    );

    const rows: [string, React.ReactNode][] = [];
    if (move.basePower > 0) rows.push([tc("move.basePower"), move.basePower]);
    if (move.accuracy > 0) rows.push([tc("move.accuracy"), move.accuracy]);
    rows.push([tc("move.pp"), `${move.ppBase} (${move.ppMax})`]);
    rows.push([tc("move.contact"), move.makesContact ? tc("move.yes") : tc("move.no")]);
    if (isFullPage) rows.push([tc("move.originalName"), move.attackName]);

    return(
        <div className="space-y-3 text-left">
            {!isFullPage && (
                <h2 className="font-display text-xl font-bold text-sr-txt">
                    {getTranslatedMoveName(move.attackName, t)}
                </h2>
            )}

            <div className="flex flex-wrap gap-1.5">
                <TypeBadgeSmall type={move.attackType.toLowerCase()} className="!m-0 !rounded-none" />
                <TypeBadgeSmall type={move.attackCategory.toLowerCase()} className="!m-0 !rounded-none" />
            </div>

            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-y border-sr-line py-2 text-sm">
                {rows.map(([label, value]) => (
                    <div key={label} className="contents">
                        <dt className="text-sr-txt-muted">{label}</dt>
                        <dd className="text-right tabular-nums text-sr-txt">{value}</dd>
                    </div>
                ))}
            </dl>

            {move.effects.length > 0 && (
                <div>
                    <div className={SECTION_TITLE}>{tc("move.effects")}</div>
                    <div className="flex flex-col gap-2 text-sm text-sr-txt">
                        {move.effects.map((effect) => (
                            <MoveEffect key={effect.effectTypeID + effect.type} effect={effect} />
                        ))}
                    </div>
                </div>
            )}

            <div>
                <div className={SECTION_TITLE}>{tc("move.range")}</div>
                <MoveTargets targetInfo={move.targetingInfo} />
            </div>

            {isFullPage && move.z && move.z.length > 0 && (
                <div>
                    <div className={SECTION_TITLE}>{tc("move.zInfo")}</div>
                    <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
                        <dt className="text-sr-txt-muted">{tc("move.zCrystal")}</dt>
                        <dd className="text-right text-sr-txt">{move.z[0].crystal || "—"}</dd>
                        <dt className="text-sr-txt-muted">{tc("move.zName")}</dt>
                        <dd className="text-right text-sr-txt">{move.z[0].attackName || "—"}</dd>
                        <dt className="text-sr-txt-muted">{tc("move.zPower")}</dt>
                        <dd className="text-right tabular-nums text-sr-txt">{move.z[0].basePower || "—"}</dd>
                    </dl>
                </div>
            )}
        </div>
    );

    function Cell({ children, isActive, hitsAll }: { children: React.ReactNode, isActive: boolean, hitsAll?: boolean }) {
        const state = isActive && hitsAll
            ? "bg-sr-bad border-sr-bad text-sr-accent-ink"
            : isActive
            ? "bg-sr-accent border-sr-accent text-sr-accent-ink"
            : "bg-sr-panel-2 border-sr-line text-sr-txt-muted";

        return (
            <div className={cn("border flex items-center justify-center text-center p-1 text-xs", state)}>
                {children}
            </div>
        );
    }

    function MoveTargets({ targetInfo }: { targetInfo: { hitsAll: boolean, hitsOppositeFoe: boolean, hitsAdjacentFoe: boolean, hitsExtendedFoe: boolean, hitsSelf: boolean, hitsAdjacentAlly: boolean, hitsExtendedAlly: boolean } }) {
        const legend: [string, string][] = [
            ["bg-sr-panel-2 border-sr-line", tc("move.legendNone")],
            ["bg-sr-accent border-sr-accent", tc("move.legendHit")],
            ["bg-sr-bad border-sr-bad", tc("move.legendAll")],
        ];
        return (
            <div className="space-y-2">
                <SrPopover>
                    <SrPopoverTrigger className="inline-flex items-center gap-1 text-xs text-sr-txt-muted hover:text-sr-txt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sr-accent">
                        <InfoIcon className="w-4 h-4" />
                        <span>{tc("move.rangeInfo")}</span>
                    </SrPopoverTrigger>
                    <SrPopoverContent className="left-0 translate-x-0 w-64 border border-sr-line-2 bg-sr-panel p-2 text-sm text-sr-txt">
                        {legend.map(([swatch, label]) => (
                            <div key={label} className="flex items-center mb-1 last:mb-0">
                                <div className={cn("w-3 h-3 border mr-2 shrink-0", swatch)}></div>
                                <span>{label}</span>
                            </div>
                        ))}
                    </SrPopoverContent>
                </SrPopover>
                <div className="grid grid-cols-3 grid-rows-2 gap-1 h-14 max-w-[18.75rem]">
                    <Cell isActive={targetInfo.hitsOppositeFoe} hitsAll={targetInfo.hitsAll}>{tc("move.opponent")}</Cell>
                    <Cell isActive={targetInfo.hitsAdjacentFoe} hitsAll={targetInfo.hitsAll}>{tc("move.opponent")}</Cell>
                    <Cell isActive={targetInfo.hitsExtendedFoe} hitsAll={targetInfo.hitsAll}>{tc("move.opponent")}</Cell>
                    <Cell isActive={targetInfo.hitsSelf} hitsAll={targetInfo.hitsAll}>{tc("move.user")}</Cell>
                    <Cell isActive={targetInfo.hitsAdjacentAlly} hitsAll={targetInfo.hitsAll}>{tc("move.ally")}</Cell>
                    <Cell isActive={targetInfo.hitsExtendedAlly} hitsAll={targetInfo.hitsAll}>{tc("move.ally")}</Cell>
                </div>
            </div>
        );
    }
}
