import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { CategoryLanding } from '@/components/boffmedia/ui/tools';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('tools.hytale');
  return { title: t('gameName'), description: t('description') };
}
export default function HytalePage() { return <CategoryLanding slug="hytale" />; }
