"use client"

import { useQuery, type UseQueryResult } from "@tanstack/react-query"
import { useSession } from "next-auth/react"
import type {
  PasaporteLogroEntity,
  PokemonW,
  Replay,
  StarBankAccount,
  StarBankTransaction,
  UserAchievement,
} from "@boffmedia/shared"
import { PasaporteService } from "@/services/api/smartrotom/pasaporteService"
import { type MinecraftStats } from "@/services/api/smartrotom/playerService"
import { ApiError, rotomAuthedGETOrThrow, rotomPOSTOrThrow, wingullPOSTOrThrow } from "@/services/boffAPI"
import type { Passport, Season } from "../_types"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"

/** The SmartRotom uuid every passport route is keyed by. `null` until signed in. */
export function usePasaporteUuid(): string | null {
  return useRotomUuid()
}

export const pasaporteKeys = {
  profile: (uuid: string) => ["pasaporte", "profile", uuid] as const,
  stats: (uuid: string) => ["pasaporte", "stats", uuid] as const,
  team: (uuid: string) => ["pasaporte", "team", uuid] as const,
  achievements: (uuid: string) => ["pasaporte", "achievements", uuid] as const,
  logros: (uuid: string) => ["pasaporte", "logros", uuid] as const,
  season: (uuid: string) => ["pasaporte", "season", uuid] as const,
  ledger: (uuid: string) => ["pasaporte", "ledger", uuid] as const,
  replay: (uuid: string, replayId: number) => ["pasaporte", "replay", uuid, replayId] as const,
}

// An optional-auth read returns 404 when it cannot identify the owner of an
// unissued passport. Try once with a renewed session before surfacing it.
function mayNeedSessionRefresh(error: unknown) {
  return error instanceof ApiError && (error.statusCode === 401 || error.statusCode === 404)
}

/**
 * A visitor's profile read answered «there is no passport»: 404 (not issued, or no such trainer)
 * or 400 (not even a uuid). Never provisions anything — the API only does that for the owner.
 */
export function isNotIssued(error: unknown): boolean {
  return error instanceof ApiError && (error.statusCode === 404 || error.statusCode === 400)
}

/**
 * The profile. The OWNER's read keeps one session-refresh retry (an optional-auth 404 can mean
 * a stale token). A VISITOR's read has no such retry: for someone else's uuid a 404 simply means
 * «not issued», and refreshing the viewer's session would not change the answer.
 */
export function usePassportProfile(uuid?: string | null, visitor = false) {
  const { update } = useSession()
  return useQuery({
    queryKey: pasaporteKeys.profile(uuid ?? ""),
    queryFn: async () => {
      try {
        return await PasaporteService.getProfile(uuid!)
      } catch (error) {
        if (visitor || !mayNeedSessionRefresh(error)) throw error
        const renewed = await update({})
        if (!renewed?.user?.accessToken || renewed.user.smartRotomUser?.uuid !== uuid) throw error
        return PasaporteService.getProfile(uuid!)
      }
    },
    retry: (attempt, error) =>
      visitor ? !isNotIssued(error) && attempt < 2 : !mayNeedSessionRefresh(error) && attempt < 2,
    enabled: !!uuid,
  })
}

/** The raw Minecraft stats blob. Keys are sparse — read it only through `_utils/stats.ts`. */
export function usePlayerStats(uuid?: string | null, enabled = true) {
  return useQuery({
    queryKey: pasaporteKeys.stats(uuid ?? ""),
    queryFn: () => rotomPOSTOrThrow<MinecraftStats>("/player/stats", { uuid: uuid! }),
    enabled: !!uuid && enabled,
  })
}

/**
 * The party. The owner keeps `/wingull/team`; a visitor reads the public `POST /player/team`, which
 * posts the same `{uuid}` to the same upstream and answers the same payload.
 */
export function usePlayerTeam(uuid?: string | null, visitor = false, enabled = true) {
  return useQuery({
    queryKey: pasaporteKeys.team(uuid ?? ""),
    queryFn: () =>
      visitor
        ? rotomPOSTOrThrow<PokemonW[]>("/player/team", { uuid: uuid! })
        : wingullPOSTOrThrow<PokemonW[]>("/team", { uuid: uuid! }),
    enabled: !!uuid && enabled,
  })
}

/**
 * The gym/league badges. One list, read three times: Medallas shows the gyms,
 * Competiciones the leagues and the Frente de Batalla, and each badge page inks one row
 * of it. `completed` is a NUMBER (0/1), not a boolean — check truthiness, never `=== true`.
 */
export function useAchievements(uuid?: string | null, enabled = true) {
  return useQuery({
    queryKey: pasaporteKeys.achievements(uuid ?? ""),
    queryFn: () => rotomPOSTOrThrow<UserAchievement[]>("/achievement/get-achievements", { uuid: uuid! }),
    enabled: !!uuid && enabled,
  })
}

export function useLogros(uuid?: string | null, enabled = true) {
  return useQuery({
    queryKey: pasaporteKeys.logros(uuid ?? ""),
    queryFn: () => PasaporteService.getLogros(uuid!),
    enabled: !!uuid && enabled,
  })
}

export function useSeason(uuid?: string | null, enabled = true) {
  return useQuery({
    queryKey: pasaporteKeys.season(uuid ?? ""),
    queryFn: () => PasaporteService.getSeason(uuid!),
    enabled: !!uuid && enabled,
  })
}

