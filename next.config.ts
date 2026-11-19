import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  // photos are cropped and made smaller in the browser first; this is room to spare
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  images: { remotePatterns: [{ protocol: "https", hostname: "**.supabase.co" }] },
};

export default config;
