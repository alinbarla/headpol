import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ChevronDownIcon } from "lucide-react";
import type { ActionState } from "@/app/admin/actions";
import { Badge } from "@/components/shadcn/badge";
import { SeoRunForm } from "@/components/admin/seo/SeoRunForm";
import {
  isStale,
  toolHeadline,
  toolStatus,
  type ToolStatus,
} from "@/lib/seo/overview";
import type { SeoAuditLogRecord, SeoAuditType } from "@/lib/seo/types";
import { formatTimestamp } from "@/lib/time";

const STATUS_LABEL: Record<ToolStatus, string> = {
  ok: "OK",
  issues: "Issues",
  failed: "Failed",
  skipped: "Skipped",
  never: "Never run",
};

const STATUS_VARIANT: Record<
  ToolStatus,
  "default" | "secondary" | "destructive" | "outline"
> = {
  ok: "default",
  issues: "destructive",
  failed: "destructive",
  skipped: "secondary",
  never: "outline",
};

/** One check on the Site health page: status, headline, Run now and collapsible detail. */
export function SeoCheckSection({
  id,
  type,
  title,
  description,
  icon: Icon,
  daily,
  log,
  action,
  findings,
  detailLabel,
  children,
}: {
  id: string;
  type: SeoAuditType;
  title: string;
  description: string;
  icon: LucideIcon;
  daily: boolean;
  log?: SeoAuditLogRecord;
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  findings?: ReactNode;
  detailLabel?: string;
  children?: ReactNode;
}) {
  const status = toolStatus(log);
  const headline = toolHeadline(type, log);
  const stale = daily && log != null && isStale(log);

  return (
    <section id={id} className="scroll-mt-20 rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
            <Icon className="size-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold">{title}</h2>
              <Badge variant={STATUS_VARIANT[status]}>{STATUS_LABEL[status]}</Badge>
              <Badge variant="outline" className="text-[10px] uppercase tracking-wide">
                {daily ? "Daily" : "Manual"}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Last run: {log ? formatTimestamp(log.created_at) : "Never"}
              {stale ? (
                <span className="ml-2 text-amber-200">
                  Older than 36 h. Did the daily job run?
                </span>
              ) : null}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-2xl font-bold tabular-nums leading-none">{headline.value}</p>
            <p className="mt-1 max-w-[14rem] text-xs text-muted-foreground">{headline.hint}</p>
          </div>
          <SeoRunForm action={action} label="Run now" />
        </div>
      </div>

      {findings ? <div className="mt-3 text-sm">{findings}</div> : null}

      {children ? (
        <details className="group mt-3" open={status === "issues"}>
          <summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            <ChevronDownIcon className="size-3.5 transition-transform group-open:rotate-180" />
            {detailLabel ?? "Details"}
          </summary>
          <div className="mt-3">{children}</div>
        </details>
      ) : null}
    </section>
  );
}
