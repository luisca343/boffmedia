"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import {
  Banner,
  Button,
  ConfirmDialog,
  Empty,
  LoadingState,
  SearchInput,
  Seg,
  Select,
  Table,
  toast,
  type MenuItem,
  type SortState,
  type TableColumn,
} from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import { AvAction, AvMoreMenu, AvRowActions, AvViewLink } from "./av-kit"
import { AvFormExtra, AvFrame, AvSidePanel, AvToolbar } from "./av-frame"

export interface AvCrudColumn<T> extends Pick<TableColumn, "numeric" | "width" | "className" | "sortable" | "fold"> {
  key: string
  label: string
  render?: (item: T) => React.ReactNode
  sortValue?: (item: T) => number | string
}

/** One way to narrow the list. The empty value is always "all". */
export interface AvCrudFilter<T> {
  key: string
  label: string
  allLabel: string
  options: { value: string; label: string }[]
  get: (item: T) => string
  /** A few fixed choices read better laid out than folded in a select. */
  inline?: boolean
}

export interface AvCrudFormProps<T> {
  defaultValues?: Partial<T>
  isSubmitting?: boolean
  onSubmit: (data: unknown) => void
  onCancel: () => void
  submitLabel?: string
}

/** What the side panel holds: nothing, a blank form, or a record. */
type Panel<T> = T | "new" | null

interface AvCrudProps<T extends { id: number | string }> {
  title: string
  /** Extra figures after the count, e.g. "2 en curso". */
  summary?: (items: T[]) => React.ReactNode
  useList: () => { data: T[] | undefined; isLoading: boolean; error: string | null; refetch: () => void }
  FormComponent: React.ComponentType<AvCrudFormProps<T>>
  onCreate: (data: unknown) => Promise<void>
  onUpdate: (id: number | string, data: unknown) => Promise<void>
  onDelete?: (id: number | string) => Promise<void>
  searchFields: (keyof T)[]
  /** Names the record in the panel and in the delete question. */
  itemName: (item: T) => string
  entityName: { singular: string; plural: string }
  columns: AvCrudColumn<T>[]
  filters?: AvCrudFilter<T>[]
  searchPlaceholder?: string
  /** What this row is mostly opened for, as a labelled button. */
  primaryAction?: { label: string; onSelect: (item: T) => void }
  /** Optional link to the public page of this entity. */
  viewHref?: (item: T) => string | null | undefined
}

/**
 * A list of records and the panel that creates or edits one beside it. The
 * whole section: header, search, filters, table and panel.
 */
