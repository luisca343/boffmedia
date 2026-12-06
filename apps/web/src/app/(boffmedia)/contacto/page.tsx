import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { ToolHeader } from "@boffmedia/ui"
import { PageFrame } from "@/components/boffmedia/ui/layout/PageFrame"
import { ContactForm } from "./_components/ContactForm"

const CONTACT_EMAIL = "boffmedia@gmail.com"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pageMeta.contacto")
  return { title: t("index.title"), description: t("index.description") }
}

export default async function ContactPage() {
  const t = await getTranslations("boffmedia.contact")
  return (
    <PageFrame>
      <ToolHeader
        title={t("title")}
        description={t.rich("lead", {
          mail: (chunks) => (
            <a href={`mailto:${CONTACT_EMAIL}`} className="focus-ring text-accent underline underline-offset-2 hover:text-txt">
              {chunks}
            </a>
          ),
        })}
        className="mb-8"
      />
      <div className="max-w-[40rem]">
        <ContactForm />
      </div>
    </PageFrame>
  )
}
