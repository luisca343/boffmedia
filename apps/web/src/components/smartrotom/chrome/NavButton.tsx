"use client"
import { RefreshCcw, BellRing, ChevronLeft, ChevronRight, Settings, Rotom, type IconGlyph } from "@boffmedia/ui";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { SrTooltip } from "@/components/smartrotom/chrome/SrTooltip";

/** Shared by every icon-only control in the bar; applied to the FOCUSABLE element. */
export const NAV_ICON_BUTTON =
    "group relative h-8 w-8 grid place-items-center rounded-none transition-colors hover:bg-sr-panel-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sr-accent";
export const NAV_ICON = "text-sr-txt-muted transition-colors group-hover:text-sr-accent-bright";

function NavGlyph({ Icono }: { Icono: IconGlyph }) {
    return <Icono size={20} strokeWidth={2} aria-hidden="true" className={NAV_ICON} />
}

export function NavButton({Icono, onClick, label} : {onClick?: () => void, Icono: IconGlyph, label: string}){
    return (
        <SrTooltip content={label}>
            <button type="button" aria-label={label} className={NAV_ICON_BUTTON} onClick={onClick}>
                <NavGlyph Icono={Icono} />
            </button>
        </SrTooltip>
    )
}

export function PrevButton(){
    const router = useRouter();
    const t = useTranslations("smartrotom.nav");
    return <NavButton Icono={ChevronLeft} label={t("back")} onClick={() => router.back()}/>
}

export function NextButton(){
    const router = useRouter();
    const t = useTranslations("smartrotom.nav");
    return <NavButton Icono={ChevronRight} label={t("forward")} onClick={() => router.forward()}/>
}

/** Reload, labelled: it lives in the settings sheet now, not in the bar. */
export function ReloadAction(){
    const router = useRouter();
    const t = useTranslations("smartrotom.nav");
    return (
        <button
            type="button"
            onClick={() => router.refresh()}
            className="inline-flex items-center gap-2 border border-sr-line bg-sr-panel-2 px-3 py-1.5 text-sm font-semibold text-sr-txt transition-colors hover:border-sr-accent hover:text-sr-accent-bright focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sr-accent"
        >
            <RefreshCcw size={16} strokeWidth={2} aria-hidden="true" />
            {t("reload")}
        </button>
    )
}

// Glyph-only: the label, tooltip and focus ring live on the SrSheetTrigger / SrPopoverTrigger button.
export function NotificationIcon(){
    return <NavGlyph Icono={BellRing} />
}

export function SettingsIcon(){
    return <NavGlyph Icono={Settings} />
}

export function AssistantIcon(){
    return <NavGlyph Icono={Rotom} />
}
