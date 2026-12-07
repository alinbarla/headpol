"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  CalendarDaysIcon,
  CreditCardIcon,
  FlameIcon,
  GaugeIcon,
  GiftIcon,
  HomeIcon,
  ListIcon,
  LogOutIcon,
  MenuIcon,
  MessageCircleIcon,
  PhoneCallIcon,
  SettingsIcon,
  UserRoundPlusIcon,
  UsersIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import { logoutAction } from "@/app/admin/actions";
import { Button } from "@/components/shadcn/button";
import { PushPrompt } from "@/components/admin/chat/PushPrompt";
import { cn } from "@/lib/utils";

type NavItem = {
  /** Path on the admin host (admin.stralkastarpolering.se/<href>). */
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
};

type NavGroup = { label: string; items: NavItem[] };

/**
 * Grouped by what the owner is doing: running today's work, turning
 * interest into bookings, reading how the site performs, and setup.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Today",
    items: [
      { href: "/", label: "Home", icon: HomeIcon, exact: true },
      { href: "/chats", label: "Chats", icon: MessageCircleIcon },
      { href: "/calendar", label: "Calendar", icon: CalendarDaysIcon },
      { href: "/bookings", label: "Bookings", icon: ListIcon },
    ],
  },
  {
    label: "Sell",
    items: [
      { href: "/callbacks", label: "Callbacks", icon: PhoneCallIcon },
      { href: "/mail-list", label: "Leads", icon: UserRoundPlusIcon },
      { href: "/gift-cards", label: "Gift cards", icon: GiftIcon },
      { href: "/payments", label: "Payments", icon: CreditCardIcon },
    ],
  },
  {
    label: "Insights",
    items: [
      { href: "/visitors", label: "Visitors", icon: UsersIcon },
      { href: "/heatmap", label: "Heatmap", icon: FlameIcon },
      { href: "/seo", label: "Site health", icon: GaugeIcon },
    ],
  },
  {
    label: "System",
    items: [{ href: "/settings", label: "Settings", icon: SettingsIcon }],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((group) => group.items);
const DOCK_HREFS = ["/", "/chats", "/calendar", "/bookings"];
const DOCK = DOCK_HREFS.map((href) => ALL_ITEMS.find((item) => item.href === href)!);

/**
 * On the admin host the browser shows /calendar while the app renders
 * /admin/calendar, so normalise both to the host path before comparing.
 */
function hostPath(pathname: string): string {
  const stripped = pathname.replace(/^\/admin(?=\/|$)/, "");
  return stripped === "" ? "/" : stripped;
}

function isActive(path: string, item: NavItem): boolean {
  if (item.exact) return path === item.href;
  return path === item.href || path.startsWith(`${item.href}/`);
}

