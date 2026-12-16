import type { FontKey } from "@/lib/types";
import { cleanNumberText } from "@/lib/invoices";

/**
 * Forms (migration 0018). Everything that is not a screen lives here so the builder, the public form,
 * the server and the answers inbox all agree: the thirteen question types, the templates, how an answer is checked,
 * and how answers are summed up for the charts.
 */

export type QType =
  | "short" | "long" | "email" | "phone" | "url" | "amount" | "number" | "choice" | "ticks" | "dropdown"
  | "yesno" | "rating" | "date" | "time" | "file";

export interface Question {
  id: string;
  type: QType;
  label: string;
  help: string;
  required: boolean;
  /** for multiple choice, tick boxes and dropdown */
  options: string[];
  /** number only: the smallest and biggest number allowed, and whether it must be a whole number (no decimals) */
  min?: number;
  max?: number;
  whole?: boolean;
  /** amount only: the currencies the visitor can pick (first is the default). Missing = all of them. */
  currencies?: string[];
  /** date only: the day can't be before today */
  notPast?: boolean;
}

/** The picture of one question type: plain words, no jargon. */
export const QTYPES: { type: QType; label: string; hint: string }[] = [
  { type: "short", label: "Short answer", hint: "A word or a line" },
  { type: "long", label: "Long answer", hint: "A few sentences" },
  { type: "email", label: "Email", hint: "Checks it looks like an email" },
  { type: "phone", label: "Phone number", hint: "With the country code" },
  { type: "url", label: "Web link", hint: "A website or social page address" },
  { type: "amount", label: "Amount", hint: "Money, with a currency to pick" },
  { type: "number", label: "Number", hint: "Quantity, budget, age" },
  { type: "choice", label: "Multiple choice", hint: "Pick one" },
  { type: "ticks", label: "Tick boxes", hint: "Pick any" },
  { type: "dropdown", label: "Dropdown", hint: "Pick one from a list" },
  { type: "yesno", label: "Yes or no", hint: "Two buttons" },
  { type: "rating", label: "Rating", hint: "1 to 5 stars" },
  { type: "date", label: "Date", hint: "Pick a day" },
  { type: "time", label: "Time", hint: "Pick a time" },
  { type: "file", label: "File upload", hint: "A photo or a document" },
];
/** Currencies a form's Amount question can take (the same three Rink uses everywhere). */
export const FORM_CURRENCIES: { code: string; symbol: string; label: string }[] = [
  { code: "GHS", symbol: "GH₵", label: "Ghana cedis" },
  { code: "NGN", symbol: "₦", label: "Nigerian naira" },
  { code: "USD", symbol: "US$", label: "US dollars" },
];
export const currencyChoices = (q: Pick<Question, "currencies">): string[] => {
  const ok = (q.currencies ?? []).filter((c) => FORM_CURRENCIES.some((x) => x.code === c));
  return ok.length ? ok : FORM_CURRENCIES.map((c) => c.code);
};
/** "GHS 500" from a currency and what was typed ("" when nothing is typed). */
export const amountAnswer = (code: string, typed: string): string => { const n = cleanNumberText(typed).replace(/\.$/, ""); return n ? `${code} ${n}` : ""; };
/** Splits a stored amount answer, or null when it is not one. */
export function parseAmount(a: string): { code: string; value: string } | null {
  const m = /^([A-Z]{3}) (\d{1,12}(?:\.\d{1,2})?)$/.exec(a.replace(/(?<=\d),(?=\d{3}\b)/g, ""));
  return m ? { code: m[1], value: m[2] } : null;
}
/** "GH₵1,500.00" for showing on screen. */
export function prettyAmount(a: string): string {
  const p = parseAmount(a);
  const c = p && FORM_CURRENCIES.find((x) => x.code === p.code);
  if (!p || !c) return a;
  return `${c.symbol}${Number(p.value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export const QTYPE_LABEL = Object.fromEntries(QTYPES.map((t) => [t.type, t.label])) as Record<QType, string>;
export const hasOptions = (t: QType) => t === "choice" || t === "ticks" || t === "dropdown";

/** Cuts text to `n` letters without splitting an emoji in half (a lone half would be refused by the database). */
/** Not shown to visitors: only stops absurd pastes (about 15 pages of text). */
export const TEXT_CEILING = 50000;
export const cut = (t: string, n: number) => (t.length <= n ? t : Array.from(t.slice(0, n)).filter((c, i, a) => !(i === a.length - 1 && /[\ud800-\udbff]/.test(c))).join(""));
export const MAX_QUESTIONS = 50;
export const MAX_OPTIONS = 30;
/** the biggest file one answer can hold (the server takes 4 MB per submit) */
export const MAX_FILE_BYTES = 3 * 1024 * 1024;
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
/**
 * The files a form takes: pictures, PDF and Word. A file needs BOTH one of these endings AND a matching type from the
 * browser. The first type in each list is the one the file is stored with (never the browser's own word for it).
 */
export const FILE_KINDS: Record<string, string[]> = {
  png: ["image/png"],
  jpg: ["image/jpeg", "image/jpg", "image/pjpeg"],
  jpeg: ["image/jpeg", "image/jpg", "image/pjpeg"],
  webp: ["image/webp"],
  gif: ["image/gif"],
  pdf: ["application/pdf"],
  doc: ["application/msword"],
  docx: [DOCX],
};
export const FILE_TYPES = [...new Set(Object.values(FILE_KINDS).flat())];
export const FILE_ACCEPT = Object.keys(FILE_KINDS).map((e) => `.${e}`).join(",");
/** the words under the file box: must match FILE_KINDS */
export const FILE_HINT = "Pictures, PDF or Word";
export const FILES_BUCKET = "form-files";

// ───────────────────────── look
/** Only what the owner changed from the page's own look. `follow` true means the page's theme is used. */
export interface FormLook {
  follow: boolean;
  bg?: string;
  text?: string;
  accent?: string;
  button?: string;
  buttonText?: string;
  font?: FontKey;
  radius?: number;
  /** false hides the picture over the form (it follows the page when not set) */
  cover?: boolean;
  /** the look of the Send button */
  buttonStyle?: "filled" | "outline" | "soft";
  /** the corners of buttons and boxes */
  shape?: "square" | "round" | "pill";
  /** a picture over the form, as a small data address (the owner's own image, cut to 1200 wide) */
  coverImage?: string;
  /** false hides the small "Made with Rink" note */
  credit?: boolean;
  /** false hides the button after sending that goes back to the page */
  thanksButton?: boolean;
}
export const DEFAULT_FORM_LOOK: FormLook = { follow: true };

const HEX = /^#[0-9a-fA-F]{6}$/;
const FONTS: FontKey[] = ["space-grotesk", "inter", "dm-sans", "poppins", "playfair", "fraunces"];

export function cleanLook(raw: unknown): FormLook {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: FormLook = { follow: r.follow !== false };
  for (const k of ["bg", "text", "accent", "button", "buttonText"] as const) {
    if (typeof r[k] === "string" && HEX.test(r[k] as string)) out[k] = r[k] as string;
  }
  if (typeof r.font === "string" && (FONTS as string[]).includes(r.font)) out.font = r.font as FontKey;
  if (typeof r.radius === "number" && r.radius >= 0 && r.radius <= 28) out.radius = Math.round(r.radius);
  if (typeof r.cover === "boolean") out.cover = r.cover;
  if (r.buttonStyle === "filled" || r.buttonStyle === "outline" || r.buttonStyle === "soft") out.buttonStyle = r.buttonStyle;
  if (r.shape === "square" || r.shape === "round" || r.shape === "pill") out.shape = r.shape;
  if (typeof r.credit === "boolean") out.credit = r.credit;
  if (typeof r.coverImage === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.coverImage) && r.coverImage.length < 400_000) out.coverImage = r.coverImage;
  if (typeof r.thanksButton === "boolean") out.thanksButton = r.thanksButton;
  return out;
}

// ───────────────────────── rows
export type FormStatus = "draft" | "open" | "closed";

export interface FormRow {
  id: string;
  owner: string;
  slug: string;
  title: string;
  description: string;
  status: FormStatus;
  questions: Question[];
  look: FormLook;
  button_label: string;
  thank_you: string;
  closed_message: string;
  template: string;
  /** stop taking answers after this many (null = no limit) */
  max_answers: number | null;
  /** stop taking answers on this day, "YYYY-MM-DD" (null = no end date) */
  close_on: string | null;
  one_per_person: boolean;
  /** email the owner when someone sends an answer */
  notify_email: boolean;
  created_at: string;
  updated_at: string;
}

export type FileAnswer = { name: string; path: string; size: number };
export type Answer = string | string[] | FileAnswer;

export interface ResponseRow {
  id: string;
  form_id: string;
  answers: Record<string, Answer>;
  read_at: string | null;
  created_at: string;
}

export const FORM_SELECT = "id,owner,slug,title,description,status,questions,look,button_label,thank_you,closed_message,template,max_answers,close_on,one_per_person,notify_email,created_at,updated_at";

export const NOT_SWITCHED_ON =
  "Forms aren’t switched on yet. Run supabase/migrations/0018_forms.sql in the Supabase SQL editor, then refresh this page.";

export const missingForms = (message: string) =>
  /form_responses|public\.forms|relation "forms"|forms.*(does not exist|schema cache)|storage\.buckets/i.test(message);

export const formUrl = (siteUrl: string, slug: string) => `${siteUrl}/f/${slug}`;

// ───────────────────────── cleaning what comes in
export const newId = () => Math.random().toString(36).slice(2, 9);

export function cleanQuestions(raw: unknown): Question[] {
  if (!Array.isArray(raw)) return [];
  const types = new Set(QTYPES.map((t) => t.type));
  const seen = new Set<string>();
  const out: Question[] = [];
  for (const x of raw.slice(0, MAX_QUESTIONS)) {
    if (!x || typeof x !== "object") continue;
    const q = x as Record<string, unknown>;
    const type = q.type as QType;
    if (!types.has(type)) continue;
    let id = typeof q.id === "string" && /^[a-z0-9]{3,12}$/.test(q.id) ? q.id : newId();
    if (seen.has(id)) id = newId();
    seen.add(id);
    const options = hasOptions(type) && Array.isArray(q.options)
      ? q.options.filter((o): o is string => typeof o === "string").map((o) => cut(o.trim(), 80)).filter((o, i, all) => o && all.indexOf(o) === i).slice(0, MAX_OPTIONS)
      : [];
    const item: Question = {
      id, type,
      label: typeof q.label === "string" ? cut(q.label, 160) : "",
      help: typeof q.help === "string" ? cut(q.help, 200) : "",
      required: q.required === true,
      options,
    };
    if (type === "number") {
      const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 1e12 ? v : undefined);
      let min = n(q.min), max = n(q.max);
      if (min !== undefined && max !== undefined && min > max) [min, max] = [max, min];
      if (min !== undefined) item.min = min;
      if (max !== undefined) item.max = max;
      if (q.whole === true) item.whole = true;
    }
    if (type === "date" && q.notPast === true) item.notPast = true;
    if (type === "amount" && Array.isArray(q.currencies)) {
      const cur = FORM_CURRENCIES.map((c) => c.code).filter((c) => (q.currencies as unknown[]).includes(c));
      if (cur.length && cur.length < FORM_CURRENCIES.length) item.currencies = cur;
    }
    out.push(item);
  }
  return out;
}

/**
 * Has the form's close day ended? The day ends at midnight West Africa time (UTC+1), the same rule as the
 * database (0029_forms_hardening.sql). Rink doesn't store an owner's time zone yet.
 */
export function pastCloseDay(closeOn: string | null | undefined, now = Date.now()): boolean {
  if (!closeOn || !/^\d{4}-\d{2}-\d{2}$/.test(closeOn)) return false;
  const end = Date.parse(`${closeOn}T00:00:00+01:00`) + 86_400_000;
  return Number.isFinite(end) && now >= end;
}

export function shapeForm(r: Record<string, unknown>): FormRow {
  return {
    ...(r as unknown as FormRow),
    questions: cleanQuestions(r.questions),
    look: cleanLook(r.look),
  };
}

/** "Ayo's cakes!" → "ayos-cakes". The link needs 3 to 40 letters, numbers and dashes. */
export function slugify(input: string): string {
  const s = input.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/g, "");
  return s;
}
export const SLUG_OK = /^[a-z0-9-]{3,40}$/;
const RESERVED = new Set(["new", "api", "demo", "example"]);
export const slugProblem = (slug: string): string | null => {
  if (!SLUG_OK.test(slug)) return "Use 3 to 40 letters, numbers or dashes.";
  if (/^-|-$/.test(slug)) return "A link can’t start or end with a dash.";
  if (RESERVED.has(slug)) return "That name is taken. Try another.";
  return null;
};

// ───────────────────────── templates
export interface Template { key: string; name: string; blurb: string; /** "3 questions: name, email, message" on the name-it step */ includes: string; title: string; questions: Omit<Question, "id">[] }

const q = (type: QType, label: string, extra: Partial<Question> = {}): Omit<Question, "id"> =>
  ({ type, label, help: "", required: false, options: [], ...extra });

export const TEMPLATES: Template[] = [
  {
    key: "contact", name: "Contact", blurb: "Name, email and a message. For enquiries.", includes: "name, email, message", title: "Contact me",
    questions: [q("short", "Your name", { required: true }), q("email", "Your email", { required: true }), q("long", "How can I help?", { required: true })],
  },
  {
    key: "waitlist", name: "Waitlist", blurb: "Collect emails before you launch.", includes: "name, email, WhatsApp, where they heard", title: "Join the waitlist",
    questions: [q("short", "Your name", { required: true }), q("email", "Your email", { required: true }), q("phone", "WhatsApp number"),
      q("choice", "How did you hear about this?", { options: ["Instagram", "TikTok", "A friend", "Somewhere else"] })],
  },
  {
    key: "order", name: "Order request", blurb: "What they want, how many, where to.", includes: "name, phone, item, how many, date, notes", title: "Order request",
    questions: [q("short", "Your name", { required: true }), q("phone", "Phone number", { required: true }),
      q("dropdown", "What would you like?", { required: true, options: ["Option one", "Option two", "Option three"] }),
      q("number", "How many?", { required: true, whole: true, min: 1 }), q("date", "When do you need it?", { notPast: true }), q("long", "Anything else we should know?")],
  },
  {
    key: "booking", name: "Booking request", blurb: "They ask for a day and time. You confirm it with them.", includes: "name, phone, what they need, day, time, notes", title: "Request a booking",
    questions: [q("short", "Your name", { required: true }), q("phone", "Phone number", { required: true }),
      q("choice", "What do you need?", { required: true, options: ["A call", "A session", "A quote"] }),
      q("date", "Day you prefer", { required: true, notPast: true }), q("time", "Time you prefer"), q("long", "Tell me a little more")],
  },
  {
    key: "feedback", name: "Feedback survey", blurb: "Stars, choices and a few words.", includes: "stars, yes or no, choices, comments", title: "Tell us what you think",
    questions: [q("rating", "How was it?", { required: true }), q("yesno", "Would you recommend it to a friend?"),
      q("ticks", "What did you like?", { options: ["The price", "The quality", "The speed", "The people"] }), q("long", "Anything we can do better?")],
  },
  { key: "blank", name: "Blank", blurb: "Start from nothing.", includes: "your name", title: "Untitled form", questions: [q("short", "Your name", { required: true })] },
];
export const templateByKey = (k: string) => TEMPLATES.find((t) => t.key === k) ?? TEMPLATES[TEMPLATES.length - 1];

export function questionsFromTemplate(key: string): Question[] {
  return templateByKey(key).questions.map((x) => ({ ...x, id: newId() }));
}

// ───────────────────────── checking an answer (on the phone, and again on the server)
// one @, a domain with dots that are not doubled, and no comma or full stop at the end ("ama@x.com," is a typo)
// the ending must be letters ("x.c0m" is a typo); no ; < > ( ) [ ] \ : " in the name; each part of the domain is letters, numbers and dashes
const EMAIL = /^[^\s@,;<>()[\]\\:"]+@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+([a-z]{2,}|xn--[a-z0-9-]{2,})$/i;
const PHONE = /^\+?[0-9][0-9\s().-]{5,18}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** A day that exists on the calendar ("2026-02-31" does not) and has a sensible year. */
function realDay(a: string) {
  if (!DAY.test(a)) return false;
  const d = new Date(`${a}T00:00:00Z`);
  const y = Number(a.slice(0, 4));
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === a && y >= 1900 && y <= 2100;
}
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

export const isEmpty = (a: unknown) =>
  a === undefined || a === null || (typeof a === "string" && a.trim() === "") || (Array.isArray(a) && a.length === 0);

/**
 * The earliest "today" anywhere in the world (UTC-12), so a "not in the past" date is never refused on the server
 * for someone whose day is behind. On the phone the visitor's own today is used instead.
 */
export const earliestToday = (now = Date.now()) => new Date(now - 12 * 3_600_000).toISOString().slice(0, 10);

/** A number answer as plain digits: "1,000" and "1 000" become "1000" (so the Summary can add them up). */
export const plainNumber = (t: string) => t.trim().replace(/(?<=\d)[,\s](?=\d{3}\b)/g, "");

const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 6 });

function numberProblem(q: Question, a: unknown): string | null {
  const raw = typeof a === "string" ? a.trim() : "";
  if (raw.length > 40) return q.whole ? "Enter a whole number, like 12." : "Enter a number, like 12 or 1,500.";
  // "1,5" is a decimal comma (1.5), not a thousand
  if (/^-?\d+,\d{1,2}$/.test(raw)) return "Use a dot for decimals, like 1.5.";
  // plain numbers only: "1,000" and "1 000" are fine, "0x10" and "1e9" are not
  const t = raw.replace(/(?<=\d)[,\s](?=\d{3}\b)/g, "");
  if (!/^-?\d+(\.\d+)?$/.test(t) || Math.abs(Number(t)) >= 1e12) return q.whole ? "Enter a whole number, like 12." : "Enter a number, like 12 or 1,500.";
  const n = Number(t);
  if (q.whole && !Number.isInteger(n)) return "Enter a whole number, with no decimals.";
  const lo = q.min, hi = q.max;
  if ((lo !== undefined && n < lo) || (hi !== undefined && n > hi)) {
    if (lo !== undefined && hi !== undefined) return `Enter a number from ${fmt(lo)} to ${fmt(hi)}.`;
    if (lo !== undefined) return `Enter ${fmt(lo)} or more.`;
    return `Enter ${fmt(hi!)} or less.`;
  }
  return null;
}

/**
 * Returns a plain-words problem, or null when the answer is fine. `file` answers are checked where the file is handled.
 * `today` ("YYYY-MM-DD") is for dates that can't be in the past: the visitor's own day on the phone, the earliest day
 * anywhere on the server.
 */
/**
 * A web address a visitor typed, made safe to show as a link: web addresses only (https:// or http://, or just
 * "example.com/page" / "www.example.com", which become https://). Returns the full address, or null when it is not one.
 */
export function webLink(raw: string): string | null {
  const t = raw.trim();
  if (!t || t.length > 500 || /\s/.test(t)) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(t) && !/^https?:\/\//i.test(t)) return null; // javascript:, data:, mailto: and the like
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (u.username || u.password || !/\.[a-z]{2,}$/i.test(u.hostname)) return null;
    return u.href;
  } catch { return null; }
}

export function problemWith(q: Question, a: unknown, today: string = earliestToday()): string | null {
  if (isEmpty(a)) return q.required ? "Please answer this." : null;
  switch (q.type) {
    case "short": return typeof a === "string" && a.length > TEXT_CEILING ? "That answer is too big to send. Please shorten it." : null;
    case "long": return typeof a === "string" && a.length > TEXT_CEILING ? "That answer is too big to send. Please shorten it." : null;
    case "email": return typeof a === "string" && EMAIL.test(a.trim()) && a.length <= 120 ? null : "Enter an email like name@example.com.";
    case "phone": {
      // 9 to 15 digits in all, counting the country code: "+233 12" is too short to be a number
      const digits = typeof a === "string" ? a.replace(/\D/g, "").length : 0;
      return typeof a === "string" && PHONE.test(a.trim()) && digits >= 9 && digits <= 15 ? null : "Enter a phone number, with the country code if you can.";
    }
    case "url": return typeof a === "string" && webLink(a) ? null : "Enter a web address like https://example.com.";
    case "amount": {
      const p = typeof a === "string" ? parseAmount(a.trim()) : null;
      if (!p || !currencyChoices(q).includes(p.code)) return "Pick a currency and enter an amount, like 1,500 or 25.50.";
      return Number(p.value) > 0 ? null : "Enter an amount more than zero.";
    }
    case "number": return numberProblem(q, a);
    case "choice": case "dropdown": return typeof a === "string" && q.options.includes(a) ? null : "Pick one of the choices.";
    case "ticks": return Array.isArray(a) && a.length <= q.options.length && new Set(a).size === a.length && a.every((x) => typeof x === "string" && q.options.includes(x)) ? null : "Pick from the choices.";
    case "yesno": return a === "Yes" || a === "No" ? null : "Pick yes or no.";
    case "rating": return typeof a === "string" && /^[1-5]$/.test(a) ? null : "Pick a rating from 1 to 5.";
    case "date":
      if (typeof a !== "string" || !realDay(a)) return "Pick a date.";
      return q.notPast && a < today ? "Pick today or a day after today." : null;
    case "time": return typeof a === "string" && CLOCK.test(a) ? null : "Pick a time.";
    case "file": return typeof a === "object" && a !== null && !Array.isArray(a) ? null : "Add a file.";
  }
}

export function problemsFor(questions: Question[], answers: Record<string, unknown>, today?: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const x of questions) {
    const p = problemWith(x, answers[x.id], today);
    if (p) out[x.id] = p;
  }
  return out;
}

/** Tick answers as sent: text only, each once, at most one per choice. */
export const cleanTicks = (v: unknown[], max = MAX_OPTIONS): string[] =>
  [...new Set(v.filter((x): x is string => typeof x === "string"))].slice(0, max);

// ───────────────────────── files
/** "Photo.JPG" → "jpg" ("" when there is no ending) */
export const fileExt = (name: string) => (/\.([a-z0-9]{1,8})$/i.exec(name.trim())?.[1] ?? "").toLowerCase();
const HEIC = /^(heic|heif)$/;

export type FileIssue = "empty" | "heic" | "type" | "big";
/** What is wrong with a file, in one word (each gets its own message, see fileProblem). */
export function fileIssue(file: { size: number; type: string; name: string }): FileIssue | null {
  if (file.size === 0) return "empty";
  const ext = fileExt(file.name);
  if (HEIC.test(ext) || /^image\/hei[cf]/i.test(file.type)) return "heic";
  const kinds = FILE_KINDS[ext];
  // some phones and file apps give no type at all: the ending decides, and the server checks the first bytes
  if (!kinds || (file.type !== "" && !kinds.includes(file.type.toLowerCase()))) return "type";
  if (file.size > MAX_FILE_BYTES) return "big";
  return null;
}
export const FILE_MESSAGES: Record<FileIssue, string> = {
  empty: "That file is empty. Choose another one.",
  heic: "Photos saved as HEIC can’t be used here. On your phone, choose “Most compatible” in the Camera settings, or take a screenshot of the photo and send that.",
  type: "We can’t take that kind of file. Send a picture (JPG, PNG, WebP or GIF), a PDF or a Word document.",
  big: "That file is bigger than 3 MB. Choose a smaller one.",
};
/** The few words next to a file's size in the list ("too big", "wrong type"). */
export const FILE_SHORT: Record<FileIssue, string> = { empty: "empty", heic: "HEIC photo", type: "wrong type", big: "too big" };

export function fileProblem(file: { size: number; type: string; name: string }): string | null {
  const i = fileIssue(file);
  return i ? FILE_MESSAGES[i] : null;
}

/** The type a file is stored with: taken from its ending, never from the browser. */
export const storedType = (name: string) => FILE_KINDS[fileExt(name)]?.[0] ?? "application/octet-stream";

/**
 * Do the file's first bytes match its ending? A picture must start like a picture, a PDF like a PDF,
 * so a renamed program or web page can't come in as "photo.jpg".
 */
export function bytesMatch(name: string, b: Uint8Array): boolean {
  const at = (sig: number[], from = 0) => sig.every((x, i) => b[from + i] === x);
  const ascii = (s: string, from = 0) => at([...s].map((c) => c.charCodeAt(0)), from);
  switch (fileExt(name)) {
    case "png": return at([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "jpg": case "jpeg": return at([0xff, 0xd8, 0xff]);
    case "gif": return ascii("GIF87a") || ascii("GIF89a");
    case "webp": return ascii("RIFF") && ascii("WEBP", 8);
    case "pdf": return ascii("%PDF-");
    case "doc": return at([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    // a password-protected Word file starts like an old .doc, so both starts are fine
    case "docx": return at([0x50, 0x4b, 0x03, 0x04]) || at([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    default: return false;
  }
}

/** A file name that is safe to show and to keep: no folders, no odd characters, its ending kept, 120 letters at most. */
export function safeFileName(name: string): string {
  const ext = fileExt(name);
  const base = name.replace(/^.*[\\/]/, "").replace(/\.[^.]*$/, "")
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9 ._()-]+/g, "-").replace(/\s+/g, " ").replace(/^[-. ]+|[-. ]+$/g, "")
    .slice(0, 100) || "file";
  return ext ? `${base}.${ext}` : base;
}

// ───────────────────────── showing an answer
export function answerText(a: Answer | undefined): string {
  if (a === undefined || a === null) return "";
  if (Array.isArray(a)) return a.join(", ");
  if (typeof a === "object") return a.name;
  return String(a);
}

export const prettyDay = (iso: string) => {
  if (!DAY.test(iso)) return iso;
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
};
export const prettyTime = (t: string) => {
  const m = /^(\d{2}):(\d{2})$/.exec(t);
  if (!m) return t;
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "am" : "pm"}`;
};

