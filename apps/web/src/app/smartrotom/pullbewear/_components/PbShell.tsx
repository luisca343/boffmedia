"use client"

import { useEffect, useMemo, type ReactNode } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { signIn } from "next-auth/react"
import { useTranslations } from "next-intl"
import { toast, useToasts } from "@/components/smartrotom/behavior/toast"
import { useAccount, useBalance, useCatalogue, useOwnedIds, useSaved, useWardrobe } from "../_hooks/queries"
import { useBasketStore } from "../_stores/basketStore"
import { lineCount } from "../_utils/basket"
import { setsOf } from "../_utils/sets"
import { fmtMoney } from "../_utils/shop"
import { CestaSheet } from "./CestaSheet"
import { GarmentPanel } from "./GarmentPanel"
import { GiftSheet } from "./GiftSheet"
import { SetPanel } from "./SetPanel"
import { Banner } from "./states"
import { BewearMark } from "./ui/BewearMark"
import { PbIcon, type PbIconName } from "./ui/PbIcon"

const BASE = "/smartrotom/pullbewear"

type Section = "tienda" | "probador" | "armario" | "recogida"

const SECTIONS: Array<{ id: Section; href: string; icon: PbIconName }> = [
  { id: "tienda", href: BASE, icon: "tienda" },
  { id: "probador", href: `${BASE}/probador`, icon: "probador" },
  { id: "armario", href: `${BASE}/armario`, icon: "armario" },
  { id: "recogida", href: `${BASE}/recogida`, icon: "recogida" },
]

function sectionOf(pathname: string): Section | "guardados" {
  if (pathname.startsWith(`${BASE}/guardados`)) return "guardados"
  if (pathname.startsWith(`${BASE}/probador`)) return "probador"
  if (pathname.startsWith(`${BASE}/armario`)) return "armario"
  if (pathname.startsWith(`${BASE}/recogida`)) return "recogida"
  return "tienda"
}

/** The one toast the shell shows at a time; it reuses the platform bus every SmartRotom app shares. */
function ToastHost() {
  const items = useToasts()
  const last = items[items.length - 1]
  if (!last) return null
  return (
    <div className="pb-toast" role="status" key={last.id}>
      {last.msg}
    </div>
  )
}

/**
 * The frame every screen sits in: top bar (brand, the sections that exist, search, balance, Cesta),
 * the offline / signed-out / unlinked strips, a bottom nav under the narrow breakpoint, and the two
 * hosts that belong to no single page, the garment panel and the Cesta sheet.
 */
