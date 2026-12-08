"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";

import {
  useDeleteArticle,
  useNewsroomEditor,
  useSaveArticle,
} from "../../_hooks/queries";
import { matchesQuery, sectionToDto } from "../../_utils/article";
import { ftToast } from "../../_utils/toast";
import { Button, Eyebrow, Modal, Skeleton } from "../../_components/ui";
import { EditorPane } from "./EditorPane";
import { NewArticleModal, type NewArticleValues } from "./NewArticleModal";
import { NewsroomHeader } from "./NewsroomHeader";
import { NewsSidebar, type StatusFilter } from "./NewsSidebar";

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c,
  );
}

export function Newsroom({ initialId = null }: { initialId?: number | null }) {
  const t = useTranslations("furrettoday");
  const ts = useTranslations("furrettoday.sectionNames");
  const { articles, isLoading } = useNewsroomEditor();
  const saveArticle = useSaveArticle();
  const deleteArticle = useDeleteArticle();

  const [selectedId, setSelectedId] = useState<number | null>(initialId);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [newOpen, setNewOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
  const [createFailed, setCreateFailed] = useState(false);

  const sorted = useMemo(
    () =>
      [...articles].sort((a, b) => {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return b.id - a.id;
      }),
    [articles],
  );

  // Deep link named an id; otherwise default to the first row once loaded.
  useEffect(() => {
    if (selectedId == null && sorted.length > 0) {
      setSelectedId(sorted[0].id);
    }
  }, [sorted, selectedId]);

  const filtered = useMemo(
    () =>
      sorted.filter((a) => {
        if (!matchesQuery(a, search, ts(a.section))) return false;
        if (statusFilter === "all") return true;
        // «featured» filters the articles that lead their issue's cover.
        if (statusFilter === "featured") return a.featured && a.published;
        if (statusFilter === "published") return a.published;
        return !a.published; // draft
      }),
    [sorted, search, statusFilter, ts],
  );

  const selected = sorted.find((a) => a.id === selectedId) ?? null;

  const counts = {
    total: articles.length,
    published: articles.filter((a) => a.published).length,
    drafts: articles.filter((a) => !a.published).length,
  };

  function confirmDelete() {
    if (pendingDeleteId == null) return;
    const id = pendingDeleteId;
    deleteArticle.mutate(id, {
      onSuccess: () => {
        ftToast(t("newsroom.deleteSuccess"));
        if (selectedId === id) {
          const remaining = sorted.filter((a) => a.id !== id);
          setSelectedId(remaining[0]?.id ?? null);
        }
      },
      onError: () => ftToast(t("newsroom.deleteError"), { kind: "error" }),
    });
    setPendingDeleteId(null);
  }

  function onCreateDraft(values: NewArticleValues) {
    const title = values.title.trim() || t("newsroom.untitledDraft");
    const issue = Number.parseInt(values.issue, 10);
    setCreateFailed(false);
    saveArticle.mutate(
      {
        id: null,
        data: {
          title,
          category: sectionToDto(values.section),
          issue: Number.isFinite(issue) && issue > 0 ? issue : undefined,
          content: `<h1>${escapeHtml(title)}</h1><p>${t("newsroom.draftBody")}</p>`,
        },
      },
      {
        onSuccess: (saved) => {
          setSelectedId(saved.id);
          setNewOpen(false);
          ftToast(t("newsroom.draftCreated"));
        },
        // The failure is shown inside the open form, under the button that failed.
        onError: () => setCreateFailed(true),
      },
    );
  }

  if (isLoading) {
    return (
      <div aria-busy="true" className="ft-wrap py-10">
        <Skeleton className="h-[5rem] w-full" />
        <div className="mt-6 grid grid-cols-[22.5rem_minmax(0,1fr)] gap-6 ftc-1000:grid-cols-[16rem_minmax(0,1fr)] ftc-600:grid-cols-1">
          <Skeleton className="h-[24rem] w-full" />
          <Skeleton className="h-[24rem] w-full" />
        </div>
      </div>
    );
  }

  const pendingArticle = sorted.find((a) => a.id === pendingDeleteId) ?? null;

  return (
    <div>
      <NewsroomHeader zone="articles" trailing={t("newsroomHeader.counts", counts)} />

      <main className="ft-wrap pb-12 pt-4">
        <div className="grid grid-cols-[22.5rem_minmax(0,1fr)] items-start gap-6 ftw-2300:grid-cols-[26rem_minmax(0,1fr)] ftc-1000:grid-cols-[16rem_minmax(0,1fr)] ftc-1000:gap-4 ftc-600:grid-cols-1">
          <NewsSidebar
            total={articles.length}
            articles={filtered}
            search={search}
            onSearchChange={setSearch}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onNew={() => {
              setCreateFailed(false);
              setNewOpen(true);
            }}
            onRequestDelete={setPendingDeleteId}
          />

          <EditorPane
            article={selected}
            articles={articles}
            onRequestNew={() => setNewOpen(true)}
          />
        </div>
      </main>

      <NewArticleModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onCreate={onCreateDraft}
        isSubmitting={saveArticle.isPending}
        failed={createFailed}
      />

      <Modal
        open={pendingDeleteId != null}
        onClose={() => setPendingDeleteId(null)}
        label={t("newsroom.deleteLabel")}
      >
        <div className="p-6">
          <Eyebrow className="text-ft-pink-ink">{t("newsroom.deleteEyebrow")}</Eyebrow>
          <h3 className="font-ft-display mt-1 text-3xl">{t("newsroom.deleteTitle")}</h3>
          <p className="mt-2 text-ft-body">
            {t("newsroom.deleteMessage", {
              title: pendingArticle?.title ?? t("newsroom.deleteFallbackTitle"),
            })}
          </p>
          <div className="mt-5 flex justify-end gap-2.5">
            <Button variant="ghost" onClick={() => setPendingDeleteId(null)}>
              {t("newsroom.cancel")}
            </Button>
            <Button variant="bad" onClick={confirmDelete} disabled={deleteArticle.isPending}>
              {deleteArticle.isPending ? t("newsroom.deleting") : t("newsroom.confirmDeleteAction")}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
