import type { Metadata } from "next"
import "./globals.css"
// Must stay immediately after globals.css: it defines the v3 theme tokens, and
// the cascade position is load-bearing.
import "@boffmedia/tailwind-config/base.css"
import { env } from "@/config/env"

// Registers the host's Link + translator with @boffmedia/ui in the server
// graph; UiRuntimeClient does the same for the client bundle.
import "@/lib/ui-runtime"
import { UiRuntimeClient } from "@/lib/UiRuntimeClient"


import { NextIntlClientProvider } from "next-intl"
import { getLocale } from "next-intl/server"
import { loadMessages } from "@/i18n/catalog"
import type React from "react" // Import React

// Revalidate every 60 seconds for locale changes instead of forcing dynamic
export const revalidate = 60

export const metadata: Metadata = {
  title: env.NODE_ENV === "production" ? "BoffMedia" : "FicusLab",
  description: "BoffMedia",
  icons: { icon: { url: "/boffmedia/brand/boff.ico", type: "image/x-icon", sizes: "256x256" } },
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  let locale
  let messages

  try {
    locale = await getLocale()
    messages = await loadMessages(locale, "core")
  } catch (error) {
    console.error("Error loading locale or messages:", error)
    // Fallback to default values if there's an error
    locale = "es"
    messages = {}
  }

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        {/* The body font on every page — fetch it before CSS discovers it. */}
        <link
          rel="preload"
          href="/boffmedia/fonts/Saira/Saira-VariableFont_wdth,wght.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body className="flex flex-col min-h-screen bg-transparent">
        <NextIntlClientProvider messages={messages} locale={locale}>
          <UiRuntimeClient />
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  )
}

