import { TEAM_NAME } from "@/lib/chat/core";

/** Lumi: a small friendly robot head (the same drawing as Digly), cut out so its dark disc shows through. */
export function Avatar({ role }: { role: "ai" | "team" }) {
  if (role === "ai") {
    return (
      <span className="spc-av is-ai" aria-hidden="true">
        <svg viewBox="0 0 32 32" focusable="false">
          <g fill="currentColor" transform="translate(0 1.6)">
            <path
              fillRule="evenodd"
              d="M12.5 10.5h7a6 6 0 0 1 6 6v2a6 6 0 0 1-6 6h-7a6 6 0 0 1-6-6v-2a6 6 0 0 1 6-6zM10.4 16.6a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0-3.6 0zM18 16.6a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0-3.6 0zM13.2 20.2h5.6a2.8 2.2 0 0 1-5.6 0z"
            />
            <path d="M15.2 7.7h1.6v2.8h-1.6z" />
            <circle cx="16" cy="5.8" r="1.9" />
            <rect x="4.3" y="15" width="2.2" height="5" rx="1.1" />
            <rect x="25.5" y="15" width="2.2" height="5" rx="1.1" />
          </g>
        </svg>
      </span>
    );
  }
  return (
    <span className="spc-av is-team" aria-hidden="true">
      {TEAM_NAME.slice(0, 1)}
    </span>
  );
}

export function Chevron() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
