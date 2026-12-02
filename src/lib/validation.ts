import { z } from "zod";
import { CATEGORY_VALUES } from "./categories";

const text = (min: number, max: number) => z.string().trim().min(min).max(max);

export const createPostSchema = z
  .object({
    xUrl: z.string().trim().url().max(300),
    content: text(1, 600),
    category: z.enum(CATEGORY_VALUES).default("GENERAL"),
  })
  .strict();

export const createCommentSchema = z
  .object({
    postId: z.string().cuid().optional(),
    discussionId: z.string().cuid().optional(),
    body: text(1, 1000),
  })
  .strict()
  .refine((v) => !!v.postId !== !!v.discussionId, { message: "Comment on exactly one post or discussion" });

export const createDiscussionSchema = z
  .object({
    groupId: z.coerce.number().int().min(1).max(4),
    kind: z.enum(["DISCUSSION", "INTRODUCTION"]).default("DISCUSSION"),
    title: text(3, 140),
    body: text(1, 4000),
  })
  .strict();

export const createReportSchema = z
  .object({
    targetType: z.enum(["POST", "COMMENT", "DISCUSSION", "USER"]),
    targetId: z.string().min(1).max(64),
    reason: z.enum(["spam", "engagement_exchange", "harassment", "impersonation", "inappropriate", "other"]),
    details: z.string().trim().max(1000).optional(),
  })
  .strict();

/**
 * Member-editable profile fields. Strict: any attempt to send verified X metrics
 * (followers, views, account age, ...) is rejected rather than ignored.
 */
export const updateProfileSchema = z
  .object({
    headline: z.string().trim().max(160).nullable().optional(),
    niche: z.enum(CATEGORY_VALUES).nullable().optional(),
    showInDirectory: z.boolean().optional(),
    showMetrics: z.boolean().optional(),
  })
  .strict();

export const deleteAccountSchema = z.object({ confirmUsername: z.string().trim().min(1).max(30) }).strict();

export const markNotificationsSchema = z.object({ ids: z.array(z.string().cuid()).max(200).optional(), all: z.boolean().optional() }).strict();

export const adminUserActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve"), groupId: z.number().int().min(1).max(4).optional(), note: z.string().max(500).optional() }).strict(),
  z.object({ action: z.literal("reject"), note: z.string().max(500).optional() }).strict(),
  z.object({ action: z.literal("suspend"), note: z.string().max(500).optional() }).strict(),
  z.object({ action: z.literal("unsuspend"), note: z.string().max(500).optional() }).strict(),
  z.object({ action: z.literal("set_group"), groupId: z.number().int().min(1).max(4), note: z.string().max(500).optional() }).strict(),
  z.object({ action: z.literal("clear_group_override") }).strict(),
  z.object({ action: z.literal("reverify") }).strict(),
]);

export const adminReportActionSchema = z
  .object({ action: z.enum(["resolve_remove", "resolve_keep", "dismiss"]), note: z.string().max(500).optional() })
  .strict();

export const feedQuerySchema = z.object({
  group: z.coerce.number().int().min(1).max(4).optional(),
  category: z.enum(CATEGORY_VALUES).optional(),
  q: z.string().trim().max(50).optional(),
  cursor: z.string().max(64).optional(),
});

export const testLoginSchema = z.object({
  username: z.string().trim().regex(/^[A-Za-z0-9_]{1,15}$/),
  followers: z.coerce.number().int().min(0).max(1_000_000_000),
  accountAgeDays: z.coerce.number().int().min(0).max(10_000),
  avgViews: z
    .union([z.literal(""), z.coerce.number().int().min(0)])
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v)),
  isProtected: z
    .union([z.literal("on"), z.literal("true"), z.literal("false"), z.literal("")])
    .optional()
    .transform((v) => v === "on" || v === "true"),
});
