"use server";

import { redirect } from "next/navigation";
import { confirmNotMe } from "@/lib/not-me";

/** The one button on the page. A page that only opens never reports anything (mail apps open links to scan them). */
export async function reportNotMe(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  await confirmNotMe(id);
  redirect(`/not-me/${encodeURIComponent(id)}`);
}
