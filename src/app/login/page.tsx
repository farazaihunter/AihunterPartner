import { redirect } from "next/navigation";
import { FlaskConical, Lock } from "lucide-react";
import { auth } from "@/auth";
import { isTestAuthEnabled } from "@/lib/test-auth";
import { signInWithX, testSignIn } from "@/app/actions";
import { Alert, Button, Card, Logo } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  suspended: "Your account is suspended. Contact the community admins if you think this is a mistake.",
  OAuthCallbackError: "X sign-in was cancelled or failed. Please try again.",
  OAuthSignin: "Could not start X sign-in. Please try again.",
  AccessDenied: "Access denied.",
  Configuration: "Sign-in is not configured yet (missing X app credentials).",
  test: "Test sign-in failed. Check the form values.",
  unavailable: "That sign-in method is not available.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await auth();
  const { error } = await searchParams;
  if (session?.user?.id && !error) redirect("/dashboard");
  const testAuth = isTestAuthEnabled();

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-white to-slate-100 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <Card className="p-8">
          <h1 className="text-xl font-semibold text-navy-950">Join the creator network</h1>
          <p className="mt-1 text-sm text-slate-500">Sign in with X. We verify your account automatically from your public X metrics.</p>
          {error && (
            <div className="mt-4">
              <Alert tone="red">{ERRORS[error] ?? "Sign-in failed. Please try again."}</Alert>
            </div>
          )}
          <form action={signInWithX} className="mt-6">
            <Button type="submit" className="w-full py-3">
              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden>
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
              Continue with X
            </Button>
          </form>
          <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500">
            <Lock className="h-3.5 w-3.5" /> Read-only access to your public profile and posts. We never see your password.
          </p>
        </Card>

        {testAuth && (
          <Card className="mt-6 border-amber-200 p-6" data-testid="test-login">
            <div className="flex items-center gap-2 text-sm font-medium text-amber-800">
              <FlaskConical className="h-4 w-4" /> Test sign-in (fake X provider, test environments only)
            </div>
            <form action={testSignIn} className="mt-4 grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="label" htmlFor="username">X username</label>
                <input className="input" id="username" name="username" required pattern="[A-Za-z0-9_]{1,15}" />
              </div>
              <div>
                <label className="label" htmlFor="followers">Followers</label>
                <input className="input" id="followers" name="followers" type="number" defaultValue={15000} required />
              </div>
              <div>
                <label className="label" htmlFor="accountAgeDays">Account age (days)</label>
                <input className="input" id="accountAgeDays" name="accountAgeDays" type="number" defaultValue={900} required />
              </div>
              <div>
                <label className="label" htmlFor="avgViews">Avg views (blank = unavailable)</label>
                <input className="input" id="avgViews" name="avgViews" type="number" defaultValue={25000} />
              </div>
              <label className="mt-7 flex items-center gap-2 text-sm text-navy-800">
                <input type="checkbox" name="isProtected" /> Protected account
              </label>
              <Button type="submit" variant="secondary" className="col-span-2">
                Sign in with test account
              </Button>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}
