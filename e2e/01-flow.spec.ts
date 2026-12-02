// End-to-end: register -> verify -> group assignment -> feed / discovery -> admin approval.
import { expect, test } from "@playwright/test";
import { sharePost, signInAs } from "./helpers";

test.describe.configure({ mode: "serial" });

test("eligible creator is verified, grouped, and can use the feed and discovery", async ({ page }) => {
  await signInAs(page, { username: "alice_ai", followers: 15_000, avgViews: 25_000 });
  const status = page.getByTestId("membership-status");
  await expect(status.getByText("Approved")).toBeVisible();
  await expect(page.getByTestId("group-name")).toHaveText("Group 2 · Growing Creators");
  await expect(page.getByTestId("verification-checks").locator("li")).toHaveCount(5);

  await sharePost(page, "alice_ai", "1790000000000000001", "New thread: how I use AI agents to research posts. Feedback on the hook welcome.", "AI & Tech");

  // Sharing someone else's post is refused.
  await page.getByLabel("X post link").fill("https://x.com/someone_else/status/1790000000000000002");
  await page.getByLabel("Description").fill("Not mine");
  await page.getByRole("button", { name: "Share post" }).click();
  await expect(page.getByText(/Share your own posts/)).toBeVisible();

  // Engagement bait is refused.
  await page.getByLabel("X post link").fill("https://x.com/alice_ai/status/1790000000000000003");
  await page.getByLabel("Description").fill("Like for like, follow back!");
  await page.getByRole("button", { name: "Share post" }).click();
  await expect(page.getByText(/Engagement exchanges/)).toBeVisible();

  await page.goto("/discover");
  await expect(page.getByTestId("creator-card").filter({ hasText: "@alice_ai" })).toBeVisible();

  await page.goto("/group");
  await expect(page).toHaveURL(/\/groups\/growing/);
  await expect(page.getByTestId("group-title")).toHaveText("Growing Creators");

  // Members cannot open other groups or the admin dashboard.
  await page.goto("/groups/established");
  await expect(page.getByText("This group is private")).toBeVisible();
  const admin = await page.goto("/admin");
  expect(admin?.status()).toBe(404);
});

test("creator with unavailable view metrics waits in Pending and the community stays locked", async ({ page }) => {
  await signInAs(page, { username: "pending_pete", followers: 50_000, avgViews: null });
  await expect(page.getByTestId("membership-status").getByText("Pending review")).toBeVisible();
  await page.goto("/feed");
  await expect(page).toHaveURL(/\/dashboard\?locked=1/);
  await expect(page.getByText("The community opens once your membership is approved.")).toBeVisible();
});

test("ineligible creator is rejected", async ({ page }) => {
  await signInAs(page, { username: "small_sam", followers: 3_000 });
  await expect(page.getByTestId("membership-status").getByText("Rejected")).toBeVisible();
});

test("admin approves the pending creator, who is then placed in the right group", async ({ page }) => {
  await signInAs(page, { username: "e2e_admin", followers: 90_000, avgViews: 120_000 });
  await page.goto("/admin");
  await expect(page.getByTestId("admin-stats").getByText("Total registered")).toBeVisible();
  await expect(page.getByTestId("pending-queue").getByText("@pending_pete")).toBeVisible();

  await page.goto("/admin/members?status=PENDING");
  const row = page.getByTestId("member-row-pending_pete");
  await row.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByTestId("member-row-pending_pete")).toHaveCount(0);

  await page.goto("/admin/members?status=APPROVED");
  await expect(page.getByTestId("member-row-pending_pete").getByText("Approved")).toBeVisible();

  // Admin sees every group.
  await page.goto("/groups/emerging");
  await expect(page.getByTestId("group-title")).toHaveText("Emerging Creators");

  // The approved member gets in, in group 3 (50,000 followers), and was notified.
  await signInAs(page, { username: "pending_pete", followers: 50_000, avgViews: null });
  await expect(page.getByTestId("membership-status").getByText("Approved")).toBeVisible();
  await expect(page.getByTestId("group-name")).toHaveText("Group 3 · Established Creators");
  await page.goto("/notifications");
  await expect(page.getByTestId("notification").filter({ hasText: "An admin approved your membership" })).toBeVisible();
  await page.goto("/feed");
  await expect(page.getByTestId("post-card").filter({ hasText: "@alice_ai" })).toBeVisible();
});

test("feedback on a post notifies its author", async ({ page }) => {
  await signInAs(page, { username: "pending_pete", followers: 50_000, avgViews: null });
  await page.goto("/feed");
  const card = page.getByTestId("post-card").filter({ hasText: "@alice_ai" });
  await card.getByRole("button", { name: /feedback/ }).click();
  await card.getByLabel("Comment").fill("Strong hook. I'd cut the second sentence.");
  await card.getByRole("button", { name: "Send" }).click();
  await expect(card.getByTestId("comment")).toHaveCount(1);

  await signInAs(page, { username: "alice_ai", followers: 15_000, avgViews: 25_000 });
  await page.goto("/notifications");
  await expect(page.getByTestId("notification").filter({ hasText: "New feedback on your post" })).toBeVisible();
});
