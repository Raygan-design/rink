# Rink

Link-in-bio + short links + click tracking for creators in Africa (rinkbio.com). Next.js 15, React 19, Tailwind 4, Supabase, Vercel.

**Read [HANDOFF.md](HANDOFF.md) first.** It has the current state, the to-do list, how the database and plans work, and the owner's working rules.

Quick rules:
- Figma first, then code. Keep them in sync. Superseded designs go to the "Archive · not in code" page.
- Plain language in the UI and in replies.
- Hide part of emails and phone numbers on screens reachable before login or that confirm something was sent (use `maskEmail` / `maskPhone` in `src/lib/mask.ts`). Show them in full only inside the dashboard, to the logged-in owner.
- Personal Vercel only. Never the Greyend team.
- The owner enters every password, code, API key and token. Never write secrets into files.
- Run `npm run typecheck` and `npm run build` before pushing to `main` (which deploys).
- New database changes are new numbered files in `supabase/migrations/`; tell the owner to run them.
