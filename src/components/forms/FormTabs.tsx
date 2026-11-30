import { Suspense, type ReactNode } from "react";
import { Notifications } from "@/components/dashboard/Notifications";
import { NotificationBell } from "@/components/dashboard/NotificationBell";
import { FormDraftProvider } from "@/components/forms/FormDraft";
import { FormTopBar } from "@/components/forms/FormTopBar";
import { demoNotes } from "@/lib/demo-dash";
import type { FormRow } from "@/lib/forms";

export type FormTab = "questions" | "responses" | "look" | "share";

/**
 * The frame of one form's screens (Figma G6 to G12): a bar with a way back to Forms, the form's name and whether it is open,
 * its four tabs, Preview and Share, and then the screen. The form is held here so the bar and the screen always agree.
 */
export function FormPage({ form, on, unread = 0, demo, children }: { form: FormRow; on: FormTab; unread?: number; demo?: boolean; children: ReactNode }) {
  const bell = demo
    ? <NotificationBell notes={demoNotes()} newCount={demoNotes().filter((n) => n.isNew).length} />
    : <Suspense fallback={null}><Notifications /></Suspense>;
  return (
    <FormDraftProvider form={form} demo={demo}>
      <FormTopBar on={on} unread={unread} demo={demo} bell={bell} />
      {children}
    </FormDraftProvider>
  );
}
