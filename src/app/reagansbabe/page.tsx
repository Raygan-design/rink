import { SampleRedirect } from "@/app/reagansbabe/SampleRedirect";

export const metadata = { title: "Reagan’s Babe isn't real", robots: { index: false } };

/** The made-up person in every example on the site. See SampleRedirect. */
export default function SamplePerson() {
  return <SampleRedirect />;
}
