"use client";

import { useTranslations } from "next-intl";

import { useEditorialBoard } from "../../_hooks/queries";
import { Avatar, Meta, Stat } from "../../_components/ui";

const TONES = ["cyan", "lime", "pink", "yellow"] as const;

/**
 * "El Consejo Editorial": the masthead the API derives from (author,
 * authorRole) pairs on published news. Rows without an author are not counted,
 * and with nobody to list this renders nothing rather than invented editors.
 * It closes Quiosco, the page about who makes the issues.
 */
export function EditorialBoard() {
  const t = useTranslations("furrettoday.editorialBoard");
  const { data: board } = useEditorialBoard();

  if (!board || board.length === 0) return null;

  return (
    <section aria-labelledby="ft-board" className="ft-wrap py-10">
      <p className="mi text-ft-pink-ink">{t("eyebrow")}</p>
      <h2 id="ft-board" className="font-ft-display mb-5 text-[2.5rem] leading-none ftc-1000:text-3xl">
        {t("title")}
      </h2>
      <div className="grid grid-cols-3 gap-4 ftw-1700:grid-cols-4 ftw-2300:grid-cols-5 ftw-3200:grid-cols-6 ftc-1000:grid-cols-2 ftc-600:grid-cols-1">
        {board.map((member, i) => (
          <div
            key={`${member.author}-${member.authorRole ?? ""}`}
            className="border-ft rounded-ft flex items-center gap-3.5 border-ft-ink bg-white p-4"
          >
            <Avatar name={member.author} size={64} />
            <div className="min-w-0 flex-1">
              <div className="font-ft-display truncate text-[1.375rem] leading-none">
                {member.author}
              </div>
              {member.authorRole ? (
                <Meta className="mt-1 block">{member.authorRole}</Meta>
              ) : null}
            </div>
            <Stat
              label={t("articles")}
              value={member.articles}
              variant={TONES[i % TONES.length]}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
