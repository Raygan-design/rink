import { cx } from "@/lib/utils";

/**
 * The drawings for first-time and empty screens (Figma "Illustration / ..."; files in /public/illustrations).
 * Resize them proportionally: pass a width or height class, never both.
 */
const SIZE = {
  invoice: [240, 176], form: [240, 176], links: [240, 176], "live-clicks": [160, 120], clients: [160, 120], insights: [160, 120],
} as const;

export function Illustration({ name, className }: { name: keyof typeof SIZE; className?: string }) {
  const [w, h] = SIZE[name];
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/illustrations/${name}.svg`} alt="" aria-hidden width={w} height={h} className={cx("block h-auto max-w-full select-none", className)} draggable={false} />;
}
