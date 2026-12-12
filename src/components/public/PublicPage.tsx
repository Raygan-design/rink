import { linkify } from "@/lib/linkify";
import type { CSSProperties, ReactNode } from "react";
import { ArrowUpRight, ChevronRight, ClipboardList, Clock, Globe, Heart, Image as ImageIcon, MapPin, MessageCircle, Music, Play } from "lucide-react";
import { LINK_PLATFORMS } from "@/lib/platforms";
import { BRAND as SITE, pageUrl } from "@/lib/brand";
import { PageTopBar } from "@/components/public/PageTopBar";
import { FONTS } from "@/lib/font-stacks";
import { cardFont, cardShadow, HEADING_SIZE, safeColour } from "@/lib/card-style";
import { isHalfWidth, type BlockRow, type PageRow } from "@/lib/types";
import { cssUrl, hostOf, readableOn } from "@/lib/utils";
import { BRAND, BrandGlyph, BrandTile, brandKeyForUrl, RealBrandIcon } from "@/components/BrandIcon";
import { Countdown, type CountdownStyle } from "@/components/public/Countdown";
import { SeenMarker } from "@/components/public/SeenMarker";
import { EmbedPlayer } from "@/components/public/EmbedPlayer";
import { SmartMessage } from "@/components/public/SmartMessage";
import type { MsgStyle } from "@/lib/smart";
import { embedFor } from "@/lib/embeds";
import { videoThumb } from "@/lib/thumbs";
import { normalisePhone } from "@/lib/blocks";

interface Props {
  page: Pick<PageRow, "display_name" | "bio" | "avatar_url" | "layout" | "theme" | "username" | "socials"> & { id?: string };
  blocks: BlockRow[];
  /** bio link tag, forwarded to short links so clicks can be attributed to it */
  tag?: string;
  /** where this visit came from, handed on to the taps (?r=Instagram, ?s=qr) so a tap is credited to the same source */
  visit?: { source: string | null; via: "link" | "qr"; /** the Smart rule shown to this visitor */ smart?: string | null };
  /** inside the dashboard: nothing is clickable */
  preview?: boolean;
  /** Smart page: a note for this visitor, shown above the links */
  greeting?: string;
  /** how the Smart message looks; unset follows the theme */
  greetingStyle?: MsgStyle;
  /** inside the editor: cards can be tapped to edit them, hidden ones still show */
  edit?: EditMode;
}

export interface EditMode {
  selected: string | null;
  /** a card that was just added, briefly highlighted */
  flash?: string | null;
  onSelect: (id: string) => void;
  onProfile?: () => void;
  /** tapped an icon under the name: open it for editing */
  onIcon?: (index: number) => void;
  /** small toolbar shown on the selected card */
  toolbar?: (b: BlockRow) => ReactNode;
  /** the card being dragged to a new place: its spot shows a dashed outline */
  dragging?: string | null;
  /** the icon under the name being dragged ("platform|url") */
  iconDragging?: string | null;
}

export function isLive(b: BlockRow, now = Date.now()) {
  if (!b.visible) return false;
  if (b.starts_at && new Date(b.starts_at).getTime() > now) return false;
  if (b.ends_at && new Date(b.ends_at).getTime() < now) return false;
  return true;
}

/** Cards that do nothing without an address: an unfinished one stays off the live page instead of showing as a dead card. */
const NEEDS_ADDRESS = new Set<string>(["tip", "video", "music", "whatsapp", "map"]);

/** A social icon's name for screen readers: "Instagram", "Apple Music". */
function socialLabel(key: string) {
  return LINK_PLATFORMS.find((p) => p.key === key)?.label ?? key.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
}

