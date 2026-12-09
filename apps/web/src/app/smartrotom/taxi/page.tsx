"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { useBoffSession } from "@/services/useBoffSession"
import { useApiError } from "@/hooks/useApiError"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { OutdatedDataWarning } from "@/components/smartrotom/behavior/OutdatedDataWarning"
import { useRegions } from "../_hooks/useRegions"
import { MapCanvas } from "../_components/map/MapCanvas"
import type { MapLabels } from "../_components/map/MapControls"
import { OffscreenPin, PlayerMarker, StopPin } from "./_components/map/StopPin"
import { RouteBeam } from "./_components/map/RouteBeam"
import { DestinationsPanel } from "./_components/DestinationsPanel"
import { PassportPanel } from "./_components/PassportPanel"
import { SelectedCard } from "./_components/SelectedCard"
import { NavTabs, TopBar, taxiTabIds, type TaxiTab } from "./_components/TopBar"
import { ConfirmModal, InsufficientModal } from "./_components/flows/ConfirmModal"
import { TravelingOverlay } from "./_components/flows/TravelingOverlay"
import { WalletModal } from "./_components/flows/WalletModal"
import { ToastHost, toast } from "./_components/ui"
import {
  useBalance,
  useLedger,
  usePlayerPosition,
  useStops,
  useTaxiConfig,
  useTeleport,
} from "./_hooks/queries"
import { useEnrichedStops } from "./_hooks/useEnrichedStops"
import { useFavorites } from "./_hooks/useFavorites"
import { useReducedMotion, useViewportHeight, useWide } from "./_hooks/useMediaQuery"
import { travelStats, tripsFromTransactions } from "./_utils/trips"
import type { EnrichedStop } from "./_types"

type Flow = "idle" | "confirm" | "insufficient" | "traveling"

/** How much of the map the mobile sheet covers — the map centres above it. */
const SHEET_RATIO = 0.46

