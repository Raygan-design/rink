/** Placeholder Rink mark: a lowercase r on the orange tile. To be redesigned. */
export function LogoMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} role="img" aria-label="Rink">
      <rect width="100" height="100" rx="28" fill="#FF5A36" />
      <path d="M39 70V33" stroke="#fff" strokeWidth="11" strokeLinecap="round" fill="none" />
      <path d="M39 52C39 41 46 35 60 36" stroke="#fff" strokeWidth="11" strokeLinecap="round" fill="none" />
    </svg>
  );
}
