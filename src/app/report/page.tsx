import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { ReportForm } from "./ReportForm";

export const metadata: Metadata = { title: "Report a link", description: "Tell us about a Rink short link that is a scam, malware or otherwise harmful." };

export default async function Report({ searchParams }: { searchParams: Promise<{ link?: string }> }) {
  const { link } = await searchParams;
  return (
    <LegalPage
      title="Report a link"
      dated={false}
      intro="See a short link that is a scam, spreads malware or is harmful? Tell us and we will look at it."
      sections={[{ title: "Send a report", body: <ReportForm initial={link} /> }]}
    />
  );
}
