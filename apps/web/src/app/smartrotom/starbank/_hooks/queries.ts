"use client"

import * as React from "react"
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query"
import type {
  CreatePaymentRequestDto,
  CreateTransferDto,
  GobiernoEconomiaEntity,
  StarBankAccount,
  StarBankPaymentRequest,
  StarBankPaymentRequestGroup,
  StarBankRecipient,
  StarBankTransaction,
  StarBankTransferResult,
} from "@boffmedia/shared"
import {
  rotomAuthedDELETEOrThrow,
  rotomAuthedGETOrThrow,
  rotomAuthedPATCHOrThrow,
  rotomAuthedPOSTOrThrow,
  rotomMultipartPATCHOrThrow,
  rotomMultipartPOSTOrThrow,
} from "@/services/boffAPI"
import { getNearbyPlayers } from "@/services/mcef/mcefApi"
import { isMinecraft } from "@/services/mcef/mcefHelper"
import type { CreateAccountDto } from "@/types/dto/create-account-dto"
import type { SBInvite, SBMembersResponse, SBTransaction } from "../_types"
import type { MarketOrder } from "../_utils/market"
import { toMovement, sortNewestFirst } from "../_utils/movements"

export const starbankKeys = {
  all: ["starbank"] as const,
  accounts: (uuid?: string | null) => ["starbank", "accounts", uuid] as const,
  history: (scope: string | number, from?: string, to?: string) => ["starbank", "history", scope, from ?? null, to ?? null] as const,
  recipients: (q: string) => ["starbank", "recipients", q] as const,
  fines: (uuid?: string | null) => ["starbank", "fines", uuid] as const,
  requests: (uuid?: string | null) => ["starbank", "requests", uuid] as const,
  market: (uuid?: string | null) => ["starbank", "market", uuid] as const,
  economy: ["starbank", "economy"] as const,
  members: (accountId: number | null) => ["starbank", "members", accountId] as const,
  invites: (uuid?: string | null) => ["starbank", "invites", uuid] as const,
  favorites: (uuid?: string | null) => ["starbank", "favorites", uuid] as const,
  online: (uuid?: string | null) => ["starbank", "online", uuid] as const,
}

// ── Reads ────────────────────────────────────────────────────────────────────

/** The signed-in trainer's own accounts (house accounts never come back from here). */
export function useAccounts(uuid?: string | null) {
  return useQuery({
    queryKey: starbankKeys.accounts(uuid),
    queryFn: () => rotomAuthedGETOrThrow<StarBankAccount[]>(`/starbank/accounts/${uuid}`),
    enabled: Boolean(uuid),
  })
}

/** Page size of the history endpoints (the server clamps `limit` to 1..500). */
export const HISTORY_PAGE = 500
/** A safety stop, not a feature: 40 pages = 20 000 rows for ONE period. */
const HISTORY_MAX_PAGES = 40

export type HistoryScope = "user" | { account: number }

export interface HistoryOpts {
  scope?: HistoryScope
  /** ISO timestamp, inclusive. Round it to the day so the cache key stays stable. */
  from?: string
  /** ISO timestamp, exclusive. */
  to?: string
  enabled?: boolean
}

/**
 * Every movement of a period as ONE array, newest first. It walks the `before` cursor
 * (page = 500 rows, stop on a short page), so every sum, chart and calendar covers the
 * whole period and never "the latest N".
 */
export function useHistory(uuid: string | null | undefined, opts: HistoryOpts = {}) {
  const scope = opts.scope ?? "user"
  const scopeKey = scope === "user" ? "user" : scope.account
  return useQuery({
    queryKey: starbankKeys.history(scopeKey, opts.from, opts.to),
    enabled: Boolean(uuid) && (opts.enabled ?? true),
    queryFn: async (): Promise<SBTransaction[]> => {
      const base = scope === "user" ? `/starbank/transactions/user/${uuid}` : `/starbank/transactions/${scope.account}`
      const rows: SBTransaction[] = []
      let before: number | undefined
      for (let page = 0; page < HISTORY_MAX_PAGES; page++) {
        const qs = new URLSearchParams({ limit: String(HISTORY_PAGE) })
        if (before !== undefined) qs.set("before", String(before))
        if (opts.from) qs.set("from", opts.from)
        if (opts.to) qs.set("to", opts.to)
        const batch = await rotomAuthedGETOrThrow<StarBankTransaction[]>(`${base}?${qs.toString()}`)
        rows.push(...(batch as SBTransaction[]))
        if (batch.length < HISTORY_PAGE) break
        before = Math.min(...batch.map((r) => r.id))
      }
      return rows
    },
  })
}

