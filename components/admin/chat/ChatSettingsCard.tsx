"use client";

import { useActionState, useState } from "react";
import { updateChatSettingsAction } from "@/app/admin/settings/actions";
import type { ActionState } from "@/app/admin/actions";
import { ActionToast, SubmitButton } from "@/components/admin/SubmitButton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/shadcn/card";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Switch } from "@/components/shadcn/switch";

const initial: ActionState = { ok: true };

export function ChatSettingsCard({
  settings,
  aiConfigured,
  monthSpendUsd,
}: {
  settings: { enabled: boolean; aiEnabled: boolean; capUsd: number; ipDayMax: number };
  aiConfigured: boolean;
  monthSpendUsd: number;
}) {
  const [state, formAction] = useActionState(updateChatSettingsAction, initial);
  const [enabled, setEnabled] = useState(settings.enabled);
  const [aiEnabled, setAiEnabled] = useState(settings.aiEnabled);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Website chat</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <ActionToast state={state} />
        <p className="text-sm text-muted-foreground">
          A chat button on every public page. The AI answers questions about
          prices, times and the service, offers a booking button and hands the
          chat to you when the visitor asks for you. Without the AI every chat
          comes straight to you.
        </p>
        <dl className="grid gap-2 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">AI key (ANTHROPIC_API_KEY)</dt>
            <dd>
              {aiConfigured ? (
                <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-200">Set</span>
              ) : (
                <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-xs text-amber-200">Missing: chats go to you</span>
              )}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">AI cost this month</dt>
            <dd className="font-mono text-xs">
              ${monthSpendUsd.toFixed(2)} of ${settings.capUsd.toFixed(2)}
            </dd>
          </div>
        </dl>
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="enabled" value={enabled ? "true" : "false"} />
          <input type="hidden" name="aiEnabled" value={aiEnabled ? "true" : "false"} />
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="chat-enabled">Show chat on the website</Label>
            <Switch id="chat-enabled" checked={enabled} onCheckedChange={setEnabled} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="chat-ai">AI answers first</Label>
            <Switch id="chat-ai" checked={aiEnabled} onCheckedChange={setAiEnabled} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="capUsd">Monthly AI limit (USD)</Label>
              <Input id="capUsd" name="capUsd" type="number" min={0} max={200} step={1} defaultValue={settings.capUsd} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ipDayMax">AI answers per visitor/day</Label>
              <Input id="ipDayMax" name="ipDayMax" type="number" min={1} max={200} defaultValue={settings.ipDayMax} required />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">At the limit, new questions go to you instead of the AI.</p>
          <SubmitButton>Save chat settings</SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}
