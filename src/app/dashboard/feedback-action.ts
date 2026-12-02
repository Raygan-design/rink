"use server";

import { emailFeedback } from "@/lib/feedback-email";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { createClient, hasSupabase } from "@/lib/supabase/server";

export interface FeedbackState { ok?: boolean; error?: string }
const KINDS = ["idea", "problem", "love", "other"];
const MAX_SHOTS = 3;
const MAX_BYTES = 2 * 1024 * 1024;

/** What a picture really is, from its first bytes (the name and type a browser sends can say anything). */
function pictureKind(b: Buffer): "jpg" | "png" | "webp" | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "webp";
  return null;
}
const TYPE = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;

/**
 * One message from a logged-in person, with up to 3 screenshots. Kept in the `feedback` table (pictures in the private
 * "feedback" storage folder, migration 0021); the owner reads it in Supabase, and the email carries the pictures.
 */
export async function sendFeedback(_: FeedbackState, formData: FormData): Promise<FeedbackState> {
  if (!hasSupabase()) return { error: "Feedback isn't switched on here." };
  const message = String(formData.get("message") ?? "").trim().slice(0, 2000);
  const kind = String(formData.get("kind") ?? "other");
  if (message.length < 3) return { error: "Tell us a little more, then send." };
  if (!KINDS.includes(kind)) return { error: "Pick what kind of message it is." };
  const screen = String(formData.get("screen") ?? "").slice(0, 120) || null;
  const files = formData.getAll("shots").filter((f): f is File => typeof f === "object" && f !== null && "arrayBuffer" in f && f.size > 0);
  if (files.length > MAX_SHOTS) return { error: `You can add up to ${MAX_SHOTS} screenshots.` };
  if (files.some((f) => f.size > MAX_BYTES)) return { error: "One of the screenshots is too big. Try a smaller one." };
  const shots: { kind: "jpg" | "png" | "webp"; data: Buffer }[] = [];
  for (const f of files) {
    const data = Buffer.from(await f.arrayBuffer());
    const kind = pictureKind(data);
    if (!kind) return { error: "Screenshots must be pictures (JPG or PNG)." };
    shots.push({ kind, data });
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in again, then send it." };
  // at most 5 messages an hour per person, so it can't be used to flood the inbox
  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const { count } = hasAdmin() ? await createAdmin().from("feedback").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", hourAgo) : { count: 0 };
  if ((count ?? 0) >= 5) return { error: "You've sent a few messages already. Please try again in an hour." };
  // the pictures go in the private folder first; if that is not set up yet (migration 0021), they still come with the email
  const paths: string[] = [];
  if (shots.length && hasAdmin()) {
    const admin = createAdmin();
    const stamp = Date.now();
    for (const [i, s] of shots.entries()) {
      const path = `${user.id}/${stamp}-${i + 1}.${s.kind}`;
      const { error: up } = await admin.storage.from("feedback").upload(path, s.data, { contentType: TYPE[s.kind], upsert: false });
      if (!up) paths.push(path);
      else console.error("[feedback] could not keep a screenshot:", up.message);
    }
  }
  let { error } = await supabase.from("feedback").insert({ user_id: user.id, kind, message, screen, ...(paths.length ? { screenshots: paths } : {}) });
  // the screenshots column comes with migration 0021: without it, keep the message anyway
  if (error && paths.length && /screenshots/i.test(error.message)) ({ error } = await supabase.from("feedback").insert({ user_id: user.id, kind, message, screen }));
  if (error) return { error: /relation|does not exist/i.test(error.message) ? "Feedback isn't switched on yet. We are setting it up." : "Couldn't send that. Please try again." };
  const { data: page } = await supabase.from("pages").select("username").eq("owner", user.id).maybeSingle();
  emailFeedback({
    from: user.email, username: page?.username ?? null, kind, message, screen,
    shots: shots.map((s, i) => ({ filename: `screenshot-${i + 1}.${s.kind}`, content: s.data.toString("base64") })),
  });
  return { ok: true };
}
