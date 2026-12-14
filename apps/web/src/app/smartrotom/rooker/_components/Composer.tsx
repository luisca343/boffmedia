"use client"

import { useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { ApiErrorCode } from "@boffmedia/shared/error-codes"
import { apiErrorCodeFrom, userMessageFrom } from "@/services/boffAPI"
import { useIsMinecraft } from "@/components/smartrotom/behavior/useIsMinecraft"
import { readPlayerPosition, takeScreenshot } from "@/services/mcef/mcefApi"
import { cn } from "@/lib/utils"
import { Avatar, Button, CharRing, Icon, Input, MAX_CHARS, PokeBall, Textarea, toast } from "./ui"
import { AttachmentPicker, type PickerKind } from "./AttachmentPicker"
import { MentionAutocomplete } from "./MentionAutocomplete"
import { CaptureCard } from "./cards/CaptureCard"
import { BattleCard } from "./cards/BattleCard"
import { MediaCard } from "./cards/MediaCard"
import { PlaceCard } from "./cards/PlaceCard"
import { PollCard } from "./cards/PollCard"
import { QuoteCard } from "./cards/QuoteCard"
import { useCreatePost, useHeldInstitutions, useMe, useOwnBan, usePost, useUploadPhoto } from "../_hooks/queries"
import { useFormat } from "../_hooks/useFormat"
import {
  hasDraft,
  useComposeStore,
  type DraftAttachment,
  type DraftPoll,
} from "../_stores/composeStore"
import { usePaneStore } from "../_stores/paneStore"
import { checkPhotoFile, downscaleToJpeg } from "../_utils/photo"
import { PLACE_NAME_MAX, blockCoords, type RookerPlace } from "../_utils/place"
import type { RookerInstitution } from "../_types"

/** The trino being answered, above the draft, so a reply is never written blind. */
function ParentPreview({ id }: { id: number }) {
  const t = useTranslations("rooker")
  const { relTime } = useFormat()
  const { data } = usePost(id)
  const post = data?.post
  if (!post) return null
  const name = post.author.displayName || post.author.username
  return (
    <div className="flex gap-3 px-rk-x pt-4">
      <div className="flex flex-none flex-col items-center">
        <Avatar user={post.author} size={40} />
        <span aria-hidden="true" className="mt-1.5 w-0.5 flex-1 rounded-full bg-rk-line-strong" />
      </div>
      <div className="min-w-0 flex-1 pb-3">
        <div className="flex min-w-0 items-baseline gap-1.5 text-[0.9375rem]">
          <b className="truncate text-rk-fg">{name}</b>
          {post.author.handle && <span className="truncate text-rk-fg-muted">@{post.author.handle}</span>}
          <span className="flex-none text-rk-fg-muted">· {relTime(post.createdAt)}</span>
        </div>
        {post.text && <p className="mt-0.5 line-clamp-3 whitespace-pre-wrap text-[0.9375rem] text-rk-fg">{post.text}</p>}
        {post.author.handle && (
          <p className="mt-1 text-[0.8125rem] text-rk-fg-muted">
            {t("compose.replyingToPrefix")} <span className="text-rk-link">@{post.author.handle}</span>
          </p>
        )}
      </div>
    </div>
  )
}

function AttachBtn({
  icon,
  label,
  on,
  onClick,
  disabled = false,
}: {
  icon?: React.ReactNode
  label: string
  on: boolean
  onClick: () => void
  /** A disabled control always has its reason on screen next to it (the caller prints it). */
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      disabled={disabled}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-rk px-3 text-[0.875rem] font-bold transition-colors",
        on ? "bg-rk-accent/15 text-rk-accent-ink" : "text-rk-fg-muted hover:bg-rk-elevated hover:text-rk-fg",
        disabled && "pointer-events-none opacity-50",
      )}
    >
      {icon}
      {label}
    </button>
  )
}

const POLL_MIN = 2
const POLL_MAX = 4
const POLL_OPTION_MAX = 40
const POLL_DURATIONS = ["1d", "3d", "1w"] as const

