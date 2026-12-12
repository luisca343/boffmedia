"use client";

import type { CSSProperties, ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button, Icon, Kbd } from "./ui";

// Every state of the app, drawn inside the layout so no panel is ever blank (RF-02):
//   cargando  -> Skeleton*           error     -> ErrorState (Reintentar)
//   sin conexion -> OfflineBand      vacia     -> EmptyNotebook (Nueva nota + plantillas)
//   sin acceso -> DeniedState        sesion caducada -> SessionEndedState
//   no note open -> NoPane
// Each is a plain component the page drops where the content would be.

const DOTS: CSSProperties = {
  backgroundImage: "radial-gradient(var(--nt-dot) 1.2px, transparent 1.3px)",
  backgroundSize: "18px 18px",
};

/** `.sk` shimmer bar; the wrapper that holds a set of them carries the status role. */
function Bar({ h, w, mt, r }: { h: number; w?: string; mt?: number; r?: number }) {
  return (
    <div
      aria-hidden="true"
      className="animate-nt-sk motion-reduce:animate-none rounded-md bg-[linear-gradient(90deg,var(--nt-hover-strong)_25%,var(--nt-press)_50%,var(--nt-hover-strong)_75%)] bg-[length:200%_100%]"
      style={{ height: h, width: w, marginTop: mt, borderRadius: r }}
    />
  );
}

/** The note list while it loads. */
export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  const t = useTranslations("notas");
  return (
    <div role="status" aria-label={t("states.loading")}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="px-2.5 py-3">
          <Bar h={14} w="62%" />
          <Bar h={10} mt={9} />
          <Bar h={10} w="40%" mt={7} />
        </div>
      ))}
    </div>
  );
}

/** The page (title + body) while the note loads. */
export function PageSkeleton() {
  const t = useTranslations("notas");
  return (
    <div role="status" aria-label={t("states.loading")} className="mx-auto max-w-[740px] px-11 pb-[120px] pt-[34px] m-phone:px-[18px]">
      <Bar h={38} w="70%" />
      <Bar h={12} w="34%" mt={18} />
      <Bar h={13} mt={34} />
      <Bar h={13} mt={12} />
      <Bar h={13} w="80%" mt={12} />
      <Bar h={120} mt={26} r={12} />
    </div>
  );
}

/** Inicio while it loads. */
export function HomeSkeleton() {
  const t = useTranslations("notas");
  return (
    <div role="status" aria-label={t("states.loading")} className="mt-[34px] grid grid-cols-[1.15fr_1fr] gap-9 m-phone:grid-cols-1">
      <div>
        <Bar h={22} w="130px" />
        <Bar h={96} mt={14} r={12} />
        <Bar h={96} mt={10} r={12} />
      </div>
      <div>
        <Bar h={22} w="130px" />
        <Bar h={128} mt={14} r={12} />
        <Bar h={40} mt={10} />
      </div>
    </div>
  );
}

/** `.band-off`: the app keeps working; this says why saving waits. */
export function OfflineBand({ onRetry, busy = false }: { onRetry?: () => void; busy?: boolean }) {
  const t = useTranslations("notas");
  return (
    <div role="alert" className="flex items-center gap-2.5 border-b border-nt-line bg-nt-bad-soft px-4 py-[9px] text-[13.5px] font-semibold text-nt-bad">
      <Icon name="wifi-off" size={18} />
      <span className="min-w-0 flex-1">{t("shell.offlineBand")}</span>
      {onRetry && (
        <Button variant="neutral" size="sm" onClick={onRetry} loading={busy}>
          {t("states.retry")}
        </Button>
      )}
    </div>
  );
}

