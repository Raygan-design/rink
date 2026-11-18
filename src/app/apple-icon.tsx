import { ImageResponse } from "next/og";

/** Home-screen icon on iPhone: the Rink mark on the orange tile. */
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#FF5A36" }}>
        <svg width="104" height="104" viewBox="16 16 70 70">
          <rect x="16" y="16" width="32" height="32" rx="10" fill="#FFFFFF" />
          <rect x="16" y="54" width="32" height="32" rx="10" fill="#FFFFFF" />
          <path d="M64 48a10 10 0 0 1-10-10V16a32 32 0 0 1 32 32z" fill="#14130F" />
        </svg>
      </div>
    ),
    size,
  );
}
