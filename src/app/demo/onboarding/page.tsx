import { OnboardingFlow } from "@/components/onboarding/OnboardingFlow";

export const metadata = { title: "Onboarding demo" };

/** Preview of the setup flow without logging in. Publishing needs a real account. */
export default function OnboardingDemo() {
  return <OnboardingFlow defaultName="Zuri Bloom" demo />;
}
