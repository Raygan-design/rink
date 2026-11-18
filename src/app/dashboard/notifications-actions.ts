"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { NOTES_SEEN_COOKIE } from "@/lib/notifications";

/** "Mark all read": remember the moment, so older things stop counting as new. */
export async function markNotificationsRead() {
  (await cookies()).set(NOTES_SEEN_COOKIE, new Date().toISOString(), {
    path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax",
  });
  revalidatePath("/dashboard", "layout");
}
