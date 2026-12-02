import { LogOut } from "lucide-react";
import { requireUser } from "@/server/session";
import { signOutAction } from "@/app/actions";
import { Button, Card, PageHeader } from "@/components/ui";
import { PrivacyForm } from "@/components/forms/PrivacyForm";
import { DeleteAccount } from "@/components/forms/DeleteAccount";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Settings" description="Privacy, session and account controls." />
      <Card className="p-6">
        <h2 className="font-semibold text-navy-950">Privacy</h2>
        <PrivacyForm showInDirectory={user.showInDirectory} showMetrics={user.showMetrics} />
      </Card>
      <Card className="p-6">
        <h2 className="font-semibold text-navy-950">Connected X account</h2>
        <p className="mt-1 text-sm text-slate-600">
          Signed in as <strong>@{user.username}</strong> with X OAuth. We only have read access to your public profile and posts and never see your password. You can revoke access any time in X under Settings › Security › Connected apps.
        </p>
        <form action={signOutAction} className="mt-4">
          <Button variant="secondary" type="submit"><LogOut className="h-4 w-4" /> Sign out</Button>
        </form>
      </Card>
      <Card className="border-red-100 p-6">
        <h2 className="font-semibold text-red-700">Delete account</h2>
        <div className="mt-2">
          <DeleteAccount username={user.username} onDeletedAction={signOutAction} />
        </div>
      </Card>
    </div>
  );
}
