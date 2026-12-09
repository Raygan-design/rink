import type { Metadata } from "next";
import { LegalPage, SUPPORT_EMAIL } from "@/components/legal/LegalPage";
import { socialTags } from "@/lib/seo";
import { BRAND } from "@/lib/brand";
import { CookieChoicesLink } from "@/components/CookieNotice";

export const metadata: Metadata = { title: "Privacy", description: "What Rink collects, why, and the choices you have.", alternates: { canonical: "/privacy" }, ...socialTags("Privacy · Rink", "What Rink collects, why, and the choices you have.", "/privacy") };

const mail = <a className="font-semibold text-ink underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>;
const ul = "list-disc space-y-1 pl-5";
const b = "font-semibold text-ink";

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy"
      intro="What we collect, why, who sees it, and the choices you have."
      sections={[
        { title: "The short version", body: <ul className={ul}>
          <li>We collect only what Rink needs to work.</li>
          <li>We do not sell your data, we do not run ads, and Rink does not store anyone&apos;s IP address with their visits or clicks. Our hosting providers keep their own short-term technical logs, under their own policies.</li>
          <li>Your page is public. Anything you put on it can be seen by anyone who opens it.</li>
          <li>If you collect answers with a form, the answers go to you. You are in charge of them, and we look after them for you.</li>
        </ul> },
        { title: "Who we are", body: <>
          <p>Rink ({BRAND.host}) is run from Ghana. It lets creators and small businesses make a link-in-bio page, send invoices and collect answers with forms. It also has short links and click stats, and you can make a QR code for a link if you need one.</p>
          <p>There are two roles, and it helps to know which one applies to you:</p>
          <ul className={ul}>
            <li><b className={b}>Rink decides how the data is used</b> for the accounts of the people who sign up, and for visit and click stats.</li>
            <li><b className={b}>The creator decides how the data is used</b> for what visitors put into a creator&apos;s form, and for the client details a creator puts on an invoice. There, Rink only stores the data and passes it to the creator on their behalf. If you filled in someone&apos;s form, please ask that creator about your answers. If you cannot reach them, write to us and we will help.</li>
          </ul>
        </> },
        { title: "What we collect from people with an account", body: <ul className={ul}>
          <li><b className={b}>Account details:</b> your email, your phone number if you add one, and your password (the password is stored scrambled, so not even we can read it). If you sign in with Google, the name and email Google shares with us. If you turn on two-step sign-in, the secret for your authenticator app and your backup codes, both stored scrambled or protected.</li>
          <li><b className={b}>Your page:</b> your name, bio, picture, links, cards, colours and settings, and the details of any invoices and forms you make.</li>
          <li><b className={b}>Plan and payment details:</b> which plan you have, your country, and how you pay: the kind of method, the last four digits of a card or mobile money number, and the receipts. Our payment provider takes the payment, and we never see or keep your full card number or mobile money PIN.</li>
          <li><b className={b}>Messages from us:</b> we keep a record of the emails we send you, such as sign-in links and receipts, so we can fix delivery problems.</li>
          <li><b className={b}>How you use Rink:</b> basic technical information, such as your browser, device and the time you used the service, to keep the service secure and fix problems.</li>
        </ul> },
        { title: "What we collect about visitors", body: <>
          <p>When someone opens a page, taps a card or opens a short link, we record the time, the country and city their network points to, their device, browser and operating system, the site or app they came from, and whether they came from a link or from a scanned QR code.</p>
          <p>Some cards on a page show content from other services, such as YouTube, Spotify, SoundCloud, Apple Music, Vimeo or TikTok. These load only when a visitor taps play, and then that service sees the visitor’s connection (including their IP address) under its own privacy policy. Video cards may also show a small picture that comes from the video service.</p>
          <p>Rink does not store the IP address with a visit or a click. (Our hosting providers keep their own server logs.) To count people we turn the IP address and browser details into a one-way code that changes every day, so a person cannot be followed from one day to the next or identified from it. The free link shortener on the homepage does the same with the address of whoever makes a link, only to apply its daily limit.</p>
          <p>We do not count robots, link previews (like the small picture a chat app makes when a link is pasted) or your own visits while you are signed in. You see all of this as stats for your own page and links, and you can download it as a spreadsheet on plans that include it.</p>
        </> },
        { title: "What we hold for forms and invoices", body: <ul className={ul}>
          <li><b className={b}>Form answers:</b> whatever a visitor types into a form, including names, phone numbers, emails and any files or photos they upload. We keep a small record of how many answers come from one connection each hour, as a code that cannot be traced back to a person, to stop spam.</li>
          <li><b className={b}>Invoices:</b> the client name, contact details, amounts and notes a creator types in. A client who opens an invoice can add an amount or a reference.</li>
          <li>Please do not put card numbers, PINs, passwords or one-time codes in a form or an invoice.</li>
        </ul> },
        { title: "Why we use it", body: <>
          <p>We use personal information for these reasons, and the law lets us because we need it to give you the service you asked for, because it is in the interest of running a safe and useful service, because the law requires it, or because you agreed:</p>
          <ul className={ul}>
            <li>to make your account, keep you signed in and give you the service;</li>
            <li>to show your page, take people to your short links, and give you stats;</li>
            <li>to take payments for paid plans and keep records;</li>
            <li>to email you about your account, security and changes, and to send the emails you ask for, such as form answers;</li>
            <li>to keep Rink secure, stop spam, scams and abuse, and enforce our <a className="font-semibold text-ink underline" href="/terms">terms</a>;</li>
            <li>to fix problems and improve Rink;</li>
            <li>to follow the law.</li>
          </ul>
        </> },
        { title: "Cookies", body: <ul className={ul}>
          <li>A sign-in cookie that keeps you logged in.</li>
          <li>A small cookie in your own browser that remembers your time zone, so your charts start each day at your midnight. It holds nothing else.</li>
          <li>A small cookie that remembers a form has already been answered from that browser, when a creator allows only one answer per person.</li>
          <li>Only if you press &ldquo;Accept all&rdquo; in the cookie notice: a small cookie on a visitor&apos;s browser that remembers they have seen a page, so a creator&apos;s Smart page can welcome them back. It holds no personal details. &ldquo;Essential only&rdquo; leaves it off.</li>
          <li>Inside your signed-in dashboard only, we use PostHog to count which screens and features are used, so we can improve Rink. It keeps a small identifier in your browser and sees an anonymous account number, not your name, email, phone number or invoice details. It is never used on public pages, short links or forms.</li>
          <li>One cookie that remembers your choice in the notice, for 12 months. <CookieChoicesLink /></li>
        </ul> },
        { title: "Who we share it with", body: <>
          <p>We do not sell personal information. We share it only like this:</p>
          <ul className={ul}>
            <li><b className={b}>Services that help us run Rink.</b> Supabase stores accounts, pages and answers. Vercel hosts the website. Resend sends our emails. PostHog counts feature use inside the dashboard. Sentry tells us when something breaks (error reports with the page address and the technical details of the error, never your password, cookies or what you typed). Neon and GitHub hold our private backup copies (see &ldquo;How long we keep it&rdquo;). Our payment provider takes payments. They handle data only to do that job for us.</li>
            <li><b className={b}>Creators.</b> Form answers go to the creator whose form it is. Your public page is visible to everyone.</li>
            <li><b className={b}>The law and safety.</b> If the law or a court says we must, or if we need to protect people from harm or fraud.</li>
            <li><b className={b}>If Rink is sold or joins another business.</b> Your information may move with it, and we will tell you first.</li>
          </ul>
          <p>Links on a page take people to other sites and apps. We do not control them, so please read their own privacy policies.</p>
        </> },
        { title: "Where the data is kept", body: <p>Rink&apos;s service providers keep and process data on servers that may be outside Ghana. When data leaves Ghana, we use providers that protect it under written terms, and we take care that it is still looked after properly.</p> },
        { title: "How long we keep it", body: <p>We keep your account, your page and the visit and click history for as long as you have your account. When you delete your account, your page is hidden at once and you have 14 days to change your mind by logging in; after that we delete your page, links, forms, answers and that history, apart from private backup copies and records we must keep by law, such as payment receipts. Backups: we keep a nightly copy of the database with a separate provider for 7 days, and a copy of uploaded pictures for 30 days, so we can recover from a failure. Deleted data can stay in those copies until they expire, and is not used for anything else. Form answers a creator deletes are deleted for good too. Visitor stats older than your plan shows may be removed.</p> },
        { title: "How we keep it safe", body: <p>We protect data with sign-in checks, optional two-step sign-in, scrambled passwords, encrypted connections and limits that stop people from guessing or flooding. No service is perfectly safe, so please use a strong password that you use nowhere else. If something goes wrong that puts your information at risk, we will tell you and the right authority as the law requires.</p> },
        { title: "Your choices and rights", body: <>
          <p>You can ask us to:</p>
          <ul className={ul}>
            <li>show you the personal information we hold about you;</li>
            <li>fix it if it is wrong;</li>
            <li>delete it, or close your account;</li>
            <li>stop using it in a way you object to, or take back an agreement you gave.</li>
          </ul>
          <p>Write to {mail} from the email on your account. We may ask you to prove it is you, and we will reply within 30 days. You can change most of your details yourself in Settings. For something a visitor typed into a creator&apos;s form, please ask that creator first.</p>
          <p>If you are not happy with our answer, you can complain to the Data Protection Commission of Ghana, or to the data protection authority where you live.</p>
        </> },
        { title: "Children", body: <p>Rink is not meant for children under 13, and we do not knowingly collect their information. Under 18, a parent or guardian should agree to our terms for you. If you think a child has signed up, or has been put on a page without a parent knowing, tell us and we will remove it. Creators must not ask children for personal information in a form.</p> },
        { title: "Changes", body: <p>If we change how we use data in an important way, we will tell you before it starts, by email or on the site. The date at the top shows when this page was last updated.</p> },
        { title: "Contact", body: <p>Questions about privacy, or want to use one of your rights? Write to {mail}.</p> },
      ]}
    />
  );
}
