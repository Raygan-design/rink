/** The Rink mark: a dot orbiting a core, on the orange tile. */
export function LogoMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} role="img" aria-label="Rink">
      <rect width="100" height="100" rx="28" fill="#FF5A36" />
      <circle cx="50" cy="50" r="25" fill="none" stroke="#fff" strokeWidth="6" />
      <circle cx="50" cy="50" r="10" fill="#fff" />
      <circle cx="70" cy="30" r="7.5" fill="#fff" stroke="#FF5A36" strokeWidth="4" />
    </svg>
  );
}
