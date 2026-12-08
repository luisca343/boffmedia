"use client";

import { useMemo } from "react";

import { sanitizeRichText } from "@/lib/sanitizeHtml";

import { quoteAndInterOf } from "../../../_utils/article";

/**
 * CKEditor's saved HTML repeats the title as its own leading `<h1>`, and
 * `ArticleHeader` already prints it, so it is cut before injection rather than
 * shown twice. Anchored to the start: only a genuinely leading heading is
 * removed, never one a writer used further down the piece.
 */
function stripLeadingHeading(html: string): string {
  return html.replace(/^\s*<h1(?:\s[^>]*)?>[\s\S]*?<\/h1>/i, "");
}

/**
 * The reading column. The body is a CKEditor document written by staff (the
 * editor offers source editing and HTML embeds), so it is arbitrary HTML, not
 * markup this app generated. The API sanitizes on write, but rows older than
 * that gate are still in the table, so the reader sanitizes too. Order matters:
 * strip the duplicate `<h1>` first, because the sanitizer normalises the tag and
 * the anchored regex would then miss it.
 *
 * The first blockquote becomes the pull quote and the first `<h2>` the
 * intertitle; every other byte of the body is rendered as written. The remainder
 * is sanitized again in the same expression as the sink (idempotent).
 */
export function ArticleBody({ content }: { content: string }) {
  const parts = useMemo(
    () => quoteAndInterOf(sanitizeRichText(stripLeadingHeading(content))),
    [content],
  );

  return (
    <div className="font-ft-ui">
      {parts.quote ? (
        <figure className="my-0 mb-8 border-0 border-l-[6px] border-solid border-ft-pink py-2 pl-6">
          <blockquote className="font-ft-deck m-0 text-[1.875rem] font-bold italic leading-[1.2] text-ft-ink ftc-600:text-[1.5rem]">
            {parts.quote.text}
          </blockquote>
          {parts.quote.cite ? (
            <figcaption className="mi mt-2 text-ft-deck">{parts.quote.cite}</figcaption>
          ) : null}
        </figure>
      ) : null}

      {parts.inter ? (
        <h2 className="font-ft-display mb-4 text-[2.125rem] leading-[1.1] tracking-[0.02em]">
          {parts.inter}
        </h2>
      ) : null}

      <div
        className="ft-article ft-dropcap"
        dangerouslySetInnerHTML={{ __html: sanitizeRichText(parts.rest) }}
      />
    </div>
  );
}
