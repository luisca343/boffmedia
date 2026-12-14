import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { LandingPage } from "@/components/boffmedia/ui/landing/LandingPage"
import { env } from "@/config/env"
import { ASSET, staticAsset } from "@/lib/assets"

const BOFFMEDIA_URL = "https://boffmedia.es"

// Only a description: the title is deliberately left to the root layout, which
// swaps BoffMedia/FicusLab by environment. Pinning it here would erase that.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pageMeta.home")
  return { description: t("index.description") }
}

export default function Home() {
  const isOfficialSite = env.NEXT_PUBLIC_URL.replace(/\/+$/, "") === BOFFMEDIA_URL
  const organization = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "BoffMedia",
    url: BOFFMEDIA_URL,
    logo: new URL(staticAsset(ASSET.boffmedia.brand, "boff-logo.webp"), BOFFMEDIA_URL).href,
  }

  return (
    <>
      {isOfficialSite && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organization).replace(/</g, "\\u003c") }}
        />
      )}
      <LandingPage />
    </>
  )
}
