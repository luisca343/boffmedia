"use client"

import { NextIntlClientProvider, useLocale, useMessages, type AbstractIntlMessages } from "next-intl"
import { useMemo, type ReactNode } from "react"
import { mergeMessages } from "./merge-messages"

export function ScopedIntlProvider({ children, additions }: {
  children: ReactNode
  additions: AbstractIntlMessages
}) {
  const locale = useLocale()
  const inherited = useMessages()
  const messages = useMemo(() => mergeMessages(inherited, additions), [inherited, additions])
  return <NextIntlClientProvider locale={locale} messages={messages}>{children}</NextIntlClientProvider>
}
