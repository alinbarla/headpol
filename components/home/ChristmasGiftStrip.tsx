import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { isChristmasSeason } from "@/lib/season";

/**
 * December only: a one-line pointer from the home page to /presentkort. The
 * home page revalidates daily (a copy made on the 22nd can be served into the
 * 23rd), so it stops on the 22nd to be gone by Christmas Eve. Swedish only
 * (/presentkort has no English version).
 */
const LAST_DAY = 22;

export function ChristmasGiftStrip({ locale }: { locale: string }) {
  if (locale !== "sv" || !isChristmasSeason(LAST_DAY)) return null;
  return (
    <Container className="py-6">
      <Link
        href="/presentkort"
        className="group flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-beam/25 bg-beam/5 px-5 py-4 transition-colors hover:border-beam/50"
      >
        <span className="text-text-primary">
          <span className="font-semibold">Julklapp till någon med bil?</span>{" "}
          <span className="text-text-secondary">Ge bort ett presentkort på strålkastarpolering.</span>
        </span>
        <span className="font-semibold text-beam group-hover:underline">Presentkort →</span>
      </Link>
    </Container>
  );
}
