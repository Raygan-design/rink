# Email templates

Supabase sends Rink's account emails (through Resend). Their wording lives in
the Supabase dashboard, not in this code, so copy these in by hand:

Supabase → Authentication → Emails → Templates

| Template in Supabase   | File                  | Subject to use                |
|------------------------|-----------------------|-------------------------------|
| Change Email Address   | `change-email.html`   | Confirm your new Rink email   |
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

With "Secure email change" on (Authentication → Providers → Email), Supabase
sends the change link to both the old and the new address, and both must be
opened. Settings explains that when only one has been opened. Changing email
now asks for the password first, so you can turn "Secure email change" off and
only the new address needs its link opened (simpler for people).
