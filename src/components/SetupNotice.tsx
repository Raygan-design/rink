import { Logo } from "@/components/Logo";

export function SetupNotice() {
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-md rounded-3xl border border-line bg-surface p-8">
        <Logo />
        <h1 className="font-display mt-6 text-2xl font-bold">Connect your database</h1>
        <p className="mt-2 text-sm text-muted">
          This page needs Supabase. Copy <code className="rounded bg-subtle px-1.5 py-0.5">.env.example</code> to{" "}
          <code className="rounded bg-subtle px-1.5 py-0.5">.env.local</code>, add your project keys, and run the SQL in{" "}
          <code className="rounded bg-subtle px-1.5 py-0.5">supabase/migrations</code>. The README has the steps.
        </p>
      </div>
    </main>
  );
}
