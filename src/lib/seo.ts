import type { Metadata } from "next";
import { BRAND, pageUrl } from "@/lib/brand";
import type { PageRow, Social } from "@/lib/types";

/** What search results and link previews say about Rink itself. Africa is named on purpose: it is who Rink is for. */
export const SITE_TITLE = "Link in bio, short links and invoices for creators in Africa";
export const SITE_DESCRIPTION =
  "Build a link in bio page, make short links with click tracking, and send invoices. Built for creators in Ghana, Nigeria, Kenya, South Africa and across Africa.";

/** Public pages that belong in the sitemap (Pricing is a section of the landing page, so it has no address of its own). */
export const SITEMAP_PATHS = ["/", "/shorten", "/terms", "/privacy"] as const;

/** The share-preview tags of a public page (what a WhatsApp or X preview says). Next replaces the whole openGraph block a page sets, so each page gives its own complete one. */
export function socialTags(title: string, description: string, path: string): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: { type: "website", siteName: BRAND.displayName, locale: "en", title, description, url: path },
    twitter: { card: "summary_large_image", title, description },
  };
}

/** Keep a description short enough for a search result (about 160 characters) without cutting a word in half. */
export function clip(text: string, max = 160): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s.,;:!-]+$/, "")}…`;
}

/** A creator's page may be listed in search only if it is published and its owner has not switched "Show my page in Google" off.
 *  `searchable` is missing until migration 0022 is run, which counts as on. */
export function isIndexable(page: Pick<PageRow, "published" | "searchable">): boolean {
  return page.published && page.searchable !== false;
}

export const creatorName = (page: Pick<PageRow, "display_name" | "username">) => page.display_name?.trim() || page.username;

/** The sentence under the title in a search result: the creator's own one line, or a plain one if they wrote none. */
export function creatorDescription(page: Pick<PageRow, "display_name" | "username" | "bio">): string {
  const bio = page.bio?.trim();
  if (bio) return clip(`${bio} · ${creatorName(page)} on ${BRAND.displayName}`);
  return `${creatorName(page)} on ${BRAND.displayName}: every link in one place at ${BRAND.host}/${page.username}.`;
}

/** Title, description, canonical address and search rules for rinkbio.com/<name>. A tagged address (/<name>/ig) points back to the plain one. */
export function creatorMetadata(page: PageRow): Metadata {
  const name = creatorName(page);
  const url = pageUrl(page.username);
  const index = isIndexable(page);
  const description = creatorDescription(page);
  const title = `${name} (@${page.username})`;
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: index ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: { type: "profile", title: `${title} · ${BRAND.displayName}`, description, url, siteName: BRAND.displayName, username: page.username },
    twitter: { card: "summary_large_image", title: `${title} · ${BRAND.displayName}`, description },
  };
}

/** The same rules for a page that was not found: never listed. */
export const hiddenMetadata: Metadata = { robots: { index: false, follow: false } };

const isWeb = (u: string) => /^https?:\/\//i.test(u);
export const socialLinks = (socials: Social[] | undefined) => [...new Set((socials ?? []).map((s) => s.url).filter(isWeb))];

/** What Google reads to understand a creator page: a profile of one person (or brand) with the places they are on. */
export function creatorJsonLd(page: PageRow) {
  const url = pageUrl(page.username);
  const same = socialLinks(page.socials);
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url,
    mainEntity: {
      "@type": "Person",
      name: creatorName(page),
      alternateName: `@${page.username}`,
      url,
      ...(page.bio?.trim() ? { description: page.bio.trim() } : {}),
      ...(page.avatar_url && isWeb(page.avatar_url) ? { image: page.avatar_url } : {}),
      ...(same.length ? { sameAs: same } : {}),
    },
  };
}

/** What Google reads on the landing page: who Rink is, the site, the product, and the questions it already answers on the page. */
export function siteJsonLd(faq: [string, string][]) {
  const url = BRAND.siteUrl;
  return [
    { "@context": "https://schema.org", "@type": "Organization", name: BRAND.displayName, url, logo: `${url}/icon.svg` },
    { "@context": "https://schema.org", "@type": "WebSite", name: BRAND.displayName, url },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: BRAND.displayName,
      url,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description: SITE_DESCRIPTION,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD", description: "Free to start" },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  ];
}
