import { NextResponse } from "next/server";
import { z } from "zod";
import { checkCodeForBooking } from "@/lib/giftcards/engine";
import { CODE_MESSAGES } from "@/lib/giftcards/rules";
import { getProduct, PRODUCT_LIST, type ProductId } from "@/lib/products";
import { GIFT_RATE_MESSAGE, giftGate, originAllowed, readJsonBody } from "../_lib/guard";

export const runtime = "nodejs";
export const maxDuration = 15;

const NO_STORE = { "Cache-Control": "no-store" };

const Body = z.object({
  code: z.string().max(40),
  serviceId: z.string().max(40).optional(),
  /** Honeypot: hidden from people, filled in by form-filling bots. */
  website: z.string().max(500).optional(),
});

type CheckResponse = {
  ok: boolean;
  /** What the code takes off the service asked about (öre). */
  discountOre: number;
  /**
   * What it takes off each service, so the booking form can switch service
   * without asking again (one check per code, not one per service).
   */
  discounts: Partial<Record<ProductId, number>>;
  message: string;
};

function reply(body: CheckResponse, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

/**
 * "Använd" in the booking form and the code box on /presentkort: can this
 * code take money off the chosen service? Answers only whether it works, the
 * discount for that service and a visitor-safe Swedish sentence. Never the
 * refusal reason, the balance or anything about the card's owner.
 *
 * The giveaway rules that depend on the customer (first-time customers only,
 * not the giver) are checked when the booking is sent, with the email and
 * phone from the form, so this endpoint can't be used to test whether
 * someone is a customer.
 */
export async function POST(request: Request) {
  if (!originAllowed(request)) return new NextResponse(null, { status: 403 });

  const raw = await readJsonBody(request, 2000);
  const parsed = Body.safeParse(raw);
  if (!parsed.success) {
    return reply({ ok: false, discountOre: 0, discounts: {}, message: CODE_MESSAGES.format }, 400);
  }
  const body = parsed.data;

  // A bot filled the hidden field: the same refusal anyone gets, nothing looked up.
  if (body.website && body.website.trim()) {
    return reply({ ok: false, discountOre: 0, discounts: {}, message: CODE_MESSAGES.uniform });
  }

  if (!(await giftGate(request, "check"))) {
    return reply({ ok: false, discountOre: 0, discounts: {}, message: GIFT_RATE_MESSAGE }, 429);
  }

  // One check against the dearest service; each service's discount is the
  // smaller of that and its own price (the discount is min(balance, price)).
  const product = getProduct(body.serviceId);
  const maxPriceOre = Math.max(...PRODUCT_LIST.map((item) => item.priceOre));
  const result = await checkCodeForBooking({ code: body.code, priceOre: maxPriceOre });
  if (!result.ok) {
    if (result.reason !== "format") console.info("[giftcards] check refused", result.reason);
    return reply({ ok: false, discountOre: 0, discounts: {}, message: result.message });
  }

  const discounts: Partial<Record<ProductId, number>> = {};
  for (const item of PRODUCT_LIST) discounts[item.id] = Math.min(result.discountOre, item.priceOre);

  return reply({
    ok: true,
    discountOre: discounts[product.id] ?? Math.min(result.discountOre, product.priceOre),
    discounts,
    message: "Koden fungerar. Värdet dras av när du bokar.",
  });
}
