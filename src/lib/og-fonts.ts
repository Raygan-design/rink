import { readFile } from "node:fs/promises";
import path from "node:path";

/** Inter, bundled, so share pictures render the same everywhere (without it they fall back to a plain default font). */
export async function ogFonts() {
  const dir = path.join(process.cwd(), "src/assets/fonts");
  const [semi, extra] = await Promise.all([readFile(path.join(dir, "inter-latin-600.woff")), readFile(path.join(dir, "inter-latin-800.woff"))]);
  return [
    { name: "Inter", data: semi, weight: 600 as const, style: "normal" as const },
    { name: "Inter", data: extra, weight: 800 as const, style: "normal" as const },
  ];
}
