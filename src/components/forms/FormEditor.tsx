"use client";

import { FormLookTab } from "@/components/forms/FormLookTab";
import { FormQuestions } from "@/components/forms/FormQuestions";
import { FormShare } from "@/components/forms/FormShare";
import type { FillOwner } from "@/components/forms/FormFill";
import type { Theme } from "@/lib/types";

export type EditorTab = "questions" | "look" | "share";

/** The screen under a form's bar: Questions, Design or Share (Figma G6, G7, G8), on the soft grey background all three share. */
export function FormEditor({ tab, theme, owner, siteUrl, onPage = false, canHideCredit = true, canQr = true, demoAnswers }: { /** demo only: pretend the form has this many answers */ demoAnswers?: number; tab: EditorTab; theme: Theme; owner: FillOwner; siteUrl: string; onPage?: boolean; canHideCredit?: boolean; canQr?: boolean }) {
  return (
    <div className="-mb-24 min-h-[calc(100dvh-112px)] bg-subtle pb-24 md:mb-0 md:min-h-[calc(100dvh-64px)] md:pb-0">
      {tab === "questions" && <FormQuestions theme={theme} demoAnswers={demoAnswers} />}
      {tab === "look" && <FormLookTab theme={theme} owner={owner} canHideCredit={canHideCredit} billing="/dashboard/settings?tab=billing" />}
      {tab === "share" && <FormShare siteUrl={siteUrl} ownerName={owner.name} onPage={onPage} canQr={canQr} />}
    </div>
  );
}
