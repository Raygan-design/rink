import { FlatCompat } from "@eslint/eslintrc";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

export default [
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  // plain <a href="/"> to the home page is fine here (it should do a full load); unused code is a warning, not a stop
  { rules: { "@next/next/no-html-link-for-pages": "off" } },
  {
    rules: {
      // the public page and invoice link to the marketing home with a normal link on purpose (a full page load, out of the creator's page)
      "@next/next/no-html-link-for-pages": "off",
      // creators' own pictures come from anywhere, so plain <img> is used on purpose
      "@next/next/no-img-element": "off",
    },
  },
];
