"use client";

/**
 * The last safety net: if the page frame itself breaks (the layout, not just one screen), this plain page shows
 * instead of the browser's blank error. It brings its own <html> and no app styles, so it cannot break again.
 */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", fontFamily: "system-ui, sans-serif", color: "#181D27", padding: 24, textAlign: "center" }}>
        <div style={{ maxWidth: 440 }}>
          <h1 style={{ fontSize: 28, margin: "0 0 12px" }}>Something went wrong on our side</h1>
          <p style={{ color: "#535862", fontSize: 16, lineHeight: 1.5, margin: "0 0 20px" }}>Your page and your changes are safe. Try again in a moment.</p>
          <button type="button" onClick={reset} style={{ background: "#FF5A36", color: "#fff", border: 0, borderRadius: 12, padding: "13px 22px", fontSize: 16, fontWeight: 600, cursor: "pointer" }}>Try again</button>
        </div>
      </body>
    </html>
  );
}
