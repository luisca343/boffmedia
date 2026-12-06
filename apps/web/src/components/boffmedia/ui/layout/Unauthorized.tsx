"use client";

import { useTranslations } from "next-intl";
import { Button, Empty } from "@boffmedia/ui";

export default function UnauthorizedPage() {
  const t = useTranslations("boffmedia");

  return (
    <Empty
      size="page"
      titleAs="h1"
      icon="shieldAlert"
      title={t("unauthorized.title")}
      description={t("unauthorized.body")}
    >
      <Button variant="ghost" icon="back" onClick={() => window.history.back()}>
        {t("unauthorized.back")}
      </Button>
      <Button variant="pri" icon="home" href="/">
        {t("unauthorized.home")}
      </Button>
    </Empty>
  );
}
