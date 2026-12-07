"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/app/admin/actions";
import { logAdminAction, requireAdmin } from "@/lib/admin/auth";
import {
  dismissDroppedVisitors,
  emailKey,
  pruneConvertedDroppedVisitors,
} from "@/lib/analytics/droppedVisitors";
import { sendSiteMail } from "@/lib/bookingNotify";
import {
  claimLeadFollowup,
  getLeadForFollowup,
  releaseLeadFollowup,
} from "@/lib/leads/data";
import { FOLLOWUP_BODY_MAX, FOLLOWUP_SUBJECT_MAX } from "@/lib/leads/followup";
import { renderFollowupEmail } from "@/lib/leads/followupEmail";
import { formatTimestamp } from "@/lib/time";

function fail(message: string): ActionState {
  return { ok: false, message };
}

export async function dismissDroppedVisitorsAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin();

  const ids = formData
    .getAll("ids")
    .filter((value): value is string => typeof value === "string");
  const parsed = z.array(z.uuid()).min(1, "Select at least one lead").safeParse(ids);

  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid leads");
  }

  try {
    const removed = await dismissDroppedVisitors(parsed.data);
    await logAdminAction("analytics.dropped.dismiss", {
      entityType: "dropped_visitors",
      details: { ids: parsed.data, removed },
    });
    revalidatePath("/admin/mail-list");
    return {
      ok: true,
      message:
        removed === 1 ? "Lead removed from the list" : `${removed} leads removed from the list`,
    };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not update the list");
  }
}

const followupSchema = z.object({
  id: z.uuid("Unknown lead"),
  subject: z
    .string()
    .trim()
    .min(1, "Write a subject")
    .max(FOLLOWUP_SUBJECT_MAX, `Keep the subject under ${FOLLOWUP_SUBJECT_MAX} characters`)
    .refine((value) => !/[\r\n]/.test(value), "Keep the subject on one line"),
  body: z
    .string()
    .trim()
    .min(20, "Write the message")
    .max(FOLLOWUP_BODY_MAX, `Keep the message under ${FOLLOWUP_BODY_MAX} characters`),
  resend: z.literal("1").optional(),
  /** The stamp the dialog opened with ("" when none). */
  seen: z.string().max(64).optional(),
});

function sameStamp(a: string | null, b: string | null): boolean {
  if (!a || !b) return !a && !b;
  return Date.parse(a) === Date.parse(b);
}

/**
 * Sends one owner-written follow-up to one lead. The recipient is always the
 * email stored on the lead row, never a typed address. A second follow-up
 * needs the explicit "Send again" tick (`resend=1`).
 */
export async function sendLeadFollowupAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin();

  const parsed = followupSchema.safeParse({
    id: formData.get("id"),
    subject: formData.get("subject"),
    body: formData.get("body"),
    resend: formData.get("resend") ?? undefined,
    seen: formData.get("seen") ?? undefined,
  });
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Check the follow-up and try again");
  }
  const { id, subject, body } = parsed.data;
  const resend = parsed.data.resend === "1";

  // Someone who booked since the page loaded must not get a "finish your
  // booking" email; pruning deletes their row, so the lookup below misses.
  try {
    await pruneConvertedDroppedVisitors();
  } catch (error) {
    console.error("[leads] prune before follow-up failed", error);
    return fail("Couldn't check for a new booking. Try again in a moment.");
  }

  let lead;
  try {
    lead = await getLeadForFollowup(id);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Couldn't load the lead");
  }
  if (!lead) {
    return fail("This lead is gone: they booked or were removed. Reload the page.");
  }
  if (lead.dismissed_at) {
    return fail("This lead was removed from the list, so no follow-up was sent.");
  }

  const recipient = lead.email.trim();
  if (!emailKey(recipient)) {
    return fail("This lead's email address isn't valid, so no follow-up was sent.");
  }

  const previous = lead.followup_sent_at;
  // A double tap or a stale tab: the stamp moved since the dialog opened.
  if (parsed.data.seen !== undefined && !sameStamp(parsed.data.seen || null, previous)) {
    return fail(
      previous
        ? `A follow-up was just sent (${formatTimestamp(previous)}). Reload before sending another.`
        : "This follow-up just changed. Reload before sending again."
    );
  }
  if (previous && !resend) {
    return fail(
      `You already followed up on ${formatTimestamp(previous)}. Tick "Send again" to send another.`
    );
  }

  let stamp: string | null;
  try {
    stamp = await claimLeadFollowup(id, previous);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Couldn't save the follow-up");
  }
  if (!stamp) {
    return fail("This follow-up just changed (sent from another tab?). Reload before sending again.");
  }

  const email = renderFollowupEmail({ subject, body });
  try {
    await sendSiteMail({ to: recipient, subject: email.subject, html: email.html, text: email.text, fromName: "Teo på Strålkastarpolering" });
  } catch (error) {
    await releaseLeadFollowup(id, stamp, previous);
    const reason = error instanceof Error ? error.message : "unknown error";
    console.error("[leads] follow-up send failed", error);
    await logAdminAction("leads.followup.failed", {
      entityType: "dropped_visitors",
      entityId: id,
      details: { resend },
    });
    return fail(`Email not sent (${reason}). Nothing was stamped; try again.`);
  }

  await logAdminAction("leads.followup.send", {
    entityType: "dropped_visitors",
    entityId: id,
    details: { resend, previous_followup_at: previous },
  });
  revalidatePath("/admin/mail-list");
  return { ok: true, message: `Follow-up sent to ${recipient}` };
}
