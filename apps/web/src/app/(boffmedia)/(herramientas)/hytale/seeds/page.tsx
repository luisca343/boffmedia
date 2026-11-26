import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { HytaleSeedViewer } from '@boffmedia/tools-hytale';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('tools.hytale');
  return { title: t('title'), description: t('description') };
}
export default function HytaleSeedsPage() {
  return <HytaleSeedViewer />;
}
