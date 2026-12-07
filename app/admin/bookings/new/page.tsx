import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { getBookingRules } from "@/lib/bookingRules";
import { stockholmDateKey } from "@/lib/time";
import { isProductId } from "@/lib/products";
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
  const service = one(params.service, 40);
  const prefill = {
    name: one(params.name, 80),
    phone: one(params.phone, 40),
    email: one(params.email, 120),
    serviceId: isProductId(service) ? service : undefined,
  };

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
