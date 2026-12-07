"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/app/admin/actions";
import { logAdminAction, requireAdmin } from "@/lib/admin/auth";
import { CALLBACK_STATUSES, STATUS_LABEL } from "@/lib/callbacks/shared";
import { setCallbackNote, setCallbackStatus } from "@/lib/callbacks/store";

function fail(message: string): ActionState {
  return { ok: false, message };
}

function refresh() {
  revalidatePath("/admin/callbacks");
  revalidatePath("/admin");
}

const StatusInput = z.object({
  id: z.uuid(),
  status: z.enum(CALLBACK_STATUSES),
});

export async function setCallbackStatusAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = StatusInput.safeParse({ id: formData.get("id"), status: formData.get("status") });
  if (!parsed.success) return fail("Invalid request");

  try {
    const found = await setCallbackStatus(parsed.data.id, parsed.data.status);
    if (!found) return fail("Callback not found");
    // Ids and status only: no phone numbers in the audit log.
    await logAdminAction("callback.status", {
      entityType: "callback_requests",
      entityId: parsed.data.id,
      details: { status: parsed.data.status },
    });
    refresh();
    return { ok: true, message: `Marked ${STATUS_LABEL[parsed.data.status]}` };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not update the callback");
  }
}

const NoteInput = z.object({
  id: z.uuid(),
  note: z.string().max(1000, "Keep the note under 1000 characters"),
});

export async function saveCallbackNoteAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = NoteInput.safeParse({ id: formData.get("id"), note: formData.get("note") ?? "" });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid note");

  try {
    const note = parsed.data.note.trim();
    const found = await setCallbackNote(parsed.data.id, note || null);
    if (!found) return fail("Callback not found");
    await logAdminAction("callback.note", {
      entityType: "callback_requests",
      entityId: parsed.data.id,
      details: { length: note.length },
    });
    refresh();
    return { ok: true, message: note ? "Note saved" : "Note removed" };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not save the note");
  }
}
