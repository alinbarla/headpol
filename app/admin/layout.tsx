import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import { Toaster } from "@/components/shadcn/sonner";
import { GoogleTagManager } from "@/components/analytics/GoogleTagManager";
import "../globals.css";

// Self-hosted like the public site (see app/[locale]/layout.tsx).
const publicSans = localFont({
  src: "../fonts/public-sans-latin-wght-normal.woff2",
  variable: "--font-public",
  weight: "100 900",
  style: "normal",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Admin — Strålkastarpolering",
  robots: { index: false, follow: false, nocache: true },
  // Installable on the phone's home screen; iOS only allows web push there.
  manifest: "/admin.webmanifest",
  appleWebApp: { capable: true, title: "SP Admin", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#111111",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

/**
 * The admin has its own document because the locale layout owns <html> for the
 * public site and would wrap every page in next-intl and the motion provider,
 * neither of which the admin needs.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${publicSans.variable} h-full`}>
      <head>
        <GoogleTagManager />
      </head>
      <body className="admin-root min-h-full font-[family-name:var(--font-public)] antialiased">
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
