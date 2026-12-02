import { NextResponse } from "next/server";
import { ZodError, type z, type ZodTypeAny } from "zod";
import { canAccessAdmin, canAccessCommunity } from "@/lib/access";
import { ApiError } from "./errors";
import { getCurrentUser, type CurrentUser } from "./session";

export { ApiError };

type Ctx<P> = { params: Promise<P> };

/** Wraps a route handler: same-origin check for writes, JSON errors, no stack traces leaked. */
export function route<P = Record<string, never>>(fn: (req: Request, ctx: Ctx<P>) => Promise<Response>) {
  return async (req: Request, ctx: Ctx<P>): Promise<Response> => {
    try {
      if (req.method !== "GET" && req.method !== "HEAD") assertSameOrigin(req);
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof ApiError) {
        const headers: Record<string, string> = {};
        if (e.status === 429 && typeof e.extra?.retryAfterSeconds === "number") headers["Retry-After"] = String(e.extra.retryAfterSeconds);
        return NextResponse.json({ error: e.message, ...e.extra }, { status: e.status, headers });
      }
      if (e instanceof ZodError) {
        return NextResponse.json({ error: "Invalid input", issues: e.issues.map((i) => ({ path: i.path.join("."), message: i.message })) }, { status: 400 });
      }
      console.error("[api]", req.method, new URL(req.url).pathname, e);
      return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }
  };
}

export function assertSameOrigin(req: Request): void {
  const origin = req.headers.get("origin");
  if (!origin) return; // non-browser clients (cron, curl) carry no cookies cross-site
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new ApiError(403, "Cross-origin request blocked");
  }
  if (originHost !== host) throw new ApiError(403, "Cross-origin request blocked");
}

export async function readJson<S extends ZodTypeAny>(req: Request, schema: S): Promise<z.output<S>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ApiError(400, "Request body must be JSON");
  }
  return schema.parse(body);
}

export async function apiUser(level: "any" | "community" | "admin" = "community"): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, "Please sign in");
  if (user.status === "SUSPENDED") throw new ApiError(403, "Your account is suspended");
  if (level === "community" && !canAccessCommunity(user)) throw new ApiError(403, "Your membership is not approved yet");
  if (level === "admin" && !canAccessAdmin(user)) throw new ApiError(403, "Admins only");
  return user;
}
