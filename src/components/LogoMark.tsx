/**
 * The Rink mark, "Blocks r": two orange blocks make the stem, a quarter
 * circle makes the shoulder. Built on a 70-unit grid (32-unit blocks, 6-unit
 * gaps, 10-unit corners). See the Brand page in Figma for the full rules.
 *
 * The shoulder follows the text colour (currentColor), so it is ink on light
 * backgrounds and white on dark ones. `tile` puts it on the orange app tile
 * with white blocks, for icons.
 */
export const MARK_PATHS = {
  top: { x: 16, y: 16, w: 32, h: 32, r: 10 },
  bottom: { x: 16, y: 54, w: 32, h: 32, r: 10 },
  shoulder: "M64 48a10 10 0 0 1-10-10V16a32 32 0 0 1 32 32z",
} as const;

export function LogoMark({ size = 28, className = "", tile = false }: { size?: number; className?: string; tile?: boolean }) {
  const { top, bottom, shoulder } = MARK_PATHS;
  const blocks = tile ? "#FFFFFF" : "#FF5A36";
  const shoulderFill = tile ? "#14130F" : "currentColor";
  return (
    <svg width={size} height={size} viewBox={tile ? "0 0 100 100" : "16 16 70 70"} className={className} role="img" aria-label="Rink">
      {tile && <rect width="100" height="100" rx="24" fill="#FF5A36" />}
      <g transform={tile ? "translate(20 20) scale(0.857) translate(-16 -16)" : undefined}>
        <rect x={top.x} y={top.y} width={top.w} height={top.h} rx={top.r} fill={blocks} />
        <rect x={bottom.x} y={bottom.y} width={bottom.w} height={bottom.h} rx={bottom.r} fill={blocks} />
        <path d={shoulder} fill={shoulderFill} />
      </g>
    </svg>
  );
}
