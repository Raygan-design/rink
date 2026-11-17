import { signOut } from "@/app/(auth)/actions";
import { CopyButton } from "@/components/CopyButton";
import { Button, Card, PageHeader } from "@/components/ui";
import { pageUrl } from "@/lib/brand";
import { requirePage } from "@/lib/session";

export const metadata = { title: "Settings" };

export default async function Settings() {
  const { user, page } = await requirePage();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" />
      <div className="space-y-5">
        <Card title="Account">
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div><dt className="text-xs font-medium text-muted">Email</dt><dd className="mt-1 font-semibold">{user.email}</dd></div>
            <div><dt className="text-xs font-medium text-muted">Your link</dt><dd className="mt-1 flex items-center gap-1 font-semibold">{pageUrl(page.username).replace(/^https?:\/\//, "")}<CopyButton text={pageUrl(page.username)} /></dd></div>
          </dl>
        </Card>
        <form action={signOut}><Button kind="ghost">Log out</Button></form>
      </div>
    </div>
  );
}
