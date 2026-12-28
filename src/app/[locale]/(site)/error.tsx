"use client";

import { useEffect } from "react";
import { CircleAlert, RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";

export default function SiteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("Error");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="bg-background py-16 sm:py-24">
      <Container className="flex max-w-xl flex-col items-center gap-4 text-center">
        <span
          aria-hidden="true"
          className="inline-flex size-12 items-center justify-center rounded-full bg-muted text-destructive"
        >
          <CircleAlert className="size-6" />
        </span>
        <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
          {t("title")}
        </h1>
        <p className="text-base text-muted-foreground">{t("description")}</p>
        <Button type="button" onClick={reset}>
          <RefreshCw aria-hidden="true" className="size-4" />
          {t("retry")}
        </Button>
      </Container>
    </section>
  );
}
