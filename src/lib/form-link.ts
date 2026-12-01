import { secureToken } from "@/lib/invoice-link";

/**
 * A form's link is made by Rink, not taken from its name, so many forms can share one name
 * ("Untitled form", "Contact me") and a link can never clash with a name someone else chose:
 * rinkbio.com/f/k3m9x2qp. 8 letters and numbers, look-alikes (l, o, 0, 1, i) left out, so it is easy
 * to read out. The owner can swap it for their own ending later, under Share. (Server-only.)
 */
export const FORM_LINK_LENGTH = 8;
export const newFormSlug = () => secureToken(FORM_LINK_LENGTH);
