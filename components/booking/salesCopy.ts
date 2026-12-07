import { COMBO_SAVINGS_ORE, PRODUCTS } from "@/lib/products";

/**
 * Visitor copy for the PPF add-on. Every number is passed in from the
 * catalog, never written here.
 */

/** Whole kronor with a regular space, e.g. 170000 -> "1700 kr". */
export function kr(ore: number): string {
  return `${Math.round(ore / 100)} kr`;
}

/** What PPF costs on top of polishing: the combo price minus polishing. */
export const PPF_ADD_ON_ORE =
  PRODUCTS["polering-ppf"].priceOre - PRODUCTS.polering.priceOre;

export { COMBO_SAVINGS_ORE };

type Copy = {
  addOnTitle: string;
  addOnPrice: (ore: number) => string;
  addOnSaves: (ore: number) => string;
  addOnButton: string;
  addOnAdded: string;
  addOnUndo: string;
};

const sv: Copy = {
  addOnTitle: "Lägg till PPF-folie",
  addOnPrice: (ore) => `+${kr(ore)}`,
  addOnSaves: (ore) =>
    `Paketet Polering + PPF sparar ${kr(ore)} jämfört med att köpa båda var för sig.`,
  addOnButton: "Lägg till PPF-folie",
  addOnAdded: "PPF-folie tillagd. Du bokar Polering + PPF.",
  addOnUndo: "Ångra",
};

const en: Copy = {
  addOnTitle: "Add PPF film",
  addOnPrice: (ore) => `+${kr(ore)}`,
  addOnSaves: (ore) =>
    `The Polishing + PPF package saves ${kr(ore)} compared with buying both separately.`,
  addOnButton: "Add PPF film",
  addOnAdded: "PPF film added. You are booking Polishing + PPF.",
  addOnUndo: "Undo",
};

export function salesCopy(locale: string): Copy {
  return locale === "en" ? en : sv;
}
