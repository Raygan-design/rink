import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { ReportForm } from "./ReportForm";
import { kindFrom, targetFrom, type ReportKind } from "./reasons";

export const metadata: Metadata = { title: "Report something", description: "Tell us about a Rink short link, page, form or invoice that is a scam, malware or otherwise harmful.", robots: { index: false, follow: true } };

/** /report?link=abc, ?page=name, ?form=slug or ?invoice=slug fills the box in. Anything that does not look right is dropped. */
export default async function Report({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  let kind: ReportKind = "link";
  let initial = "";
  for (const k of ["link", "page", "form", "invoice"] as const) {
    const raw = typeof sp[k] === "string" ? (sp[k] as string).slice(0, 200) : "";
    const t = raw ? targetFrom(k, raw) : null;
    if (t) { kind = kindFrom(k); initial = t; break; }
  }
  return (
    <LegalPage
      title="Report something"
      dated={false}
      intro="See a short link, page, form or invoice that is a scam, spreads malware or is harmful? Tell us and a person will look at it."
      sections={[{ title: "Send a report", body: <ReportForm initialKind={kind} initial={initial} /> }]}
    />
  );
}
