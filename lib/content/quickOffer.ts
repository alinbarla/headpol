import type { ClusterOfferStrip } from "@/lib/content/types";
import { CONTACT_PHONE, CONTACT_PHONE_DISPLAY, formatOre } from "@/lib/booking";
import { bookingUrl, PRODUCTS, type ProductId } from "@/lib/products";

/**
 * Compact first-screen offer (price, proof, "Välj tid" + call) for search
 * landing pages whose first booking button used to sit a screen or more down.
 * No bullets, so the buttons stay above the cookie banner at 375 px.
 * Every fact here is stated elsewhere on the site (price from the catalog,
 * 12 months' guarantee on all three services, pay after the job).
 */
export function quickOffer(id: ProductId = "polering"): ClusterOfferStrip {
  const product = PRODUCTS[id];
  return {
    priceLine: `${product.nameSv} ${formatOre(product.priceOre)}/par · betala efter jobbet`,
    proofLine: "Vi kommer till din adress · 12 mån garanti · moms ingår",
    bullets: [],
    primaryCta: "Välj tid",
    primaryHref: bookingUrl(id),
    tertiaryCta: `Ring ${CONTACT_PHONE_DISPLAY}`,
    tertiaryHref: `tel:${CONTACT_PHONE}`,
  };
}
