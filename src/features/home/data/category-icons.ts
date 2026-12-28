import {
  Apple,
  Beef,
  Cookie,
  Croissant,
  CupSoda,
  House,
  Milk,
  Wheat,
  type LucideIcon,
} from "lucide-react";
import type { CategoryKey } from "./sample-data";

/** Icon for each sample grocery category. */
export const CATEGORY_ICONS: Record<CategoryKey, LucideIcon> = {
  dairy: Milk,
  bakery: Croissant,
  produce: Apple,
  pantry: Wheat,
  beverages: CupSoda,
  meat: Beef,
  household: House,
  snacks: Cookie,
};
