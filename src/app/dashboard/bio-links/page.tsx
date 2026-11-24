import { redirect } from "next/navigation";

/**
 * "Link tracking" is no longer a screen of its own: Links is only short links, and each link has its own numbers.
 * Old addresses and bookmarks land on Links. The place links people already shared (rinkbio.com/you/ig ...) keep
 * working and still count. (The old screen was removed; it is in the git history if it is ever wanted back.)
 */
export default function BioLinksGone() {
  redirect("/dashboard/links");
}