/**
 * The poll being built. It edits local values and only «Añadir encuesta» writes them to the
 * draft, so a half-written poll never reaches the publish button. That button is held (with its
 * reason printed in the same spot) until two different options are filled. Empty options are dropped on
 * add, which is why 2 to 4 boxes can be open while the poll holds fewer.
 */
function PollEditor({
  initial,
  onAdd,
}: {
  initial: DraftPoll | null
  onAdd: (poll: DraftPoll) => void
}) {
  const t = useTranslations("rooker")
  const [options, setOptions] = useState<string[]>(() =>
    initial
      ? [...initial.options, ...Array(Math.max(0, POLL_MIN - initial.options.length)).fill("")]
      : ["", ""],
  )
  const [duration, setDuration] = useState<DraftPoll["duration"]>(initial?.duration ?? "1d")
  const filled = options.map((o) => o.trim()).filter((o) => o !== "")
  // The server refuses the same option twice (ignoring case and spaces), so say so here.
  const repeated = new Set(filled.map((o) => o.toLowerCase())).size !== filled.length
  const ready = filled.length >= POLL_MIN && !repeated

  const setAt = (i: number, value: string) =>
    setOptions((all) => all.map((o, j) => (j === i ? value : o)))

  return (
    <div className="border-b border-rk-line px-rk-x py-3">
      <ul className="flex flex-col gap-2">
        {options.map((value, i) => (
          <li key={i} className="flex items-center gap-2">
            <Input
              value={value}
              maxLength={POLL_OPTION_MAX}
              onChange={(e) => setAt(i, e.target.value)}
              placeholder={t("poll.editor.option", { n: i + 1 })}
              aria-label={t("poll.editor.option", { n: i + 1 })}
              className="min-w-0 flex-1"
            />
            {/* Always a 32px slot, so the boxes keep their width as options come and go. */}
            <span className="grid h-8 w-8 flex-none place-items-center">
              {options.length > POLL_MIN && (
                <button
                  type="button"
                  onClick={() => setOptions((all) => all.filter((_, j) => j !== i))}
                  aria-label={t("poll.editor.removeOption", { n: i + 1 })}
                  className="grid h-8 w-8 place-items-center rounded-full text-rk-fg-muted transition-colors hover:bg-rk-elevated hover:text-rk-fg"
                >
                  <Icon name="close" size={16} />
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
        <AttachBtn
          icon={<Icon name="plus" size={17} />}
          label={t("poll.editor.addOption")}
          on={false}
          disabled={options.length >= POLL_MAX}
          onClick={() => setOptions((all) => [...all, ""])}
        />
        <span className="flex-1" />
        <div role="group" aria-label={t("poll.editor.duration")} className="flex gap-1">
          {POLL_DURATIONS.map((d) => (
            <AttachBtn
              key={d}
              label={t(`poll.duration.${d}`)}
              on={duration === d}
              onClick={() => setDuration(d)}
            />
          ))}
        </div>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <p
          id="rk-poll-reason"
          className="min-w-0 flex-1 text-[0.8125rem] leading-snug text-rk-fg-muted"
        >
          {ready ? "" : repeated ? t("poll.editor.repeated") : t("poll.editor.needTwo")}
        </p>
        <Button
          variant="accent"
          size="sm"
          disabled={!ready}
          aria-describedby="rk-poll-reason"
          onClick={() => onAdd({ options: filled, duration })}
        >
          {t("poll.editor.add")}
        </Button>
      </div>
    </div>
  )
}

/**
 * Foto. In the game the picture is a screenshot without the interface (`takeScreenshot`),
 * downscaled to at most 1920 wide and uploaded straight away; outside the game a file from the
 * device, held to the same formats and size. Either way the preview is the uploaded image, so
 * what the reader sees is what will be published.
 *
 * The two controls and the status line below them keep their place whatever happens: the
 * capture button is disabled outside the game and says why in the status line, instead of
 * disappearing, and the line reserves its height so an error or «Subiendo…» never pushes the
 * controls away.
 */
function PhotoPanel({ onDone }: { onDone: (url: string) => void }) {
  const t = useTranslations("rooker")
  const inGame = useIsMinecraft()
  const upload = useUploadPhoto()
  const [stage, setStage] = useState<"idle" | "capturing" | "uploading">("idle")
  // Closing the panel mid-upload abandons the photo: a late answer must not attach it over
  // whatever the player chose meanwhile.
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  const [error, setError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const busy = stage !== "idle"

  const send = async (file: File) => {
    setStage("uploading")
    try {
      const { url } = await upload.mutateAsync(file)
      if (alive.current) onDone(url)
    } catch (err) {
      setError(userMessageFrom(err, t("compose.photo.errUpload")))
      setStage("idle")
    }
  }

  const capture = async () => {
    setError(null)
    setStage("capturing")
    try {
      const shot = await takeScreenshot({ includeUI: false, format: "png", quality: 90 })
      if (!shot.success || !shot.image) {
        setError(t("compose.photo.errCapture"))
        setStage("idle")
        return
      }
      await send(await downscaleToJpeg(shot.image))
    } catch {
      setError(t("compose.photo.errCapture"))
      setStage("idle")
    }
  }

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    const problem = checkPhotoFile(file)
    if (problem) {
      setError(problem === "type" ? t("compose.photo.errType") : t("compose.photo.errSize"))
      return
    }
    setError(null)
    void send(file)
  }

  const status = error
    ? error
    : stage === "capturing"
      ? t("compose.photo.capturing")
      : stage === "uploading"
        ? t("compose.photo.uploading")
        : inGame
          ? t("compose.photo.hint")
          : `${t("compose.photo.captureInGameOnly")} ${t("compose.photo.hint")}`

  return (
    <div className="border-b border-rk-line px-rk-x py-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="soft"
          size="sm"
          disabled={!inGame || busy}
          loading={stage === "capturing"}
          aria-describedby="rk-photo-status"
          onClick={() => void capture()}
        >
          {t("compose.photo.capture")}
        </Button>
        {!inGame && (
          <>
            <Button
              variant="neutral"
              size="sm"
              disabled={busy}
              loading={stage === "uploading"}
              aria-describedby="rk-photo-status"
              onClick={() => fileInput.current?.click()}
            >
              {t("compose.photo.pick")}
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={onFile}
              className="hidden"
              tabIndex={-1}
              aria-hidden="true"
            />
          </>
        )}
      </div>
      <p
        id="rk-photo-status"
        role={error ? "alert" : "status"}
        className={cn("mt-2 min-h-[2.5rem] text-[0.8125rem] leading-snug", error ? "text-rk-bad-ink" : "text-rk-fg-muted")}
      >
        {status}
      </p>
    </div>
  )
}

/**
 * Lugar. Reads where the player stands (`readPlayerPosition`, never the placeholder getter: a
 * made-up position must not be stored) and keeps the block coordinates, the dimension and an
 * optional name of up to 40 characters. Outside the game, or when the game does not answer
 * (an old jar, no world loaded), the control is disabled and the reason is printed beside it;
 * nothing is stored. The name box and the button keep their place in both states.
 */
function PlacePanel({ onDone }: { onDone: (place: RookerPlace) => void }) {
  const t = useTranslations("rooker")
  const inGame = useIsMinecraft()
  const [name, setName] = useState("")
  const [reading, setReading] = useState(false)
  const [failed, setFailed] = useState(false)
  const unavailable = !inGame || failed

  const here = async () => {
    setReading(true)
    try {
      const res = await readPlayerPosition()
      const pos = res.data
      if (
        res.error ||
        !pos ||
        ![pos.x, pos.y, pos.z].every(Number.isFinite) ||
        typeof pos.dimension !== "string" ||
        pos.dimension === "" ||
        pos.dimension.length > 64
      ) {
        setFailed(true)
        return
      }
      const label = name.trim()
      onDone({ ...(label ? { name: label } : {}), dimension: pos.dimension, ...blockCoords(pos) })
    } catch {
      setFailed(true)
    } finally {
      setReading(false)
    }
  }

  const status = failed
    ? t("compose.place.readFailed")
    : !inGame
      ? t("compose.place.inGameOnly")
      : reading
        ? t("compose.place.reading")
        : ""

  return (
    <div className="border-b border-rk-line px-rk-x py-3">
      <label className="block text-[0.8125rem] font-semibold text-rk-fg-muted" htmlFor="rk-place-name">
        {t("compose.place.nameLabel")}
      </label>
      <Input
        id="rk-place-name"
        value={name}
        maxLength={PLACE_NAME_MAX}
        onChange={(e) => setName(e.target.value)}
        placeholder={t("compose.place.namePlaceholder")}
        disabled={unavailable}
        className="mt-1"
      />
      <div className="mt-3 flex items-center gap-3">
        <p
          id="rk-place-status"
          role={failed ? "alert" : "status"}
          className={cn("min-h-[2.5rem] min-w-0 flex-1 text-[0.8125rem] leading-snug", failed ? "text-rk-bad-ink" : "text-rk-fg-muted")}
        >
          {status}
        </p>
        <Button
          variant="accent"
          size="sm"
          disabled={unavailable || reading}
          loading={reading}
          aria-describedby="rk-place-status"
          onClick={() => void here()}
        >
          {t("compose.place.useHere")}
        </Button>
      </div>
    </div>
  )
}

/**
 * Writing a trino, as the `compose` overlay of the reading pane (a full sheet when the
 * box is narrow). The words and the one attachment live in the compose store, so closing
 * the pane (or the connection dropping mid-publish) never loses them; they are cleared
 * only after a publish succeeds.
 *
 * An attachment is a capture or a battle picked from the reader's own records
 * (`AttachmentPicker`), a Foto or a Lugar made here (the game's screenshot or position, or a file
 * outside the game) or a poll written here; there is no pasted-URL field, so what a trino
 * shows is always something that exists. A trino carries one attachment: the others are held
 * (with the reason printed) while one is chosen. A quote (Citar) is not an attachment and sits
 * beside it. A failed publish says so next to the Reintentar button and
 * leaves the draft as it was; a content ban says that instead of the generic message.
 *
 * Staff of an institution (Gobierno, Liga Boff) get «Publicar como» with themselves and the
 * institutions their roles hold. It is shown only when there is something to choose, and the
 * server re-checks the role, so it is a convenience, never the guard.
 */
export function Composer() {
  const t = useTranslations("rooker")
  const closeOverlay = usePaneStore((s) => s.closeOverlay)
  const text = useComposeStore((s) => s.text)
  const attachment = useComposeStore((s) => s.attachment)
  const replyTo = useComposeStore((s) => s.replyTo)
  const quote = useComposeStore((s) => s.quote)
  const poll = useComposeStore((s) => s.poll)
  const setText = useComposeStore((s) => s.setText)
  const setAttachment = useComposeStore((s) => s.setAttachment)
  const setQuote = useComposeStore((s) => s.setQuote)
  const setPoll = useComposeStore((s) => s.setPoll)
  const { data: me } = useMe()
  const create = useCreatePost()
  const held = useHeldInstitutions()
  const { fullTime } = useFormat()
  // «Sancionado»: known before the first try when the read answers; a 403 without it (the read
  // failed, or the ban landed since) still shows the generic message below.
  const { data: ownBan } = useOwnBan()
  const sanctioned = ownBan?.banned === true
  // The chosen voice; falls back to the reader when the held role went away (session change).
  const [chosen, setChosen] = useState<RookerInstitution | null>(null)
  const publishAs = chosen !== null && held.includes(chosen) ? chosen : null

  const [picker, setPicker] = useState<PickerKind | null>(null)
  const [pollOpen, setPollOpen] = useState(false)
  const [panel, setPanel] = useState<"photo" | "place" | null>(null)
  const [banned, setBanned] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const fieldWrap = useRef<HTMLDivElement>(null)
  // The panel a toolbar button opens (Encuesta, Foto, Lugar, Captura, Combate) renders under the
  // toolbar. At 854x432 that is below the fold, so the click looked like it did nothing: bring the
  // opened panel into view, by the least scroll that shows it. Only when a panel opens from none:
  // switching Foto to Lugar keeps the toolbar where the player is still aiming.
  const openedPanel = useRef<HTMLDivElement>(null)
  const opened = pollOpen ? "poll" : (panel ?? picker)
  const wasOpen = useRef(false)
  useEffect(() => {
    const before = wasOpen.current
    wasOpen.current = opened !== null
    if (!opened || before) return
    const id = requestAnimationFrame(() => openedPanel.current?.scrollIntoView({ block: "nearest" }))
    return () => cancelAnimationFrame(id)
  }, [opened])

  useEffect(() => {
    fieldWrap.current?.querySelector("textarea")?.focus()
  }, [])

  const over = text.length > MAX_CHARS
  const empty = !hasDraft({ text, attachment, quote, poll })
  // A poll's question is the trino text: without it the poll has nothing to ask.
  const needsQuestion = poll !== null && text.trim() === ""
  const blocked = over || empty || needsQuestion || create.isPending || sanctioned
  const failed = failure !== null

  const submit = () => {
    if (blocked) return
    setBanned(false)
    setFailure(null)
    create.mutate(
      {
        text: text.trim() || undefined,
        type: attachment?.kind === "capture" ? "capture" : attachment?.kind === "battle" ? "battle" : attachment?.kind === "photo" ? "media" : "text",
        parentId: replyTo?.id,
        quoteId: quote?.id,
        poll: poll ?? undefined,
        captureId: attachment?.kind === "capture" ? attachment.id : undefined,
        replayId: attachment?.kind === "battle" ? attachment.id : undefined,
        mediaUrl: attachment?.kind === "photo" ? attachment.url : undefined,
        place: attachment?.kind === "place" ? attachment.place : undefined,
        asInstitution: publishAs ?? undefined,
      },
      {
        onSuccess: () => {
          const replying = replyTo !== null
          useComposeStore.getState().reset()
          closeOverlay()
          toast(replying ? t("toast.replyPublished") : t("toast.postPublished"))
        },
        onError: (err) => {
          if (apiErrorCodeFrom(err) === ApiErrorCode.MODERATION_CONTENT_BANNED) setBanned(true)
          else setFailure(userMessageFrom(err, t("compose.publishFailed")))
        },
      },
    )
  }

  const pick = (a: DraftAttachment) => {
    setAttachment(a)
    setPicker(null)
  }

  const toggle = (kind: PickerKind) => {
    setPollOpen(false)
    setPanel(null)
    setPicker((p) => (p === kind ? null : kind))
  }
  const togglePoll = () => {
    setPicker(null)
    setPanel(null)
    setPollOpen((v) => !v)
  }
  const togglePanel = (kind: "photo" | "place") => {
    setPicker(null)
    setPollOpen(false)
    setPanel((p) => (p === kind ? null : kind))
  }
  // Foto and Lugar are made on the spot: once made they are the draft's attachment and the panel closes.
  const made = (a: DraftAttachment) => {
    setAttachment(a)
    setPanel(null)
  }
  const addPoll = (next: DraftPoll) => {
    setPoll(next)
    setPollOpen(false)
  }
  // One attachment per trino: the poll and a capture or battle hold each other off.
  const oneAttachment = attachment !== null || poll !== null
  const placeholder = replyTo ? t("compose.placeholder.reply") : t("compose.placeholder.new")

  return (
    <div className="flex min-h-full flex-col">
      {replyTo && <ParentPreview id={replyTo.id} />}

      <div className="flex gap-3 px-rk-x pb-3 pt-4">
        {me && (
          <Avatar
            user={{
              uuid: me.uuid,
              username: publishAs ? t(`institution.${publishAs}`) : me.username,
              partnerPokemonId: publishAs ? null : me.partnerPokemonId,
              institution: publishAs,
            }}
            size={44}
          />
        )}
        <div ref={fieldWrap} className="relative min-w-0 flex-1">
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              // Ctrl/Cmd+Enter publishes: the shortcut every composer has.
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submit()
            }}
            rows={4}
            placeholder={placeholder}
            aria-label={placeholder}
            className="min-h-[7rem] border-transparent bg-transparent px-1.5 text-[1.1875rem] leading-snug"
          />
          <MentionAutocomplete fieldRef={fieldWrap} text={text} onChange={setText} />
          {banned && (
            <p role="alert" className="mt-1 px-1.5 text-[0.84375rem] text-rk-bad-ink">
              {t("compose.banned")}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 border-y border-rk-line px-2.5 py-1.5">
        <AttachBtn
          icon={<PokeBall size={17} />}
          label={t("compose.attach.capture")}
          on={picker === "capture"}
          disabled={poll !== null}
          onClick={() => toggle("capture")}
        />
        <AttachBtn
          icon={<Icon name="swords" size={17} />}
          label={t("compose.attach.battle")}
          on={picker === "battle"}
          disabled={poll !== null}
          onClick={() => toggle("battle")}
        />
        <AttachBtn
          icon={<Icon name="camera" size={17} />}
          label={t("compose.attach.photo")}
          on={panel === "photo" || attachment?.kind === "photo"}
          disabled={poll !== null}
          onClick={() => togglePanel("photo")}
        />
        <AttachBtn
          icon={<Icon name="location" size={17} />}
          label={t("compose.attach.place")}
          on={panel === "place" || attachment?.kind === "place"}
          disabled={poll !== null}
          onClick={() => togglePanel("place")}
        />
        <AttachBtn
          icon={<Icon name="poll" size={17} />}
          label={t("compose.attach.poll")}
          on={pollOpen || poll !== null}
          disabled={attachment !== null}
          onClick={togglePoll}
        />
      </div>
      {oneAttachment && (
        <p className="border-b border-rk-line px-rk-x py-1.5 text-[0.8125rem] text-rk-fg-muted">
          {t("compose.attach.oneOnly")}
        </p>
      )}

      {held.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-rk-line px-2.5 py-1.5">
          <span id="rk-publish-as" className="px-1.5 text-[0.8125rem] font-semibold text-rk-fg-muted">
            {t("compose.publishAs.label")}
          </span>
          <div role="group" aria-labelledby="rk-publish-as" className="flex flex-wrap gap-1">
            <AttachBtn
              icon={<Icon name="user" size={17} />}
              label={t("compose.publishAs.self")}
              on={publishAs === null}
              onClick={() => setChosen(null)}
            />
            {held.map((inst) => (
              <AttachBtn
                key={inst}
                icon={<Icon name={inst === "gobierno" ? "shield" : "trophy"} size={17} />}
                label={t(`institution.${inst}`)}
                on={publishAs === inst}
                onClick={() => setChosen(inst)}
              />
            ))}
          </div>
        </div>
      )}

      {/* scroll-mb: the pinned footer (Trinar) covers the pane bottom, so stop above it. */}
      <div ref={openedPanel} className="scroll-mb-[4.5rem]">
        {pollOpen && <PollEditor initial={poll} onAdd={addPoll} />}
        {panel === "photo" && <PhotoPanel onDone={(url) => made({ kind: "photo", url })} />}
        {panel === "place" && <PlacePanel onDone={(place) => made({ kind: "place", place })} />}
        {picker && (
          <AttachmentPicker kind={picker} selectedId={attachment?.kind === picker ? attachment.id : null} onPick={pick} />
        )}
      </div>

      {poll && !pollOpen && (
        <div className="px-rk-x py-3">
          <div className="relative">
            <PollCard poll={{ options: poll.options }} preview />
            <button
              type="button"
              onClick={() => setPoll(null)}
              aria-label={t("poll.editor.remove")}
              className="absolute right-2 top-2 z-[3] grid h-8 w-8 place-items-center rounded-full border border-rk-line-strong bg-rk-panel text-rk-fg transition-colors hover:bg-rk-elevated"
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        </div>
      )}


      {attachment && !picker && !panel && (
        <div className="px-rk-x py-3">
          <div className="relative">
            <AttachmentPreview attachment={attachment} />
            <button
              type="button"
              onClick={() => setAttachment(null)}
              aria-label={t("compose.attach.remove")}
              className="absolute right-2 top-2 z-[3] grid h-8 w-8 place-items-center rounded-full border border-rk-line-strong bg-rk-panel text-rk-fg transition-colors hover:bg-rk-elevated"
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        </div>
      )}

      {quote && (
        <div className="px-rk-x py-3">
          <div className="relative">
            <QuoteCard quote={{ missing: false, post: quote }} preview />
            <button
              type="button"
              onClick={() => setQuote(null)}
              aria-label={t("compose.quote.remove")}
              className="absolute right-2 top-2 z-[3] grid h-8 w-8 place-items-center rounded-full border border-rk-line-strong bg-rk-panel text-rk-fg transition-colors hover:bg-rk-elevated"
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        </div>
      )}

      <div className="flex-1" />

      {/* Under the flexible gap, above Trinar: it fills the spare room, so when the read answers
          nothing the writer is aiming at (field, toolbar) moves. */}
      {sanctioned && (
        <div role="alert" className="mx-rk-x mb-3 rounded-rk border border-rk-bad/50 bg-rk-bad/10 p-3.5">
          <p className="flex items-center gap-2 font-rk-display text-[1rem] font-extrabold text-rk-bad-ink">
            <Icon name="ban" size={18} />
            {t("compose.sanctioned.title")}
          </p>
          <p className="mt-1 text-[0.875rem] leading-snug text-rk-fg">
            {ownBan?.expiresAt
              ? t("compose.sanctioned.until", { date: fullTime(ownBan.expiresAt) })
              : t("compose.sanctioned.indefinite")}
          </p>
          {ownBan?.reason && (
            <p className="mt-1 text-[0.875rem] leading-snug text-rk-fg-muted">
              {t("compose.sanctioned.reason", { reason: ownBan.reason })}
            </p>
          )}
        </div>
      )}

      <div className="sticky bottom-0 flex flex-none items-center gap-3 border-t border-rk-line bg-rk-panel px-rk-x py-3">
        <CharRing count={text.length} />
        <p
          role={failed ? "alert" : "status"}
          className={cn("min-w-0 flex-1 text-[0.8125rem] leading-snug", failed ? "text-rk-bad-ink" : "text-rk-fg-muted")}
        >
          {failed
            ? failure
            : needsQuestion
              ? t("compose.poll.needsQuestion")
              : hasDraft({ text, attachment, quote, poll })
                ? t("compose.draftSaved")
                : null}
        </p>
        <Button variant="accent" onClick={submit} disabled={blocked} loading={create.isPending}>
          {create.isPending ? t("compose.pending") : failed ? t("common.retry") : replyTo ? t("post.actions.reply") : t("compose.submit")}
        </Button>
      </div>
    </div>
  )
}

/** The picked row drawn as it will look in the nido, reusing the same cards. */
function AttachmentPreview({ attachment }: { attachment: DraftAttachment }) {
  const { data: me } = useMe()
  if (attachment.kind === "capture") {
    return (
      <CaptureCard
        data={{
          pokemonId: attachment.pokemonId,
          formId: attachment.form,
          paletteId: attachment.palette,
          shiny: attachment.shiny,
          caughtAt: null,
        }}
      />
    )
  }
  if (attachment.kind === "photo") return <MediaCard url={attachment.url} />
  if (attachment.kind === "place") return <PlaceCard place={attachment.place} />
  if (!me) return null
  return (
    <BattleCard
      data={{
        replayId: attachment.id,
        side1: attachment.side1,
        side2: attachment.side2,
        winner: attachment.winner,
        createdAt: attachment.createdAt,
      }}
      author={{
        uuid: me.uuid,
        username: me.username,
        displayName: me.displayName,
        handle: me.handle,
        partnerPokemonId: me.partnerPokemonId,
        isVerified: false,
        institution: null,
      }}
    />
  )
}
