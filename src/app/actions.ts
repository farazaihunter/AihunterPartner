"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";
import { isTestAuthEnabled } from "@/lib/test-auth";

export async function signInWithX() {
  await signIn("twitter", { redirectTo: "/dashboard" });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}

/** Test-only fake X sign-in. The provider does not exist unless the guard allows it. */
export async function testSignIn(formData: FormData) {
  if (!isTestAuthEnabled()) redirect("/login?error=unavailable");
  try {
    await signIn("test-login", {
      username: formData.get("username"),
      followers: formData.get("followers"),
      accountAgeDays: formData.get("accountAgeDays"),
      avgViews: formData.get("avgViews") ?? "",
      isProtected: formData.get("isProtected") ? "true" : "false",
      redirectTo: "/dashboard",
    });
  } catch (e) {
    if (e instanceof AuthError) redirect(`/login?error=${e.type === "AccessDenied" ? "suspended" : "test"}`);
    throw e;
  }
}
