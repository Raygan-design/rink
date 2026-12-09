import { ImageResponse } from "next/og";

/** App icon (512px) for "Add to home screen" on Android: the Rink mark on its orange square, with room around it so round and square crops both look right. */
export function GET() {
  const mark = Math.round(512 * 0.56);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#FF5A36" }}>
        <svg width={mark} height={mark} viewBox="16 16 70 70">
          <rect x="16" y="16" width="32" height="32" rx="10" fill="#FFFFFF" />
          <rect x="16" y="54" width="32" height="32" rx="10" fill="#FFFFFF" />
          <path d="M64 48a10 10 0 0 1-10-10V16a32 32 0 0 1 32 32z" fill="#14130F" />
        </svg>
      </div>
    ),
    { width: 512, height: 512, headers: { "cache-control": "public, max-age=31536000, immutable" } },
  );
}
