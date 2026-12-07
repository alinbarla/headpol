"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/app/admin/actions";
import { logAdminAction, requireAdmin } from "@/lib/admin/auth";
import { getBookingById } from "@/lib/admin/data";
import { formatOre } from "@/lib/booking";
import {
  adjustBookingMoney,
  cancelGiftCard,
  createGiftCard,
  issueGiftCard,
  releaseReservationForBooking,
  resendGiftCard,
  reserveCode,
} from "@/lib/giftcards/engine";
import { maskGiftCardCode } from "@/lib/giftcards/code";
import { REFUSAL_LABELS_EN } from "@/lib/giftcards/rules";
import { getProduct } from "@/lib/products";
import { LIMITS, PAID_MAX_ORE, PAID_MIN_ORE } from "@/lib/giftcards/types";

function fail(message: string): ActionState {
  return { ok: false, message };
}

const uuid = z.uuid("Invalid id");

function refresh(bookingId?: string | null) {
  revalidatePath("/admin/gift-cards");
  revalidatePath("/admin/payments");
  revalidatePath("/admin/bookings");
  if (bookingId) revalidatePath(`/admin/bookings/${bookingId}`);
}

const kronor = z.coerce
  .number({ message: "Enter the value in kr" })
  .refine((value) => Number.isFinite(value), "Enter the value in kr")
  .transform((value) => Math.round(value * 100))
  .refine((ore) => ore >= PAID_MIN_ORE && ore <= PAID_MAX_ORE, "A gift card is 100–20 000 kr");

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Max ${max} characters`)
    .optional()
    .transform((value) => value || null);

const createSchema = z
  .object({
    value: kronor,
    ownerName: optionalText(LIMITS.name),
    ownerEmail: z
      .string()
      .trim()
      .max(LIMITS.email)
      .optional()
      .transform((value) => value || null)
      .refine((value) => !value || z.email().safeParse(value).success, "Invalid email address"),
    ownerPhone: optionalText(LIMITS.phone),
    recipientName: optionalText(LIMITS.name),
    message: optionalText(LIMITS.message),
    note: optionalText(LIMITS.note),
    mode: z.enum(["issue", "pending"]),
  })
  .refine((value) => value.mode === "pending" || Boolean(value.ownerEmail), {
    message: "Add the buyer's email to send the card now, or keep it pending",
  });

function deliveryMessage(code: string, result: { emailed: boolean; emailError: string | null }): string {
  if (result.emailed) return `${code} issued and emailed`;
  return `${code} issued, but the email failed: ${result.emailError ?? "unknown error"}. Use Resend.`;
}

/** A paid card sold by hand (Swish/cash): issue now, or keep pending until paid. */
export async function createGiftCardAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = createSchema.safeParse({
    value: formData.get("value"),
    ownerName: formData.get("ownerName") ?? undefined,
    ownerEmail: formData.get("ownerEmail") ?? undefined,
    ownerPhone: formData.get("ownerPhone") ?? undefined,
    recipientName: formData.get("recipientName") ?? undefined,
    message: formData.get("message") ?? undefined,
    note: formData.get("note") ?? undefined,
    mode: formData.get("mode"),
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form");
  const input = parsed.data;

  const created = await createGiftCard({
    kind: "paid",
    createdBy: "admin",
    valueOre: input.value,
    ownerName: input.ownerName,
    ownerEmail: input.ownerEmail,
    ownerPhone: input.ownerPhone,
    recipientName: input.recipientName,
    message: input.message,
    note: input.note,
  });
  if (!created.ok) return fail(created.error);
  const card = created.card;

  await logAdminAction("giftcard.create", {
    entityType: "gift_card",
    entityId: card.id,
    details: { code: maskGiftCardCode(card.code), valueOre: card.value_ore, mode: input.mode },
  });

  if (input.mode === "pending") {
    refresh();
    return { ok: true, message: `${card.code} saved as pending. Press Issue & send once it is paid.` };
  }

  const issued = await issueGiftCard(card.id);
  refresh();
  if (!issued.ok) return fail(`${card.code} created but not issued: ${issued.error}`);
  await logAdminAction("giftcard.issue", {
    entityType: "gift_card",
    entityId: card.id,
    details: { code: maskGiftCardCode(card.code), emailed: issued.emailed, emailError: issued.emailError },
  });
  return { ok: issued.emailed, message: deliveryMessage(card.code, issued) };
}

export async function issueGiftCardAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = uuid.safeParse(formData.get("id"));
  if (!parsed.success) return fail("Invalid id");

  const result = await issueGiftCard(parsed.data);
  if (!result.ok) return fail(result.error);
  await logAdminAction("giftcard.issue", {
    entityType: "gift_card",
    entityId: parsed.data,
    details: { code: maskGiftCardCode(result.card.code), emailed: result.emailed, emailError: result.emailError },
  });
  refresh(result.card.source_booking_id);
  if (!result.issued) return { ok: true, message: `${result.card.code} is already issued. Use Resend to email it again.` };
  return { ok: result.emailed, message: deliveryMessage(result.card.code, result) };
}

export async function resendGiftCardAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = uuid.safeParse(formData.get("id"));
  if (!parsed.success) return fail("Invalid id");

  const result = await resendGiftCard(parsed.data);
  if (!result.ok) return fail(result.error);
  await logAdminAction("giftcard.resend", {
    entityType: "gift_card",
    entityId: parsed.data,
    details: { emailed: result.emailed, emailError: result.emailError },
  });
  refresh();
  return result.emailed
    ? { ok: true, message: "Email sent again" }
    : fail(`The email failed: ${result.emailError ?? "unknown error"}`);
}

export async function cancelGiftCardAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = uuid.safeParse(formData.get("id"));
  if (!parsed.success) return fail("Invalid id");

  const result = await cancelGiftCard(parsed.data);
  if (!result.ok) return fail(result.error);
  await logAdminAction("giftcard.cancel", {
    entityType: "gift_card",
    entityId: parsed.data,
    details: { code: maskGiftCardCode(result.card.code) },
  });
  refresh(result.card.source_booking_id);
  return { ok: true, message: `${result.card.code} cancelled` };
}

// -- Booking detail -------------------------------------------------------------

const addToBookingSchema = z.object({
  bookingId: uuid,
  value: kronor,
  recipientName: optionalText(LIMITS.name),
  message: optionalText(LIMITS.message),
});

/**
 * "The customer buys a gift card at the job": a pending paid card tied to the
 * booking. Its value is added to the amount to collect, and it is issued and
 * emailed when the job is marked Completed (at once if it already is).
 */
export async function addGiftCardToBookingAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = addToBookingSchema.safeParse({
    bookingId: formData.get("bookingId"),
    value: formData.get("value"),
    recipientName: formData.get("recipientName") ?? undefined,
    message: formData.get("message") ?? undefined,
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form");
  const input = parsed.data;

  const booking = await getBookingById(input.bookingId);
  if (!booking) return fail("That booking does not exist");
  if (booking.status === "cancelled" || booking.status === "expired") {
    return fail("This booking is cancelled");
  }

  const created = await createGiftCard({
    kind: "paid",
    createdBy: "admin",
    valueOre: input.value,
    ownerName: booking.customer_name,
    ownerEmail: booking.customer_email,
    ownerPhone: booking.customer_phone,
    recipientName: input.recipientName,
    message: input.message,
    sourceBookingId: booking.id,
  });
  if (!created.ok) return fail(created.error);
  const card = created.card;

  const raised = await adjustBookingMoney(booking.id, { priceDelta: card.value_ore });
  if (!raised) {
    await cancelGiftCard(card.id);
    refresh(booking.id);
    return fail("Could not update the booking's amount. Nothing was added.");
  }

  await logAdminAction("giftcard.add_to_booking", {
    entityType: "booking",
    entityId: booking.id,
    details: { code: maskGiftCardCode(card.code), valueOre: card.value_ore },
  });

  if (booking.status === "completed") {
    const issued = await issueGiftCard(card.id);
    refresh(booking.id);
    if (!issued.ok) return fail(`${card.code} added but not issued: ${issued.error}`);
    return { ok: issued.emailed, message: deliveryMessage(card.code, issued) };
  }

  refresh(booking.id);
  return {
    ok: true,
    message: `${card.code} added: ${formatOre(card.value_ore)} more to collect. Sent when the job is Completed.`,
  };
}

const applyCodeSchema = z.object({
  bookingId: uuid,
  code: z.string().trim().min(1, "Enter the code").max(40),
});

/** Phone bookings: Teo types the customer's code on the booking. */
export async function applyGiftCardCodeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = applyCodeSchema.safeParse({
    bookingId: formData.get("bookingId"),
    code: formData.get("code"),
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form");

  const booking = await getBookingById(parsed.data.bookingId);
  if (!booking) return fail("That booking does not exist");

  // The card comes off the service's catalog price, never off a paid gift
  // card added to the job (reserveCode also caps it at the booking's price).
  const result = await reserveCode({
    code: parsed.data.code,
    bookingId: booking.id,
    email: booking.customer_email,
    phone: booking.customer_phone,
    address: booking.customer_address,
    postalCode: booking.customer_postal_code,
    priceOre: Math.min(getProduct(booking.service_id).priceOre, booking.price_ore),
  });
  if (!result.ok) return fail(REFUSAL_LABELS_EN[result.reason]);

  await logAdminAction("giftcard.apply", {
    entityType: "booking",
    entityId: booking.id,
    details: { code: maskGiftCardCode(result.card.code), discountOre: result.discountOre },
  });
  refresh(booking.id);
  return { ok: true, message: `${result.card.code} applied: ${formatOre(result.discountOre)} off` };
}

export async function removeGiftCardCodeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = uuid.safeParse(formData.get("bookingId"));
  if (!parsed.success) return fail("Invalid id");

  const released = await releaseReservationForBooking(parsed.data);
  if (!released) return fail("There is no reserved code on this booking");
  await logAdminAction("giftcard.remove", { entityType: "booking", entityId: parsed.data });
  refresh(parsed.data);
  return { ok: true, message: "Code removed, the booking is back to full price" };
}
