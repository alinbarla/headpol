import { isAuthenticated, logAdminAction } from "@/lib/admin/auth";
import { getGiftCard, renderGiftCardPdfForCard } from "@/lib/giftcards/engine";
import { maskGiftCardCode } from "@/lib/giftcards/code";
import { giftCardPdfFilename } from "@/lib/giftcards/pdf";

export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Admin download of a card's PDF (same file as the email attachment). */
export async function GET(
  _request: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthenticated())) {
    return new Response("Unauthorized", { status: 401 });
  }
  const { id } = await ctx.params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });

  const card = await getGiftCard(id).catch(() => null);
  if (!card) return new Response("Not found", { status: 404 });
  // A pending card isn't paid for and a cancelled one isn't valid: no printable copy.
  if (card.status !== "active" && card.status !== "used") {
    return new Response("Only issued cards have a PDF", { status: 409 });
  }

  const pdf = await renderGiftCardPdfForCard(card);
  await logAdminAction("giftcard.pdf", { entityType: "gift_card", entityId: card.id, details: { code: maskGiftCardCode(card.code) } });

  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${giftCardPdfFilename(card.code)}"`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