function hrefFor(b: BlockRow, tag?: string, visit?: Props["visit"]): string | null {
  if (b.link) {
    const q = new URLSearchParams();
    if (tag) q.set("t", tag);
    if (visit?.source) q.set("r", visit.source);
    if (visit?.via === "qr") q.set("s", "qr");
    if (visit?.smart) q.set("g", visit.smart);
    const qs = q.toString();
    return `/l/${b.link.slug}${qs ? `?${qs}` : ""}`;
  }
  if (b.kind === "whatsapp" && b.data.phone) {
    const text = b.data.message ? `?text=${encodeURIComponent(b.data.message)}` : "";
    return `https://wa.me/${normalisePhone(b.data.phone, b.data.cc || "233") || b.data.phone.replace(/\D/g, "")}${text}`;
  }
  // a Form card opens that form's own page, in the same tab
  if (b.kind === "form") return b.form ? `/f/${b.form.slug}` : null;
  if (b.kind === "map" && b.data.address) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.data.address)}`;
  }
  // never put anything but a web address in a link (an old or hand-edited card could hold javascript:)
  return b.data.url && /^https?:\/\//i.test(b.data.url.trim()) ? b.data.url.trim() : null;
}

function remaining(iso?: string) {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - Date.now();
  if (Number.isNaN(ms)) return null;
  if (ms <= 0) return "Live now";
  const d = Math.floor(ms / 86_400_000), h = Math.floor((ms % 86_400_000) / 3_600_000), m = Math.floor((ms % 3_600_000) / 60_000);
  return `${String(d).padStart(2, "0")}d  ${String(h).padStart(2, "0")}h  ${String(m).padStart(2, "0")}m`;
}

export function Tile({ b, page, tag, visit, preview, edit }: {
  b: BlockRow; page: Props["page"]; tag?: string; visit?: Props["visit"]; preview?: boolean; edit?: EditMode;
}) {
  const t = page.theme;
  const sel = edit?.selected === b.id;
  const editProps = edit ? {
    "data-card": b.id,
    ...(edit.dragging === b.id ? { "data-dragging": "" } : {}),
    onClick: (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); edit.onSelect(b.id); },
    role: "button" as const, tabIndex: 0,
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); edit.onSelect(b.id); } },
  } : {};
  const editCls = edit ? ["cursor-pointer outline-offset-[3px] transition-[outline-color]", sel ? "outline outline-[3px] outline-accent" : edit.flash === b.id ? "outline outline-[3px] outline-accent animate-pulse" : "hover:outline hover:outline-2 hover:outline-ink/25", !isLive(b) ? "opacity-55" : ""].join(" ") : "";
  const badge = edit && !isLive(b)
    ? <span className="absolute left-2 top-2 z-10 rounded-full bg-ink px-2 py-0.5 text-[10px] font-semibold text-white">{b.visible ? "Scheduled" : "Hidden · only you see it"}</span>
    : null;
  const tools = edit && sel && edit.toolbar && !edit.dragging ? <div data-no-drag className="absolute right-2 top-2 z-20" onClick={(e) => e.stopPropagation()}>{edit.toolbar(b)}</div> : null;
  // Video and music cards play by default. A pasted link plays only when its style is "Video player".
  const playable = b.kind === "video" || b.kind === "music"
    ? !b.data.look || b.data.look === "player"
    : b.kind === "link" && b.data.look === "player";
  const embed = playable ? embedFor(b.link?.destination ?? b.data.url) : null;
  if (embed && preview) {
    // a preview (the editor, Home, Page, sign-up) shows a still picture that fills the card instead of loading a whole player:
    // players don't lay out properly when the page is shrunk, and they are heavy
    const poster = videoThumb(b.link?.destination ?? b.data.url);
    return (
      <div className={[
        isHalfWidth(b.size) ? "col-span-1" : "col-span-2",
        "relative min-w-0 max-w-full rounded-2xl", editCls,
      ].join(" ")} {...editProps}>
        {badge}{tools}
        {b.data.title && <p dir="auto" className="mb-1.5 break-words text-sm font-semibold">{b.data.title}</p>}
        <div className="relative grid w-full place-items-center overflow-hidden bg-ink text-white"
          style={{ borderRadius: Math.min(t.radius, 20), aspectRatio: embed.ratio ?? "16/9", maxHeight: embed.ratio === "9/16" ? 520 : undefined }}>
          {poster && (
             
            <img src={poster} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
          )}
          <span aria-hidden className="relative grid h-12 w-12 place-items-center rounded-full bg-black/60 pl-0.5 text-lg">▶</span>
        </div>
      </div>
    );
  }
  if (embed) {
    return (
      <div className={[
        // the page is a two-column grid, so a player needs its span too
        isHalfWidth(b.size) ? "col-span-1" : "col-span-2",
        "relative min-w-0 max-w-full rounded-2xl", editCls,
      ].join(" ")} {...editProps}>
        {badge}{tools}
        {b.data.title && <p dir="auto" className="mb-1.5 break-words text-sm font-semibold">{b.data.title}</p>}
        <EmbedPlayer embed={embed} title={b.data.title || ""} poster={videoThumb(b.link?.destination ?? b.data.url)} radius={Math.min(t.radius, 20)} music={b.kind === "music"} />
      </div>
    );
  }
  const href = hrefFor(b, tag, visit);
  const siteName = b.kind === "link" ? hostOf(b.link?.destination ?? b.data.url ?? "") : "";
  const title = b.data.title || b.link?.title || (b.kind === "form" ? b.form?.title ?? "" : "") || siteName;
  const sub = b.data.subtitle || (b.kind === "whatsapp" || b.kind === "map" ? "" : b.link ? hostOf(b.link.destination) : b.data.url ? hostOf(b.data.url) : "");
  const look = b.data.look;
  // "classic" is the slim button row, "card" the big tile, "bold" the accent button. Unset is the slim row.
  // A note, a tip jar, a "now" and a map say more than a title, so they never
  // shrink to the one-line row that links use.
  // A photo never shrinks to a slim row either: nothing could be seen.
  const rich = ["note", "now", "tip", "map", "photo"].includes(b.kind);
  const compact = !rich && look !== "card" && b.kind !== "form";
  const half = isHalfWidth(b.size);

  let bg = t.button, fg = t.buttonText, body: ReactNode, extra: CSSProperties = {};

  switch (b.kind) {
    case "whatsapp":
      bg = "#25D366"; fg = "#14130F";
      body = <Stack icon={<MessageCircle size={22} />} title={title || "Chat on WhatsApp"} sub={sub || "Replies fast"} compact={compact} half={half} />;
      break;
    case "form": {
      // Figma G10d: icon, title and small line, then a full-width button. White unless the owner picks a colour.
      const cardBg = safeColour(b.data.bg) ?? "#FFFFFF";
      bg = cardBg; fg = readableOn(cardBg);
      const dense = b.data.density === "compact";
      const dark = fg.toUpperCase() === "#FFFFFF";
      const line = b.data.show_line !== "0" ? b.data.subtitle : "";
      const btn: CSSProperties = b.data.btnlook === "outline" ? { border: "1.5px solid color-mix(in srgb, currentColor 30%, transparent)" }
        : b.data.btnlook === "soft" ? { background: "color-mix(in srgb, currentColor 9%, transparent)" }
        : { background: dark ? "#FFFFFF" : "#14130F", color: dark ? "#14130F" : "#FFFFFF" };
      body = (
        <div className={dense ? "flex flex-col gap-2.5" : "flex flex-col gap-3"}>
          <div className="flex items-center gap-3 text-left">
            {b.data.show_icon !== "0" && (
              <span className={dense ? "grid h-9 w-9 shrink-0 place-items-center rounded-[11px]" : "grid h-11 w-11 shrink-0 place-items-center rounded-[13px]"}
                style={{ background: dark ? "rgba(255,255,255,0.14)" : `color-mix(in srgb, ${t.accent} 11%, white)`, color: dark ? "#FFFFFF" : t.accent }}>
                <ClipboardList size={dense ? 18 : 22} />
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className={dense ? "block truncate text-[15px] font-bold leading-5" : "block truncate text-[17px] font-bold leading-[22px]"}>{title || "Fill in my form"}</span>
              {line && <span className="mt-0.5 block truncate text-[13px] leading-4 opacity-70">{line}</span>}
            </span>
            {b.data.show_button === "0" && <ChevronRight size={18} className="shrink-0 opacity-55" />}
          </div>
          {b.data.show_button !== "0" && (
            <span className={(dense ? "h-[34px] text-[13px]" : "h-[38px] text-[13.5px]") + " flex items-center justify-center gap-1.5 rounded-full px-3 font-semibold"} style={btn}>
              <span className="truncate">{b.form?.open === false ? "Not taking answers now" : b.data.button || "Open the form"}</span><ChevronRight size={14} className="shrink-0" />
            </span>
          )}
        </div>
      );
      break;
    }
    case "tip":
      bg = `linear-gradient(150deg, color-mix(in srgb, ${t.accent} 16%, white), color-mix(in srgb, ${t.accent} 34%, white))`;
      fg = "#14130F";
      body = (
        <div className="flex items-center gap-3 text-left">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/75"><Heart size={20} color={t.accent} fill={t.accent} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-bold leading-snug">{title || "Send a tip"}</span>
            {b.data.subtitle && <span className="mt-0.5 block text-xs opacity-70">{b.data.subtitle}</span>}
          </span>
          <ArrowUpRight size={18} className="shrink-0 opacity-55" />
        </div>
      );
      break;
    case "map":
      bg = "#FFE9C7"; fg = "#14130F";
      body = (
        <div className="flex items-center gap-3 text-left">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/75"><MapPin size={20} color="#B45309" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-bold leading-snug">{title || b.data.address || "Find us"}</span>
            <span className="mt-0.5 block text-xs opacity-70">{b.data.address && title ? b.data.address : "Get directions"}</span>
          </span>
          <ArrowUpRight size={18} className="shrink-0 opacity-55" />
        </div>
      );
      break;
    case "video":
      bg = "#14130F"; fg = "#FFFFFF";
      body = <Stack icon={<Play size={22} />} title={title || "Watch"} sub={sub} compact={compact} half={half} />;
      break;
    case "music":
      bg = "#1ED760"; fg = "#14130F";
      body = <Stack icon={<Music size={22} />} title={title || "Listen"} sub={sub} compact={compact} half={half} />;
      break;
    case "photo":
      bg = "#14130F"; fg = "#FFFFFF";
      if (b.data.image) extra = { backgroundImage: cssUrl(b.data.image), backgroundSize: "cover", backgroundPosition: "center" };
      body = <><Stack icon={<ImageIcon size={22} />} title={title} sub={sub} compact={compact} half={half} />{b.data.alt && <span className="sr-only">{b.data.alt}</span>}</>;
      break;
    case "now":
      bg = "#FFFFFF"; fg = "#14130F";
      body = (
        <div className="flex h-full flex-col justify-between">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] opacity-60"><Clock size={13} /> NOW</div>
          <div>
            <div className="mb-2 flex items-end gap-[3px]">{[10, 18, 13, 22].map((h, i) => <i key={i} className="block w-1 rounded-sm" style={{ height: h, background: t.accent }} />)}</div>
            <p dir="auto" className="break-words text-[13px] font-semibold leading-snug">{b.data.text || title}</p>
          </div>
        </div>
      );
      break;
    case "countdown":
      bg = b.data.style === "flip" ? `linear-gradient(135deg, ${t.accent}, #7C2D12)` : b.data.style === "simple" ? `linear-gradient(135deg, ${t.accent}, #7C2D12)` : "linear-gradient(160deg, #14130F, #2A2924)";
      fg = b.data.style === "digital" || !b.data.style ? "#FFFFFF" : readableOn(t.accent);
      body = <Countdown at={b.data.at} label={b.data.label} title={title} accent={t.accent} style={(b.data.style as CountdownStyle) || "digital"} />;
      break;
    case "note": {
      // A quote by default: the words are the point, so give them room.
      const style = b.data.look || "quote";
      if (style === "highlight") { bg = t.accent; fg = readableOn(t.accent); }
      else { bg = t.button; fg = t.buttonText; }
      // The note's own text settings (Figma "Note · Style"); unset keeps the look's defaults.
      const align = b.data.align || (style === "quote" ? "centre" : "left");
      const bold = b.data.weight ? b.data.weight === "bold" : style !== "plain";
      const sizePx = ({ s: 14, m: 17, l: 22, xl: 28 } as Record<string, number>)[b.data.tsize] ?? (style === "plain" ? 15 : 17);
      const quoteMark = style === "quote" && b.data.qmark !== "off";
      body = (
        <div className={["flex h-full flex-col justify-center gap-1", align === "centre" ? "items-center text-center" : align === "right" ? "items-end text-right" : "items-start text-left"].join(" ")}>
          {quoteMark && <span className="font-bold leading-none" style={{ color: t.accent, opacity: 0.32, fontSize: Math.round(sizePx * 2.2) }}>&ldquo;</span>}
          <p dir="auto" className={["whitespace-pre-line break-words leading-snug", bold ? "font-bold" : "font-medium", b.data.italic === "1" ? "italic" : ""].join(" ")}
            style={{ fontSize: sizePx, letterSpacing: sizePx >= 22 ? "-0.02em" : undefined }}>{linkify(b.data.text || title)}</p>
          {b.data.subtitle && <p className="text-xs opacity-65">{b.data.subtitle}</p>}
        </div>
      );
      break;
    }
    default: { // link
      const dest = b.link?.destination ?? b.data.url ?? "";
      const brand = dest ? brandKeyForUrl(dest) : null;
      const icon = brand ? <BrandTile k={brand} size={26} radius={8} /> : dest ? (
        // no outside lookups from a visitor's phone: a plain round tile with the site's first letter
        <span aria-hidden className="grid h-6 w-6 place-items-center rounded-full bg-white/60 text-[12px] font-bold uppercase leading-none text-ink">{hostOf(dest).slice(0, 1) || "?"}</span>
      ) : null;
      body = compact ? <CompactRow icon={icon} title={title} half={half} /> : (
        <div className="flex h-full flex-col justify-between">
          <div className="flex items-start">{icon}<ArrowUpRight size={18} className="ml-auto opacity-50" /></div>
          <div>
            <p dir="auto" className="break-words text-base font-semibold leading-snug">{title}</p>
            {sub && <p className="mt-0.5 text-xs opacity-60">{sub}</p>}
          </div>
        </div>
      );
    }
  }

  // A picture on the card: the video's own thumbnail, or an image the owner uploaded.
  const pictureKinds = ["link", "video", "music", "whatsapp", "tip", "map"];
  const target = b.link?.destination ?? b.data.url;
  const mode = b.data.thumb || (b.kind === "video" ? "video" : "icon");
  const picture = pictureKinds.includes(b.kind) && look !== "bold"
    ? (mode === "image" ? b.data.image || null : mode === "site" ? b.data.preview || null : mode === "video" ? videoThumb(target) : null)
    : null;
  if (picture) {
    const isVideo = mode === "video" || b.kind === "video";
    if (compact) {
      body = (
        <div className="flex items-center gap-3 text-left">
          { }
          <img src={picture} alt="" loading="lazy" decoding="async" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl object-cover" />
          <div className="min-w-0"><p dir="auto" className="truncate text-[15px] font-semibold">{title}</p>{sub && <p className="truncate text-xs opacity-60">{sub}</p>}</div>
        </div>
      );
    } else {
      fg = "#FFFFFF";
      extra = { backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0) 35%, rgba(0,0,0,0.72)), ${cssUrl(picture)}`, backgroundSize: "cover", backgroundPosition: "center" };
      body = (
        <div className="flex h-full min-h-[130px] flex-col justify-between">
          {isVideo ? <span className="mx-auto mt-2 grid h-11 w-11 place-items-center rounded-full bg-white/90 text-[#FF1A1A]"><Play size={18} fill="currentColor" /></span> : <span />}
          <div><p dir="auto" className="break-words text-base font-bold leading-snug">{title}</p>{sub && <p className="mt-0.5 text-xs opacity-75">{sub}</p>}</div>
        </div>
      );
    }
  }
  if (look === "bold" && b.kind !== "photo" && b.kind !== "form") { bg = t.accent; fg = readableOn(t.accent); }
  const style: CSSProperties = { background: bg, color: fg, borderRadius: t.radius, ...extra };
  // Photo shapes (Figma "Photo card · Wide"): square and round are 1:1; wide is 16:9 across
  // the whole row and 4:3 in half a row (16:9 there would be a thin strip).
  // A shaped card never also gets a minimum height: the two together make the
  // browser widen the card to keep its shape, and it spills out of its column.
  if (b.kind === "photo") {
    const square = look === "square" || look === "round";
    style.aspectRatio = square ? "1 / 1" : isHalfWidth(b.size) ? "4 / 3" : "16 / 9";
    style.minHeight = 0;
    if (look === "round") style.borderRadius = 9999;
  }
  const ownBg = safeColour(b.data.bg), ownFg = safeColour(b.data.fg);
  if (ownBg) { if (picture || b.kind === "photo") style.backgroundColor = ownBg; else style.background = ownBg; }
  if (ownFg) { style.color = ownFg; }
  const ownFont = cardFont(b);
  if (ownFont) style.fontFamily = ownFont;
  if (b.kind === "note" && (b.data.border === "thin" || b.data.border === "thick")) {
    style.border = `${b.data.border === "thick" ? 3 : 1.5}px solid color-mix(in srgb, currentColor 35%, transparent)`;
  }
  // Button style and shadow follow the theme for the "themed" tiles (links).
  if (b.kind === "link" && look !== "bold" && !ownBg) {
    if (t.btnStyle === "outline") { style.background = "transparent"; style.border = `2px solid ${safeColour(t.outlineColor) ?? t.buttonText}`; }
    if (t.btnStyle === "soft") { style.background = `color-mix(in srgb, ${t.buttonText} 11%, transparent)`; }
  }
  // each card can pick its own shadow; empty follows the theme
  const shadow = cardShadow(b, t);
  if (shadow) style.boxShadow = shadow;
  const cls = [
    editCls,
    // min-w-0 and max-w-full: a card can never be wider than its column, whatever is inside it
    "relative block min-w-0 max-w-full overflow-hidden [overflow-wrap:anywhere]",
    b.kind === "form" ? "p-3.5" : "p-4",
    // a form card is always one to a row (Figma G10c)
    isHalfWidth(b.size) && b.kind !== "form" ? "col-span-1" : "col-span-2",
    compact ? "flex flex-col justify-center py-4 text-center" : "",
    !compact && b.kind !== "form" ? "min-h-[132px]" : "",
  ].join(" ");

  // Every card draws its own contents. Notes and "Now" keep their words in data.text,
  // so falling back to the title here left them showing an empty box in a List page.
  const inner = body;

  if (edit) return <div className={cls} style={style} {...editProps}>{badge}{tools}{inner}</div>;
  if (!href || preview) return <div className={cls} style={style}>{inner}</div>;
  return <a href={href} className={cls + " card-tap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"} style={style} {...(b.kind === "form" ? {} : { target: "_blank", rel: "noopener noreferrer" })}>{inner}</a>;
}

/**
 * A slim card's icon and title. On a half-width card the icon sits above the
 * title so a two-line title stays centred under it; on a full row they sit
 * side by side. The icon never shrinks.
 */
function CompactRow({ icon, title, half }: { icon: ReactNode; title: string; half?: boolean }) {
  if (half) return (
    <div className="flex flex-col items-center justify-center gap-2 text-center">
      {icon && <span className="grid shrink-0 place-items-center">{icon}</span>}
      <p dir="auto" className="break-words text-[14px] font-semibold leading-snug">{title}</p>
    </div>
  );
  return (
    <div className="flex items-center justify-center gap-2.5">
      {icon && <span className="grid shrink-0 place-items-center">{icon}</span>}
      <p dir="auto" className="min-w-0 break-words text-[15px] font-semibold leading-snug">{title}</p>
    </div>
  );
}

function Stack({ icon, title, sub, compact, half }: { icon: ReactNode; title: string; sub?: string; compact?: boolean; half?: boolean }) {
  if (compact) return <CompactRow icon={icon} title={title} half={half} />;
  return (
    <div className="flex h-full flex-col justify-between">
      {icon}
      <div>
        <p dir="auto" className="break-words text-[15px] font-bold leading-snug">{title}</p>
        {sub && <p className="mt-0.5 text-xs opacity-60">{sub}</p>}
      </div>
    </div>
  );
}

export function pageBackground(t: PageRow["theme"]) {
  return t.bgMode === "gradient" && t.bg2 ? `linear-gradient(160deg, ${t.bg}, ${t.bg2})`
    : t.bgMode === "image" && t.bgImage ? `${t.bg} ${cssUrl(t.bgImage)} center / cover`
    : t.bg;
}

export function PublicPage({ page, blocks, tag, visit, preview, greeting, greetingStyle, edit }: Props) {
  // a preview (the editor, the landing page phones) sits inside another page that has its own main heading
  const Heading = preview ? "p" : "h1";
  const t = page.theme;
  // the editor shows every card (hidden ones dimmed) in the order it holds them
  const live = edit ? blocks : blocks.filter((b) => isLive(b) && (preview || b.kind !== "form" || b.form) && (preview || b.kind !== "countdown" || !Number.isNaN(new Date(b.data.at ?? "").getTime())) && (preview || (b.kind === "photo" ? !!b.data.image : !NEEDS_ADDRESS.has(b.kind) || !!b.link || !!hrefFor(b)))).sort((a, b) => a.position - b.position);
  const textOnBg = t.text || readableOn(t.bg);
  const initial = (page.display_name || page.username || "?").slice(0, 1).toUpperCase();
  // How the name shows at the top. Unset keeps the original: a row, round picture, left.
  const headStyle = t.header ?? "row";
  const avatarShape = t.avatar ?? "circle";
  const centred = (t.headerAlign ?? (headStyle === "stacked" ? "centre" : "left")) === "centre";
  const showPicture = headStyle !== "name" && avatarShape !== "none";
  const pictureCls = avatarShape === "rounded" ? "rounded-2xl" : "rounded-full";
  const iconAlign = t.iconAlign ?? (centred ? "centre" : "left");

  const renderHeading = (b: BlockRow) => (
    <h2 key={b.id} dir="auto" className={["col-span-2 mt-3 break-words rounded-lg font-bold leading-tight", HEADING_SIZE[b.data.hsize] ?? "text-lg", b.data.align === "centre" ? "text-center" : "", edit ? "cursor-pointer outline-offset-4 " + (edit.selected === b.id ? "outline outline-[3px] outline-accent" : "hover:outline hover:outline-2 hover:outline-ink/25") : ""].join(" ")}
      style={{ letterSpacing: "-0.02em", color: safeColour(b.data.fg), fontFamily: cardFont(b) }} onClick={edit ? () => edit.onSelect(b.id) : undefined}
      {...(edit ? { "data-card": b.id, ...(edit.dragging === b.id ? { "data-dragging": "" } : {}) } : {})}>{b.data.title || b.data.text}</h2>
  );

  // one layout: a two-column list where each card is full or half width (older pages saved as another layout show the same way)
  const content: ReactNode = (
    <div className="grid grid-cols-2 gap-2.5">
      {live.map((b) => b.kind === "heading"
        ? renderHeading(b)
        : <Tile key={b.id} b={b} page={page} tag={tag} visit={visit} preview={preview} edit={edit} />)}
    </div>
  );

  const background = pageBackground(t);
  const socials = page.socials ?? [];

  // a background photo can be blurred and darkened (Figma B · Design: Blur, Darken)
  const photoFx = t.bgMode === "image" && t.bgImage && ((t.bgBlur ?? 0) > 0 || (t.bgDim ?? 0) > 0);
  const page_ = (
    <div
      className={[preview ? "page-preview min-h-full px-5 py-9" : "page-preview min-h-dvh px-5 pb-12 pt-[18px] frame:min-h-full", photoFx ? "relative isolate overflow-hidden" : ""].join(" ")}
      style={{ background: photoFx ? t.bg : background, color: textOnBg, fontFamily: FONTS[t.font]?.stack, ["--ring" as string]: readableOn(t.bg) === "#FFFFFF" ? "#FFFFFF" : "#14130F" }}
    >
      {photoFx && (
        <>
          <div aria-hidden className="absolute inset-0 -z-10 bg-cover bg-center" style={{ backgroundImage: cssUrl(t.bgImage ?? ""), filter: t.bgBlur ? `blur(${t.bgBlur}px)` : undefined, transform: t.bgBlur ? "scale(1.08)" : undefined }} />
          {(t.bgDim ?? 0) > 0 && <div aria-hidden className="absolute inset-0 -z-10" style={{ background: `rgba(0,0,0,${t.bgDim})` }} />}
        </>
      )}
      <div className="mx-auto max-w-[440px]">
        {/* what visitors see (Figma P1): the Rink logo and Share on top, the name a little lower */}
        {!preview && <PageTopBar url={pageUrl(page.username)} name={page.display_name || page.username} />}
        <header
          className={[
            // a little closer to the icons under it than to the cards
            socials.length > 0 ? "mb-4 rounded-2xl" : "mb-6 rounded-2xl",
            headStyle === "row" ? "flex items-center gap-4" : "flex flex-col gap-3",
            centred ? (headStyle === "row" ? "justify-center text-center" : "items-center text-center") : "",
            edit?.onProfile ? "-m-2 cursor-pointer p-2 hover:outline hover:outline-2 hover:outline-ink/25" : "",
          ].join(" ")}
          onClick={edit?.onProfile}
        >
          {showPicture && (page.avatar_url ? (
             
            <img src={page.avatar_url} alt="" width={64} height={64} decoding="async" className={`h-16 w-16 shrink-0 object-cover ${pictureCls}`} />
          ) : (
            <div className={`grid h-16 w-16 shrink-0 place-items-center text-2xl font-bold ${pictureCls}`} style={{ background: t.accent, color: readableOn(t.accent) }}>{initial}</div>
          ))}
          <div className="min-w-0">
            {/* the name and bio can have their own colours (Figma B · Header colours), e.g. over a photo */}
            <Heading dir="auto" className="break-words text-[22px] font-bold leading-tight" style={{ letterSpacing: "-0.03em", color: safeColour(t.nameColor) }}>{page.display_name || `@${page.username}`}</Heading>
            {page.bio && <p dir="auto" className={`mt-1 break-words text-[13px] leading-snug ${safeColour(t.bioColor) ? "" : "opacity-70"}`} style={{ color: safeColour(t.bioColor) }}>{page.bio}</p>}
          </div>
        </header>
        {socials.length > 0 && (
          <div className={["mb-6 flex flex-wrap gap-2.5", iconAlign === "centre" ? "justify-center" : iconAlign === "right" ? "justify-end" : ""].join(" ")}>
            {socials.map((x, i) => {
              // your theme's buttons (default), or each app's real logo when they chose "Brand colours"
              const brand = t.iconColor === "brand" && BRAND[x.platform];
              const icon = brand ? <RealBrandIcon k={x.platform} size={44} />
                : BRAND[x.platform] ? <BrandGlyph k={x.platform} size={20} color={t.buttonText} /> : <Globe size={20} color={t.buttonText} aria-hidden />;
              const cls = "grid h-11 w-11 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]";
              const st = brand ? {} : { background: t.button };
              const iconId = `${x.platform}|${x.url}`;
              return preview
                ? <span key={iconId + i} className={cls} style={st}
                    {...(edit ? {
                      "data-icon": iconId, ...(edit.iconDragging === iconId ? { "data-dragging": "" } : {}),
                      role: "button", tabIndex: 0, "aria-label": `Change ${socialLabel(x.platform)}`,
                      onClick: (e: React.MouseEvent) => { e.stopPropagation(); edit.onIcon?.(i); },
                      onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter") { e.stopPropagation(); edit.onIcon?.(i); } },
                    } : {})}>{icon}</span>
                : /^mailto:/i.test(x.url)
                  // an email icon opens their email app, not a new tab
                  ? <a key={i} href={x.url} aria-label="Email" className={cls} style={st}>{icon}</a>
                  : <a key={i} href={x.url} target="_blank" rel="noopener noreferrer" aria-label={socialLabel(x.platform)} className={cls} style={st}>{icon}</a>;
            })}
          </div>
        )}
        {greeting && <SmartMessage text={greeting} s={greetingStyle} theme={t} className="mb-3" />}
        {content}
        {!preview && page.id && <SeenMarker pageId={page.id} />}
        <footer style={{ color: readableOn(t.bg) }} className={["mt-10 text-center text-[11px] font-medium opacity-80", preview ? "" : "frame:hidden"].join(" ")}>
          Made with {SITE.displayName}
          {!preview && <> · <a href={`/report?page=${encodeURIComponent(page.username)}`} rel="nofollow" className="-my-3 inline-flex min-h-[44px] items-center px-2 underline underline-offset-2">Report</a></>}
        </footer>
      </div>
    </div>
  );
  if (preview) return page_;
  // on a computer the page sits in a phone frame on a grey screen (Figma P2); on a phone it fills the screen
  return (
    <div className="[background:var(--pp-bg)] frame:flex frame:min-h-dvh frame:flex-col frame:items-center frame:justify-center frame:gap-4 frame:[background:#E7E5DE] frame:py-8" style={{ "--pp-bg": background } as React.CSSProperties}>
      <div className="frame:h-[min(820px,calc(100dvh-88px))] frame:w-[410px] frame:overflow-hidden frame:rounded-[52px] frame:bg-ink frame:p-[10px] frame:shadow-[0_24px_60px_rgba(0,0,0,0.18)]">
        <div className="frame:h-full frame:overflow-y-auto frame:rounded-[42px] frame:[scrollbar-width:none]" style={{ background }}>{page_}</div>
      </div>
      <p className="hidden text-xs font-medium text-muted frame:block">Made with {SITE.displayName} · <a href="/" className="hover:text-ink">Make your own page</a> · <a href={`/report?page=${encodeURIComponent(page.username)}`} rel="nofollow" className="hover:text-ink">Report</a></p>
    </div>
  );
}
