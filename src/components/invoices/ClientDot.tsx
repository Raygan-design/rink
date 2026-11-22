import { cx } from "@/lib/utils";

/**
 * The round letter for a client (Figma F2, F8, F11). Each client keeps the same
 * colour everywhere, picked from their name.
 */
const COLORS = ["#C2410C", "#8B5CF6", "#1F9D6B", "#2563EB", "#D92D20", "#DB2777", "#FF5A36", "#0891B2", "#0F766E"];

export function clientColor(name: string) {
  let x = 6;
  for (const c of (name || "?").toLowerCase()) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  return COLORS[x % COLORS.length];
}

export function ClientDot({ name, size = 34, className }: { name: string; size?: number; className?: string }) {
  return (
    <span aria-hidden className={cx("grid shrink-0 place-items-center rounded-full font-display font-bold text-white", className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.41), background: name ? clientColor(name) : "#D5D7DA" }}>
      {(name || "?").slice(0, 1).toUpperCase()}
    </span>
  );
}
