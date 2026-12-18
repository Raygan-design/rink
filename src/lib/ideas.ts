import type { Idea } from "@/lib/insights";

/**
 * "Ideas for you": a few things worth doing, worked out from the numbers. Each one only appears when there is enough
 * behind it (so a handful of visits never produces advice), and at most three show, in this order of importance.
 */
export interface IdeaFacts {
  base: string;
  views: number;
  taps: number;
  /** % of people who tapped a card */
  rate: number | null;
  /** % of visits that came "Direct" (no source known) */
  directPct: number;
  /** the biggest named source and its share, when there is one */
  topSource: { label: string; pct: number } | null;
  bestHour: string | null;
  qr: number;
  /** cards nobody tapped in this period (only when the page has few enough cards to be sure) */
  coldCards: string[];
  hasSmartRules: boolean;
  /** Smart rules are not on every plan: only point at them when this plan has them */
  canSmart: boolean;
}

export const IDEAS_MIN_VIEWS = 30;

/**
 * The small tip under the sources ring: only when one named source brings 30% or more of enough visits.
 * A plan with Smart rules and no rule yet gets "Make a rule"; a plan without them gets a tip it can use
 * (put your best card first), never one that points at a feature it does not have.
 */
export function ruleTipFor(f: IdeaFacts): { label: string; href: string; kind: "rule" | "card" } | null {
  if (f.views < IDEAS_MIN_VIEWS || !f.topSource || f.topSource.pct < 30) return null;
  if (!f.canSmart) return { label: f.topSource.label, href: `${f.base}/editor`, kind: "card" };
  if (f.hasSmartRules) return null;
  return { label: f.topSource.label, href: `${f.base}/editor?mode=smart`, kind: "rule" };
}

export function ideasFor(f: IdeaFacts): Idea[] {
  const out: Idea[] = [];
  if (f.views < IDEAS_MIN_VIEWS) return out;
  if (f.directPct >= 50) {
    out.push({
      id: "direct", title: `${f.directPct}% of your visits are "Direct or unknown"`,
      body: "We can't tell where they came from. Put your tagged link in each bio (rinkbio.com/you/ig for Instagram, /tt for TikTok), so each place is counted on its own and you see which one works. For a short link, add ?ref=instagram to the end.",
    });
  }
  if (ruleTipFor(f)?.kind === "rule" && f.topSource) {
    out.push({
      id: "source", title: `${f.topSource.label} sends the most people (${f.topSource.pct}%)`,
      body: `Greet them with a Smart rule, like a hello for ${f.topSource.label} visitors, and pin the card they would want first.`,
      cta: { label: "Make a rule", href: `${f.base}/editor?mode=smart` },
    });
  }
  if (f.coldCards.length > 0 && f.taps >= 10) {
    const names = f.coldCards.slice(0, 2).map((n) => `“${n}”`).join(" and ");
    out.push({
      id: "cold", title: f.coldCards.length === 1 ? "A card nobody tapped" : `${f.coldCards.length} cards nobody tapped`,
      body: `${names} had no taps in this period. Try moving ${f.coldCards.length === 1 ? "it" : "them"} higher or changing the words.`,
      cta: { label: "Edit page", href: `${f.base}/editor` },
    });
  }
  if (f.views >= 100 && f.rate !== null && f.rate < 10) {
    out.push({
      id: "rate", title: `Only ${f.rate}% of visitors tap a card`,
      body: "Put your best card first and keep the page short. People decide in a few seconds.",
      cta: { label: "Edit page", href: `${f.base}/editor` },
    });
  }
  if (f.bestHour) {
    out.push({ id: "hour", title: `Most people visit around ${f.bestHour}`, body: "Share your link a little before then, in your story or a post, so it is fresh when they look." });
  }
  if (f.qr > 0) {
    out.push({ id: "qr", title: `${f.qr} ${f.qr === 1 ? "person" : "people"} scanned your QR code`, body: "It is working. Put it where people wait: on a menu, a flyer, a poster or a shop window." });
  } else if (f.views >= 50) {
    out.push({ id: "qr0", title: "No one has scanned your QR code yet", body: "Download it from Share and print it on a flyer, a menu or a poster. Scans are counted on their own." });
  }
  return out.slice(0, 3);
}
