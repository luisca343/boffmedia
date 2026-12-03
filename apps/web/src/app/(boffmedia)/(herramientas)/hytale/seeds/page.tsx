import type { Metadata } from 'next';
import { gatedMetadata } from "@/app/(boffmedia)/(herramientas)/_components/gatedMetadata"
import { getTranslations } from 'next-intl/server';
import { HytaleSeedViewer } from '@boffmedia/tools-hytale';

export async function generateMetadata(): Promise<Metadata> {
  return gatedMetadata("hytale.seeds", async () => {
    const t = await getTranslations('tools.hytale');
    return { title: t('title'), description: t('description') };
  })
}
export default function HytaleSeedsPage() {
  return <HytaleSeedViewer />;
}
