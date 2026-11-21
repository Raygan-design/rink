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

The links go to `/auth/confirm` with a one-time token, which works in any
browser or app. (Supabase's default links only worked in the same browser that
asked, so opening them from Gmail on a phone failed.)

Also check: Authentication → URL Configuration → Redirect URLs includes
`https://rinkbio.com/auth/confirm` and `https://rinkbio.com/auth/callback`.

With "Secure email change" on (Authentication → Providers → Email), Supabase
sends the change link to both the old and the new address, and both must be
opened. Settings explains that when only one has been opened.
