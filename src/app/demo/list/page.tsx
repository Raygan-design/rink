import { PublicPage } from "@/components/public/PublicPage";
import { demoBlocks, demoPage } from "@/lib/demo";

export const metadata = { title: "Demo page" };

/** The sample page (there is one layout, List). */
export default function Demo() {
  return <PublicPage page={demoPage("list")} blocks={demoBlocks()} />;
}