/** `useHistory` mapped to `Movement`s from the signed-in player's side (needs the account list). */
export function useMovements(uuid: string | null | undefined, accounts: ReadonlyArray<{ id: number }>, opts: HistoryOpts = {}) {
  const query = useHistory(uuid, opts)
  const movements = React.useMemo(() => {
    const owned = new Set(accounts.map((a) => a.id))
    return sortNewestFirst((query.data ?? []).map((r) => toMovement(r, owned)))
  }, [query.data, accounts])
  return { ...query, movements }
}

/** Player search for Enviar: >= 2 characters, 250 ms debounce, up to 10 results. */
export function useRecipients(q: string) {
  const [debounced, setDebounced] = React.useState(q.trim())
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250)
    return () => clearTimeout(t)
  }, [q])
  const query = useQuery({
    queryKey: starbankKeys.recipients(debounced),
    queryFn: () => rotomAuthedGETOrThrow<StarBankRecipient[]>(`/starbank/recipients?q=${encodeURIComponent(debounced)}`),
    enabled: debounced.length >= 2,
    staleTime: 15_000,
  })
  return { ...query, term: debounced }
}

/** Most nearby players resolved to recipients: each one costs a search request. */
const NEARBY_MAX = 8

export interface NearbyRecipient {
  recipient: StarBankRecipient
  /** Blocks from the player, rounded. */
  distance: number
}

/**
 * «Cerca de ti»: players the game reports nearby, each resolved to a recipient through the same
 * search Enviar uses (exact name match; a name that does not resolve is skipped). Always empty
 * outside the game. The mod's list is display-only: what gets paid is the main account id the
 * API returned for that name. `enabled: false` stops the 15 s poll (a player is picked, or a
 * search is typed, so the list is not on screen).
 */
export function useNearbyRecipients(enabled = true) {
  // null until mounted: the MCEF bridge is only visible in the browser.
  const [inGame, setInGame] = React.useState<boolean | null>(null)
  React.useEffect(() => setInGame(isMinecraft()), [])
  const nearby = useQuery({
    queryKey: ["starbank", "nearby"] as const,
    queryFn: getNearbyPlayers,
    enabled: inGame === true && enabled,
    staleTime: 10_000,
    refetchInterval: 15_000,
  })
  const players = React.useMemo(
    () =>
      (nearby.data ?? [])
        .filter((p) => p.name.length >= 2)
        .sort((a, b) => a.distance - b.distance)
        .slice(0, NEARBY_MAX),
    [nearby.data],
  )
  const lookups = useQueries({
    queries: players.map((p) => ({
      queryKey: starbankKeys.recipients(p.name),
      queryFn: () => rotomAuthedGETOrThrow<StarBankRecipient[]>(`/starbank/recipients?q=${encodeURIComponent(p.name)}`),
      staleTime: 15_000,
    })),
  })
  const items = React.useMemo(() => {
    const out: NearbyRecipient[] = []
    players.forEach((p, i) => {
      const match = lookups[i]?.data?.find((r) => r.name.toLowerCase() === p.name.toLowerCase())
      if (match) out.push({ recipient: match, distance: Math.round(p.distance) })
    })
    return out
  }, [players, lookups])
  // Settled = the mod answered and every name was looked up, so an empty list really is empty.
  const loaded = nearby.isSuccess && lookups.every((l) => !l.isPending)
  return { inGame, items, loaded }
}

/**
 * Players with SmartRotom or the website open right now («Conectados ahora»), same shape as the
 * recipients search. `enabled: false` stops the 15 s poll while the list is not on screen.
 */
