import { PublicPage } from "@/components/public/PublicPage";
import { authSample } from "@/lib/demo";

export default function Page() {
  const sample = authSample();
  return <PublicPage page={sample.page} blocks={sample.blocks} greeting={sample.greeting} />;
}
