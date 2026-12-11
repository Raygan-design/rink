/**
 * Where "Contact support" goes. It opens the person's own email app with a message already started, so nothing is
 * sent until they press send and we keep nothing. The subject and first line say where they pressed it.
 * Safe to import anywhere (screens and emails).
 */
export const SUPPORT_ADDRESS = "support@rinkbio.com";

export function supportMailto(subject: string, body: string, to: string = SUPPORT_ADDRESS): string {
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** What a started message says, by the screen it was started from. */
export const SUPPORT_FROM = {
  login: { subject: "Help logging in to Rink", body: "Hi Rink support, I am having trouble logging in." },
  signup: { subject: "Help signing up for Rink", body: "Hi Rink support, I am having trouble signing up." },
  forgot: { subject: "Help getting back into my Rink account", body: "Hi Rink support, I cannot get back into my account." },
} as const;

/** From a security email: its own subject is in the message so support knows which one it was. */
export const supportFromEmail = (emailSubject: string) => ({
  subject: `Help with my Rink account: ${emailSubject}`,
  body: `Hi Rink support, I got the email "${emailSubject}" and it wasn't me.`,
});
