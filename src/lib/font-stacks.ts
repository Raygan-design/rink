import type { FontKey } from "@/lib/types";

// Plain data so it can be used in client components.
// The actual font files are loaded in src/lib/fonts.ts (server only).
export const FONTS: Record<FontKey, { label: string; stack: string }> = {
  "space-grotesk": { label: "Space Grotesk", stack: "var(--font-space-grotesk), sans-serif" },
  inter: { label: "Inter", stack: "var(--font-inter), sans-serif" },
  "dm-sans": { label: "DM Sans", stack: "var(--font-dm-sans), sans-serif" },
  poppins: { label: "Poppins", stack: "var(--font-poppins), sans-serif" },
  playfair: { label: "Playfair Display", stack: "var(--font-playfair), serif" },
  fraunces: { label: "Fraunces", stack: "var(--font-fraunces), serif" },
};
