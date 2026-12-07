import { NextResponse, type NextRequest } from "next/server";
import { isAuthenticated } from "@/lib/admin/auth";
import { photoOfMessage, signedPhotoUrl } from "@/lib/chat/photoStore";

export const runtime = "nodejs";

/**
 * Admin only: shows the photo of one chat line. The bucket is private and the
 * site's Content-Security-Policy only allows images from this origin, so the
 * route signs a 60 second Storage URL, fetches it on the server and sends the
 * bytes on. The signed URL never reaches a browser.
 */
export async function GET(_request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAuthenticated())) return new NextResponse(null, { status: 401 });
  const { id } = await ctx.params;
  if (!/^\d{1,12}$/.test(id)) return new NextResponse(null, { status: 400 });
  try {
    const photo = await photoOfMessage(Number(id));
    if (!photo) return new NextResponse(null, { status: 404 });
    const url = await signedPhotoUrl(photo.path, 60);
    if (!url) return new NextResponse(null, { status: 404 });
    const upstream = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (!upstream.ok || !upstream.body) return new NextResponse(null, { status: 404 });
    return new Response(upstream.body, {
      headers: {
        "Content-Type": photo.type,
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Content-Disposition": "inline",
      },
    });
  } catch (error) {
    console.error("[chat photo] view", error instanceof Error ? error.message : error);
    return new NextResponse(null, { status: 500 });
  }
}
