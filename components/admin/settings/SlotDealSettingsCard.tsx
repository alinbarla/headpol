"use client";

import { useActionState, useState } from "react";
import type { ActionState } from "@/app/admin/actions";
import { updateSlotDealSettingsAction } from "@/components/admin/settings/slotDealActions";
import { ActionToast, SubmitButton } from "@/components/admin/SubmitButton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/shadcn/card";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Switch } from "@/components/shadcn/switch";
import type { SlotDealSettings } from "@/lib/slotDeals/rule";

const initial: ActionState = { ok: true };

export function SlotDealSettingsCard({ settings }: { settings: SlotDealSettings }) {
  const [state, formAction] = useActionState(updateSlotDealSettingsAction, initial);
  const [enabled, setEnabled] = useState(settings.enabled);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Slot deal</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <ActionToast state={state} />
        <p className="text-sm text-muted-foreground">
          Takes an amount off a booking on a day with no other active booking,
          when that day is inside the window below (counted in Stockholm
          calendar days from today). Same-day and next-day bookings keep full
          price with the default window. The website marks these times in
          &quot;Lediga tider i veckan&quot;. The discount comes off before any
          gift card. Existing bookings keep what they were given.
        </p>
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="enabled" value={enabled ? "true" : "false"} />

          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="sd-enabled">Offer the slot deal</Label>
            <Switch id="sd-enabled" checked={enabled} onCheckedChange={setEnabled} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="amountKr">Discount (kr)</Label>
              <Input
                id="amountKr"
                name="amountKr"
                type="number"
                min={10}
                max={1000}
                step={1}
                required
                defaultValue={settings.amountOre / 100}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="minDaysAhead">From (days ahead)</Label>
              <Input
                id="minDaysAhead"
                name="minDaysAhead"
                type="number"
                min={0}
                max={60}
                required
                defaultValue={settings.minDaysAhead}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="maxDaysAhead">To (days ahead)</Label>
              <Input
                id="maxDaysAhead"
                name="maxDaysAhead"
                type="number"
                min={0}
                max={60}
                required
                defaultValue={settings.maxDaysAhead}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            0 = today, 1 = tomorrow, 2 = the day after tomorrow.
          </p>
          <SubmitButton>Save slot deal</SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}