/** How an answer reads on screen: dates and times in words, the rest as typed. */
export function shownAnswer(q: Question, a: Answer | undefined): string {
  const t = answerText(a);
  if (!t) return "";
  if (q.type === "date") return prettyDay(t);
  if (q.type === "time") return prettyTime(t);
  if (q.type === "amount") return prettyAmount(t);
  if (q.type === "rating") return `${t} out of 5`;
  return t;
}

/** The line shown for a response in the inbox: its first answered question. */
export function headline(questions: Question[], r: ResponseRow): { title: string; sub: string } {
  const answered = questions.filter((x) => !isEmpty(r.answers[x.id]) && x.type !== "file");
  const first = answered[0];
  const second = answered[1];
  return {
    title: first ? shownAnswer(first, r.answers[first.id]) || "New answer" : "New answer",
    sub: second ? shownAnswer(second, r.answers[second.id]) : "",
  };
}

// ───────────────────────── the summary charts
export type Summary =
  | { id: string; label: string; type: QType; kind: "bars"; total: number; bars: { label: string; count: number }[] }
  | { id: string; label: string; type: QType; kind: "rating"; total: number; average: number; bars: { label: string; count: number }[] }
  | { id: string; label: string; type: QType; kind: "number"; total: number; average: number; min: number; max: number }
  | { id: string; label: string; type: QType; kind: "text"; total: number; latest: string[] };

