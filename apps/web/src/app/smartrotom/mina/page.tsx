import { getTranslations } from 'next-intl/server';

import './mina.css'
import { BarraEnergia } from './_components/BarraEnergia';
import MenuWrapper from './_components/MenuWrapper';
import { LinkMina } from './_components/LinkMina';

export default async function Mina(){
    const t = await getTranslations('mina');
    return (
        <MenuWrapper>
            <div className="ml-auto flex h-full w-full flex-col gap-4 p-4 lg:w-3/5 lg:pr-9">
                <div className="grid min-h-0 flex-1 content-start justify-items-end overflow-y-auto">
                    <div className="text-right font-custom text-2xl text-ink text-shadow-border3 xl:text-8xl">{t('menu.title')}</div>
                    <LinkMina className="mt-12" href="mina/jugar">{t('menu.play')}</LinkMina>
                    <LinkMina href="mina/historial">{t('menu.history')}</LinkMina>
                    <LinkMina href="mina/ranking">{t('menu.ranking')}</LinkMina>
                    <LinkMina href="mina/drops">{t('menu.drops')}</LinkMina>
                    <LinkMina href="mina/reclamar">{t('menu.claim')}</LinkMina>
                    <LinkMina href="">{t('menu.exit')}</LinkMina>
                </div>
                <div className="ml-auto w-full shrink-0 sm:w-2/3 xl:w-1/2">
                    <BarraEnergia />
                </div>
            </div>
        </MenuWrapper>
    )
}

