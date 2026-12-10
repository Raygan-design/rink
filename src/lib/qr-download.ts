import QRCode from "qrcode";

/**
 * QR codes to print. The picture on screen is small; the downloads are made on demand:
 * a big PNG (1024 px, so it stays sharp on a poster) and an SVG (any size, for printers and designers).
 * Four squares of empty edge around the code ("quiet zone") so phones read it even on a busy poster.
 */
const COLORS = { dark: "#181D27", light: "#FFFFFF" };

export type QrKind = "png" | "svg";

export const qrFileName = (name: string, kind: QrKind) =>
  `${(name || "qr").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "qr"}-qr${kind === "png" ? "-1024" : ""}.${kind}`;

export async function qrData(url: string, kind: QrKind): Promise<string> {
  if (kind === "png") return QRCode.toDataURL(url, { margin: 4, width: 1024, color: COLORS });
  const svg = await QRCode.toString(url, { type: "svg", margin: 4, color: COLORS });
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export async function downloadQr(url: string, name: string, kind: QrKind): Promise<void> {
  const a = document.createElement("a");
  a.href = await qrData(url, kind);
  a.download = qrFileName(name, kind);
  document.body.appendChild(a);
  a.click();
  a.remove();
}