export function useOnlineRecipients(uuid?: string | null, enabled = true) {
  return useQuery({
    queryKey: starbankKeys.online(uuid),
    // TODO(SL5-T3): the route is not in the generated client yet.
    queryFn: () => rotomAuthedGETOrThrow<StarBankRecipient[]>("/starbank/recipients/online"),
    enabled: Boolean(uuid) && enabled,
    staleTime: 10_000,
    refetchInterval: 15_000,
  })
}

/** The caller's starred players («Favoritos»), same shape as the recipients search. */
export function useFavorites(uuid?: string | null) {
  return useQuery({
    queryKey: starbankKeys.favorites(uuid),
    // TODO(SL5-T3): StarBankRecipient comes from @boffmedia/shared; the route itself is not in the generated client yet.
    queryFn: () => rotomAuthedGETOrThrow<StarBankRecipient[]>("/starbank/favorites"),
    enabled: Boolean(uuid),
    staleTime: 30_000,
  })
}

/** Stars or unstars a player by their MAIN account id; the favorites list refetches afterwards. */
export function useFavoriteMutation(uuid?: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ accountId, on }: { accountId: number; on: boolean }) =>
      on
        ? rotomAuthedPOSTOrThrow<unknown>("/starbank/favorites", { accountId })
        : rotomAuthedDELETEOrThrow<unknown>(`/starbank/favorites/${accountId}`),
    onSettled: () => qc.invalidateQueries({ queryKey: starbankKeys.favorites(uuid) }),
  })
}

export interface PendingFine {
  id: number
  code: string
  amount: number
  reason: string
  status: string
}

/** The player's own pending fines (hacienda lists them by uuid; the API does not require a session for it). */
export function usePendingFines(uuid?: string | null) {
  return useQuery({
    queryKey: starbankKeys.fines(uuid),
    queryFn: async () => {
      const res = await rotomAuthedGETOrThrow<{ items?: PendingFine[] } | PendingFine[]>(
        `/gobierno/hacienda/multas?player=${uuid}&status=pending`,
      )
      return (Array.isArray(res) ? res : res.items ?? []) as PendingFine[]
    },
    enabled: Boolean(uuid),
  })
}

/** Every pending request of the player plus the last 30 days of resolved ones, both directions (session-scoped on the server). */
export function useRequests(uuid?: string | null) {
  return useQuery({
    queryKey: starbankKeys.requests(uuid),
    queryFn: () => rotomAuthedGETOrThrow<StarBankPaymentRequest[]>("/starbank/requests"),
    enabled: Boolean(uuid),
  })
}

/** Orders the player bought AND sold (own only — the path uuid is ignored server-side). */
export function useMarketOrders(uuid?: string | null) {
  return useQuery({
    queryKey: starbankKeys.market(uuid),
    queryFn: () => rotomAuthedGETOrThrow<MarketOrder[]>(`/wigglypop/orders/user/${uuid}`),
    enabled: Boolean(uuid),
  })
}

/** Public server-wide figures for «Economía de Teras» (no player data; computed on read, refreshed at most once a minute). */
export function useEconomy() {
  return useQuery({
    queryKey: starbankKeys.economy,
    queryFn: () => rotomAuthedGETOrThrow<GobiernoEconomiaEntity>("/gobierno/hacienda/economia"),
    staleTime: 60_000,
  })
}

/** Members of a shared account (and, for the Titular, its open invites). Session-scoped on the server. */
export function useAccountMembers(accountId: number | null) {
  return useQuery({
    queryKey: starbankKeys.members(accountId),
    queryFn: () => rotomAuthedGETOrThrow<SBMembersResponse>(`/starbank/accounts/${accountId}/members`),
    enabled: accountId != null,
  })
}

/** The invitations to a shared account that wait for the player's answer. */
export function useMyInvites(uuid?: string | null) {
  return useQuery({
    queryKey: starbankKeys.invites(uuid),
    queryFn: () => rotomAuthedGETOrThrow<SBInvite[]>("/starbank/invites"),
    enabled: Boolean(uuid),
  })
}

// ── Writes ───────────────────────────────────────────────────────────────────

/** Creates a secondary account. The server answers BANK_ACCOUNT_NAME_TAKEN (409) for a duplicate name of the same owner. */
export function useCreateAccountMutation(uuid?: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ data, images }: { data: CreateAccountDto; images?: Record<string, File | Blob> }) =>
      rotomMultipartPOSTOrThrow<StarBankAccount>("/starbank/accounts", data, images ?? {}),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: starbankKeys.accounts(uuid) })
    },
  })
}

