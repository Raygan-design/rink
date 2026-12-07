# QA plan · Sign-up and onboarding

First thing every new person sees. Audience: creators and small businesses in Africa, cheap Android phones, patchy networks, not high-end tech users.

**Where:** `/` (landing "Claim your link"), `/signup`, `/login`, `/forgot-password`, `/reset-password`, `/demo/check-email`, `/demo/onboarding`, `/demo/list`. No Supabase keys locally, so real sign-up cannot run; judge server rules from source: `src/app/(auth)/*`, `src/app/onboarding/*`, `src/components/onboarding/*`, `src/lib/brand.ts` (reserved names), `src/lib/mask.ts`, `supabase/migrations/0032*`. Do NOT create accounts on staging or live.

**Areas:** A claim-a-name box (taken, reserved, too short/long, capitals, spaces, emoji, dashes; message wording). B email sign-up (weak password, wrong email, show/hide password, errors in plain words). C "Check your email" screen and code boxes (paste a code, wrong/expired code, too many tries, resend, masked email, Open Gmail button). D Google sign-up (name carried through, cancel). E log in / forgot / reset password. F onboarding steps 1-3 (prefilled name, bio, profile photo, first links, icons, "See my page so far", Continue bar, back button, refresh mid-way, skipping) and "You're live". G phones: 320/375/768, large text, keyboard covering inputs, slow network. H access: keyboard only, focus order, screen reader names, 44px targets, contrast. I wording: plain, no jargon; privacy (emails and phones masked before login). J country / currency / terms and privacy links.

**Severity:** S1 cannot sign up or data lost · S2 confusing/wrong for most · S3 some people · S4 polish. Report whether seen live or only in code.