/**
 * The trainer's StarBank ledger — the Bitácora's raw material, since there is no
 * "places visited" table and a taxi trip IS the transfer that paid for it.
 *
 * Read PER ACCOUNT, not through `GET /starbank/transactions/user/:uuid`. That endpoint has
 * two defects verified against the live API: it answers with a *different* user's rows, and
 * it never populates `isPayer` even though the entity declares it. This is the same call the
 * Taxi makes, for the same reasons (`taxi/_hooks/queries.ts`).
 */
export function useLedger(uuid?: string | null, enabled = true) {
  return useQuery({
    queryKey: pasaporteKeys.ledger(uuid ?? ""),
    queryFn: async () => {
      const accounts = await rotomAuthedGETOrThrow<StarBankAccount[]>(`/starbank/accounts/${uuid}`)
      const accountIds = accounts.map((a) => a.id)

      const perAccount = await Promise.all(
        accountIds.map((id) =>
          rotomAuthedGETOrThrow<StarBankTransaction[]>(`/starbank/transactions/${id}?limit=100`),
        ),
      )

      // A transfer between two of the trainer's own accounts comes back from both, so the
      // rows are keyed and de-duplicated before being merged into one statement.
      const seen = new Set<string>()
      const transactions = perAccount
        .flat()
        .filter((tx) => {
          const key = `${tx.date}|${tx.from}|${tx.to}|${tx.amount}|${tx.reason}`
          if (seen.has(key)) return false
          seen.add(key)
          return true
        })
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

      return { accountIds, transactions }
    },
    enabled: !!uuid && enabled,
    staleTime: 15_000,
  })
}

/**
 * A battle replay. Disabled until the modal actually opens — a passport lists dozens of
 * battles and none of their replays are worth fetching until one is asked for.
 */
export function useReplay(uuid?: string | null, replayId?: number | null) {
  return useQuery({
    queryKey: pasaporteKeys.replay(uuid ?? "", replayId ?? 0),
    queryFn: () => rotomPOSTOrThrow<Replay>("/achievement/get-replay", { uuid: uuid!, replayId: replayId! }),
    enabled: !!uuid && !!replayId,
    staleTime: Infinity,
  })
}

/**
 * One read, flattened to the four things the book needs: the data, whether it is still on its
 * way, whether it failed, and a way to try again. A failed read is an `isError` the page can
 * SHOW — it is never turned into an empty array or a zero.
 */
export interface Source<T> {
  data: T | undefined
  isPending: boolean
  isError: boolean
  /** The failure itself (`undefined` while the read is fine). */
  error: unknown
  refetch: () => void
}

function source<T>(query: UseQueryResult<T>, disabled = false): Source<T> {
  return {
    data: query.data,
    // A disabled query is "pending" forever in react-query; for a read that was never going to
    // run, that would be a skeleton that never resolves.
    isPending: disabled ? false : query.isPending,
    isError: query.isError,
    error: query.error ?? undefined,
    refetch: () => {
      void query.refetch()
    },
  }
}

/** The seven reads the whole book is built from. */
export interface PassportData {
  profile: Source<Passport>
  stats: Source<MinecraftStats>
  team: Source<PokemonW[]>
  achievements: Source<UserAchievement[]>
  logros: Source<PasaporteLogroEntity[]>
  season: Source<Season>
  ledger: Source<{ accountIds: StarBankAccount["id"][]; transactions: StarBankTransaction[] }>
}

/**
 * A read that waits for the visitor's profile. While the profile is on its way the read is
 * simply pending; if the profile failed, the read reports that same failure (a retry refetches
 * the profile, which then lets the reads run) — never an empty list.
 */
function gated<T>(query: UseQueryResult<T>, profile: UseQueryResult<unknown>): Source<T> {
  if (profile.isSuccess) return source(query)
  if (profile.isError) {
    return {
      data: undefined,
      isPending: false,
      isError: true,
      error: profile.error,
      refetch: () => {
        void profile.refetch()
      },
    }
  }
  return { data: undefined, isPending: true, isError: false, error: undefined, refetch: () => undefined }
}

/**
 * Every query of the passport, bundled, with the SAME query keys. The owner keeps the session-refresh
 * retry on the profile. A `visitor` reads someone else's book: the profile has no retry, the team
 * comes from the public route, the StarBank ledger is never read (it is owner-scoped), and every
 * other read waits for the profile to succeed, so an unissued uuid costs one request.
 */
export function usePassportData(
  uuid: string | null | undefined,
  { visitor = false }: { visitor?: boolean } = {},
): PassportData {
  const profile = usePassportProfile(uuid, visitor)
  const open = !visitor || profile.isSuccess
  const stats = usePlayerStats(uuid, open)
  const team = usePlayerTeam(uuid, visitor, open)
  const achievements = useAchievements(uuid, open)
  const logros = useLogros(uuid, open)
  const season = useSeason(uuid, open)
  const ledger = useLedger(uuid, !visitor)

  const read = <T,>(query: UseQueryResult<T>): Source<T> => (visitor ? gated(query, profile) : source(query))

  return {
    // TODO(SL1-T05): the cast goes once @boffmedia/shared carries titleKey + classLadder.
    profile: source(profile as unknown as UseQueryResult<Passport>),
    stats: read(stats),
    team: read(team),
    achievements: read(achievements),
    logros: read(logros),
    // TODO(SL1-T05/SL2-T07): the cast goes once @boffmedia/shared carries battles + ranking.
    season: read(season as unknown as UseQueryResult<Season>),
    ledger: source(ledger, visitor),
  }
}
