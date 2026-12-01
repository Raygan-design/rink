import { AuthShell } from "@/components/auth/AuthShell";
import { Example } from "./Example";

export const metadata = { title: "Check your email (example)", robots: { index: false } };

/** The "Check your email" screen after sign-up, with an example address, to compare with Figma (E0c). Nothing is sent. */
export default function DemoCheckEmail() {
  return (
    <AuthShell mode="signup">
      <Example />
    </AuthShell>
  );
}
