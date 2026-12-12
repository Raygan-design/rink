import type { Billing } from "@/lib/invoices";
import type { SmartRule } from "@/lib/smart";

/** There is one layout, List. Older pages may still hold "bento" or "featured" in the database column (its check allows them); they all show as the list. */
export type Layout = "list";
export type BlockSize = "s" | "w" | "t" | "l" | "full";
export type FontKey = "space-grotesk" | "inter" | "dm-sans" | "poppins" | "playfair" | "fraunces";

export type BlockKind =
  | "link" | "heading" | "note" | "now" | "countdown"
  | "whatsapp" | "tip" | "map" | "video" | "music" | "photo" | "form";

export type BgMode = "solid" | "gradient" | "image";
/** How the name and picture sit at the top of a page. */
export type HeaderStyle = "row" | "stacked" | "name";
export type AvatarShape = "circle" | "rounded" | "none";
export type HeaderAlign = "left" | "centre";
/** where the icons under the name sit; unset follows the header */
export type IconAlign = "left" | "centre" | "right";
export type BtnStyle = "solid" | "outline" | "soft";
export type ShadowKind = "none" | "soft" | "hard";

export interface Theme {
  bg: string;
  text: string;
  accent: string;
  button: string;
  buttonText: string;
  radius: number;
  font: FontKey;
  /** background: solid colour (default), a two-colour gradient, or a photo */
  bgMode?: BgMode;
  bg2?: string;
  bgImage?: string;
  btnStyle?: BtnStyle;
  shadow?: ShadowKind;
  /** header: how the name shows. Unset means the original row with a round picture, aligned left. */
  header?: HeaderStyle;
  avatar?: AvatarShape;
  headerAlign?: HeaderAlign;
  iconAlign?: IconAlign;
  /** icons under the name: the theme's button colours (default) or each app's real logo */
  iconColor?: "brand" | "theme";
  /** the name and the bio at the top, on their own (e.g. over a dark photo); unset: the page's text colour */
  nameColor?: string;
  bioColor?: string;
  /** colour of the line around Outline buttons; unset: button text */
  outlineColor?: string;
  /** colour of card shadows; unset: dark for soft, button text for hard */
  shadowColor?: string;
  /** background photo effects: blur in px (0–20) and how much it's darkened (0–0.7) */
  bgBlur?: number;
  bgDim?: number;
}

export interface Social { platform: string; url: string }

export const DEFAULT_THEME: Theme = {
  bg: "#FFE9E3",
  text: "#14130F",
  accent: "#FF5A36",
  button: "#FFFFFF",
  buttonText: "#14130F",
  radius: 18,
  font: "space-grotesk",
};

export interface PageRow {
  id: string;
  owner: string;
  username: string;
  /** when the link was last changed (once every 21 days); missing until migration 0008 */
  username_changed_at?: string | null;
  /** set when the owner asked to delete the account; removed for good 14 days later (migration 0033) */
  delete_requested_at?: string | null;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  layout: Layout;
  use_case: string | null;
  theme: Theme;
  socials?: Social[];
  smart_rules?: SmartRule[];
  /** how people pay you and how invoices look (migration 0006) */
  billing?: Billing;
  published: boolean;
  /** false = keep this page out of Google (migration 0022); missing before it is run, which counts as true */
  searchable?: boolean;
  /** which emails the owner wants (migration 0054); missing or empty means the defaults */
  email_prefs?: Record<string, unknown> | null;
  created_at: string;
}

export interface LinkRow {
  id: string;
  owner: string;
  slug: string;
  title: string;
  destination: string;
  active: boolean;
  expires_at: string | null;
  password_hash: string | null;
  /** paused after reports; only the server can change these two */
  locked?: boolean;
  disabled_reason?: string | null;
  created_at: string;
}

export interface BlockRow {
  id: string;
  page_id: string;
  kind: BlockKind;
  size: BlockSize;
  position: number;
  data: Record<string, string>;
  link_id: string | null;
  visible: boolean;
  starts_at: string | null;
  ends_at: string | null;
  link?: Pick<LinkRow, "slug" | "destination" | "title"> | null;
  /** a Form card: the form it opens (looked up from data.form_id; null when that form is gone) */
  form?: { slug: string; title: string; /** false when it is a draft, closed or past its closing day */ open?: boolean } | null;
  /** total clicks on the block's short link (dashboard only) */
  clicks?: number;
  /** clicks in the last 7 days (dashboard only) */
  week?: number;
}

export interface EventRow {
  ts: string;
  country: string | null;
  city: string | null;
  device: string | null;
  browser: string | null;
  os: string | null;
  referrer: string | null;
  bio_tag: string | null;
  visitor_hash: string | null;
}

export const BLOCK_KIND_LABEL: Record<BlockKind, string> = {
  link: "Link", heading: "Heading", note: "Note", now: "Now",
  countdown: "Countdown", whatsapp: "WhatsApp", tip: "Tip jar",
  map: "Map", video: "Video", music: "Music", photo: "Photo", form: "Form",
};

/**
 * Cards are either the whole row or half of it. Pages made before this held
 * four sizes; the two tall ones still read as half a row.
 */
export const isHalfWidth = (size: BlockSize) => size === "s" || size === "t";

export const SIZE_LABEL: Record<BlockSize, string> = {
  s: "Small", w: "Wide", t: "Tall", l: "Large", full: "Full",
};