export function summarise(questions: Question[], rows: ResponseRow[]): Summary[] {
  const out: Summary[] = [];
  for (const x of questions) {
    const given = rows.map((r) => r.answers[x.id]).filter((a) => !isEmpty(a));
    const base = { id: x.id, label: x.label || "Untitled question", type: x.type, total: given.length };
    if (x.type === "yesno" || hasOptions(x.type)) {
      const labels = x.type === "yesno" ? ["Yes", "No"] : x.options;
      const tally = new Map(labels.map((l) => [l, 0]));
      for (const a of given) for (const v of Array.isArray(a) ? a : [a]) if (typeof v === "string" && tally.has(v)) tally.set(v, (tally.get(v) ?? 0) + 1);
      out.push({ ...base, kind: "bars", bars: labels.map((l) => ({ label: l, count: tally.get(l) ?? 0 })) });
    } else if (x.type === "rating") {
      const nums = given.map((a) => Number(a)).filter((n) => n >= 1 && n <= 5);
      const bars = [5, 4, 3, 2, 1].map((n) => ({ label: `${n} ${n === 1 ? "star" : "stars"}`, count: nums.filter((v) => v === n).length }));
      out.push({ ...base, kind: "rating", average: nums.length ? nums.reduce((s, n) => s + n, 0) / nums.length : 0, bars });
    } else if (x.type === "number") {
      const nums = given.map((a) => Number(a)).filter((n) => Number.isFinite(n));
      out.push({ ...base, kind: "number", average: nums.length ? nums.reduce((s, n) => s + n, 0) / nums.length : 0, min: nums.length ? Math.min(...nums) : 0, max: nums.length ? Math.max(...nums) : 0 });
    } else {
      out.push({ ...base, kind: "text", latest: given.slice(0, 3).map((a) => shownAnswer(x, a as Answer)) });
    }
  }
  return out;
}

