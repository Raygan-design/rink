# Message to people whose Smart rules will be paused

Paste this into an email or an announcement. Send it BEFORE the paid-plan switch is turned on (see HANDOFF.md, "The two switches").
Who gets it: accounts on Free or Starter that have at least one Smart rule. (Find them in Supabase: `select owner from pages where jsonb_array_length(smart_rules) > 0;` then keep the ones whose plan is not Pro.)

---

**Subject:** Your Smart rules on Rink: what changes on 19 December

Hi {first name},

From 19 December, Smart rules are part of the Pro plan.

What this means for you:

- **Nothing is deleted.** Your Smart rules stay saved exactly as you made them.
- **They will be paused.** While you are on Free or Starter, they stop changing what visitors see on your page.
- **They come back when you move to Pro.** Switch to Pro and your rules start working again, with nothing to set up.
- You will see a short note about this on your Home screen and in the Smart tab, with an Upgrade button.

If you have any questions, just reply to this email.

Thank you for using Rink.
{your name}
