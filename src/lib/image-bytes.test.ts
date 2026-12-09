import { describe, expect, it } from "vitest";
import { sniffImage } from "./image-bytes";

const blob = (bytes: number[]) => new Blob([new Uint8Array(bytes)]);

describe("sniffImage", () => {
  it("knows the four picture types from their first bytes", async () => {
    expect(await sniffImage(blob([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]))).toBe("image/png");
    expect(await sniffImage(blob([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(await sniffImage(blob([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]))).toBe("image/webp");
    expect(await sniffImage(blob([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]))).toBe("image/gif");
  });
  it("refuses anything else, whatever the browser called it", async () => {
    expect(await sniffImage(new Blob(["<html><script>alert(1)</script>"], { type: "image/png" }))).toBeNull();
    expect(await sniffImage(blob([]))).toBeNull();
  });
});
