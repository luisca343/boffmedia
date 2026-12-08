"use client";

import { use } from "react";

import { NotFoundPanel } from "../../_components/NotFoundPanel";
import { Newsroom } from "../_components/Newsroom";

/** Redacción › Artículos with one article open. The role gate is `../layout.tsx`. */
export default function EditArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const parsedId = Number(id);

  // «/editar/abc» is not an article: no editor and no request.
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    return <NotFoundPanel variant="article" />;
  }
  return <Newsroom initialId={parsedId} />;
}
