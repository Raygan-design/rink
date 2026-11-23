import { LinksScreen } from "@/components/links/LinksScreen";
import { DEMO_BASE } from "@/lib/demo-dash";

/** Local only: Links · Short links with the rows from Figma D2. */
export default async function DemoLinks({ searchParams }: { searchParams: Promise<{ new?: string; empty?: string }> }) {
  const { new: newSlug, empty } = await searchParams;
  const l = (id: string, title: string, slug: string, dest: string, destination: string, clicks: number, spark: number[], onPage: boolean, status: "Active" | "Paused" = "Active") =>
    ({ id, title, dest, short: `https://rinkbio.com/l/${slug}`, slug, clicks, spark, status, locked: false, onPage, destination });
  const links = [
      l("a", "Watch the new video", "zuribloom-video", "youtube.com/watch…", "https://youtube.com/watch?v=9bZkp7q19f0", 128, [7, 11, 13, 9, 17, 20, 26], true),
      l("b", "Listen on Spotify", "zuribloom-spotify", "open.spotify.com/…", "https://open.spotify.com/artist/x", 96, [7, 11, 19, 15, 22, 19, 26], true),
      l("c", "Book me on WhatsApp", "zuribloom-book", "wa.me/23324…", "https://wa.me/233240000000", 41, [5, 10, 5, 16, 10, 21, 26], true),
      l("d", "Flyer · December show", "dec-show", "tickets.example.com/…", "https://tickets.example.com/dec", 63, [2, 3, 10, 16, 21, 18, 26], false),
      l("e", "Old merch drop", "merch", "shop.example.com/…", "https://shop.example.com/merch", 0, [0, 0, 0, 0, 0, 0, 0], false, "Paused"),
  ];
  // ?empty=1 shows "Shorten your first link" (nothing shortened yet)
  // ?new=dec-show shows the "Your short link is ready" card, as right after shortening a link
  const fresh = newSlug ? links.find((x) => x.slug === newSlug) ?? null : null;
  return <LinksScreen demo base={DEMO_BASE} host="rinkbio.com" protection={false} links={empty ? [] : links} fresh={fresh} />;
}
