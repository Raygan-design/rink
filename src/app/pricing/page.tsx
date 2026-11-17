import { redirect } from "next/navigation";

/** Pricing now lives on the landing page. Old links keep working. */
export default function Pricing() {
  redirect("/#pricing");
}
