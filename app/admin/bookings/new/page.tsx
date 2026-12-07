import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { getBookingRules } from "@/lib/bookingRules";
import { stockholmDateKey } from "@/lib/time";
import { isProductId, type ProductId } from "@/lib/products";
import { isChatId } from "@/lib/chat/core";
import { getChat, getVisitor, listLines } from "@/lib/chat/store";
import { callbackBookingPrefill } from "@/lib/callbacks/store";
import { AdminShell } from "@/components/admin/AdminShell";
import { NewBookingForm } from "@/components/admin/NewBookingForm";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function one(value: string | string[] | undefined, max: number): string | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  return v ? v.slice(0, max) : undefined;
}

export default async function NewBookingPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const rules = await getBookingRules();
  const params = await searchParams;
  const callbackId = one(params.callback, 64);
  const prefill = callbackId
    ? await callbackBookingPrefill(callbackId)
    : await chatPrefill(one(params.chat, 64));

  return (
    <AdminShell>
      <Link
        href="/admin/bookings"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" />
        All bookings
      </Link>

      <h1 className="mt-4 text-2xl font-bold">New booking</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        For bookings taken by phone or in person. The slot is confirmed
        immediately. You can record how they found you and optionally link a
        visitor IP or session.
      </p>

      <div className="mt-6 max-w-xl">
        <NewBookingForm
          defaultDate={stockholmDateKey()}
          defaultPriceOre={rules.priceOre}
          defaultTime={`${String(rules.startHour).padStart(2, "0")}:00`}
          prefill={prefill}
        />
      </div>
    </AdminShell>
  );
}

/** "New booking" from a website chat: the visitor's details and the service the AI offered. */
async function chatPrefill(chatId: string | undefined): Promise<{
  name?: string;
  phone?: string;
  email?: string;
  serviceId?: ProductId;
}> {
  if (!isChatId(chatId)) return {};
  try {
    const chat = await getChat(chatId);
    if (!chat) return {};
    const [visitor, lines] = await Promise.all([getVisitor(chat.visitor_id), listLines(chatId)]);
    const offered = [...lines].reverse().find((line) => line.book)?.book;
    return {
      name: visitor?.name ?? undefined,
      phone: visitor?.phone ?? undefined,
      email: visitor?.email ?? undefined,
      serviceId: isProductId(offered) ? offered : undefined,
    };
  } catch {
    return {};
  }
}
