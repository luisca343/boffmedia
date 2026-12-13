"use client"

import { useTranslations } from "next-intl"
import { Button } from "./controls"
import { Icon } from "./Icon"

/** Loading placeholder shaped like a page: a headline bar and a few lines. */
export function Skeleton() {
  const t = useTranslations("boletin.states")
  return (
    <div className="skel" role="status" aria-busy="true" aria-label={t("loading")}>
      <i className="big" />
      <i className="w60" />
      <i />
      <hr />
      <i className="w80" />
      <i className="w40" />
      <i />
    </div>
  )
}

/** An empty list: a title, one sentence and, when there is one, the next step as a button. */
export function Empty({ title, body, action }: { title: string; body: string; action?: { label: string; onClick: () => void } }) {
  return (
    <div className="empty">
      <h2 className="h3">{title}</h2>
      <p className="mut">{body}</p>
      {action && (
        <Button size="sm" className="mt-1.5" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  )
}

/** A section that failed to load. Reassures that nothing was sent or charged and offers a way out. */
export function LoadError({ onRetry, onBack }: { onRetry: () => void; onBack?: () => void }) {
  const t = useTranslations("boletin.states")
  return (
    <div className="errb" role="alert">
      <h2 className="h3">{t("errorTitle")}</h2>
      <p className="mut" style={{ marginTop: 6 }}>
        {t("errorBody")}
      </p>
      <div className="hstack" style={{ marginTop: 14 }}>
        <Button tone="pri" onClick={onRetry}>
          {t("retry")}
        </Button>
        {onBack && (
          <Button tone="qui" onClick={onBack}>
            {t("backToPortada")}
          </Button>
        )}
      </div>
    </div>
  )
}

/** The bar shown while the server is unreachable; money actions are disabled elsewhere with a reason. */
export function OfflineBanner({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("boletin.shell")
  return (
    <div className="offline" role="status">
      <Icon name="offline" />
      <span className="gb-grow">{t("offline")}</span>
      <Button size="sm" onClick={onRetry}>
        {t("retry")}
      </Button>
    </div>
  )
}

/** Appends the next page of a list (25 at a time). */
export function LoadMore({ onClick, loading, count = 25 }: { onClick: () => void; loading?: boolean; count?: number }) {
  const t = useTranslations("boletin.states")
  return (
    <div style={{ padding: "14px 24px" }}>
      <Button size="sm" loading={loading} onClick={onClick}>
        {t("loadMore", { count })}
      </Button>
    </div>
  )
}
