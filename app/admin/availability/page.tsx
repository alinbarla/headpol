import { redirect } from "next/navigation";

/** Availability moved into Calendar (block or open a day under the grid). */
export default function AvailabilityPage() {
  redirect("/admin/calendar#availability");
}
