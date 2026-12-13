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

export function usePassportProfile(uuid?: string | null) {
  const { update } = useSession()
  return useQuery({
    queryKey: pasaporteKeys.profile(uuid ?? ""),
    queryFn: async () => {
      try {
        return await PasaporteService.getProfile(uuid!)
      } catch (error) {
        if (!mayNeedSessionRefresh(error)) throw error
        const renewed = await update({})
        if (!renewed?.user?.accessToken || renewed.user.smartRotomUser?.uuid !== uuid) throw error
        return PasaporteService.getProfile(uuid!)
      }
    },
    retry: (attempt, error) => !mayNeedSessionRefresh(error) && attempt < 2,
    enabled: !!uuid,
  })
}

/** The raw Minecraft stats blob. Keys are sparse — read it only through `_utils/stats.ts`. */
export function usePlayerStats(uuid?: string | null) {
  return useQuery({
    queryKey: pasaporteKeys.stats(uuid ?? ""),
    queryFn: () => rotomPOSTOrThrow<MinecraftStats>("/player/stats", { uuid: uuid! }),
    enabled: !!uuid,
  })
}

export function usePlayerTeam(uuid?: string | null) {
  return useQuery({
    queryKey: pasaporteKeys.team(uuid ?? ""),
    queryFn: () => wingullPOSTOrThrow<PokemonW[]>("/team", { uuid: uuid! }),
    enabled: !!uuid,
  })
}

/**
 * The gym/league badges. One list, read three times: Medallas shows the gyms,
 * Competiciones the leagues and the Frente de Batalla, and each badge page inks one row
 * of it. `completed` is a NUMBER (0/1), not a boolean — check truthiness, never `=== true`.
 */
export function useAchievements(uuid?: string | null) {
  return useQuery({
    queryKey: pasaporteKeys.achievements(uuid ?? ""),
    queryFn: () => rotomPOSTOrThrow<UserAchievement[]>("/achievement/get-achievements", { uuid: uuid! }),
    enabled: !!uuid,
  })
}

export function useLogros(uuid?: string | null) {
  return useQuery({
    queryKey: pasaporteKeys.logros(uuid ?? ""),
    queryFn: () => PasaporteService.getLogros(uuid!),
    enabled: !!uuid,
  })
}

export function useSeason(uuid?: string | null) {
  return useQuery({
    queryKey: pasaporteKeys.season(uuid ?? ""),
    queryFn: () => PasaporteService.getSeason(uuid!),
    enabled: !!uuid,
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
 * Every query of the passport, bundled, with the SAME query keys and the owner's one
 * session-refresh retry on the profile. `visitor` turns the ledger off (the StarBank is
 * owner-scoped); everything else is read the same way.
 */
export function usePassportData(
  uuid: string | null | undefined,
  { visitor = false }: { visitor?: boolean } = {},
): PassportData {
  const profile = usePassportProfile(uuid)
  const stats = usePlayerStats(uuid)
  const team = usePlayerTeam(uuid)
  const achievements = useAchievements(uuid)
  const logros = useLogros(uuid)
  const season = useSeason(uuid)
  const ledger = useLedger(uuid, !visitor)

  return {
    // TODO(SL1-T05): the cast goes once @boffmedia/shared carries titleKey + classLadder.
    profile: source(profile as unknown as UseQueryResult<Passport>),
    stats: source(stats),
    team: source(team),
    achievements: source(achievements),
    logros: source(logros),
    // TODO(SL1-T05/SL2-T07): the cast goes once @boffmedia/shared carries battles + ranking.
    season: source(season as unknown as UseQueryResult<Season>),
    ledger: source(ledger, visitor),
  }
}
