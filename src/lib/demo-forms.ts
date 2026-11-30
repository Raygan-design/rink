import type { FormListItem } from "@/lib/form-data";
import { type FormRow, type Question, type ResponseRow } from "@/lib/forms";

/** Local only: sample forms and answers, so each Forms screen can be compared with Figma without a database. */
const q = (id: string, type: Question["type"], label: string, extra: Partial<Question> = {}): Question => ({ id, type, label, help: "", required: false, options: [], ...extra });
const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

export const DEMO_QUESTIONS: Question[] = [
  q("name", "short", "Your name", { required: true }),
  q("email", "email", "Your email", { required: true, help: "We only use it to reply." }),
  q("phone", "phone", "WhatsApp number"),
  q("about", "long", "Tell us about the event"),
  q("guests", "number", "How many guests?"),
  q("type", "choice", "What kind of event is it?", { options: ["Wedding", "Birthday", "Corporate", "Other"] }),
  q("extras", "ticks", "What else do you need?", { options: ["Photos", "Video", "Drone", "Printing"] }),
  q("city", "dropdown", "Which city?", { options: ["Lagos", "Accra", "Nairobi", "Abuja"] }),
  q("first", "yesno", "Is this your first booking with us?"),
  q("rate", "rating", "How did you hear about us? Rate our Instagram"),
  q("day", "date", "Day of the event", { required: true }),
  q("time", "time", "Start time"),
  q("file", "file", "A reference photo"),
];

export const DEMO_FORM: FormRow = {
  id: "frm1", owner: "demo", slug: "book-zuri", title: "Book Zuri", description: "Tell me about your event and I will reply within a day.",
  status: "open", questions: DEMO_QUESTIONS, look: { follow: true }, button_label: "Send my request",
  thank_you: "Thank you. I will reply on WhatsApp within a day.", closed_message: "Bookings are closed for now. Check back next month.",
  template: "booking", created_at: ago(24 * 20), updated_at: ago(3),
};

export const demoForms = (): FormListItem[] => [
  { ...DEMO_FORM, answers: 14, unread: 3, last: ago(2) },
  { ...DEMO_FORM, id: "frm2", slug: "waitlist", title: "Join the waitlist", template: "waitlist", answers: 48, unread: 0, last: ago(30) },
  { ...DEMO_FORM, id: "frm3", slug: "feedback", title: "Tell us what you think", status: "closed", template: "feedback", answers: 0, unread: 0, last: null },
];

const NAMES = ["Ayo Bello", "Kofi Mensah", "Amara Obi", "Wanjiru Kamau", "Tunde Ade", "Efua Quaye"];
export const demoResponses = (): ResponseRow[] =>
  NAMES.map((name, i) => ({
    id: `r${i}`, form_id: "frm1", read_at: i < 2 ? null : ago(i), created_at: ago(2 + i * 9),
    answers: {
      name, email: `${name.split(" ")[0].toLowerCase()}@example.com`, phone: "+2348012345678",
      about: "A garden wedding with about eighty guests. We want relaxed photos and a short highlight video.",
      guests: String(40 + i * 15), type: ["Wedding", "Birthday", "Corporate", "Wedding", "Other", "Wedding"][i],
      extras: i % 2 ? ["Photos", "Video"] : ["Photos"], city: ["Lagos", "Accra", "Nairobi", "Abuja", "Lagos", "Accra"][i],
      first: i % 3 ? "Yes" : "No", rate: String(3 + (i % 3)), day: "2027-02-1" + (i + 1), time: "15:30",
      ...(i === 0 ? { file: { name: "venue.jpg", path: "frm1/x-venue.jpg", size: 480_000 } } : {}),
    },
  }));