export function AdminShell({ children }: { children: ReactNode }) {
  const path = hostPath(usePathname());
  const [sheetOpen, setSheetOpen] = useState(false);
  const { chats: chatBadge, callbacks: callbackBadge } = useAdminBadges(path);
  const badges: Record<string, number> = { "/chats": chatBadge, "/callbacks": callbackBadge };

  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSheetOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheetOpen]);

  const moreActive =
    !DOCK.some((item) => isActive(path, item)) &&
    ALL_ITEMS.some((item) => isActive(path, item));

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-border bg-zinc-950/60 lg:flex">
        <Link href="/" className="px-5 pb-4 pt-5">
          <span className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
            Strålkastarpolering
          </span>
          <span className="mt-0.5 block text-[11px] text-muted-foreground">
            Admin
          </span>
        </Link>
        <nav aria-label="Admin" className="flex-1 overflow-y-auto px-3 pb-4">
          <NavGroups path={path} badges={badges} />
        </nav>
        <div className="border-t border-border p-3">
          <form action={logoutAction}>
            <Button type="submit" variant="ghost" size="sm" className="w-full justify-start">
              <LogOutIcon className="size-4" />
              Log out
            </Button>
          </form>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
            <Link href="/" className="shrink-0">
              <span className="text-sm font-bold uppercase tracking-[0.15em] text-primary">
                Strålkastarpolering
              </span>
            </Link>
            <form action={logoutAction}>
              <Button type="submit" variant="ghost" size="sm" aria-label="Log out">
                <LogOutIcon className="size-4" />
              </Button>
            </form>
          </div>
        </header>

        <main className="admin-main mx-auto max-w-6xl px-4 py-6 pb-28 lg:px-8 lg:pb-10">
          <PushPrompt />
          {children}
        </main>
      </div>

      <nav
        className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center lg:hidden"
        aria-label="Admin shortcuts"
      >
        <div className="pointer-events-auto flex w-[min(100%-1.5rem,28rem)] items-center justify-around rounded-full border border-white/10 bg-zinc-950/85 px-2 py-2 shadow-[0_16px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl">
          {DOCK.map((item) => {
            const Icon = item.icon;
            const active = isActive(path, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-w-12 flex-col items-center gap-0.5 rounded-full px-3 py-1.5 text-[10px]",
                  active ? "bg-primary/15 text-primary" : "text-muted-foreground"
                )}
              >
                <Icon className="size-5" />
                {item.label}
                <Badge count={badges[item.href] ?? 0} className="absolute top-0 right-1" />
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-expanded={sheetOpen}
            aria-controls="admin-more-sheet"
            className={cn(
              "relative flex min-w-12 flex-col items-center gap-0.5 rounded-full px-3 py-1.5 text-[10px]",
              moreActive ? "bg-primary/15 text-primary" : "text-muted-foreground"
            )}
          >
            <MenuIcon className="size-5" />
            More
          </button>
        </div>
      </nav>

      {sheetOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="All admin pages" id="admin-more-sheet">
          <button
            type="button"
            className="absolute inset-0 bg-black/60"
            aria-label="Close menu"
            onClick={() => setSheetOpen(false)}
          />
          <div className="absolute inset-x-0 bottom-0 max-h-[80dvh] overflow-y-auto rounded-t-2xl border-t border-border bg-zinc-950 p-4 pb-8">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold">All pages</p>
              <Button variant="ghost" size="sm" onClick={() => setSheetOpen(false)} aria-label="Close">
                <XIcon className="size-4" />
              </Button>
            </div>
            <NavGroups path={path} badges={badges} onNavigate={() => setSheetOpen(false)} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function NavGroups({
  path,
  badges,
  onNavigate,
}: {
  path: string;
  badges: Record<string, number>;
  onNavigate?: () => void;
}) {
  return (
    <div className="space-y-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
            {group.label}
          </p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(path, item);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-md px-2 py-2 text-sm transition-colors",
                      active
                        ? "bg-secondary text-foreground"
                        : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
                    )}
                  >
                    <Icon className="size-4 shrink-0" />
                    <span className="flex-1">{item.label}</span>
                    <Badge count={badges[item.href] ?? 0} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Badge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        "min-w-5 rounded-full bg-amber-400 px-1.5 text-center text-[10px] font-bold leading-5 text-black",
        className
      )}
      aria-label={`${count} need you`}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}

/**
 * Chats that need the owner (waiting or unread) and new callback requests,
 * polled every 20 s while the tab is visible. A rise shows a toast and the
 * total goes in the tab title.
 */
function useAdminBadges(path: string): { chats: number; callbacks: number } {
  const [count, setCount] = useState(0);
  const [callbacks, setCallbacks] = useState(0);
  const previous = useRef<number | null>(null);
  const previousCallbacks = useRef<number | null>(null);

  useEffect(() => {
    let stopped = false;
    let timer: number | undefined;
    let running = false;
    const tick = async () => {
      if (running) return;
      running = true;
      window.clearTimeout(timer);
      if (document.visibilityState === "visible") {
        try {
          const res = await fetch("/api/admin/badges", { cache: "no-store" });
          if (res.ok) {
            const data = (await res.json()) as { attention?: number; callbacks?: number };
            const next = data.attention ?? 0;
            const nextCallbacks = data.callbacks ?? 0;
            if (
              previousCallbacks.current !== null &&
              nextCallbacks > previousCallbacks.current &&
              !path.startsWith("/callbacks")
            ) {
              toast("A visitor wants a call back", {
                action: { label: "Open", onClick: () => window.location.assign("/callbacks") },
              });
            }
            previousCallbacks.current = nextCallbacks;
            setCallbacks(nextCallbacks);
            if (previous.current !== null && next > previous.current && !path.startsWith("/chats")) {
              toast("A chat needs you", {
                action: { label: "Open", onClick: () => window.location.assign("/chats") },
              });
            }
            previous.current = next;
            setCount(next);
          }
        } catch {
          // Offline for a moment.
        }
      }
      running = false;
      if (!stopped) timer = window.setTimeout(tick, 20000);
    };
    void tick();
    const onVisible = () => {
      if (document.visibilityState === "visible") void tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [path]);

  useEffect(() => {
    const total = count + callbacks;
    const base = document.title.replace(/^\(\d+\+?\) /, "");
    document.title = total > 0 ? `(${total}) ${base}` : base;
  }, [count, callbacks, path]);

  return { chats: count, callbacks };
}
