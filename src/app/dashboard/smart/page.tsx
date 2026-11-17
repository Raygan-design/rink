import { redirect } from "next/navigation";

/** Smart now lives inside the Page editor. */
export default function Smart() {
  redirect("/dashboard/editor?mode=smart");
}
