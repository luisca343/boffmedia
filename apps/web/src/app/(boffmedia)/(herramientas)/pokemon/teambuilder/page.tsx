import type { Metadata } from "next";
import { gatedMetadata } from "@/app/(boffmedia)/(herramientas)/_components/gatedMetadata"
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { TeamBuilderRouted } from "./_components/TeamBuilderRouted";

export async function generateMetadata(): Promise<Metadata> {
  return gatedMetadata("pokemon.teambuilder", async () => {
    const t = await getTranslations();
    return { title: t("games.pokemon.tools.teambuilder") };
  })
}

export default function TeamBuilderPage() {
  return (
    <Suspense>
      <TeamBuilderRouted />
    </Suspense>
  );
}
