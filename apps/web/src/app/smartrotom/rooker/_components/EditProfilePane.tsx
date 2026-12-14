"use client"

import { useEffect, useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { usePokemonStore } from "@/stores/pokemonStore"
import { ApiError, userMessageFrom } from "@/services/boffAPI"
import { cn } from "@/lib/utils"
import { Button, Icon, Input, Skeleton, Sprite, Textarea, toast } from "./ui"
import { useMe, useOwnCaught, useUpdateProfile } from "../_hooks/queries"
import { usePaneStore } from "../_stores/paneStore"

const HANDLE_RE = /^[a-z0-9_]{3,32}$/
const VITRINA_MAX = 8

function Label({ children }: { children: React.ReactNode }) {
  return <span className="text-[0.875rem] font-bold text-rk-fg">{children}</span>
}

/**
 * Editing your own page, as the `editar` overlay of the reading pane.
 *
 * The partner picker only offers Pokémon you have **actually caught**: it is drawn from
 * your Pokédex registry, not from the full species list. The partner is the one
 * decorative thing on the profile, but it still has to be true.
 *
 * The Vitrina picker draws from the same registry, one tile per caught ROW (a shiny and its
 * plain form are two rows). A tap adds a tile to the shelf, a tap on a chosen tile removes it,
 * and the number on a chosen tile is its place on the shelf; the grid itself never moves, so
 * what the player is aiming at stays put. Up to eight; with none chosen the profile shows the
 * newest captures. The server re-checks every row is yours (a refusal is shown under the grid).
 *
 * The handle is checked here against the same `^[a-z0-9_]{3,32}$` the server enforces; a
 * collision still comes back as a 409 (only the database can know), and it is shown under
 * the field, where the fix is, instead of as a toast.
 */
export function EditProfilePane() {
  const t = useTranslations("rooker")
  const { data: profile, isLoading } = useMe()
  const update = useUpdateProfile()
  const { data: caught } = useOwnCaught()
  const allPokemon = usePokemonStore((s) => s.allPokemon)
  const closeOverlay = usePaneStore((s) => s.closeOverlay)

  const [handle, setHandle] = useState("")
  const [displayName, setDisplayName] = useState("")
  const [bio, setBio] = useState("")
  const [link, setLink] = useState("")
  const [partner, setPartner] = useState<number | null>(null)
  // Registry row ids in shelf order; only sent when the player touched the picker.
  const [shelf, setShelf] = useState<number[]>([])
  const [shelfTouched, setShelfTouched] = useState(false)
  const [taken, setTaken] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)

  const profileUuid = profile?.uuid
  useEffect(() => {
    if (!profile) return
    setHandle(profile.handle)
    setDisplayName(profile.displayName ?? "")
    setBio(profile.bio ?? "")
    setLink(profile.link ?? "")
    setPartner(profile.partnerPokemonId)
    setShelf(profile.vitrinaCurated ? profile.vitrina.map((e) => e.registryId) : [])
    setShelfTouched(false)
    setTaken(false)
    setFailed(null)
    // Seed once per profile: a background refetch must not wipe what is being typed.
  }, [profileUuid])

  // One tile per species caught, newest first: a trainer with forty Rattata should see
  // one Rattata, not forty.
  const owned = useMemo(() => {
    const seen = new Set<number>()
    return (caught ?? []).filter((e) => {
      if (seen.has(e.pokemonId)) return false
      seen.add(e.pokemonId)
      return true
    })
  }, [caught])

  const toggleShelf = (id: number) => {
    setShelfTouched(true)
    setShelf((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length < VITRINA_MAX ? [...cur, id] : cur))
  }
  const shelfFull = shelf.length >= VITRINA_MAX

  const handleValid = HANDLE_RE.test(handle)
  const blocked = !profile || !handleValid || update.isPending

  const submit = () => {
    if (blocked) return
    setTaken(false)
    setFailed(null)
    update.mutate(
      {
        handle,
        displayName: displayName.trim(),
        bio: bio.trim(),
        link: link.trim(),
        partnerPokemonId: partner,
        ...(shelfTouched ? { vitrina: shelf } : {}),
      },
      {
        onSuccess: () => {
          closeOverlay()
          toast(t("toast.profileUpdated"))
        },
        onError: (err) => {
          if (err instanceof ApiError && err.statusCode === 409) setTaken(true)
          else if (err instanceof ApiError && err.statusCode === 400 && shelfTouched) setFailed(t("editProfile.fields.vitrina.refused"))
          else setFailed(userMessageFrom(err, t("toast.profileSaveFailed")))
        },
      },
    )
  }

  if (isLoading || !profile) {
    return (
      <div className="space-y-4 p-rk-x" aria-busy="true">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    )
  }

  const handleError = !handleValid ? t("editProfile.fields.handle.error") : taken ? t("editProfile.fields.handle.taken") : null

  return (
    <form
      className="flex min-h-full flex-col"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <div className="flex-1 space-y-4 px-rk-x py-4">
        <label className="block space-y-1.5">
          <Label>{t("editProfile.fields.displayName.label")}</Label>
          <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={48} />
        </label>

        <label className="block space-y-1.5">
          <Label>{t("editProfile.fields.handle.label")}</Label>
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[0.9375rem] text-rk-fg-subtle"
            >
              @
            </span>
            <Input
              value={handle}
              onChange={(e) => {
                setHandle(e.target.value.toLowerCase())
                setTaken(false)
              }}
              maxLength={32}
              invalid={Boolean(handleError)}
              aria-invalid={Boolean(handleError)}
              className="pl-7"
            />
          </div>
          {handleError && (
            <p role="alert" className="text-[0.8125rem] text-rk-bad-ink">
              {handleError}
            </p>
          )}
        </label>

        <label className="block space-y-1.5">
          <Label>{t("editProfile.fields.bio.label")}</Label>
          <Textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={280} rows={4} />
          <span className="block text-[0.78125rem] tabular-nums text-rk-fg-subtle">{bio.length}/280</span>
        </label>

        <label className="block space-y-1.5">
          <Label>{t("editProfile.fields.link.label")}</Label>
          <Input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            maxLength={120}
            placeholder={t("editProfile.fields.link.placeholder")}
          />
        </label>

        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <Label>{t("editProfile.fields.partner.label")}</Label>
            <span className="text-[0.78125rem] text-rk-fg-subtle">{t("editProfile.fields.partner.hint")}</span>
          </div>

          {owned.length ? (
            <div className="rk-scroll mt-2 grid max-h-[13rem] grid-cols-6 gap-1.5 overflow-y-auto rkp-470:grid-cols-5">
              {owned.map((e) => {
                const name = allPokemon.find((p) => p.dex === e.pokemonId)?.name ?? `#${e.pokemonId}`
                return (
                  <button
                    key={e.pokemonId}
                    type="button"
                    onClick={() => setPartner(partner === e.pokemonId ? null : e.pokemonId)}
                    aria-pressed={partner === e.pokemonId}
                    aria-label={name}
                    title={name}
                    className={cn(
                      "grid aspect-square place-items-center rounded-rk border transition-colors",
                      partner === e.pokemonId
                        ? "border-rk-accent bg-rk-accent/15"
                        : "border-rk-line bg-rk-card hover:bg-rk-elevated",
                    )}
                  >
                    <Sprite dex={e.pokemonId} form={e.form} palette={e.palette} size={40} />
                  </button>
                )
              })}
            </div>
          ) : (
            <p className="mt-2 rounded-rk border border-rk-line bg-rk-card px-3 py-3 text-[0.84375rem] text-rk-fg-subtle">
              {t("editProfile.fields.partner.empty")}
            </p>
          )}
        </div>

        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <Label>{t("editProfile.fields.vitrina.label")}</Label>
            <span className="text-[0.78125rem] tabular-nums text-rk-fg-subtle">
              {t("editProfile.fields.vitrina.count", { count: shelf.length, max: VITRINA_MAX })}
            </span>
          </div>
          {/* Two lines reserved: the hint changes with the picks, and the grid below must not move. */}
          <p className="mt-0.5 min-h-[2.5rem] text-[0.78125rem] leading-[1.25rem] text-rk-fg-subtle">
            {shelfFull
              ? t("editProfile.fields.vitrina.full")
              : shelf.length === 0
                ? t("editProfile.fields.vitrina.none")
                : t("editProfile.fields.vitrina.hint")}
          </p>

          {caught?.length ? (
            <div className="rk-scroll mt-2 grid max-h-[13rem] grid-cols-6 gap-1.5 overflow-y-auto rkp-470:grid-cols-5">
              {caught.map((e) => {
                const place = shelf.indexOf(e.registryId) + 1
                const chosen = place > 0
                const name = allPokemon.find((p) => p.dex === e.pokemonId)?.name ?? `#${e.pokemonId}`
                const label = e.shiny ? t("editProfile.fields.vitrina.shinyName", { name }) : name
                return (
                  <button
                    key={e.registryId}
                    type="button"
                    onClick={() => toggleShelf(e.registryId)}
                    aria-pressed={chosen}
                    aria-label={chosen ? t("editProfile.fields.vitrina.placed", { name: label, place }) : label}
                    title={label}
                    disabled={!chosen && shelfFull}
                    className={cn(
                      "relative grid aspect-square place-items-center rounded-rk border transition-colors disabled:opacity-40",
                      chosen
                        ? "border-rk-accent bg-rk-accent/15"
                        : e.shiny
                          ? "border-rk-shiny/60 bg-rk-shiny/10 hover:bg-rk-elevated"
                          : "border-rk-line bg-rk-card hover:bg-rk-elevated",
                    )}
                  >
                    {e.shiny && (
                      <span aria-hidden="true" className="absolute right-0.5 top-0.5 text-rk-shiny">
                        <Icon name="sparkle" size={10} fill />
                      </span>
                    )}
                    {chosen && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0.5 left-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-rk-accent px-1 text-[0.6875rem] font-extrabold leading-none text-rk-accent-fg"
                      >
                        {place}
                      </span>
                    )}
                    <Sprite dex={e.pokemonId} form={e.form} palette={e.palette} size={40} />
                  </button>
                )
              })}
            </div>
          ) : (
            <p className="mt-2 rounded-rk border border-rk-line bg-rk-card px-3 py-3 text-[0.84375rem] text-rk-fg-subtle">
              {t("editProfile.fields.partner.empty")}
            </p>
          )}

          {shelf.length > 0 && (
            <Button
              type="button"
              variant="neutral"
              size="sm"
              className="mt-2"
              onClick={() => {
                setShelfTouched(true)
                setShelf([])
              }}
            >
              {t("editProfile.fields.vitrina.clear")}
            </Button>
          )}
        </div>
      </div>

      <div className="sticky bottom-0 flex flex-none items-center gap-2.5 border-t border-rk-line bg-rk-panel px-rk-x py-3">
        <p role="status" className="min-w-0 flex-1 truncate text-[0.8125rem] text-rk-bad-ink">
          {failed}
        </p>
        <Button type="button" variant="neutral" onClick={closeOverlay}>
          {t("editProfile.cancel")}
        </Button>
        <Button type="submit" variant="accent" disabled={blocked} loading={update.isPending}>
          {update.isPending ? t("editProfile.saving") : t("editProfile.saveButton")}
        </Button>
      </div>
    </form>
  )
}