/** Answers per day for the last `days` days (oldest first), in the viewer's day. */
export function perDay(rows: ResponseRow[], days: number, today: string): { day: string; count: number }[] {
  const list: { day: string; count: number }[] = [];
  const t = new Date(`${today}T12:00:00Z`).getTime();
  for (let i = days - 1; i >= 0; i--) list.push({ day: new Date(t - i * 86_400_000).toISOString().slice(0, 10), count: 0 });
  const at = new Map(list.map((d, i) => [d.day, i]));
  for (const r of rows) {
    const i = at.get(r.created_at.slice(0, 10));
    if (i !== undefined) list[i].count++;
  }
  return list;
}

/** The periods on a form's Summary (Figma G12a). */
export type SummaryPeriod = "7" | "30" | "90" | "all";
export const SUMMARY_PERIODS: [SummaryPeriod, string][] = [["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 90 days"], ["all", "All time"]];

/** The day an answer came in, in the owner's time zone ("YYYY-MM-DD"). */
export function dayIn(ts: string, tz: string) {
  try { return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ts)); }
  catch { return ts.slice(0, 10); }
}
const shiftDay = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const spanDays = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000) + 1;

/**
 * A form's Summary for one period: the answers in it, how many came in the same number of days before (null for
 * All time), and the bars for the chart. One bar a day; All time longer than four months uses one bar a week.
 */
