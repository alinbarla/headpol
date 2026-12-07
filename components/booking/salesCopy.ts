import { COMBO_SAVINGS_ORE, PRODUCTS } from "@/lib/products";

/**
 * Visitor copy for the PPF add-on and the "Lediga tider i veckan" strip.
 * Every number is passed in from the catalog and the server's deal, never
 * written here. Kept next to the booking components rather than in
 * messages/*.json so these two features ship as one piece.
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
  freeTitle: string;
  freeHint: string;
  dealTag: (ore: number) => string;
  dealNote: (ore: number) => string;
  dealLine: string;
  dealLineAria: (ore: number) => string;
};

const sv: Copy = {
  addOnTitle: "Lägg till PPF-folie",
  addOnPrice: (ore) => `+${kr(ore)}`,
  addOnSaves: (ore) =>
    `Paketet Polering + PPF sparar ${kr(ore)} jämfört med att köpa båda var för sig.`,
  addOnButton: "Lägg till PPF-folie",
  addOnAdded: "PPF-folie tillagd. Du bokar Polering + PPF.",
  addOnUndo: "Ångra",
  freeTitle: "Lediga tider i veckan",
  freeHint: "Tryck på en tid så väljs den i bokningen nedan.",
  dealTag: (ore) => `−${kr(ore)}`,
  dealNote: (ore) =>
    `Tider märkta −${kr(ore)} ligger på dagar utan andra bokningar och ger ${kr(ore)} rabatt.`,
  dealLine: "Tidsrabatt",
  dealLineAria: (ore) => `${kr(ore)} rabatt på den här tiden`,
};

const en: Copy = {
  addOnTitle: "Add PPF film",
  addOnPrice: (ore) => `+${kr(ore)}`,
  addOnSaves: (ore) =>
    `The Polishing + PPF package saves ${kr(ore)} compared with buying both separately.`,
  addOnButton: "Add PPF film",
  addOnAdded: "PPF film added. You are booking Polishing + PPF.",
  addOnUndo: "Undo",
  freeTitle: "Free times this week",
  freeHint: "Tap a time to select it in the booking below.",
  dealTag: (ore) => `−${kr(ore)}`,
  dealNote: (ore) =>
    `Times marked −${kr(ore)} fall on days with no other bookings and take ${kr(ore)} off.`,
  dealLine: "Time discount",
  dealLineAria: (ore) => `${kr(ore)} off this time`,
};

export function salesCopy(locale: string): Copy {
  return locale === "en" ? en : sv;
}
