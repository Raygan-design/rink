import { DM_Sans, Fraunces, Inter, Playfair_Display, Poppins, Space_Grotesk } from "next/font/google";

const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter", display: "swap" });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--font-space-grotesk", display: "swap" });
const dmSans = DM_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-dm-sans", display: "swap", preload: false });
const poppins = Poppins({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700"], variable: "--font-poppins", display: "swap", preload: false });
const playfair = Playfair_Display({ subsets: ["latin", "latin-ext"], variable: "--font-playfair", display: "swap", preload: false });
const fraunces = Fraunces({ subsets: ["latin", "latin-ext"], variable: "--font-fraunces", display: "swap", preload: false });

/** Only Inter and Space Grotesk are preloaded on every page. The four page-design fonts (preload: false) are still
 *  downloaded, but only when a page actually uses them, so other pages do not pay for them. */
/** All font CSS variables, applied once on <html>. */
export const fontClasses = [inter, spaceGrotesk, dmSans, poppins, playfair, fraunces]
  .map((f) => f.variable)
  .join(" ");