/**
 * Renames a secondary account and/or replaces its picture. Both optional; the API refuses
 * anything but a secondary account the caller owns (or, for WINGULL2_ADMIN, anyone's).
 * Multipart even for a name-only edit so the picture never needs a second round trip.
 */
export function useUpdateAccountMutation(uuid?: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, name, image }: { id: number; name?: string; image?: File | Blob }) =>
      rotomMultipartPATCHOrThrow<StarBankAccount>(
        `/starbank/accounts/${id}`,
        name === undefined ? {} : { name },
        image ? { image } : {},
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: starbankKeys.accounts(uuid) })
      void qc.invalidateQueries({ queryKey: starbankKeys.all })
    },
  })
}

export type TransferVars = CreateTransferDto & {
  /** The ticket's key, sent as the `Idempotency-Key` header. A retry MUST pass the same one. */
  idempotencyKey?: string
}

/**
 * Real money moves here. `rotomAuthedPOSTOrThrow` throws on a failed envelope, so `onSuccess`
 * fires ONLY when the server settled the transfer — the "Enviado" screen must be gated on
 * this mutation's success, never on the promise merely resolving. The server replays the
 * original result for a repeated Idempotency-Key, so a retry cannot charge twice.
 */
export function useTransferMutation(uuid?: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ idempotencyKey, ...data }: TransferVars) =>
      rotomAuthedPOSTOrThrow<StarBankTransferResult>(
        "/starbank/transfer",
        data,
        idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
      ),
    onSuccess: () => {
      // balances, every history read and the recents all change
      void qc.invalidateQueries({ queryKey: starbankKeys.accounts(uuid) })
      void qc.invalidateQueries({ queryKey: ["starbank", "history"] })
      // a Miembro's spent-today changed
      void qc.invalidateQueries({ queryKey: ["starbank", "members"] })
    },
    // A lost answer or a replayed key can mean the money DID move: show the balances as they are.
    onError: () => {
      void qc.invalidateQueries({ queryKey: starbankKeys.accounts(uuid) })
      void qc.invalidateQueries({ queryKey: ["starbank", "history"] })
    },
  })
}

/** Pays one pending fine (POST once; the button stays disabled while this is pending). */
export function usePayFine(uuid?: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id }: { id: number; code: string }) =>
      rotomAuthedPOSTOrThrow<unknown>(`/gobierno/hacienda/multas/${id}/pay`, {}),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: starbankKeys.accounts(uuid) })
      void qc.invalidateQueries({ queryKey: ["starbank", "history"] })
      void qc.invalidateQueries({ queryKey: starbankKeys.fines(uuid) })
    },
  })
}

/** Asks for money (one payer) or divides an expense (several). One POST per press; the caller disables the button while it is pending. */
export function useCreateRequestsMutation(uuid?: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: CreatePaymentRequestDto) => rotomAuthedPOSTOrThrow<StarBankPaymentRequestGroup>("/starbank/requests", data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: starbankKeys.requests(uuid) })
    },
  })
}

/**
 * Pays an incoming request. The server locks the row and moves the money once per request id,
 * so a repeat returns the same transaction without charging again.
 */
export function usePayRequestMutation(uuid?: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, fromAccountId }: { id: StarBankPaymentRequest["id"]; fromAccountId?: number }) =>
      rotomAuthedPOSTOrThrow<{ transactionId: number }>(`/starbank/requests/${id}/pay`, fromAccountId != null ? { fromAccountId } : {}),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: starbankKeys.accounts(uuid) })
      void qc.invalidateQueries({ queryKey: ["starbank", "history"] })
    },
    // BANK_REQUEST_NOT_PENDING (409) means the list is stale: refresh it either way.
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: starbankKeys.requests(uuid) })
    },
  })
}

export type RequestAction = "decline" | "cancel" | "remind"

