"use client";

import { useActionState, useState } from "react";
import type { ActionState } from "@/app/admin/actions";
import { updateGiftCardSettingsAction } from "@/app/admin/settings/actions";
import { ActionToast, SubmitButton } from "@/components/admin/SubmitButton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/shadcn/card";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Switch } from "@/components/shadcn/switch";
import type { GiftCardSettings } from "@/lib/giftcards/settings";

const initial: ActionState = { ok: true };

export function GiftCardSettingsCard({ settings }: { settings: GiftCardSettings }) {
  const [state, formAction] = useActionState(updateGiftCardSettingsAction, initial);
  const [giveaway, setGiveaway] = useState(settings.giveawayEnabled);
  const [reward, setReward] = useState(settings.rewardEnabled);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Gift cards</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <ActionToast state={state} />
        <p className="text-sm text-muted-foreground">
          When you mark a job Completed the customer gets a card to give to a
          friend (first-time customers only). When a friend&apos;s job with that
          card is Completed, the giver gets a thank-you card. Changes apply to
          cards issued from now on.
        </p>
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="giveawayEnabled" value={giveaway ? "true" : "false"} />
          <input type="hidden" name="rewardEnabled" value={reward ? "true" : "false"} />

          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="gc-giveaway">Send a giveaway card after each job</Label>
            <Switch id="gc-giveaway" checked={giveaway} onCheckedChange={setGiveaway} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="giveawayValueKr">Giveaway value (kr)</Label>
              <Input id="giveawayValueKr" name="giveawayValueKr" type="number" min={10} max={5000} step={1} required defaultValue={settings.giveawayValueOre / 100} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="giveawayValidDays">Valid for (days)</Label>
              <Input id="giveawayValidDays" name="giveawayValidDays" type="number" min={30} max={1095} required defaultValue={settings.giveawayValidDays} />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="gc-reward">Thank-you card to the giver</Label>
            <Switch id="gc-reward" checked={reward} onCheckedChange={setReward} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="rewardValueKr">Thank-you value (kr)</Label>
              <Input id="rewardValueKr" name="rewardValueKr" type="number" min={10} max={5000} step={1} required defaultValue={settings.rewardValueOre / 100} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rewardValidDays">Valid for (days)</Label>
              <Input id="rewardValidDays" name="rewardValidDays" type="number" min={30} max={1095} required defaultValue={settings.rewardValidDays} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rewardMaxPerGiverPerYear">Max thank-you cards per giver / year</Label>
              <Input id="rewardMaxPerGiverPerYear" name="rewardMaxPerGiverPerYear" type="number" min={0} max={50} required defaultValue={settings.rewardMaxPerGiverPerYear} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="paidValidDays">Bought cards valid for (days)</Label>
              <Input id="paidValidDays" name="paidValidDays" type="number" min={365} max={1825} required defaultValue={settings.paidValidDays} />
            </div>
          </div>
          <SubmitButton>Save gift card settings</SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}