export function summaryFor(rows: ResponseRow[], period: SummaryPeriod, today: string, tz: string) {
  const n = period === "all" ? null : Number(period);
  const day = new Map(rows.map((r) => [r.id, dayIn(r.created_at, tz)]));
  const first = rows.reduce((m, r) => (day.get(r.id)! < m ? day.get(r.id)! : m), today);
  const from = n ? shiftDay(today, -(n - 1)) : first;
  const inside = rows.filter((r) => { const d = day.get(r.id)!; return d >= from && d <= today; });
  const before = n ? rows.filter((r) => { const d = day.get(r.id)!; return d >= shiftDay(from, -n) && d < from; }).length : null;
  // the chart starts at least a week back, so a brand-new form still shows a row of days
  const chartFrom = n ? from : (spanDays(first, today) < 7 ? shiftDay(today, -6) : first);
  const span = spanDays(chartFrom, today);
  const step = span > 120 ? 7 : 1;
  const count = Math.ceil(span / step);
  const bars = Array.from({ length: count }, (_, i) => {
    const end = shiftDay(today, -(count - 1 - i) * step);
    const start = shiftDay(end, -(step - 1));
    return { start, end, count: inside.filter((r) => { const d = day.get(r.id)!; return d >= start && d <= end; }).length };
  });
  return { rows: inside, from, before, bars, step };
}

