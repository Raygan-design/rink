# Email templates

All Rink emails share one look (`src/lib/email-layout.ts`). Supabase sends the three account emails below (through Resend). Their wording lives in
the Supabase dashboard, not in this code, so copy these in by hand:

Supabase → Authentication → Emails → Templates

| Template in Supabase   | File                  | Subject to use                |
|------------------------|-----------------------|-------------------------------|
| Change Email Address   | `change-email.html`   | Your Rink code                |
| Confirm signup         | `confirm-signup.html` | Confirm your Rink email       |
| Reset Password         | `reset-password.html` | Set a new Rink password       |

For each one: open it, paste the subject, switch the body to source/HTML,
replace everything with the file's contents, and save.

Since Nov 2026 the app sends these emails so that even Supabase's default
links work in any browser or app: the link brings the login with it, and
`/auth/done` finishes the job. These templates (links to `/auth/confirm` with a
one-time token) also work in any browser, and read better, so paste them anyway.

Also check: Authentication → URL Configuration → Redirect URLs includes
`https://rinkbio.com/**` (or at least `https://rinkbio.com/auth/confirm` and
`https://rinkbio.com/auth/callback**`), and Site URL is `https://rinkbio.com`.

## Changing email: a 6-digit code to the new address

Changing email works like this: the person types the new email and their
password in Settings, Rink emails a 6-digit code to the NEW address, they type
the code in the same window, and the email changes. The old address is not asked
to confirm anything.

Two settings in Supabase make that work. Do both before this ships:

1. **Authentication → Providers → Email → turn OFF "Secure email change".**
   With it on, Supabase also wants a code from the old address, which people who
   changed email because they lost the old one can never give. (Rink asks for the
   password first, so the change is still protected.)
2. **Paste the new `change-email.html`** into the "Change Email Address" template
   (it shows `{{ .Token }}`, the 6 numbers). Until you do, people get the old
   link email instead; Rink still understands that link, but it is the confusing
   flow.

3. **Set "Email OTP Length" to 6** (Authentication → Sign In / Providers → Email).
   Supabase can send longer codes (8 digits on newer projects). Rink's box takes
   6 to 10 numbers, so it works either way, but 6 is easier to type and read out.
   The email template shows whatever length Supabase sends. After changing it,
   ask for a new code: old codes keep their old length.

Optional: Authentication → Providers → Email → "Email OTP expiration" is how long
a code works (default 1 hour). It also sets how long confirmation and password
links last, so don't make it too short. 10 minutes (600) is the shortest to use.

### It is one sitting (for safety)

The "Change your email" window always starts at the first step, and closing it
ends the change. When the code is sent, the browser gets a short-lived signed
cookie (15 minutes); the code is only accepted while that cookie is there, for
that account and that new email (`src/lib/email-change-flow.ts`). So a change
started earlier (an old link from before this update, a closed tab, another day)
is never picked up again: the person taps Change and starts fresh, with their
password. Settings no longer shows a "waiting" note for an old request.


## Confirming sign-up: the code first, the link too

The sign-up confirmation email leads with the 6-number code (`{{ .Token }}`) and
has the "Confirm my email" button below it. Rink's "Check your email" screen is
six boxes for the code (the sixth number sends it by itself), with a quieter
line: "Or open the link in the email". The code works on any device that has the
sign-up screen open; the button works from the phone or browser where the email
is opened. Both do the same thing: confirm, then go on to setting up the page,
with the picked link name kept on the account.

To switch it on: paste the new `confirm-signup.html` into Supabase →
Authentication → Emails → Templates → **Confirm signup**. Until you do, the email
has only the button, and the boxes on the screen have nothing to type in.
Keep **Email OTP Length at 6** (see above): the screen draws 6 boxes and sends the
code when the 6th number is typed. A pasted code of 7 to 10 numbers still works
(more boxes appear and Confirm sends it), but typing one by hand would be sent
too early. Codes last as long as "Email OTP expiration" (default 1 hour).