function Empty({
  icon,
  title,
  body,
  children,
  dots = false,
  className = "",
}: {
  icon?: "lock" | "alert" | "wifi-off";
  title: ReactNode;
  body: ReactNode;
  children?: ReactNode;
  dots?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-2.5 px-6 py-10 text-center text-nt-ink2 ${className}`}
      style={dots ? DOTS : undefined}
    >
      {icon && <Icon name={icon} size={22} />}
      <h3 className="m-0 font-nt-display text-[22px] font-bold text-nt-ink [font-variation-settings:'wdth'_82]">{title}</h3>
      <p className="m-0 max-w-[340px]">{body}</p>
      {children && <div className="flex flex-wrap items-center justify-center gap-2">{children}</div>}
    </div>
  );
}

/** `.band`: the marker band under a heading. */
function Banded({ children }: { children: ReactNode }) {
  return (
    <span className="-mx-[.12em] bg-[linear-gradient(transparent_var(--nt-band),rgb(var(--nt-mk))_var(--nt-band))] px-[.12em]">{children}</span>
  );
}

/** No notes at all: Nueva nota, or start from a template. */
export function EmptyNotebook({ onNew, onTemplates, busy = false }: { onNew: () => void; onTemplates: () => void; busy?: boolean }) {
  const t = useTranslations("notas");
  return (
    <Empty
      dots
      className="mt-[30px] rounded-2xl !py-[46px]"
      title={<Banded>{t("home.emptyTitle")}</Banded>}
      body={t("home.emptyBody")}
    >
      <Button variant="accent" onClick={onNew} loading={busy}>
        <Icon name="plus" size={18} />
        {t("shell.newNote")}
      </Button>
      <Button variant="neutral" onClick={onTemplates}>
        {t("editor.fromTemplate")}
      </Button>
    </Empty>
  );
}

/** A view with nothing to list (empty folder, tag, search). */
export function EmptyList({ title, body, onNew, busy = false }: { title: string; body?: string; onNew?: () => void; busy?: boolean }) {
  const t = useTranslations("notas");
  return (
    <Empty dots className="mx-1.5 my-2.5 rounded-[14px]" title={title} body={body ?? ""}>
      {onNew && (
        <Button variant="accent" onClick={onNew} loading={busy}>
          <Icon name="plus" size={18} />
          {t("shell.newNote")}
        </Button>
      )}
    </Empty>
  );
}

/** No note open (wide layouts): choose one or start another. */
export function NoPane({ onNew, onTemplates, busy = false }: { onNew: () => void; onTemplates: () => void; busy?: boolean }) {
  const t = useTranslations("notas");
  return (
    <Empty dots className="min-h-0 flex-1 m-phone:hidden" title={<Banded>{t("list.pick")}</Banded>} body={<>{t("list.pickBody")} <Kbd>[[</Kbd> <Kbd>/</Kbd></>}>
      <Button variant="accent" onClick={onNew} loading={busy}>
        <Icon name="plus" size={18} />
        {t("shell.newNote")}
      </Button>
      <Button variant="neutral" onClick={onTemplates}>
        {t("editor.fromTemplate")}
      </Button>
    </Empty>
  );
}

/** Loading a list or a note failed: say so and offer Reintentar. */
export function ErrorState({ onRetry, busy = false }: { onRetry: () => void; busy?: boolean }) {
  const t = useTranslations("notas");
  return (
    <Empty icon="alert" className="pt-16" title={t("states.errorTitle")} body={t("states.errorBody")}>
      <Button variant="accent" className="m-phone:!h-11" onClick={onRetry} loading={busy}>
        {t("states.retry")}
      </Button>
    </Empty>
  );
}

/** 403/404 on a note: it is no longer visible to this player. */
export function DeniedState({ onRemove, onAll }: { onRemove?: () => void; onAll?: () => void }) {
  const t = useTranslations("notas");
  return (
    <Empty icon="lock" className="pt-[90px]" title={t("states.deniedTitle")} body={t("states.deniedBody")}>
      {onRemove && (
        <Button variant="neutral" onClick={onRemove}>
          {t("states.removeFromList")}
        </Button>
      )}
      {!onRemove && onAll && (
        <Button variant="neutral" onClick={onAll}>
          {t("states.goAll")}
        </Button>
      )}
    </Empty>
  );
}

/** The session ended: nothing is lost, sign in again to send it. */
export function SessionEndedState({ onRelogin }: { onRelogin: () => void }) {
  const t = useTranslations("notas");
  return (
    <Empty icon="lock" className="pt-[16vh]" title={t("states.sessionTitle")} body={t("states.sessionBody")}>
      <Button variant="accent" size="lg" onClick={onRelogin}>
        {t("states.sessionAction")}
      </Button>
    </Empty>
  );
}
