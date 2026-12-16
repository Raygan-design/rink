import type { SupabaseClient } from "@supabase/supabase-js";
import type { LinkRow } from "@/lib/types";
import { plainError } from "@/lib/failed";
import { friendlyDbError } from "@/lib/plan-limits";
import { assertDestination } from "@/lib/safe-url";
import { randomSlug } from "@/lib/utils";

interface NewLink {
  title: string;
  destination: string;
  slug?: string;
  expires_at?: string | null;
  password_hash?: string | null;
}

/** Creates a short link. Picks a free random slug unless one is requested. */
export async function insertShortLink(
  supabase: SupabaseClient,
  owner: string,
  input: NewLink,
): Promise<{ link?: LinkRow; error?: string }> {
  // an Email card can point at mailto:; the dashboard and the public shortener only ever pass web links
  const unsafe = await assertDestination(input.destination, { email: true });
  if (unsafe) return { error: unsafe };
  const wanted = input.slug?.toLowerCase().trim();
  const attempts = wanted ? 1 : 6;
  for (let i = 0; i < attempts; i++) {
    const { data, error } = await supabase
      .from("links")
      .insert({
        owner,
        slug: wanted || randomSlug(),
        title: input.title,
        destination: input.destination,
        expires_at: input.expires_at ?? null,
        password_hash: input.password_hash ?? null,
      })
      .select()
      .single();
    if (!error) return { link: data as LinkRow };
    if (error.code !== "23505") return { error: friendlyDbError(error.message) ?? plainError(error.message, "make that short link") };
    if (wanted) return { error: "That short link name is already taken." };
  }
  return { error: "Couldn't create a short link. Please try again." };
}
