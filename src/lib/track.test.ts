import { describe, expect, it } from "vitest";
import { countsAsVisit, isRobot, requestMeta, sourceFromReferrer } from "@/lib/track";

const PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
const IG = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 320.0.0.12.108";
const headers = (o: Record<string, string>) => ({ get: (k: string) => o[k.toLowerCase()] ?? null });

describe("robots are not visitors", () => {
  it.each([
    "WhatsApp/2.23.20.0 A", "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)", "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "TelegramBot (like TwitterBot)", "Twitterbot/1.0",
    "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)", "curl/8.4.0 (x86_64-pc-linux-gnu)", "python-requests/2.31.0",
    "Mozilla/5.0 (compatible; UptimeRobot/2.0; http://www.uptimerobot.com/)", "Mozilla/5.0 HeadlessChrome/120.0.0.0 Safari/537.36",
    "Discordbot/2.0; +https://discordapp.com", "LinkedInBot/1.0 (compatible; Mozilla/5.0)", "", "x",
  ])("%s", (ua) => expect(isRobot(ua)).toBe(true));
  it("real phones and in-app browsers do count", () => {
    expect(isRobot(PHONE)).toBe(false);
    expect(isRobot(IG)).toBe(false);
    expect(isRobot("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36")).toBe(false);
  });
});

describe("what counts as a visit", () => {
  it("a normal open counts", () => expect(countsAsVisit(headers({ "user-agent": PHONE }))).toBe(true));
  it("a HEAD request does not", () => expect(countsAsVisit(headers({ "user-agent": PHONE }), "HEAD")).toBe(false));
  it("a prefetch does not", () => {
    expect(countsAsVisit(headers({ "user-agent": PHONE, purpose: "prefetch" }))).toBe(false);
    expect(countsAsVisit(headers({ "user-agent": PHONE, "sec-purpose": "prefetch;prerender" }))).toBe(false);
    expect(countsAsVisit(headers({ "user-agent": PHONE, "next-router-prefetch": "1" }))).toBe(false);
  });
  it("a robot does not", () => expect(countsAsVisit(headers({ "user-agent": "Slackbot 1.0" }))).toBe(false));
});

describe("the anonymous visitor id", () => {
  const meta = (ip: string, ua = PHONE) => requestMeta(headers({ "x-forwarded-for": ip, "user-agent": ua }), null);
  it("is the same for the same person today and different for another", () => {
    expect(meta("41.0.0.1").visitor_hash).toBe(meta("41.0.0.1").visitor_hash);
    expect(meta("41.0.0.1").visitor_hash).not.toBe(meta("41.0.0.2").visitor_hash);
    expect(meta("41.0.0.1").visitor_hash).not.toBe(meta("41.0.0.1", IG).visitor_hash);
  });
  it("never contains the address", () => expect(meta("41.0.0.1").visitor_hash).not.toContain("41"));
  it("only accepts qr as a source marker", () => {
    expect(requestMeta(headers({ "user-agent": PHONE }), null, "qr").via).toBe("qr");
    expect(requestMeta(headers({ "user-agent": PHONE }), null, "<script>").via).toBe("link");
    expect(requestMeta(headers({ "user-agent": PHONE }), null, null).via).toBe("link");
  });
  it("odd tags are dropped", () => expect(requestMeta(headers({ "user-agent": PHONE }), "Bad Tag!").bio_tag).toBe(null));
});

describe("where a visit came from", () => {
  it("names the big apps and ignores our own addresses", () => {
    expect(sourceFromReferrer("https://l.instagram.com/?u=x")).toBe("Instagram");
    expect(sourceFromReferrer("https://t.co/abc")).toBe("X");
    expect(sourceFromReferrer("https://rinkbio.com/zuri")).toBe(null);
    expect(sourceFromReferrer("https://www.example.com/page")).toBe("example.com");
    expect(sourceFromReferrer("not a url")).toBe(null);
  });
});
