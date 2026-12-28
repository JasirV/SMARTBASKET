import { getTranslations } from "next-intl/server";
import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/shared/section-heading";
import { CitySelector } from "./city-selector";

export async function CitySelectorSection() {
  const t = await getTranslations("Home");

  return (
    <section
      id="cities"
      className="scroll-mt-8 border-t border-border bg-muted/40 py-12 sm:py-16"
    >
      <Container className="flex flex-col gap-8">
        <SectionHeading
          eyebrow={t("cities.eyebrow")}
          title={t("cities.title")}
          subtitle={t("cities.subtitle")}
          badge={t("sampleBadge")}
        />
        <CitySelector />
      </Container>
    </section>
  );
}
