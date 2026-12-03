import type { Metadata } from "next";
import { LegalPage, SUPPORT_EMAIL } from "@/components/legal/LegalPage";
import { socialTags } from "@/lib/seo";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Terms of use", description: "The rules for using Rink, in plain words.", alternates: { canonical: "/terms" }, ...socialTags("Terms of use · Rink", "The rules for using Rink, in plain words.", "/terms") };

export default function Terms() {
  return (
    <LegalPage
      title="Terms of use"
      intro="Written in plain words on purpose."
      sections={[
        { title: "What Rink is", body: <p>Rink lets you build a link-in-bio page and make short links that count clicks. These terms are the agreement between you and Rink when you use {BRAND.host}. By creating an account or using a Rink page or short link, you agree to them.</p> },
        { title: "Your account", body: <>
          <p>Give us a real email address and keep your password safe. You are responsible for what happens on your account.</p>
          <p>You must be old enough to make this agreement where you live, or have a parent or guardian agree for you.</p>
        </> },
        { title: "Your content stays yours", body: <p>Everything you put on your page, including text, pictures and links, belongs to you. You let us store it and show it to the people who open your page, because that is the service. You promise you have the right to share what you post.</p> },
        { title: "What you may not do", body: <>
          <p>Do not use Rink for:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>scams, phishing or anything meant to trick people out of money or passwords;</li>
            <li>malware, or links that hide a harmful destination;</li>
            <li>content that is illegal, or that sexualises children;</li>
            <li>hate, threats or harassment;</li>
            <li>spam, or sending lots of traffic to a link to cause harm;</li>
            <li>pretending to be another person or business.</li>
          </ul>
        </> },
        { title: "Short links", body: <p>A short link sends people to the address you chose. You are responsible for where it goes. If a short link is reported or looks harmful, we may disable it and, if needed, show a warning page instead.</p> },
        { title: "Taking things down", body: <p>We can disable a link, hide a page or close an account that breaks these rules. Where we can, we will tell you why. You can also ask us to close your account at any time by writing to <a className="font-semibold text-ink underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p> },
        { title: "Plans and payments", body: <p>Rink is free to start. Paid plans, priced in Ghana cedis, are coming. Before anything you use today becomes paid, we will tell you first. When paid plans begin, their price, billing and cancellation rules will be shown clearly before you pay.</p> },
        { title: "The service as it is", body: <p>We work hard to keep Rink running, but we cannot promise it will never go down or never lose data. Keep your own copy of anything important. To the extent the law allows, Rink is not responsible for losses that come from using the service, other than where the law says we must be.</p> },
        { title: "Changes to these terms", body: <p>We may update these terms as Rink grows. When we make an important change we will tell you by email or on the site before it starts. If you keep using Rink after that, you accept the new terms.</p> },
        { title: "The law that applies", body: <p>These terms are governed by the laws of Ghana.</p> },
      ]}
    />
  );
}
