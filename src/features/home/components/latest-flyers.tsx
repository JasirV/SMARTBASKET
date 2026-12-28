import { getLocale, getTranslations } from "next-intl/server";
import { FlyerCard } from "@/components/catalog/flyer-card";
import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/shared/section-heading";
import { localized, SAMPLE_FLYERS, type LocalizedText } from "../data/sample-data";

function initialsOf(name: LocalizedText): string {
  return name.en
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

export async function LatestFlyers() {
  const t = await getTranslations("Home");
  const locale = await getLocale();

  return (
    <section
      id="flyers"
      className="scroll-mt-8 border-b border-border bg-muted/40 py-12 sm:py-16"
    >
      <Container className="flex flex-col gap-8">
        <SectionHeading
          eyebrow={t("flyers.eyebrow")}
          title={t("flyers.title")}
          subtitle={t("flyers.subtitle")}
          badge={t("sampleBadge")}
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SAMPLE_FLYERS.map((flyer) => (
            <FlyerCard
              key={flyer.id}
              title={localized(flyer.title, locale)}
              supermarketName={localized(flyer.supermarket, locale)}
              supermarketInitials={initialsOf(flyer.supermarket)}
              pagesLabel={t("flyers.pages", { count: flyer.pages })}
              validLabel={t("flyers.valid")}
              sampleLabel={t("flyers.sampleBadge")}
            />
          ))}
        </div>

        <p className="text-xs text-muted-foreground">{t("flyers.note")}</p>
      </Container>
    </section>
  );
}
