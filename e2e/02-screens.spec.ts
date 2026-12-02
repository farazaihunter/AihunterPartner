// Captures product screenshots with test data (only when SCREENSHOT_DIR is set).
import { expect, test } from "@playwright/test";
import { sharePost, signInAs } from "./helpers";

const dir = process.env.SCREENSHOT_DIR;
test.skip(!dir, "SCREENSHOT_DIR not set");
test.describe.configure({ mode: "serial" });

test("capture screenshots", async ({ page }) => {
  const people = [
    { username: "maya_builds", followers: 22_400, avgViews: 41_000, post: ["1790000000000000101", "I rebuilt my content calendar around 3 weekly threads. Here's what changed after 60 days.", "Creator economy"] },
    { username: "devon_growth", followers: 27_900, avgViews: 33_500, post: ["1790000000000000102", "A breakdown of the landing page that doubled our trial signups. Would love a second pair of eyes on the CTA.", "Marketing"] },
    { username: "lena_fintech", followers: 64_000, avgViews: 88_000, post: ["1790000000000000103", "Why most startup runway calculators are wrong, and a simple sheet that fixes it.", "Finance"] },
    { username: "omar_codes", followers: 8_200, avgViews: 14_300, post: ["1790000000000000104", "Shipping my first open-source CLI. Thread on what I learned about docs.", "AI & Tech"] },
  ] as const;
  for (const p of people) {
    await signInAs(page, { username: p.username, followers: p.followers, avgViews: p.avgViews });
    await sharePost(page, p.username, p.post[0], p.post[1], p.post[2]);
  }
  await signInAs(page, { username: "nina_waits", followers: 12_000, avgViews: null });

  await page.context().clearCookies();
  await page.goto("/");
  await page.screenshot({ path: `${dir}/01-landing.png`, fullPage: false });

  await signInAs(page, { username: "maya_builds", followers: 22_400, avgViews: 41_000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${dir}/02-member-dashboard.png`, fullPage: true });

  await page.goto("/feed");
  await expect(page.getByTestId("post-card").first()).toBeVisible();
  await page.screenshot({ path: `${dir}/03-community-feed.png`, fullPage: false });

  await page.goto("/discover");
  await page.screenshot({ path: `${dir}/05-discover.png`, fullPage: false });

  await signInAs(page, { username: "e2e_admin", followers: 90_000, avgViews: 120_000 });
  await page.goto("/admin");
  await expect(page.getByTestId("chart-groups")).toBeVisible();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${dir}/04-admin-dashboard.png`, fullPage: true });
});
