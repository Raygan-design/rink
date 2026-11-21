import { redirect } from "next/navigation";

/** You are live now opens as a modal over Home (Figma E4); old links land there. */
export default function Welcome() {
  redirect("/dashboard?welcome=1");
}