export default function TaxiPage() {
  const t = useTranslations("taxi")
  const tMap = useTranslations("taxi.map")
  const { session } = useBoffSession()
  const uuid = useRotomUuid() ?? undefined
  const playerName = session?.user?.name ?? t("playerFallback")

  const stopsQuery = useStops()
  const regionsQuery = useRegions()
  const positionQuery = usePlayerPosition()
  const balanceQuery = useBalance(uuid)
  const ledgerQuery = useLedger(uuid)
  const configQuery = useTaxiConfig()
  const teleport = useTeleport(uuid)
  const apiError = useApiError()

  const wide = useWide()
  const reduceMotion = useReducedMotion()
  const viewportHeight = useViewportHeight()
  const { favorites, toggle: toggleFavorite } = useFavorites()

  const [tab, setTab] = useState<TaxiTab>("go")
  const [selected, setSelected] = useState<EnrichedStop | null>(null)
  const [flow, setFlow] = useState<Flow>("idle")
  const [walletOpen, setWalletOpen] = useState(false)
  const [sheetFull, setSheetFull] = useState(false)
  const [recenterSignal, setRecenterSignal] = useState(0)

  const mapLabels: MapLabels = {
    north: tMap("north"),
    zoomIn: tMap("zoomIn"),
    zoomOut: tMap("zoomOut"),
    recenter: tMap("recenter"),
    scale: (blocks) => tMap("scale", { blocks }),
  }

  const player = positionQuery.data ?? { x: 0, z: 0 }
  const positionIsStale = positionQuery.isStale ?? false
  const balance = balanceQuery.data
  const transactions = useMemo(() => ledgerQuery.data?.transactions ?? [], [ledgerQuery.data])

  const stops = useEnrichedStops(stopsQuery.data ?? [], player, regionsQuery.data ?? [])

  // The passport and the "recientes" rail are the same ledger read, seen two ways.
  const trips = useMemo(
    () => tripsFromTransactions(transactions, configQuery.data?.serviceAccountId),
    [transactions, configQuery.data],
  )
  const stats = useMemo(() => travelStats(trips), [trips])

  // The map is stale about the selected stop's fare the moment the player moves, so the
  // selection is held by id and re-read from the live list.
  const selectedLive = useMemo(
    () => (selected ? (stops.find((s) => s.id === selected.id) ?? selected) : null),
    [selected, stops],
  )

  useEffect(() => {
    if (stopsQuery.isError) toast.error(t("loadStopsError"))
  }, [stopsQuery.isError])

  const onSelect = useCallback(
    (stop: EnrichedStop) => {
      setSelected(stop)
      setTab("go")
      if (!wide) setSheetFull(false)
    },
    [wide],
  )

  const onTravel = useCallback(
    (stop: EnrichedStop) => {
      if (balance === undefined) return
      setSelected(stop)
      setFlow(balance < stop.price ? "insufficient" : "confirm")
    },
    [balance],
  )

  const onConfirm = useCallback(() => {
    if (!selectedLive || teleport.isPending) return
    const stop = selectedLive
    setFlow("traveling")
    teleport.mutate(
      { stop },
      {
        onSuccess: () => {
          setFlow("idle")
          setSelected(null)
          setRecenterSignal((n) => n + 1)
          toast.success(
            t.rich("arrived", {
              name: stop.id,
              b: (chunks) => <strong>{chunks}</strong>,
            }),
          )
        },
        // Every refusal carries a code (offline, unsafe arrival, in a dungeon run, server
        // busy) and none of them cost the player anything, so each one says plainly what
        // happened rather than falling back to "contact support".
        onError: (error) => {
          setFlow("idle")
          toast.error(apiError(error, t("errors.tripFailed")))
        },
      },
    )
  }, [selectedLive, teleport, apiError, t])

  const openWallet = useCallback(() => {
    setFlow("idle")
    setWalletOpen(true)
  }, [])

  const panel = (
    <div className="flex h-full min-h-0 flex-col">
      <NavTabs tab={tab} onChange={setTab} />
      <div
        role="tabpanel"
        id={taxiTabIds(tab).panel}
        aria-labelledby={taxiTabIds(tab).tab}
        className="flex min-h-0 flex-1 flex-col"
      >
      {tab === "go" ? (
        <DestinationsPanel
          stops={stops}
          balance={balance}
          selected={selectedLive}
          favorites={favorites}
          recents={stats.recents}
          onSelect={onSelect}
          onToggleFavorite={toggleFavorite}
        />
      ) : (
        <PassportPanel
          stops={stops}
          trips={trips}
          stats={stats}
          loading={ledgerQuery.isLoading || stopsQuery.isLoading}
        />
      )}
      </div>
    </div>
  )

  const card = selectedLive && (
    <SelectedCard
      stop={selectedLive}
      balance={balance}
      favorite={favorites.includes(selectedLive.id)}
      onToggleFavorite={toggleFavorite}
      onTravel={onTravel}
      onTopUp={openWallet}
      onClose={() => setSelected(null)}
      onRecenter={() => setRecenterSignal((n) => n + 1)}
      bare={!wide}
    />
  )

  // On a phone the sheet sits over the map, so the camera's centre has to rise above it.
  const bottomInset = wide ? 0 : Math.round(viewportHeight * SHEET_RATIO)

  return (
    <>
      <TopBar
        balance={balance}
        loadingBalance={balanceQuery.isLoading}
        playerName={playerName}
        onWallet={openWallet}
        onProfile={() => {
          setSelected(null)
          setTab("pass")
          if (!wide) setSheetFull(true)
        }}
      />

      {positionIsStale && (
        <div className="px-4 py-2">
          <OutdatedDataWarning messageKey="minecraft.outdated" descriptionKey="minecraft.outdatedDesc" />
        </div>
      )}

      <div className={`relative flex min-h-0 flex-1 overflow-hidden ${wide ? "flex-row" : "flex-col"}`}>
        <div className="relative min-h-0 min-w-0 flex-1">
          <MapCanvas
            items={stops}
            regions={regionsQuery.data ?? []}
            home={player}
            selected={selectedLive}
            reduceMotion={reduceMotion}
            bottomInset={bottomInset}
            recenterSignal={recenterSignal}
            labels={mapLabels}
            renderLayer={({ project, width, height }) => {
              const playerPt = project(player.x, player.z)
              const selectedPt = selectedLive ? project(selectedLive.x, selectedLive.z) : null
              return (
                <>
                  {selectedPt && (
                    <RouteBeam from={playerPt} to={selectedPt} width={width} height={height} reduceMotion={reduceMotion} />
                  )}
                  <PlayerMarker x={playerPt.x} y={playerPt.y} reduceMotion={reduceMotion} />
                </>
              )
            }}
            renderPin={({ item, x, y, selected }) => (
              <StopPin stop={item} x={x} y={y} selected={selected} onSelect={onSelect} />
            )}
            renderOffscreen={({ item, x, y, angle, selected }) => (
              <OffscreenPin stop={item} x={x} y={y} angle={angle} selected={selected} onSelect={onSelect} />
            )}
          >
            {wide && card && <div className="absolute bottom-[1.125rem] left-[1.125rem] z-[25] w-[23.75rem] max-w-[calc(100%-5.625rem)]">{card}</div>}
          </MapCanvas>
        </div>

        {wide ? (
          <aside className="z-[12] flex w-[25.25rem] shrink-0 flex-col border-l border-solid border-tx-line bg-tx-bg-1/80 backdrop-blur-[20px]">
            {panel}
          </aside>
        ) : (
          <div
            className="absolute inset-x-0 bottom-0 z-[26] flex flex-col rounded-t-[24px] border-t border-solid border-tx-line-2 bg-tx-bg-1/95 shadow-[0_-16px_50px_rgb(0_0_0/0.4)] backdrop-blur-[24px] transition-[height] duration-[400ms] ease-tx"
            style={{ height: selectedLive ? "auto" : sheetFull ? "86vh" : "46vh", maxHeight: "88vh" }}
          >
            <button
              type="button"
              onClick={() => setSheetFull((f) => !f)}
              aria-label={sheetFull ? t("sheet.collapse") : t("sheet.expand")}
              aria-expanded={sheetFull}
              className="grid shrink-0 place-items-center px-0 pb-1.5 pt-2.5"
            >
              <span className="h-[0.3125rem] w-[2.625rem] rounded-[3px] bg-tx-line-2" />
            </button>
            {selectedLive ? (
              <div className="tx-scroll max-h-[86vh] overflow-y-auto px-3.5 pb-4">{card}</div>
            ) : (
              <div className="flex min-h-0 flex-1">
                <div className="w-full">{panel}</div>
              </div>
            )}
          </div>
        )}
      </div>

      {walletOpen && (
        <WalletModal
          balance={balance}
          transactions={transactions}
          accountIds={ledgerQuery.data?.accountIds ?? []}
          loading={ledgerQuery.isLoading || balanceQuery.isLoading}
          playerName={playerName}
          onClose={() => setWalletOpen(false)}
        />
      )}

      {flow === "confirm" && selectedLive && balance !== undefined && (
        <ConfirmModal
          stop={selectedLive}
          player={player}
          balance={balance}
          pending={teleport.isPending}
          onConfirm={onConfirm}
          onCancel={() => setFlow("idle")}
        />
      )}

      {flow === "insufficient" && selectedLive && balance !== undefined && (
        <InsufficientModal
          stop={selectedLive}
          price={selectedLive.price}
          balance={balance}
          onClose={() => setFlow("idle")}
          onTopUp={openWallet}
        />
      )}

      {flow === "traveling" && selectedLive && (
        <TravelingOverlay stopId={selectedLive.id} reduceMotion={reduceMotion} />
      )}

      <ToastHost />
    </>
  )
}
