import { expect, type Page } from "@playwright/test";

export type Persona = { username: string; followers: number; accountAgeDays?: number; avgViews?: number | null; isProtected?: boolean };

/** Signs in through the test-only fake X provider on /login. */
export async function signInAs(page: Page, p: Persona) {
  await page.context().clearCookies();
  await page.goto("/login");
  const form = page.getByTestId("test-login");
  await expect(form).toBeVisible();
  await form.getByLabel("X username").fill(p.username);
  await form.getByLabel("Followers").fill(String(p.followers));
  await form.getByLabel("Account age (days)").fill(String(p.accountAgeDays ?? 900));
  await form.getByLabel("Avg views (blank = unavailable)").fill(p.avgViews === null ? "" : String(p.avgViews ?? 25_000));
  if (p.isProtected) await form.getByLabel("Protected account").check();
  await form.getByRole("button", { name: "Sign in with test account" }).click();
  await page.waitForURL(/\/dashboard/);
}

export async function sharePost(page: Page, username: string, id: string, content: string, category = "General") {
  await page.goto("/feed");
  await page.getByLabel("X post link").fill(`https://x.com/${username}/status/${id}`);
  await page.getByLabel("Description").fill(content);
  await page.getByLabel("Post category").selectOption({ label: category });
  await page.getByRole("button", { name: "Share post" }).click();
  await page.waitForURL(/\/feed\?post=/);
  await expect(page.getByTestId("post-card").filter({ hasText: content })).toBeVisible();
}
