"use client";

import { useTranslations } from "next-intl";

import { userMessageFrom } from "@/services/boffAPI";

import { Button } from "../../_components/ui";
import { useSetFeatured } from "../../_hooks/queries";
import type { FtArticle } from "../../_utils/article";
import { ftToast } from "../../_utils/toast";

export interface LeadFailure {
  reason: string;
  retry: () => void;
}

/** The published, featured article of the same issue other than `article`, if any. */
function otherLeadOf(article: FtArticle, all: FtArticle[]): FtArticle | null {
  if (article.issue == null) return null;
  return (
    all.find(
      (a) =>
        a.id !== article.id && a.issue === article.issue && a.published && a.featured,
    ) ?? null
  );
}

/**
 * «Llevar a Portada» / «Quitar de Portada». It happens straight away, with no
 * dialog: the toast offers «Deshacer» for 9 seconds instead. The server owns the
 * one-lead-per-issue rule (a featured write clears the issue's other lead), so
 * this is the same PUT as a save, sent from the STORED copy of each article.
 * A failure is handed to the pane's inline row, never shown as a toast.
 */
export function LeadControl({
  article,
  articles,
  onFailure,
}: {
  article: FtArticle;
  articles: FtArticle[];
  onFailure: (failure: LeadFailure | null) => void;
}) {
  const t = useTranslations("furrettoday.lead");
  const setFeatured = useSetFeatured();

  const leads = article.featured && article.published;
  const reason = !article.published
    ? t("needsPublished")
    : article.issue == null
      ? t("needsIssue")
      : undefined;

  function put(target: FtArticle, featured: boolean, onDone: () => void) {
    const run = () => {
      onFailure(null);
      setFeatured.mutate(
        { id: target.id, title: target.title, content: target.content, featured },
        {
          onSuccess: onDone,
          onError: (error) =>
            onFailure({
              reason: userMessageFrom(error, t("failed")),
              retry: run,
            }),
        },
      );
    };
    run();
  }

  function promote() {
    // Read at click time: this is who gets the cover back on «Deshacer».
    const previous = otherLeadOf(article, articles);
    put(article, true, () => {
      ftToast(t("promoted", { issue: article.issue ?? 0 }), {
        action: {
          label: t("undo"),
          onAction: () =>
            previous
              ? put(previous, true, () => ftToast(t("undone")))
              : put(article, false, () => ftToast(t("undone"))),
        },
      });
    });
  }

  function demote() {
    put(article, false, () => {
      ftToast(t("demoted"), {
        action: {
          label: t("undo"),
          onAction: () => put(article, true, () => ftToast(t("undone"))),
        },
      });
    });
  }

  return (
    <Button
      variant={leads ? "ghost" : "cyan"}
      size="sm"
      onClick={leads ? demote : promote}
      disabled={Boolean(reason) || setFeatured.isPending}
      reason={reason}
    >
      {leads ? t("remove") : t("promote")}
    </Button>
  );
}
