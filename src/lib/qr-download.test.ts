import { describe, expect, it } from "vitest";
import { qrData, qrFileName } from "@/lib/qr-download";

describe("qr download", () => {
  it("names the files plainly", () => {
    expect(qrFileName("Zuri Bloom!", "png")).toBe("zuri-bloom-qr-1024.png");
    expect(qrFileName("", "svg")).toBe("qr-qr.svg");
  });
  it("makes an SVG that scans at any size", async () => {
    const d = await qrData("https://rinkbio.com/zuri?s=qr", "svg");
    const svg = decodeURIComponent(d.split(",")[1]);
    expect(svg).toContain("<svg");
    expect(svg).toContain("viewBox");
  });
  it("makes a PNG data address", async () => {
    expect((await qrData("https://rinkbio.com/zuri?s=qr", "png")).startsWith("data:image/png;base64,")).toBe(true);
  });
});
