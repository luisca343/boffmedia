"use client"

import { useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { USER_ROLES } from "@boffmedia/shared/roles"
import { useBoffSession } from "@/services/useBoffSession"
import { cn } from "@/lib/utils"
import type { WpAnyDeal, WpDealFilter } from "../../_types/market.types"
import { dealFromBid, dealFromOffer, dealFromOrder, dealFromTrade, groupDeals, parseDealRef } from "../../_utils/deals"
import { useConfig, useOrder, useOrders, useTrade, useUserBids, useUserOffers, useUserTrades, useWpUuid } from "../../_hooks/queries"
import { MARKET_PATH } from "../../_hooks/useMarketUrl"
import { useLoginPrompt } from "../modals/LoginPromptModal"
import { Button, Icon } from "../ui"
import { DealDetail } from "./DealDetail"
import { DealList } from "./DealList"

const TRATOS_PATH = `${MARKET_PATH}/tratos`

/**
 * Tratos: the list on the left (Te toca first, then En espera and Terminados), the deal on
 * the right. At `wpq-sm` the two swap: the list until a deal is open, then the deal with a
 * back button. The open deal is `?trato=<ref>`, so a notification can link to it; a deal
 * that is not in the player's own list (an admin opening someone else's incident) is
 * fetched by id.
 */
export function TratosView() {
  const t = useTranslations("wigglypop")
  const router = useRouter()
  const params = useSearchParams()
  const uuid = useWpUuid()
  const ask = useLoginPrompt((s) => s.ask)
  const { hasRole } = useBoffSession()
  const isAdmin = hasRole([USER_ROLES.WINGULL2_ADMIN])
  const [filter, setFilter] = useState<WpDealFilter>("todo")

  const { data: orders, isLoading, isError, refetch } = useOrders()
  // Automatic custody only when the server says so; until the config loads the deals read as `mano`.
  const custody = useConfig().data?.custody
  // Offers, bids and trades are read beside the orders; a failure there leaves the orders on
  // screen rather than blocking the whole screen, and says which part is missing.
  const offersQ = useUserOffers()
  const bidsQ = useUserBids()
  const tradesQ = useUserTrades()
  const offers = offersQ.data
  const bids = bidsQ.data
  const trades = tradesQ.data
  const failed = [
    offersQ.isError && ("offers" as const),
    bidsQ.isError && ("bids" as const),
    tradesQ.isError && ("trades" as const),
  ].filter((x): x is "offers" | "bids" | "trades" => x !== false)
  const retryFailed = () => {
    if (offersQ.isError) void offersQ.refetch()
    if (bidsQ.isError) void bidsQ.refetch()
    if (tradesQ.isError) void tradesQ.refetch()
  }
  const retrying = offersQ.isFetching || bidsQ.isFetching || tradesQ.isFetching
  const deals = useMemo<WpAnyDeal[]>(() => {
    const now = Date.now()
    return [
      ...(orders ?? []).map((o) => dealFromOrder(o, uuid, { admin: isAdmin, custody })),
      ...(offers ?? []).map((o) => dealFromOffer(o, uuid, now)),
      ...(bids ?? []).map((b) => dealFromBid(b, now)),
      ...(trades ?? []).map((tr) => dealFromTrade(tr, uuid, { admin: isAdmin })),
    ].filter((d) => d !== null)
  }, [orders, offers, bids, trades, uuid, isAdmin, custody])
  const grouped = useMemo(() => groupDeals(deals, filter), [deals, filter])

  const openRef = params.get("trato")
  const parsed = parseDealRef(openRef)
  const inList = deals.find((d) => d.ref === openRef) ?? null
  const orderId = parsed?.type === "order" && !inList ? parsed.id : null
  const fetched = useOrder(orderId)
  const fetchedDeal = useMemo(
    () => (fetched.data ? dealFromOrder(fetched.data, uuid, { admin: isAdmin, custody }) : null),
    [fetched.data, uuid, isAdmin, custody],
  )
  const tradeId = parsed?.type === "trade" && !inList ? parsed.id : null
  const fetchedTrade = useTrade(tradeId)
  const fetchedTradeDeal = useMemo(
    () => (fetchedTrade.data ? dealFromTrade(fetchedTrade.data, uuid, { admin: isAdmin }) : null),
    [fetchedTrade.data, uuid, isAdmin],
  )
  const open = inList ?? fetchedDeal ?? fetchedTradeDeal
  const loadingOpen =
    (orderId !== null && fetched.isLoading) || (tradeId !== null && fetchedTrade.isLoading)
  // A link to an offer, a bid or a trade whose list failed: we do not know it is gone.
  const openUnknown =
    !open &&
    ((parsed?.type === "offer" && offersQ.isError) ||
      (parsed?.type === "bid" && bidsQ.isError) ||
      (parsed?.type === "trade" && tradesQ.isError && fetchedTrade.isError))

  const pick = (ref: string) => router.push(`${TRATOS_PATH}?trato=${ref}`, { scroll: false })
  const back = () => router.push(TRATOS_PATH, { scroll: false })

  if (!uuid) {
    return (
      <div className="wp-scr">
        <div className="wp-empty">
          <span className="wp-ring">
            <Icon name="lock" size={30} />
          </span>
          <h3>{t("deals.signInTitle")}</h3>
          <p>{t("deals.signInBody")}</p>
          <div className="wp-row wp-wrap" style={{ justifyContent: "center" }}>
            <Button variant="accent" onClick={ask}>
              {t("login.signIn")}
            </Button>
            <Button variant="neutral" onClick={() => router.push(MARKET_PATH)}>
              {t("detail.backToMarket")}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  if (isError && !orders) {
    return (
      <div className="wp-scr">
        <div className="wp-empty wp-bad" role="alert">
          <span className="wp-ring">
            <Icon name="alert" size={30} />
          </span>
          <h3>{t("deals.errorTitle")}</h3>
          <p>{t("deals.errorBody")}</p>
          <Button variant="accent" onClick={() => void refetch()}>
            {t("mercado.retry")}
          </Button>
        </div>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="wp-scr" role="status" aria-busy="true" aria-label={t("deals.loadingAria")}>
        <div className="wp-col" style={{ gap: 10, maxWidth: 560 }}>
          {[1, 2, 3].map((i) => (
            <div key={i} className="wp-sk" style={{ height: 64 }} />
          ))}
        </div>
      </div>
    )
  }

  if (deals.length === 0 && !openRef && failed.length === 0) {
    return (
      <div className="wp-scr">
        <div className="wp-empty">
          <span className="wp-ring">
            <Icon name="inbox" size={30} />
          </span>
          <h3>{t("deals.noneTitle")}</h3>
          <p>{t("deals.noneBody")}</p>
          <Button variant="accent" onClick={() => router.push(MARKET_PATH)}>
            {t("deals.goMarket")}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className={cn("wp-tr", openRef && "wp-has-open")}>
      <DealList
        grouped={grouped}
        filter={filter}
        onFilter={setFilter}
        openRef={open?.ref ?? openRef}
        onPick={pick}
        failed={failed}
        retrying={retrying}
        onRetry={retryFailed}
      />
      <div className="wp-tr-detail">
        {open ? (
          <DealDetail key={open.ref} deal={open} onBack={back} />
        ) : openRef && loadingOpen ? (
          <div className="wp-tr-in" role="status" aria-busy="true">
            <div className="wp-sk" style={{ height: 80 }} />
            <div className="wp-sk" style={{ height: 160 }} />
          </div>
        ) : openUnknown ? (
          <div className="wp-empty wp-bad" role="alert">
            <span className="wp-ring">
              <Icon name="alert" size={30} />
            </span>
            <h3>{t("deals.openErrorTitle")}</h3>
            <p>{t("deals.openErrorBody")}</p>
            <div className="wp-row wp-wrap" style={{ justifyContent: "center" }}>
              <Button variant="accent" loading={retrying} onClick={retryFailed}>
                {t("mercado.retry")}
              </Button>
              <Button variant="neutral" onClick={back}>
                {t("deals.title")}
              </Button>
            </div>
          </div>
        ) : openRef ? (
          <div className="wp-empty">
            <span className="wp-ring">
              <Icon name="search" size={30} />
            </span>
            <h3>{t("deals.goneTitle")}</h3>
            <p>{t("deals.goneBody")}</p>
            <Button variant="neutral" onClick={back}>
              {t("deals.title")}
            </Button>
          </div>
        ) : (
          <div className="wp-empty">
            <span className="wp-ring">
              <Icon name="inbox" size={30} />
            </span>
            <h3>{t("deals.pickTitle")}</h3>
            <p>{t("deals.pickBody")}</p>
            {/* With a list missing the count would be short: the banner on the list says so instead. */}
            {failed.length === 0 && <span className="wp-chip wp-acc">{t("deals.waitingOnYou", { count: grouped.mine })}</span>}
          </div>
        )}
      </div>
    </div>
  )
}
