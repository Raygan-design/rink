import type { Metadata } from "next";
import { LegalPage, SUPPORT_EMAIL } from "@/components/legal/LegalPage";
import { socialTags } from "@/lib/seo";
import { CookieChoicesLink } from "@/components/CookieNotice";

export const metadata: Metadata = { title: "Privacy", description: "What Rink collects, why, and the choices you have.", alternates: { canonical: "/privacy" }, ...socialTags("Privacy · Rink", "What Rink collects, why, and the choices you have.", "/privacy") };

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy"
      intro="What we collect, why, and the choices you have."
      sections={[
        { title: "The short version", body: <p>We collect only what Rink needs to work. We do not sell your data, we do not run ads, and we do not store anyone&apos;s IP address.</p> },
        { title: "What we collect from you", body: <ul className="list-disc space-y-1 pl-5">
          <li>Your email and password (the password is stored scrambled, so not even we can read it).</li>
          <li>What you put on your page: name, bio, picture, links, colours and settings.</li>
          <li>If you sign in with Google, the name and email Google shares with us.</li>
        </ul> },
        { title: "What we collect about visitors", body: <>
          <p>When someone opens your page, taps one of your cards or opens one of your short links, we record the time, the country and city their network points to, their device, browser and operating system, the site or app they came from, and whether they came from a link or from a scanned QR code.</p>
          <p>We do not store the IP address. To count people we turn the IP address and browser details into a one-way code that changes every day, so a person cannot be followed from one day to the next or identified from it.</p>
          <p>We do not count robots, link previews (like the small picture a chat app makes when a link is pasted) or your own visits while you are signed in. You see all of this as analytics for your own page and links, and you can download it as a spreadsheet on plans that include it.</p>
        </> },
        { title: "Cookies", body: <ul className="list-disc space-y-1 pl-5">
          <li>A sign-in cookie that keeps you logged in.</li>
          <li>A small cookie in your own browser that remembers your time zone, so your charts start each day at your midnight. It holds nothing else.</li>
          <li>Only if you press &ldquo;Accept all&rdquo; in the cookie notice: a small cookie on a visitor&apos;s browser that remembers they have seen a page, so a creator&apos;s Smart page can welcome them back. It holds no personal details. &ldquo;Only essential&rdquo; leaves it off.</li>
          <li>One cookie that remembers your choice in the notice, for 12 months. <CookieChoicesLink /></li>
        </ul> },
        { title: "Who helps us run Rink", body: <>
          <p>We use trusted services to run Rink. They handle data only for that job:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Supabase stores accounts and pages.</li>
            <li>Vercel hosts the website.</li>
            <li>Resend sends our emails, such as the link to confirm your address.</li>
          </ul>
          <p>We do not share your data with anyone else, unless the law makes us.</p>
        </> },
        { title: "How long we keep it", body: <p>We keep your account, your page and the visit and click history for as long as you have your account. When you ask us to close your account, we delete your page, links and that history.</p> },
        { title: "Your choices", body: <p>You can ask to see, fix or delete the data we hold about you at any time. Write to <a className="font-semibold text-ink underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> from the email on your account and we will reply.</p> },
        { title: "Children", body: <p>Rink is not meant for children too young to agree to these terms where they live. If you think a child has signed up, tell us and we will remove the account.</p> },
        { title: "Changes", body: <p>If we change how we use data in an important way, we will tell you before it starts.</p> },
      ]}
    />
  );
}
