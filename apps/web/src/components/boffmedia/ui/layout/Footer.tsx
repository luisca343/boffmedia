import { ASSET, staticAsset } from '@/lib/assets';
import * as React from "react"
import Link from "next/link"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { Icon, type IconName } from "@boffmedia/ui"
import type { ToolId } from "@boffmedia/tool-access"
import { FOOTER_COLS, FOOTER_LEGAL, FOOTER_SOCIAL } from "@/components/boffmedia/ui/navigation/nav-data"
import { FooterToolLink } from "./FooterToolLink"

/** A single footer link target (already resolved — label passed separately). */
type FooterAnchorTarget = { route?: string; href?: string; external?: boolean }

function FooterAnchor({ link, label }: { link: FooterAnchorTarget; label: string }) {
  const inner = (
    <>
      <span>{label}</span>
      <Icon
        name={link.external ? "external" : "chevronRight"}
        size={13}
        className="shrink-0 -translate-x-1 opacity-0 transition-[transform,opacity] duration-[140ms] group-hover/fl:translate-x-0 group-hover/fl:opacity-100"
      />
    </>
  )
  const cls =
    "group/fl flex items-center justify-between gap-2 py-[0.3125rem] font-body text-14 font-medium leading-[1.2] text-txt-muted no-underline transition-[color,padding] duration-[140ms] hover:pl-1.5 hover:text-accent"
  if (link.external || link.href) {
    return (
      <a href={link.href} target={link.external ? "_blank" : undefined} rel={link.external ? "noopener noreferrer" : undefined} className={cls}>
        {inner}
      </a>
    )
  }
  return (
    <Link href={link.route || "/"} className={cls}>
      {inner}
    </Link>
  )
}

export interface FooterColLink extends FooterAnchorTarget {
  label: string
  /** When set, the link only renders while the viewer can see that tool. */
  toolId?: ToolId
}

/** Reusable footer link column: display header + list with reveal-on-hover chevron. */
export function FooterCol({ title, links }: { title: string; links: FooterColLink[] }) {
  return (
    <nav aria-label={title}>
      <h6 className="mb-4 border-b border-line pb-[0.6875rem] font-display text-12 font-bold uppercase leading-none tracking-caps-wide text-txt">
        {title}
      </h6>
      <ul className="grid list-none gap-[3px] p-0">
        {links.map((l) => {
          const item = (
            <li key={l.label}>
              <FooterAnchor link={l} label={l.label} />
            </li>
          )
          return l.toolId ? (
            <FooterToolLink key={l.label} toolId={l.toolId}>
              {item}
            </FooterToolLink>
          ) : (
            item
          )
        })}
      </ul>
    </nav>
  )
}

export interface FooterSocialItem {
  icon: IconName
  label: string
  href: string
}

/** Reusable social row: diagonal-cut boxes that fill with accent and lift on hover. */
export function FooterSocial({ items }: { items: FooterSocialItem[] }) {
  return (
    <div className="flex gap-[0.5625rem]">
      {items.map((s) => (
        <a
          key={s.label}
          href={s.href}
          aria-label={s.label}
          title={s.label}
          target={s.href.startsWith("http") ? "_blank" : undefined}
          rel={s.href.startsWith("http") ? "noopener noreferrer" : undefined}
          className="cut cut-edge-slant hover:[--cut-line:var(--accent)] [--cut:7px] grid h-[2.375rem] w-[2.375rem] place-items-center border border-solid border-line bg-panel text-txt-muted transition-[color,background,border-color,transform] duration-[140ms] hover:-translate-y-0.5 hover:border-accent hover:bg-accent hover:text-accent-ink focus-edge focus-visible:text-accent"
        >
          <Icon name={s.icon} size={17} />
        </a>
      ))}
    </div>
  )
}

export function Footer() {
  const t = useTranslations("nav.v3.footer")
  const currentYear = new Date().getUTCFullYear()
  return (
    // Full-height layouts opt out of the top gap by putting `data-footer-flush`
    // on their root (landing, tool shell) — the footer never needs to know them.
    <footer className="relative border-t-2 border-accent bg-base-2 text-txt-muted transition-[background,border-color] duration-[260ms] [body:has([data-footer-flush])_&]:mt-0">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-50 [background:repeating-linear-gradient(180deg,var(--stripe)_0_1px,transparent_1px_3px)]"
      />
      <div className="wrap-wide relative">
        <div className="grid grid-cols-1 gap-[2.125rem] pb-10 pt-[3.25rem] min-[620px]:grid-cols-3 min-[1000px]:grid-cols-[1.6fr_1fr_1fr_1fr] min-[1000px]:gap-11">
          <div className="min-[620px]:max-[999px]:col-span-full">
            <Link href="/" className="mb-[0.9375rem] inline-flex items-center gap-[0.6875rem] font-display text-22 font-extrabold italic uppercase leading-none text-txt no-underline">
              <Image src={staticAsset(ASSET.boffmedia.brand, 'boff-logo.webp')} alt="" width={26} height={26} className="h-[1.625rem] w-[1.625rem] object-contain" />
              <span>Boff<b className="text-accent">media</b></span>
            </Link>
            <p className="mb-5 max-w-[38ch] font-body text-14 leading-[1.65] text-txt-muted">{t("tagline")}</p>
            {/* The desktop app is how players reach the servers, so it gets a
                block of its own rather than one more line in a column. */}
            <Link
              href="/app"
              className="group/app mb-5 flex max-w-[22rem] items-center gap-3.5 border border-solid border-line bg-panel px-4 py-3 no-underline transition-[background,border-color] duration-[140ms] cut-tag cut-tag-edge [--cut-line:var(--line)] [--cut-tag:10px] hover:border-accent hover:bg-panel-2 hover:[--cut-line:var(--accent)] focus-edge"
            >
              <Icon name="download" size={20} className="flex-none text-accent" />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <b className="font-display text-15 font-bold uppercase leading-none tracking-text text-txt">{t("appTitle")}</b>
                <small className="font-body text-12 leading-[1.4] text-txt-muted">{t("appDesc")}</small>
              </span>
              <Icon name="arrow" size={16} className="flex-none text-txt-dim transition-[transform,color] duration-[140ms] group-hover/app:translate-x-0.5 group-hover/app:text-accent" />
            </Link>
            <FooterSocial items={FOOTER_SOCIAL.map((s) => ({ icon: s.icon, label: t(s.labelKey), href: s.href }))} />
          </div>

          {FOOTER_COLS.map((c) => (
            <FooterCol
              key={c.titleKey}
              title={t(c.titleKey)}
              links={c.links.map((l) => ({ label: t(l.labelKey), route: l.route, href: l.href, external: l.external, toolId: l.toolId }))}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line pb-[1.375rem] pt-4">
          <span className="font-mono text-11 font-medium leading-none tracking-display text-txt-muted">{t("copyright", { year: currentYear })}</span>
          <nav aria-label={t("legal")}>
            <ul className="m-0 flex list-none flex-wrap gap-x-[1.125rem] gap-y-2 p-0">
              {FOOTER_LEGAL.map((l) => (
                <li key={l.route}>
                  <Link
                    href={l.route}
                    className="-my-1.5 inline-block py-1.5 font-body text-12 font-medium leading-none text-txt-muted no-underline transition-colors duration-[140ms] hover:text-accent focus-ring"
                  >
                    {t(`legalLinks.${l.labelKey}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  )
}