/** Rechazar (payer), Cancelar (requester) and Recordar (requester): no money moves; Recordar refreshes nothing but the list. */
export function useRequestActionMutation(uuid?: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action }: { id: StarBankPaymentRequest["id"]; action: RequestAction }) =>
      rotomAuthedPOSTOrThrow<StarBankPaymentRequest>(`/starbank/requests/${id}/${action}`, {}),
    onSuccess: (_row, { action }) => {
      if (action === "remind") return
      void qc.invalidateQueries({ queryKey: starbankKeys.accounts(uuid) })
      void qc.invalidateQueries({ queryKey: ["starbank", "history"] })
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: starbankKeys.requests(uuid) })
    },
  })
}

/**
 * Archives a secondary account: the server sweeps its whole balance to the main account and hides
 * it in ONE transaction, so on success the accounts and every history read are stale.
 */
export function useArchiveAccountMutation(uuid?: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => rotomAuthedPATCHOrThrow<StarBankAccount>(`/starbank/accounts/${id}/archive`, {}),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: starbankKeys.accounts(uuid) })
      void qc.invalidateQueries({ queryKey: ["starbank", "history"] })
    },
  })
}

export type MovementReportReason = "not_recognized" | "wrong_amount" | "not_received" | "other"

export interface MovementReportResult {
  /** The stored report id, shown to the player as the report's reference. */
  reportId: number
  /** True when this replaced the player's earlier report on the same movement. */
  duplicate: boolean
}

/** «Reportar un problema» on a receipt. The server checks the player is a party to the movement. */
export function useReportMovementMutation() {
  return useMutation({
    mutationFn: ({ id, reason, detail }: { id: number; reason: MovementReportReason; detail?: string }) =>
      rotomAuthedPOSTOrThrow<MovementReportResult>(`/starbank/transactions/${id}/report`, detail ? { reason, detail } : { reason }),
  })
}

// ── Cuenta compartida ────────────────────────────────────────────────────────

/** What an invite, an answer to one, a limit change or a removal leaves stale. */
function invalidateSharing(qc: ReturnType<typeof useQueryClient>, uuid?: string | null) {
  void qc.invalidateQueries({ queryKey: starbankKeys.accounts(uuid) })
  void qc.invalidateQueries({ queryKey: ["starbank", "members"] })
  void qc.invalidateQueries({ queryKey: starbankKeys.invites(uuid) })
  void qc.invalidateQueries({ queryKey: ["starbank", "history"] })
}

/**
 * Invites a player (addressed by their MAIN account id, as the recipient search returns it) to a
 * shared account. Titular only; `dailyLimit` null = no daily cap (sent on purpose, never omitted).
 */
export function useInviteMutation(uuid?: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ accountId, inviteeAccountId, dailyLimit }: { accountId: number; inviteeAccountId: number; dailyLimit?: number | null }) =>
      rotomAuthedPOSTOrThrow<SBInvite>(`/starbank/accounts/${accountId}/invites`, dailyLimit === undefined ? { inviteeAccountId } : { inviteeAccountId, dailyLimit }),
    onSettled: () => invalidateSharing(qc, uuid),
  })
}

/** Aceptar / Rechazar an invitation from the Bandeja. */
export function useInviteAnswerMutation(uuid?: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action }: { id: number; action: "accept" | "decline" }) =>
      rotomAuthedPOSTOrThrow<SBInvite>(`/starbank/invites/${id}/${action}`, {}),
    onSettled: () => invalidateSharing(qc, uuid),
  })
}

/** Titular: changes one member's daily limit. */
export function useMemberLimitMutation(uuid?: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ accountId, memberAccountId, dailyLimit }: { accountId: number; memberAccountId: number; dailyLimit: number | null }) =>
      rotomAuthedPATCHOrThrow<unknown>(`/starbank/accounts/${accountId}/members/${memberAccountId}`, { dailyLimit }),
    onSettled: () => invalidateSharing(qc, uuid),
  })
}

/** Titular: removes a member (they lose read and pay access at once). */
export function useRemoveMemberMutation(uuid?: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ accountId, memberAccountId }: { accountId: number; memberAccountId: number }) =>
      rotomAuthedDELETEOrThrow<unknown>(`/starbank/accounts/${accountId}/members/${memberAccountId}`),
    onSettled: () => invalidateSharing(qc, uuid),
  })
}
