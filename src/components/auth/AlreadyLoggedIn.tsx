import { LinkButton, Button } from "@/components/ui";
import { maskEmail } from "@/lib/mask";

/**
 * Shown when someone who is already logged in taps "Claim your link" on the landing page.
 * Without it they were dropped into their old account with no word, and the name they typed was lost.
 * The email is partly hidden: this screen is reached from a public page.
 */
export function AlreadyLoggedIn({ email, host, name }: { email: string; host: string; name?: string }) {
  return (
    <div>
      <h1 className="font-display text-[30px] font-bold leading-[1.15] sm:text-4xl">You’re already logged in</h1>
      <p className="mt-3 text-[15px] text-muted">
        You’re logged in as {maskEmail(email)}. {name ? <>To use <b className="font-semibold text-ink">{host}/{name}</b>, you need to log out and create a new account.</> : "To create a new account, log out first."}
      </p>
      <div className="mt-3 flex flex-col gap-3">
        <LinkButton href="/dashboard" kind="accent" className="min-h-12 w-full">Go to my dashboard</LinkButton>
        {/* only this browser: the old account stays logged in on other devices */}
        <form action="/auth/signout" method="post">
          <input type="hidden" name="scope" value="local" />
          {name && <input type="hidden" name="claim" value={name} />}
          <Button kind="ghost" className="min-h-12 w-full">Log out and create a new account</Button>
        </form>
        <p className="text-[13px] text-muted">{name ? "This only logs you out of this browser. The name you picked is kept." : "This only logs you out of this browser."}</p>
      </div>
    </div>
  );
}
