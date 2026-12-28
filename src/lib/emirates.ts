/** UAE emirates used by the city selector and the location selector. */
export const CITY_IDS = [
  "dubai",
  "abuDhabi",
  "sharjah",
  "ajman",
  "ummAlQuwain",
  "rasAlKhaimah",
  "fujairah",
] as const;

export type CityId = (typeof CITY_IDS)[number];

export const ALL_UAE = "all" as const;
export type LocationId = CityId | typeof ALL_UAE;

export function isCityId(value: string): value is CityId {
  return (CITY_IDS as readonly string[]).includes(value);
}

export function isLocationId(value: string): value is LocationId {
  return value === ALL_UAE || isCityId(value);
}

/** Emirate names as they are stored in the database (branches.emirate). */
export const EMIRATE_OPTIONS = [
  { id: "abuDhabi", value: "Abu Dhabi", labelKey: "abuDhabi" },
  { id: "dubai", value: "Dubai", labelKey: "dubai" },
  { id: "sharjah", value: "Sharjah", labelKey: "sharjah" },
  { id: "ajman", value: "Ajman", labelKey: "ajman" },
  { id: "ummAlQuwain", value: "Umm Al Quwain", labelKey: "ummAlQuwain" },
  { id: "rasAlKhaimah", value: "Ras Al Khaimah", labelKey: "rasAlKhaimah" },
  { id: "fujairah", value: "Fujairah", labelKey: "fujairah" },
] as const;

export type EmirateName = (typeof EMIRATE_OPTIONS)[number]["value"];

export function isEmirateName(value: string): value is EmirateName {
  return EMIRATE_OPTIONS.some((option) => option.value === value);
}

const EMIRATE_LABELS_AR: Record<EmirateName, string> = {
  "Abu Dhabi": "أبوظبي",
  Dubai: "دبي",
  Sharjah: "الشارقة",
  Ajman: "عجمان",
  "Umm Al Quwain": "أم القيوين",
  "Ras Al Khaimah": "رأس الخيمة",
  Fujairah: "الفجيرة",
};

/** Returns the localized emirate label for a database emirate name. */
export function emirateLabel(
  emirate: string | null | undefined,
  locale: string,
): string | null {
  if (!emirate) return null;
  if (locale === "ar" && isEmirateName(emirate)) {
    return EMIRATE_LABELS_AR[emirate];
  }
  return emirate;
}