export function PbShell({ children }: { children: ReactNode }) {
  const t = useTranslations("pullbewear")
  const pathname = usePathname()
  const router = useRouter()
  const account = useAccount()
  const catalogue = useCatalogue()
  const wardrobe = useWardrobe()
  const balance = useBalance()
  const owned = useOwnedIds()
  const saved = useSaved()

  const basket = useBasketStore((s) => s.basket)
  const cestaOpen = useBasketStore((s) => s.cestaOpen)
  const openGarmentId = useBasketStore((s) => s.openGarmentId)
  const query = useBasketStore((s) => s.query)
  const setQuery = useBasketStore((s) => s.setQuery)
  const add = useBasketStore((s) => s.add)
  const remove = useBasketStore((s) => s.remove)
  const openCesta = useBasketStore((s) => s.openCesta)
  const closeGarment = useBasketStore((s) => s.closeGarment)
  const openSetId = useBasketStore((s) => s.openSetId)
  const closeSet = useBasketStore((s) => s.closeSet)
  const giftDraft = useBasketStore((s) => s.giftDraft)
  const openGift = useBasketStore((s) => s.openGift)
  const closeGift = useBasketStore((s) => s.closeGift)
  const commitGift = useBasketStore((s) => s.commitGift)

  const section = sectionOf(pathname)
  const pending = useMemo(() => (wardrobe.data ?? []).filter((i) => i.state === "pending").length, [wardrobe.data])
  const count = lineCount(basket)

  // The panel belongs to the screen that opened it.
  useEffect(() => {
    closeGarment()
    closeSet()
  }, [pathname, closeGarment, closeSet])

  const garment = openGarmentId ? catalogue.data?.garments.find((g) => g.id === openGarmentId) : undefined
  const collection = garment ? catalogue.data?.collections.find((c) => c.id === garment.collectionId) : undefined

  const giftGarment = giftDraft ? catalogue.data?.garments.find((g) => g.id === giftDraft.garmentId) : undefined

  const set = openSetId ? setsOf(catalogue.data).find((x) => x.id === openSetId) : undefined
  const setCollection = set ? catalogue.data?.collections.find((c) => c.id === set.collectionId) : undefined

  const onSearch = (value: string) => {
    setQuery(value)
    if (section !== "tienda") router.push(BASE)
  }

  const showSignIn = account.state === "signedOut"
  const signInHere = () => void signIn("boffmedia", { callbackUrl: window.location.href })

  return (
    <>
      <header className="pb-top">
        <Link href={BASE} className="pb-brand" aria-label={t("shell.home")}>
          <BewearMark />
          <span>{t("shell.brand")}</span>
        </Link>
        <nav className="pb-nav" aria-label={t("shell.nav.label")}>
          {SECTIONS.map((s) => (
            <Link key={s.id} href={s.href} className={section === s.id ? "on" : undefined} aria-current={section === s.id ? "page" : undefined}>
              {t(`shell.nav.${s.id}`)}
              {s.id === "recogida" && pending > 0 ? (
                <span className="pb-count" aria-label={t("shell.nav.pending", { count: pending })}>
                  {pending}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>
        <label className="pb-search">
          <PbIcon name="search" />
          <span className="pb-vh">{t("shell.search.label")}</span>
          <input type="search" placeholder={t("shell.search.placeholder")} value={query} onChange={(e) => onSearch(e.target.value)} />
        </label>
        <Link
          href={`${BASE}/guardados`}
          className={`pb-ib${section === "guardados" ? " on" : ""}`}
          aria-label={t("saved.nav", { count: saved.count })}
          aria-current={section === "guardados" ? "page" : undefined}
        >
          <PbIcon name="heart" />
          {saved.count > 0 ? <span className="pb-count">{saved.count}</span> : null}
        </Link>
        <button type="button" className="pb-ib" onClick={openCesta} aria-label={count > 0 ? t("shell.cesta.count", { count }) : t("shell.cesta.open")}>
          <PbIcon name="cesta" />
          {count > 0 ? <span className="pb-count">{count}</span> : null}
        </button>
        {account.state === "ready" && balance.data != null ? (
          <Link href="/smartrotom/starbank" className="pb-saldo">
            <small className="pb-mono">{t("shell.balance")}</small>
            <b>{fmtMoney(balance.data)}</b>
          </Link>
        ) : null}
      </header>

      {account.offline ? <Banner icon="offline" role="alert">{t("shell.banner.offline")}</Banner> : null}
      {account.state === "unlinked" ? <Banner icon="warn">{t("shell.banner.unlinked")}</Banner> : null}
      {showSignIn ? (
        <Banner
          icon="warn"
          tone="soft"
          action={
            <button type="button" className="pb-btn sm" onClick={signInHere}>
              {t("shell.banner.signIn")}
            </button>
          }
        >
          {t("shell.banner.signedOut")}
        </Banner>
      ) : null}

      <div className="pb-body">
        {children}
        {garment ? (
          <GarmentPanel
            key={garment.id}
            garment={garment}
            collection={collection}
            owned={owned.has(garment.id)}
            inBasket={basket.lines.includes(garment.id)}
            canBuy={account.state === "ready"}
            onAdd={add}
            onRemove={remove}
            onGift={(id) => openGift(id)}
            onClose={closeGarment}
            saved={saved.enabled ? saved.isSaved(garment.id) : undefined}
            onToggleSave={saved.enabled ? saved.toggle : undefined}
          />
        ) : null}
        {set && catalogue.data ? (
          <SetPanel
            key={set.id}
            set={set}
            collection={setCollection}
            garments={catalogue.data.garments}
            owned={owned}
            basket={basket.lines}
            canBuy={account.state === "ready"}
            onAddMany={(ids) => ids.forEach(add)}
            onRemoveMany={(ids) => ids.forEach(remove)}
            onClose={closeSet}
          />
        ) : null}
      </div>

      <nav className="pb-bot" aria-label={t("shell.nav.label")}>
        {SECTIONS.map((s) => (
          <Link key={s.id} href={s.href} className={section === s.id ? "on" : undefined} aria-current={section === s.id ? "page" : undefined}>
            <PbIcon name={s.icon} />
            {t(`shell.nav.${s.id}`)}
            {s.id === "recogida" && pending > 0 ? <span className="pb-count">{pending}</span> : null}
          </Link>
        ))}
      </nav>

      {cestaOpen ? <CestaSheet /> : null}
      {giftGarment && giftDraft ? (
        <GiftSheet
          key={`${giftDraft.garmentId}|${giftDraft.editing?.to ?? ""}`}
          garment={giftGarment}
          editing={giftDraft.editing}
          onClose={closeGift}
          onConfirm={(gift) => {
            commitGift(gift)
            toast(t("gift.added", { name: gift.name }), "success", 3600)
          }}
        />
      ) : null}
      <ToastHost />
    </>
  )
}
