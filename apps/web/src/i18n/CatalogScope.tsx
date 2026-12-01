import { getLocale } from "next-intl/server"
import type { ReactNode } from "react"
import { loadMessages } from "./catalog"
import { ScopedIntlProvider } from "./ScopedIntlProvider"
import type { ScopedPrefix } from "./scopes"

export async function CatalogScope({ children, prefix }: { children: ReactNode; prefix: ScopedPrefix }) {
  const additions = await loadMessages(await getLocale(), prefix)
  return <ScopedIntlProvider additions={additions}>{children}</ScopedIntlProvider>
}
