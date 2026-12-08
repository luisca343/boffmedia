"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { SECTIONS, type FtSection } from "../../_utils/article";
import { Button, Field, Input, Modal, Select } from "../../_components/ui";

export interface NewArticleValues {
  title: string;
  section: FtSection;
  /** Kept as text so an empty box means «no number yet». */
  issue: string;
}

const EMPTY: NewArticleValues = { title: "", section: "servidor", issue: "" };

/**
 * The draft-creation form: just what a draft needs to exist. Author, deck,
 * picture and the rest are filled in afterwards, in the editor, where they can
 * be previewed. The section is one of the five fixed ones: there is no
 * free-text category any more.
 */
export function NewArticleModal({
  open,
  onClose,
  onCreate,
  isSubmitting = false,
  failed = false,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (values: NewArticleValues) => void;
  isSubmitting?: boolean;
  /** The last create attempt failed: say so under the button, keep the values. */
  failed?: boolean;
}) {
  const t = useTranslations("furrettoday.newArticleModal");
  const ts = useTranslations("furrettoday.sectionNames");
  const [values, setValues] = useState<NewArticleValues>(EMPTY);
  const [titleError, setTitleError] = useState<string | null>(null);

  // The component itself never unmounts (Modal just renders null while
  // closed), so the form has to be reset explicitly on every open.
  useEffect(() => {
    if (open) {
      setValues(EMPTY);
      setTitleError(null);
    }
  }, [open]);

  function set<K extends keyof NewArticleValues>(key: K, value: NewArticleValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!values.title.trim()) {
      setTitleError(t("titleRequired"));
      return;
    }
    onCreate(values);
  }

  return (
    <Modal open={open} onClose={onClose} label={t("label")}>
      <form onSubmit={handleSubmit} noValidate className="relative overflow-hidden p-6">
        <p className="mi text-ft-pink-ink">{t("eyebrow")}</p>
        <h3 className="font-ft-display mt-1 text-4xl leading-none">{t("title")}</h3>
        <p className="mb-4 mt-1.5 pr-10 text-ft-body">{t("description")}</p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label={t("titleField")} full error={titleError}>
            <Input
              value={values.title}
              onChange={(e) => {
                set("title", e.target.value);
                if (titleError) setTitleError(null);
              }}
              placeholder={t("titlePh")}
            />
          </Field>
          <Field label={t("section")}>
            <Select
              value={values.section}
              onChange={(e) => set("section", e.target.value as FtSection)}
            >
              {SECTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {ts(s.id)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("issue")}>
            <Input
              type="number"
              min={1}
              value={values.issue}
              onChange={(e) => set("issue", e.target.value)}
              placeholder={t("issuePh")}
            />
          </Field>
        </div>

        {failed ? (
          <p role="alert" className="mt-4 text-sm font-bold leading-snug text-ft-bad">
            {t("failed")}
          </p>
        ) : null}

        <div className="mt-5 flex justify-end gap-2.5">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button type="submit" variant="accent" size="lg" disabled={isSubmitting}>
            {isSubmitting ? t("creating") : t("create")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