/**
 * The phone answer from the country code and the number box. A number typed with its own
 * country code ("+233 24 123 4567") is kept as typed; a leading 0 ("024…") is dropped, because
 * the country code takes its place.
 */
/** "233241234567" → "+233 241234567" (always a space after the code, so a spreadsheet keeps it as text). */
function withSpace(digits: string, cc?: string) {
  const c = cc ?? (/^(233|234)/.exec(digits)?.[1] ?? /^(1|7|2[0-9]{2}|[3-9][0-9]{1,2})/.exec(digits)?.[1] ?? "");
  return `+${c} ${digits.slice(c.length)}`.trim();
}

export function phoneAnswer(code: string, local: string): string {
  const t = local.trim();
  if (!t) return "";
  // a "0" typed after the country code is the trunk zero ("+233 (0)24…", "+2330241234567"): it does not belong in an international number
  if (t.startsWith("+")) return t.replace(/^(\+(?:233|234|254|255|256|27|221|225|237))[\s.-]*\(?0+\)?(?=[\s().-]*[1-9])/, "$1 ").replace(/\s{2,}/g, " ");
  // "00233241234567" and "233241234567" already carry their country code
  const plain = t.replace(/[\s().-]/g, "");
  if (/^00\d{10,}$/.test(plain)) return withSpace(plain.slice(2));
  const cc = code.replace(/\D/g, "");
  // the number was typed with the chosen country's code in front (nine or more digits follow it): don't double it
  if (/^(233|234)\d{9,10}$/.test(plain) && plain.length >= 12) return withSpace(plain);
  if (cc && /^\d+$/.test(plain) && plain.startsWith(cc) && plain.length >= cc.length + 9 && !plain.startsWith(`${cc}0`)) return withSpace(plain, cc);
  return `${code} ${t.replace(/^\(?0+\)?\s*/, "")}`;
}
