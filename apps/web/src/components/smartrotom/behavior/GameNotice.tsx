'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { SmartRotomButton, SmartRotomPanel } from '../ui'

/**
 * The browser's screen of an app that only runs in the game and has no picture of its own:
 * why it needs Minecraft, the way in and the way back. GPS and Garaje draw theirs in their own look.
 */
export function GameNotice({ app }: { app: 'camara' | 'pc' }) {
  const t = useTranslations('smartrotom.minecraft')
  const steps = [t('join'), t('openRotom'), t(`${app}.open`)]

  return (
    <main className="flex h-full w-full overflow-y-auto bg-sr-bg p-4 font-body text-sr-txt sm:p-10">
      <SmartRotomPanel className="m-auto w-full max-w-[36rem]" bodyClassName="flex flex-col items-start gap-8 p-6 sm:p-12">
        <div className="flex flex-col gap-3.5">
          <h1 className="text-balance font-display text-4xl font-bold leading-none sm:text-5xl sm:leading-none">{t(`${app}.title`)}</h1>
          <p className="text-pretty text-lg leading-normal text-sr-txt-muted">{t(`${app}.body`)}</p>
        </div>
        <ol aria-label={t('steps')} className="flex flex-col gap-3.5 text-lg font-medium leading-snug">
          {steps.map((step, i) => (
            <li key={step} className="flex items-baseline gap-3.5">
              <span aria-hidden="true" className="w-4 shrink-0 font-display text-2xl font-bold leading-none text-sr-accent-bright">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
        <SmartRotomButton asChild size="lg">
          <Link href="/smartrotom">{t('home')}</Link>
        </SmartRotomButton>
      </SmartRotomPanel>
    </main>
  )
}
