/**
 * Start-up check for settings the live site cannot safely run without. Logs a loud warning on the server (never the values)
 * once per server start when one is missing in production. Called from app/layout.tsx.
 */
const REQUIRED = [
  ["AUTH_SECRET", "signs login-related cookies and backup codes"],
  ["TRACKING_SALT", "scrambles visitor data in click counts"],
  ["CRON_SECRET", "protects the scheduled jobs (/api/cron/*)"],
  ["SAFE_BROWSING_API_KEY", "checks short-link destinations for harmful sites"],
  ["RECAPTCHA_SECRET_KEY", "checks the free link shortener for bots"],
] as const;

let done = false;

export function checkEnv() {
  if (done || process.env.NODE_ENV !== "production") return;
  // during "next build" Vercel's real settings may not be present; only warn when actually serving
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  done = true;
  const missing = REQUIRED.filter(([k]) => !process.env[k]);
  if (!missing.length) return;
  console.error(
    "\n!!! RINK CONFIG WARNING !!! These settings are missing in production:\n" +
      missing.map(([k, why]) => `  - ${k}: ${why}`).join("\n") +
      "\nSet them in Vercel (Project Settings, Environment Variables). See .env.example.\n",
  );
}
