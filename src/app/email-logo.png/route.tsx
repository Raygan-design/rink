import { ImageResponse } from "next/og";

/** The Rink tile (the mark on its orange square) as a picture, for emails: mail apps can't show an SVG. */
export function GET() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#FF5A36", borderRadius: 38 }}>
        <svg width="112" height="112" viewBox="16 16 70 70">
          <rect x="16" y="16" width="32" height="32" rx="10" fill="#FFFFFF" />
          <rect x="16" y="54" width="32" height="32" rx="10" fill="#FFFFFF" />
          <path d="M64 48a10 10 0 0 1-10-10V16a32 32 0 0 1 32 32z" fill="#14130F" />
        </svg>
      </div>
    ),
    { width: 160, height: 160, headers: { "cache-control": "public, max-age=31536000, immutable" } },
  );
}
