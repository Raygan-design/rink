import { Lock } from "lucide-react";
import { unlockLink } from "../../actions";

export default async function Locked({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ error?: string; t?: string; s?: string; r?: string; g?: string }>;
}) {
  const { slug } = await params;
  const { error, t, s, r, g } = await searchParams;
  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <form action={unlockLink} className="w-full max-w-sm rounded-3xl border border-line bg-surface p-5 text-center sm:p-7">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-accent-soft text-accent"><Lock size={24} /></div>
        <h1 className="font-display text-2xl font-bold">This link needs a password</h1>
        <p className="mt-1 text-sm text-muted">Ask the person who shared it.</p>
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="tag" value={t ?? ""} />
        <input type="hidden" name="via" value={s ?? ""} />
        <input type="hidden" name="src" value={r ?? ""} />
        <input type="hidden" name="smart" value={g ?? ""} />
        <input
          name="password" type="password" required autoFocus placeholder="Password"
          className={`mt-5 w-full min-h-[44px] rounded-xl border bg-app px-4 py-3 text-base sm:text-sm ${error ? "border-danger" : "border-line"}`}
        />
        {error === "2"
          ? <p role="alert" className="mt-2 text-left text-xs font-medium text-danger">Too many tries. Wait a few minutes, then try again.</p>
          : error && <p role="alert" className="mt-2 text-left text-xs font-medium text-danger">That password isn&apos;t right. Try again.</p>}
        <button className="mt-4 min-h-[44px] w-full rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white">Open link</button>
      </form>
    </main>
  );
}
