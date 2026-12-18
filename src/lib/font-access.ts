import { FONT_ORDER } from "@/lib/font-stacks";
import { FONT_CAPS, fontsMessage, type PlanKey } from "@/lib/plan-limits";

/**
 * Fonts by ORDER (owner decision, 18 Dec 2026): Free can use only the first font in FONT_ORDER, Starter the first 3, Pro all 6.
 * The numbers come from FONT_CAPS (null = every font). The database repeats this in supabase/migrations/0063.
 * Fonts a page already uses stay: only choosing a NEW font outside the plan's set is refused.
 */
export const FONT_ACCESS: Record<PlanKey, number> = {
  free: FONT_CAPS.free ?? FONT_ORDER.length,
  starter: FONT_CAPS.starter ?? FONT_ORDER.length,
  pro: FONT_CAPS.pro ?? FONT_ORDER.length,
};

/** How many fonts (counting from the first) a plan can choose, or null when every font is open (paid plans off). What the editor screen is given. */
export const accessFor = (plan: PlanKey, on: boolean): number | null => (on ? FONT_ACCESS[plan] : null);

/** Is this font inside the first `access` fonts? (null = all) */
export const fontOpen = (font: string, access: number | null): boolean => {
  const i = FONT_ORDER.indexOf(font as (typeof FONT_ORDER)[number]);
  return i >= 0 && (access === null || i < access);
};

/** The fonts a plan can choose. Everything when paid plans are off. */
export function allowedFonts(plan: PlanKey, on: boolean): readonly string[] {
  return on ? FONT_ORDER.slice(0, FONT_ACCESS[plan]) : FONT_ORDER;
}

/** The smallest plan that can choose this font: null for the first font (everyone), "pro" for anything unknown. */
export function fontNeeds(font: string): "starter" | "pro" | null {
  const i = FONT_ORDER.indexOf(font as (typeof FONT_ORDER)[number]);
  if (i < 0) return "pro";
  if (i < FONT_ACCESS.free) return null;
  return i < FONT_ACCESS.starter ? "starter" : "pro";
}

/** Can this plan choose this font? */
export const fontAllowed = (font: string, plan: PlanKey, on: boolean): boolean => allowedFonts(plan, on).includes(font);

/**
 * A change of font from `current` to `next` is refused (a plain message) when it is a NEW font outside the plan's set.
 * Keeping what is already there is always fine ("keeps what they had"), and so is "follow the page" (an empty card font).
 * `alsoFine` lists fonts that never count as new, for example the page's own font on a card.
 */
export function fontRefusal(plan: PlanKey, on: boolean, next: string | null | undefined, current: string | null | undefined, alsoFine: (string | null | undefined)[] = []): string | null {
  if (!on || !next) return null;
  if (next === current || alsoFine.includes(next)) return null;
  return fontAllowed(next, plan, on) ? null : fontsMessage(plan);
}

/**
 * Colours and shape of a theme preset with a font this plan cannot use: the preset's colours apply, the font stays as it was
 * (a font the page already had is always kept).
 */
export function presetFont<T extends { font: string }>(preset: T, currentFont: string, access: number | null): T {
  if (fontOpen(preset.font, access)) return preset;
  return { ...preset, font: currentFont || FONT_ORDER[0] };
}
