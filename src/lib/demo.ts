import type { BlockRow, Layout, PageRow } from "@/lib/types";
import { DEFAULT_THEME } from "@/lib/types";

/** Sample content so the product can be previewed without a database. */
export function demoPage(layout: Layout): PageRow {
  return {
    id: "demo", owner: "demo", username: "zuribloom", display_name: "Zuri Bloom",
    bio: "Afrosoul singer in Lagos. New single out Friday.", avatar_url: null,
    layout, use_case: "musician", theme: DEFAULT_THEME, published: true,
    socials: [
      { platform: "instagram", url: "https://instagram.com/zuribloom" },
      { platform: "tiktok", url: "https://tiktok.com/@zuribloom" },
      { platform: "youtube", url: "https://youtube.com/@zuribloom" },
    ], created_at: new Date().toISOString(),
  };
}

let n = 0;
const block = (kind: BlockRow["kind"], size: BlockRow["size"], data: Record<string, string>): BlockRow => ({
  id: `demo-${++n}`, page_id: "demo", kind, size, position: n, data, link_id: null, visible: true,
  starts_at: null, ends_at: null,
  // a link card keeps its address on its short link, as in the real editor
  link: kind === "link" ? { slug: `demo${n}`, destination: data.url ?? "", title: data.title ?? null } : null,
});

export function demoBlocks(): BlockRow[] {
  n = 0;
  const inThree = new Date(Date.now() + 2 * 86_400_000 + 14 * 3_600_000).toISOString();
  return [
    block("countdown", "w", { title: "Midnight in Lagos", label: "New single", at: inThree }),
    block("now", "s", { text: "Listening to City Boys, Burna Boy" }),
    block("music", "s", { title: "Listen on Spotify", subtitle: "4.2k monthly listeners", url: "https://open.spotify.com" }),
    block("photo", "t", { title: "Studio, Surulere" }),
    block("whatsapp", "s", { title: "Book me on WhatsApp", phone: "2348000000000" }),
    block("tip", "s", { title: "Send a tip", url: "https://example.com/tip" }),
    block("note", "w", { text: "“Music is how I say what I can't text.”" }),
    block("link", "w", { title: "Watch on YouTube", url: "https://youtube.com" }),
    block("link", "w", { title: "Shop my presets", url: "https://example.com/shop" }),
  ];
}

/** The phone beside sign up and log in (Figma E0): a short page with a Smart greeting. */
export function authSample(): { page: PageRow; blocks: BlockRow[]; greeting: string } {
  n = 0;
  const page = demoPage("list");
  page.socials = [...(page.socials ?? []), { platform: "spotify", url: "https://open.spotify.com" }];
  const inThree = new Date(Date.now() + 2 * 86_400_000 + 13 * 3_600_000).toISOString();
  return {
    page,
    greeting: "Hey TikTok fam, the new single is out",
    blocks: [
      block("countdown", "w", { title: "Midnight in Lagos", label: "New single", at: inThree }),
      block("music", "s", { title: "Listen on Spotify", url: "https://open.spotify.com" }),
      block("video", "s", { title: "Watch the video", url: "https://youtube.com" }),
      block("whatsapp", "w", { title: "Book me for shows", phone: "2348000000000" }),
    ],
  };
}
