import type { FormListItem } from "@/lib/form-data";
import { DEFAULT_THEME } from "@/lib/types";
import { type FormRow, type Question, type ResponseRow } from "@/lib/forms";

/** Local only: sample forms and answers, so each Forms screen can be compared with Figma without a database. */
const q = (id: string, type: Question["type"], label: string, extra: Partial<Question> = {}): Question => ({ id, type, label, help: "", required: false, options: [], ...extra });
const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

export const DEMO_QUESTIONS: Question[] = [
  q("name", "short", "Your name", { required: true }),
  q("email", "email", "Your email", { required: true }),
  q("phone", "phone", "Phone number"),
  q("help", "choice", "What do you need help with?", { required: true, options: ["A new website", "Photos or video", "Something else"] }),
  q("days", "ticks", "Which days work for you?", { options: ["Weekdays", "Saturdays", "Sundays"] }),
  q("hear", "dropdown", "How did you hear about me?", { options: ["Instagram", "TikTok", "A friend", "Somewhere else"] }),
  q("worked", "yesno", "Have we worked together before?"),
  q("people", "number", "How many people?"),
  q("budget", "amount", "Your budget"),
  q("site", "url", "Your website"),
  q("day", "date", "Preferred date"),
  q("time", "time", "Preferred time"),
  q("rate", "rating", "How was your last visit?"),
  q("more", "long", "Tell me more"),
  q("file", "file", "Attach a reference photo"),
];

/** The page look the Figma forms are drawn with (Sunset). */
export const DEMO_THEME = { ...DEFAULT_THEME, bg: "#FBF4EC", accent: "#FF5A36", bgMode: "solid" as const, font: "space-grotesk" as const };

export const DEMO_FORM: FormRow = {
  id: "frm1", owner: "demo", slug: "contact", title: "Contact me", description: "Tell me what you need and I will reply within a day.",
  status: "open", questions: DEMO_QUESTIONS, look: { follow: true }, button_label: "Send my request",
  thank_you: "Thank you. I will reply on WhatsApp within a day.", closed_message: "Requests are closed for now. Check back next month.",
  template: "contact", max_answers: null, close_on: null, one_per_person: false, notify_email: true, created_at: ago(24 * 18), updated_at: ago(3),
};

export const demoForms = (): FormListItem[] => [
  { ...DEMO_FORM, answers: 42, unread: 3, last: ago(2), onPage: true },
  { ...DEMO_FORM, id: "frm2", slug: "book", title: "Studio booking request", template: "booking", created_at: ago(24 * 28), answers: 18, unread: 2, last: ago(30), onPage: true },
  { ...DEMO_FORM, id: "frm3", slug: "mixtape", title: "Mixtape waitlist", template: "waitlist", created_at: ago(24 * 33), answers: 236, unread: 0, last: ago(24 * 3 + 2), onPage: false },
  { ...DEMO_FORM, id: "frm4", slug: "feedback", title: "Customer feedback", status: "closed", template: "feedback", created_at: ago(24 * 58), answers: 64, unread: 0, last: ago(24 * 18), onPage: false },
  { ...DEMO_FORM, id: "frm5", slug: "tshirts", title: "T-shirt order request", status: "draft", template: "order", created_at: ago(1), answers: 0, unread: 0, last: null, onPage: false },
];

const PEOPLE: [string, string, string][] = [
  ["Ama Mensah", "Photos or video", "I am planning a small launch party and need photos of the room and the guests. Do you do evenings?"],
  ["Kofi Boateng", "A new website", "Quote for his shop"], ["Yaa Serwaa", "Something else", "Wedding in January"],
  ["Efua Owusu", "Photos or video", "Family shoot"], ["Kwesi Appiah", "A new website", "Portfolio"],
  ["Abena Tetteh", "Photos or video", "Product pictures"], ["Nii Lamptey", "Something else", "Music video"], ["Adwoa Asare", "A new website", "Restaurant menu"],
];
const HOURS = [2, 26, 30, 24 * 3 + 5, 24 * 5, 24 * 6, 24 * 18, 24 * 20];
export const demoResponses = (): ResponseRow[] =>
  PEOPLE.map(([name, help, more], i) => ({
    id: `r${i}`, form_id: "frm1", read_at: i < 3 ? null : ago(i), created_at: ago(HOURS[i]),
    answers: {
      name, email: `${name.split(" ")[0].toLowerCase()}@example.com`, phone: "+233 24 123 4567", help, days: ["Weekdays", "Saturdays"], hear: "Instagram",
      worked: i % 2 ? "Yes" : "No", people: String(2 + i), day: "2026-12-12", time: "10:00", rate: String(3 + (i % 3)), more,
      ...(i === 0 ? { file: { name: "moodboard.jpg", path: "frm1/x-moodboard.jpg", size: 1_258_000 } } : {}),
    },
  }));
