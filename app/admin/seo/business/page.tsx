import { redirect } from "next/navigation";

/** Old SEO subpage. Everything now lives on the Site health page. */
export default function Page() {
  redirect("/admin/seo");
}
