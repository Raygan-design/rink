import type { Metadata } from "next";
import { LegalPage, SUPPORT_EMAIL } from "@/components/legal/LegalPage";
import { socialTags } from "@/lib/seo";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Terms of use", description: "The rules for using Rink, in plain words.", alternates: { canonical: "/terms" }, ...socialTags("Terms of use · Rink", "The rules for using Rink, in plain words.", "/terms") };

const mail = <a className="font-semibold text-ink underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>;
const ul = "list-disc space-y-1 pl-5";
const b = "font-semibold text-ink";

export default function Terms() {
  return (
    <LegalPage
      title="Terms of use"
      intro="Please read them before you use Rink."
      sections={[
        { title: "1. Welcome to Rink", body: <>
          <p>Rink is run from Ghana. These terms are the agreement between you and Rink when you use {BRAND.host} and anything on it: your link-in-bio page, invoices, forms, short links, click and visit stats, Smart page rules and QR codes you can make for your links. We call all of this &ldquo;Rink&rdquo; or &ldquo;the service&rdquo;.</p>
          <p>By creating an account, or by using a Rink page, short link, invoice or form, you agree to these terms and to our <a className="font-semibold text-ink underline" href="/privacy">Privacy page</a>. If you do not agree, please do not use Rink.</p>
        </> },
        { title: "2. Changes to these terms", body: <>
          <p>Rink will keep growing, so we may change these terms or the service. If a change makes things worse for you in an important way, we will tell you by email or on the site at least 30 days before it starts, unless we must act sooner for safety or to follow the law.</p>
          <p>If you keep using Rink after a change starts, you accept it. If you do not accept it, you can close your account.</p>
        </> },
        { title: "3. Your account", body: <>
          <ul className={ul}>
            <li>You must be old enough to make this agreement where you live, and never younger than 13. If you are under 18, a parent or guardian must agree to these terms for you, and must be the one who agrees to any paid plan.</li>
            <li>Give us a real email address and true details, and keep them up to date.</li>
            <li>Keep your password, sign-in codes and backup codes safe. You are responsible for what happens on your account, so tell us at once if someone else has got into it.</li>
            <li>An account is for one person or one business. You may not sell, rent or give your account to someone else.</li>
            <li>Do not make accounts with bots or scripts, or make many accounts to get around a limit.</li>
          </ul>
          <p>We send important notices about your account, such as security alerts and changes to these terms, to the email on your account.</p>
        </> },
        { title: "4. Your username", body: <>
          <p>Your username is part of your page address ({BRAND.host}/yourname). It must not copy someone else&apos;s name, brand or trademark, and you may not hold names only to resell them or to block other people.</p>
          <p>If a name is reported and looks like copying or pretending to be someone else, we may ask you to change it, or we may change it or give it to the rightful owner. If a free account has not been used for a long time, we may email you and then free up the name.</p>
          <p>To report a name, a page or a link, use the <a className="font-semibold text-ink underline" href="/report">Report a link</a> page or write to {mail}.</p>
        </> },
        { title: "5. Plans and payments", body: <>
          <p>Rink is free to start, with no card needed. We also offer paid plans (today called Starter and Pro) with more features. What each plan includes, and its price, is shown in the pricing section and in Settings before you pay.</p>
          <ul className={ul}>
            <li><b className={b}>Paying.</b> You can pay monthly or yearly. Prices are in US dollars. You pay in US dollars with a card, or in Ghana cedis (at a fixed rate shown before you pay) with mobile money in Ghana. Payments are handled by our payment provider, and Rink never sees or keeps your full card number or mobile money PIN.</li>
            <li><b className={b}>Opening soon.</b> Paid plans are opening step by step. Until paid plans are open for you, picking one only saves your choice, and nothing is charged. We will tell you when you can pay, and we will never charge you without a clear step where you confirm the price.</li>
            <li><b className={b}>Renewing.</b> A paid plan renews at the end of each period until you cancel. We charge the way of paying you chose.</li>
            <li><b className={b}>If a payment fails.</b> We will tell you and try again. You keep your plan for a short grace period, 7 days at the time of writing. If we still cannot take the payment, your page moves to Free. Nothing is deleted, but features that are only on a paid plan stop working.</li>
            <li><b className={b}>Cancelling.</b> You can cancel any time in Settings. You keep the plan until the end of the period you already paid for, and then your page moves to Free.</li>
            <li><b className={b}>Refunds.</b> We do not refund the part of a period you have already used. We do refund a payment taken by mistake, taken twice, or taken after you cancelled in time, and we follow any refund rights the law gives you.</li>
            <li><b className={b}>Price changes.</b> If we change a price, we will tell you at least 30 days before it applies to you.</li>
            <li><b className={b}>Taxes.</b> Where tax applies to what you buy from us, you pay it. You are responsible for the tax on your own income.</li>
          </ul>
        </> },
        { title: "6. Your content", body: <>
          <p>&ldquo;Your content&rdquo; is everything you put on Rink: text, pictures, links, form questions, invoices and anything else you add. It stays yours.</p>
          <p>You promise that:</p>
          <ul className={ul}>
            <li>you made it, or you have the right to share it;</li>
            <li>it is true and not misleading, and it does not break the law or anyone&apos;s rights (including copyright, privacy and trademark rights);</li>
            <li>it follows the rules in section 9.</li>
          </ul>
        </> },
        { title: "7. What we may do with your content", body: <>
          <p>To run Rink, we need to store your content, copy it, resize pictures and show it to the people who open your page, link or form. So you give us a worldwide, non-exclusive licence to host and show your content for that purpose only. The licence ends when you delete the content or your account, apart from short-lived backups and copies we must keep for legal reasons.</p>
          <p>We will not use your name, picture or content to advertise Rink without asking you first.</p>
          <p>We can remove or limit content that breaks these terms or the law, as explained in section 11.</p>
        </> },
        { title: "8. Your responsibility to your visitors, clients and customers", body: <>
          <p>When you use Rink to reach other people, you are responsible for how you deal with them.</p>
          <ul className={ul}>
            <li><b className={b}>Your page and short links.</b> You are responsible for what is on your page and where each short link sends people.</li>
            <li><b className={b}>Forms.</b> If you collect answers, you decide what to ask and what to do with the answers. You must have a good reason to ask for each piece of personal information, tell people why you are asking, and look after the answers. For the personal information of the people who fill in your forms, you are the one in charge of it, and Rink only stores it and passes it to you on your behalf. Follow the data protection law that applies to you, such as Ghana&apos;s Data Protection Act, 2012 (Act 843). Do not ask for card numbers, PINs, passwords or one-time codes in a form.</li>
            <li><b className={b}>Invoices.</b> An invoice is between you and your client. Rink helps you write it, share it and mark whether it is paid. Rink does not take, hold or guarantee your client&apos;s payment, does not check that an amount is right, and is not your accountant or your bank. You are responsible for what the invoice says, for the tax on it and for any money you are owed. If you switch on automatic reminders, Rink emails your client for you using the email you entered, and you confirm you are allowed to contact them. Rink limits how many reminders one account can send each day.</li>
            <li><b className={b}>Selling and promising.</b> If you sell something or take bookings or orders through your page or forms, the deal is between you and the buyer. Rink is not part of it.</li>
          </ul>
        </> },
        { title: "9. What you may not do", body: <>
          <p>Do not use Rink for:</p>
          <ul className={ul}>
            <li>scams, phishing, or anything meant to trick people out of money, passwords or codes;</li>
            <li>malware, or links that hide a harmful destination;</li>
            <li>content that is illegal, or that sexualises children;</li>
            <li>hate, threats, harassment or sharing someone&apos;s private information to hurt them;</li>
            <li>spam, or sending lots of traffic to a link to cause harm;</li>
            <li>pretending to be another person or business;</li>
            <li>collecting information from people in a sneaky or unfair way;</li>
            <li>copying other people&apos;s work without the right to.</li>
          </ul>
          <p>Also, do not try to break or overload Rink, get around its limits or security, collect data from it with automated tools, or use someone else&apos;s account.</p>
        </> },
        { title: "10. Short links and stats", body: <>
          <p>A short link sends people to the address you chose. If a short link is reported or looks harmful, we may disable it and show a warning page instead.</p>
          <p>Rink counts visits and clicks to give you stats. How we count, and what we record about visitors, is explained on the <a className="font-semibold text-ink underline" href="/privacy">Privacy page</a>. The numbers are a good guide, not a promise: we filter out robots and previews, but we cannot guarantee that every count is exact.</p>
        </> },
        { title: "11. Taking things down, suspending and closing accounts", body: <>
          <p>We can disable a link, hide a page or form, or suspend or close an account if you break these terms, if the law or a court says we must, or if we need to protect people or Rink. Where we can, we will tell you why. We may act without notice when there is a risk of harm, such as a scam or a legal order.</p>
          <p>If you think we made a mistake, write to {mail} within 30 days and we will look again.</p>
          <p>You can close your account at any time in Settings, or by writing to {mail}. Closing an account hides your page straight away. You have 14 days to log in and press Keep my account; after that your page, links, forms, answers and history are deleted and this cannot be undone, so download what you need first. If we close your account for breaking these terms, we do not refund the period you already paid for.</p>
        </> },
        { title: "12. Feedback and early features", body: <p>If you send us ideas or feedback, we may use them freely, without paying you or crediting you. Features marked &ldquo;Soon&rdquo; or &ldquo;Beta&rdquo; are early. They may change, break or be removed.</p> },
        { title: "13. Rink and its brand", body: <p>We give you a limited licence to use Rink as these terms allow. You may not copy or resell the service, take it apart, or use the Rink name, logo or design in a way that suggests you are Rink. Rink, its code and its design belong to us. Free pages show a small &ldquo;Made with Rink&rdquo; footer.</p> },
        { title: "14. Other services", body: <p>Rink links to and works with other services, such as WhatsApp, Instagram, TikTok, YouTube, Spotify and Google sign-in. We do not control them, and they have their own rules and privacy practices. Any problem with them, or with a payment you make to someone else through a link, is between you and them.</p> },
        { title: "15. The service as it is", body: <>
          <p>We work hard to keep Rink running, but we cannot promise it will never go down or never lose data. We give the service &ldquo;as it is&rdquo; and &ldquo;as available&rdquo;. Keep your own copy of anything important.</p>
          <p>To the extent the law allows, we are not responsible for losses that come from using Rink, such as lost profit, lost data or a lost sale. Where the law does hold us responsible, what we owe you is limited to what you paid us in the 12 months before the problem, or GH₵100 if you paid nothing. Nothing in these terms takes away rights the law gives you and that cannot be taken away.</p>
        </> },
        { title: "16. Privacy", body: <p>How we collect and use personal information is explained on our <a className="font-semibold text-ink underline" href="/privacy">Privacy page</a>. It is part of this agreement.</p> },
        { title: "17. The law that applies", body: <p>These terms are governed by the laws of Ghana. If we have a disagreement, please write to {mail} first so we can try to sort it out. If we cannot, the courts of Ghana will decide it. If a part of these terms is found not to work, the rest still applies. If we do not use a right straight away, we have not given it up.</p> },
        { title: "18. Contact", body: <p>Questions about these terms? Write to {mail}.</p> },
      ]}
    />
  );
}
