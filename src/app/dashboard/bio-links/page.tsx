import { redirect } from "next/navigation";

/**
 * "Link tracking" is no longer a screen of its own: Links is only short links, and each link has its own numbers.
 * Old addresses and bookmarks land on Links. The place links people already shared (rinkbio.com/you/ig ...) keep
 * working and still count, and the old screen's code stays in components/links/BioLinksScreen.tsx.
 */
export default function BioLinksGone() {
  redirect("/dashboard/links");
}
