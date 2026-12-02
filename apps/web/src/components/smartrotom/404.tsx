import Link from "next/link"
import { RotomNav } from "./RotomNav"
import { GlobalProviders } from "@/app/GlobalProviders"
import { TooltipProvider } from "@radix-ui/react-tooltip"
import { useTranslations } from "next-intl"
import { SmartRotomButton } from "@/components/smartrotom/ui"

export function RotomNotFoundFull(){ 
    return (
        <main className={`roboto flex flex-col h-screen overflow-hidden bg-sr-bg bg-center bg-no-repeat bg-cover bg-fixed`}>
            <GlobalProviders>
                <TooltipProvider>
                <RotomNav />
                   <RotomNotFound/>
                </TooltipProvider>
            </GlobalProviders>
        </main>
    )
}

export function RotomNotFound(){
    const t = useTranslations("smartrotom.notFound")
    return (
        <div className="flex flex-col items-center justify-center gap-3 h-screen bg-sr-bg">
            <h1 className="font-display text-4xl text-sr-txt">{t("title")}</h1>
            <p className="text-sr-txt-muted">{t("message")}</p>
            <SmartRotomButton asChild className="mt-2">
                <Link href="/smartrotom">{t("home")}</Link>
            </SmartRotomButton>
        </div>
    )
}
