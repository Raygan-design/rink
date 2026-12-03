import type { Metadata } from "next";
import { hiddenMetadata } from "@/lib/seo";

// sign-in, sign-up, set-up and example screens are for people, not search results
export const metadata: Metadata = hiddenMetadata;

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
