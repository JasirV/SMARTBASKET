import { notFound } from "next/navigation";

/**
 * Catch-all for unknown paths inside a locale. It renders the localized
 * not-found page from src/app/[locale]/not-found.tsx.
 */
export default function CatchAllNotFound() {
  notFound();
}
