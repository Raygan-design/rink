import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { BRAND } from "@/lib/brand";
import { clip, creatorDescription, creatorJsonLd, creatorMetadata, isIndexable, siteJsonLd, SITEMAP_PATHS, socialLinks } from "@/lib/seo";
import type { PageRow } from "@/lib/types";

const page = (over: Partial<PageRow> = {}): PageRow => ({
  id: "p1", owner: "o1", username: "ayorivers", display_name: "Ayo Rivers", bio: "Afrobeats producer", avatar_url: null,
  layout: "list", use_case: null, theme: {} as PageRow["theme"], published: true, created_at: "2026-01-01T00:00:00Z", ...over,
});

afterEach(() => vi.unstubAllEnvs());

describe("who may be listed in Google", () => {
  it("a published page is listed unless its owner turned it off", () => {
    expect(isIndexable(page())).toBe(true);
    expect(isIndexable(page({ searchable: true }))).toBe(true);
    expect(isIndexable(page({ searchable: false }))).toBe(false);
    expect(isIndexable(page({ published: false }))).toBe(false);
  });
  it("before migration 0022 (no column) every published page counts as on", () => {
    expect(isIndexable(page({ searchable: undefined }))).toBe(true);
  });
});

describe("creator page tags", () => {
  it("title, canonical address and index rules for a listed page", () => {
    const m = creatorMetadata(page());
    expect(m.title).toBe("Ayo Rivers (@ayorivers)");
    expect(m.alternates?.canonical).toBe(`${BRAND.siteUrl}/ayorivers`);
    expect(m.robots).toEqual({ index: true, follow: true });
  });
  it("a hidden page says noindex", () => {
    expect(creatorMetadata(page({ searchable: false })).robots).toEqual({ index: false, follow: false });
  });
  it("uses the username when there is no display name, and a plain sentence when there is no bio", () => {
    const p = page({ display_name: "", bio: "" });
    expect(creatorMetadata(p).title).toBe("ayorivers (@ayorivers)");
    expect(creatorDescription(p)).toContain("rinkbio.com/ayorivers");
  });
  it("keeps a long bio to one search-result line without cutting a word", () => {
    const d = creatorDescription(page({ bio: "word ".repeat(80) }));
    expect(d.length).toBeLessThanOrEqual(160);
    expect(d.endsWith("…")).toBe(true);
    expect(clip("short")).toBe("short");
  });
});

describe("structured data", () => {
  it("a creator page lists only real web links as their places", () => {
    expect(socialLinks([{ platform: "instagram", url: "https://instagram.com/a" }, { platform: "x", url: "javascript:alert(1)" }, { platform: "instagram", url: "https://instagram.com/a" }]))
      .toEqual(["https://instagram.com/a"]);
    const ld = creatorJsonLd(page({ socials: [{ platform: "instagram", url: "https://instagram.com/a" }] }));
    expect(ld.mainEntity.sameAs).toEqual(["https://instagram.com/a"]);
    expect(ld.mainEntity.url).toBe(`${BRAND.siteUrl}/ayorivers`);
  });
  it("the landing page tells Google who Rink is and repeats the questions it shows", () => {
    const ld = siteJsonLd([["Q?", "A."]]);
    expect(ld.map((x) => x["@type"])).toEqual(["Organization", "WebSite", "SoftwareApplication", "FAQPage"]);
    expect(JSON.stringify(ld[3])).toContain("\"name\":\"Q?\"");
  });
});

describe("robots.txt and sitemap", () => {
  it("the real site lists itself and skips private areas", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    const r = robots();
    const rule = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    expect(rule.allow).toBe("/");
    for (const p of ["/dashboard", "/demo", "/l/", "/i/", "/f/", "/login", "/signup"]) expect(rule.disallow).toContain(p);
    expect(r.sitemap).toBe(`${BRAND.siteUrl}/sitemap.xml`);
  });
  it("staging and previews tell every crawler to stay out and publish no sitemap", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    const r = robots();
    expect(Array.isArray(r.rules) ? r.rules[0].disallow : r.rules.disallow).toBe("/");
    expect(r.sitemap).toBeUndefined();
    expect(await sitemap()).toEqual([]);
  });
  it("the sitemap always has the marketing pages", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    const urls = (await sitemap()).map((s) => s.url);
    for (const p of SITEMAP_PATHS) expect(urls).toContain(p === "/" ? BRAND.siteUrl : `${BRAND.siteUrl}${p}`);
  });
});