export function AdminCrud<T extends { id: number | string }>({
  title,
  summary,
  useList,
  FormComponent,
  onCreate,
  onUpdate,
  onDelete,
  searchFields,
  itemName,
  entityName,
  columns,
  filters,
  searchPlaceholder,
  primaryAction,
  viewHref,
}: AvCrudProps<T>) {
  const t = useTranslations("admin.crud")
  const singular = entityName.singular
  const plural = entityName.plural
  const { data: items, isLoading, error, refetch } = useList()
  const [searchTerm, setSearchTerm] = React.useState("")
  const [picked, setPicked] = React.useState<Record<string, string>>({})
  const [panel, setPanel] = React.useState<Panel<T>>(null)
  const [deleting, setDeleting] = React.useState<T | null>(null)
  // Typing in the panel arms the guard: with the list still clickable beside
  // it, one stray click on another row would throw the edits away.
  const [dirty, setDirty] = React.useState(false)
  const [discard, setDiscard] = React.useState<{ next: Panel<T> } | null>(null)

  const show = (next: Panel<T>) => {
    setPanel(next)
    setDirty(false)
    setDiscard(null)
  }
  const ask = (next: Panel<T>) => (dirty ? setDiscard({ next }) : show(next))
  const [submitting, setSubmitting] = React.useState(false)
  const [sort, setSort] = React.useState<SortState | null>(null)

  const filtered = React.useMemo(() => {
    const term = searchTerm.trim().toLowerCase()
    const result = (items ?? []).filter(
      (item) =>
        (!term ||
          searchFields.some((field) => {
            const val = item[field]
            return typeof val === "string" && val.toLowerCase().includes(term)
          })) &&
        (filters ?? []).every((f) => !picked[f.key] || f.get(item) === picked[f.key]),
    )

    if (!sort) return result

    const col = columns.find((c) => c.key === sort.key)
    return [...result].sort((a, b) => {
      const aVal = col?.sortValue ? col.sortValue(a) : (a[sort.key as keyof T] as unknown as string | number)
      const bVal = col?.sortValue ? col.sortValue(b) : (b[sort.key as keyof T] as unknown as string | number)
      const aNum = parseFloat(String(aVal).replace(/[^\d.-]/g, ""))
      const bNum = parseFloat(String(bVal).replace(/[^\d.-]/g, ""))
      if (!isNaN(aNum) && !isNaN(bNum)) return (aNum - bNum) * sort.dir
      return String(aVal).localeCompare(String(bVal)) * sort.dir
    })
  }, [items, sort, searchTerm, searchFields, columns, filters, picked])

  const handleCreate = async (data: unknown) => {
    setSubmitting(true)
    try {
      await onCreate(data)
      toast.success(t("createdOk", { singular }))
      show(null)
      refetch()
    } catch {
      toast.error(t("createdErr", { singular }))
    } finally {
      setSubmitting(false)
    }
  }

  const handleUpdate = async (data: unknown) => {
    if (!panel || panel === "new") return
    setSubmitting(true)
    try {
      await onUpdate(panel.id, data)
      toast.success(t("updatedOk", { singular }))
      show(null)
      refetch()
    } catch {
      toast.error(t("updatedErr", { singular }))
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async () => {
    if (!deleting || !onDelete) return
    setSubmitting(true)
    try {
      await onDelete(deleting.id)
      toast.success(t("deletedOk", { singular }))
      if (panel && panel !== "new" && panel.id === deleting.id) show(null)
      setDeleting(null)
      refetch()
    } catch {
      toast.error(t("deletedErr", { singular }))
    } finally {
      setSubmitting(false)
    }
  }

  const editing = panel && panel !== "new" ? panel : null
  const narrowed = searchTerm.trim() !== "" || Object.values(picked).some(Boolean)
  const pick = (key: string) => (value: string) => setPicked((prev) => ({ ...prev, [key]: value }))

  const menuFor = (item: T): MenuItem[] => {
    const href = viewHref?.(item)
    return [
      { label: t("editAction"), icon: "edit", onSelect: () => ask(item) },
      ...(href
        ? [{ label: t("viewAction"), icon: "external" as const, onSelect: () => window.open(href, "_blank", "noreferrer") }]
        : []),
      ...(onDelete
        ? [{ label: t("deleteAction"), icon: "trash" as const, danger: true, onSelect: () => setDeleting(item) }]
        : []),
    ]
  }

  return (
    <AvFrame
      title={title}
      meta={
        items && (
          <>
            <span>{t("count", { count: items.length, plural })}</span>
            {summary?.(items)}
          </>
        )
      }
      actions={
        <Button icon="plus" variant={panel ? "default" : "pri"} disabled={panel === "new"} onClick={() => ask("new")}>
          {t("newEntity", { singular })}
        </Button>
      }
      side={
        <AvSidePanel
          key={editing ? `edit-${editing.id}` : "new"}
          open={panel !== null}
          onClose={() => ask(null)}
          title={editing ? itemName(editing) : t("newEntity", { singular })}
        >
          <AvFormExtra.Provider
            value={
              editing && onDelete ? (
                <AvAction name="trash" aria-label={t("deleteAction")} onClick={() => setDeleting(editing)} />
              ) : null
            }
          >
            <div className="flex flex-1 flex-col" onChange={() => setDirty(true)}>
              <FormComponent
                defaultValues={editing ? (editing as Partial<T>) : undefined}
                isSubmitting={submitting}
                onSubmit={editing ? handleUpdate : handleCreate}
                onCancel={() => ask(null)}
                submitLabel={
                  editing
                    ? submitting ? t("updating") : t("saveChanges")
                    : submitting ? t("creating") : t("createSubmit", { singular })
                }
              />
            </div>
          </AvFormExtra.Provider>
        </AvSidePanel>
      }
    >
      <AvToolbar>
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={searchPlaceholder ?? t("searchPlaceholder", { plural })}
          className="min-w-[12.5rem] max-w-[23.75rem] flex-1"
        />
        {filters?.map((f) =>
          f.inline ? (
            <Seg
              key={f.key}
              size="md"
              voice="quiet"
              aria-label={f.label}
              value={picked[f.key] ?? ""}
              onChange={pick(f.key)}
              options={[{ value: "", label: f.allLabel }, ...f.options]}
            />
          ) : (
            <Select
              key={f.key}
              aria-label={f.label}
              value={picked[f.key] ?? ""}
              onChange={pick(f.key)}
              options={[{ value: "", label: f.allLabel }, ...f.options]}
              className="w-auto max-w-[17.5rem]"
            />
          ),
        )}
      </AvToolbar>

      {error ? (
        <Banner tone="bad" title={t("errorTitle", { plural })}>
          <p>{error}</p>
          <Button size="sm" icon="refresh" className="mt-3" onClick={refetch}>
            {t("retry")}
          </Button>
        </Banner>
      ) : isLoading || !items ? (
        <LoadingState size="panel" title={t("loading", { plural })} />
      ) : filtered.length === 0 ? (
        <Empty
          size="panel"
          icon="search"
          title={narrowed ? t("noResultsTitle") : t("emptyTitle", { plural })}
          description={narrowed ? t("noResultsLead") : t("emptyLead", { singular })}
        >
          {narrowed && (
            <Button
              variant="ghost"
              onClick={() => {
                setSearchTerm("")
                setPicked({})
              }}
            >
              {t("clearSearch")}
            </Button>
          )}
        </Empty>
      ) : (
        <Table
          dense
          foldBelow="lg"
          columns={[
            ...columns.map(({ key, label, numeric, width, className, sortable, fold }, i) => ({
              key,
              label,
              numeric,
              width: width ?? (i === 0 ? "42%" : undefined),
              // The identity column gives way first: its second line truncates
              // while dates and states stay on one line.
              className: cn(i === 0 ? "max-w-0" : "whitespace-nowrap", className),
              sortable,
              fold: fold ?? (i === 0 ? ("title" as const) : ("meta" as const)),
            })),
            { key: "actions", label: t("actions"), srOnly: true, align: "right" as const, fold: "value" as const },
          ]}
          rows={filtered.map((item) => ({
            ...Object.fromEntries(
              columns.map((col) => [col.key, col.render ? col.render(item) : String(item[col.key as keyof T] ?? "")]),
            ),
            id: String(item.id),
            actions: (
              <AvRowActions>
                {primaryAction && (
                  <Button size="sm" className="mr-1.5" onClick={() => primaryAction.onSelect(item)}>
                    {primaryAction.label}
                  </Button>
                )}
                <span className="flex gap-0.5 max-lg:hidden">
                  {viewHref?.(item) && <AvViewLink href={viewHref(item)!} compact aria-label={t("viewAction")} />}
                  <AvAction name="edit" aria-label={t("editAction")} onClick={() => ask(item)} />
                  {onDelete && (
                    <AvAction name="trash" aria-label={t("deleteAction")} onClick={() => setDeleting(item)} />
                  )}
                </span>
                {/* Folded, the name needs the width: the rest goes in a menu. */}
                <span className="lg:hidden">
                  <AvMoreMenu items={menuFor(item)} />
                </span>
              </AvRowActions>
            ),
          }))}
          rowKey={(r) => String(r.id)}
          isCurrent={(r) => editing !== null && r.id === String(editing.id)}
          sort={sort}
          onSortChange={setSort}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        title={t("deleteTitle", { name: deleting ? itemName(deleting) : "" })}
        body={t("deleteConfirm", { singular })}
        confirmLabel={t("deleteAction")}
        tone="bad"
        busy={submitting}
        onClose={() => setDeleting(null)}
        onConfirm={() => void handleDelete()}
      />
      <ConfirmDialog
        open={discard !== null}
        title={t("discardTitle")}
        body={t("discardLead")}
        confirmLabel={t("discardAction")}
        onClose={() => setDiscard(null)}
        onConfirm={() => discard && show(discard.next)}
      />
    </AvFrame>
  )
}
