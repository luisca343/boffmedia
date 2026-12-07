"use client"

import { Suspense, useEffect, useRef, useState, type FormEvent } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { I, IconButton, Label, SearchField } from "../ui"
import { MEWTWITCH_BASE } from "../../_utils/twitch"

const QUERY_MAX = 100
const SEARCH_PATH = `${MEWTWITCH_BASE}/search`
export const SEARCH_INPUT_ID = "mtw-search-input"

/** The one search field of MewTwitch: a GET form to the search screen, with clear button. */
function BarSearch() {
  const t = useTranslations("mewtwitch.shell")
  const router = useRouter()
  const params = useSearchParams()
  const onSearchPage = usePathname() === SEARCH_PATH
  const urlQuery = onSearchPage ? (params.get("q") ?? "") : ""
  const type = onSearchPage ? params.get("type") : null
  const [value, setValue] = useState(urlQuery)
  const input = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    setValue(urlQuery)
  }, [urlQuery])

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const q = value.trim().slice(0, QUERY_MAX)
    if (!q) return
    const next = new URLSearchParams({ q })
    if (type) next.set("type", type)
    router.push(`${SEARCH_PATH}?${next.toString()}`)
  }

  return (
    <form
      role="search"
      action={SEARCH_PATH}
      method="get"
      onSubmit={submit}
      className="m-0 min-w-[180px] max-w-[520px] flex-[1_1_320px]"
    >
      {type && <input type="hidden" name="type" value={type} />}
      <SearchField
        id={SEARCH_INPUT_ID}
        name="q"
        label={t("searchLabel")}
        placeholder={t("searchPlaceholder")}
        maxLength={QUERY_MAX}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onClear={() => {
          setValue("")
          input.current?.focus()
        }}
        clearLabel={t("clearSearch")}
        inputRef={input}
        autoComplete="off"
      />
    </form>
  )
}

/**
 * MewTwitch's toolbar (D-16, S-56): 56 px tall and 48 px in a short window,
 * the search field, and the status line each page fills (role=status, one line
 * with an ellipsis). Under 768 px it also carries the button that opens the
 * rail drawer.
 */
export function TwitchBar({
  status,
  menuOpen,
  onMenu,
}: {
  status: string | null
  menuOpen: boolean
  onMenu: () => void
}) {
  const t = useTranslations("mewtwitch.shell")
  return (
    <header className="box-border flex h-mtw-bar shrink-0 items-center gap-4 border-b border-mtw-line bg-mtw-bg px-mtw-gutter mtw-short:h-mtw-bar-short">
      <IconButton
        label={t("openSections")}
        aria-expanded={menuOpen}
        aria-haspopup="dialog"
        onClick={onMenu}
        className="-ml-2 min-[768px]:hidden"
      >
        <I.menu size={20} />
      </IconButton>
      <Suspense fallback={<div className="min-w-[180px] max-w-[520px] flex-[1_1_320px]" />}>
        <BarSearch />
      </Suspense>
      <Label as="p" role="status" className="ml-auto min-w-0 flex-[0_1_auto] truncate">
        {status ?? ""}
      </Label>
    </header>
  )
}
