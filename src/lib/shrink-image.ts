/**
 * Shrinks a big picture in the browser so a phone photo (often 3 to 8 MB) fits the upload limit.
 * Only JPG, PNG and WebP pictures over `maxBytes` are touched; anything else comes back as it was.
 * The picture is drawn smaller (longest side 2000 px, then smaller if needed) and saved as a JPG at falling quality.
 * If anything goes wrong the original file is returned, and the normal "too big" message applies.
 */
export async function shrinkImage(file: File, maxBytes: number): Promise<File> {
  if (file.size <= maxBytes || !/^image\/(jpe?g|pjpeg|png|webp)$/i.test(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    for (const longest of [2000, 1600, 1200, 900]) {
      const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.fillStyle = "#fff"; // a see-through PNG would turn black as a JPG
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const q of [0.85, 0.7, 0.55]) {
        const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, "image/jpeg", q));
        if (blob && blob.size <= maxBytes) {
          bitmap.close?.();
          return new File([blob], file.name.replace(/\.[a-z0-9]{1,8}$/i, "") + ".jpg", { type: "image/jpeg", lastModified: Date.now() });
        }
      }
    }
    bitmap.close?.();
  } catch { /* an unreadable picture: let the normal check explain */ }
  return file;
}
