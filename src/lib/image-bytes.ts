/** What kind of picture a file REALLY is, read from its first bytes. The browser's own "type" can be set to anything. */
export type ImageKind = "image/png" | "image/jpeg" | "image/webp" | "image/gif";

export async function sniffImage(file: Blob): Promise<ImageKind | null> {
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const at = (i: number, s: string) => [...s].every((c, k) => b[i + k] === c.charCodeAt(0));
  if (b[0] === 0x89 && at(1, "PNG")) return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (at(0, "RIFF") && at(8, "WEBP")) return "image/webp";
  if (at(0, "GIF8")) return "image/gif";
  return null;
}

export const EXT_OF: Record<ImageKind, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };
