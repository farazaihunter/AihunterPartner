// Server-Sent Events: pushes the unread count and newest notification every few seconds.
// The stream ends after ~50s (serverless-friendly) and EventSource reconnects automatically.
import { apiUser, route } from "@/server/api";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const INTERVAL_MS = 4_000;
const LIFETIME_MS = 50_000;

export const GET = route(async (req) => {
  const user = await apiUser("any");
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | undefined;
  let closed = false;

  const stream = new ReadableStream({
    async start(controller) {
      let lastSent = "";
      const started = Date.now();
      const close = () => {
        if (closed) return;
        closed = true;
        if (timer) clearInterval(timer);
        try {
          controller.close();
        } catch {}
      };
      const send = async () => {
        if (closed) return;
        try {
          const [unread, latest] = await Promise.all([
            prisma.notification.count({ where: { userId: user.id, readAt: null } }),
            prisma.notification.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, select: { id: true, title: true, body: true, link: true, createdAt: true } }),
          ]);
          const payload = JSON.stringify({ unread, latest });
          controller.enqueue(encoder.encode(payload !== lastSent ? `event: notifications\ndata: ${payload}\n\n` : `: keep-alive\n\n`));
          lastSent = payload;
          if (Date.now() - started > LIFETIME_MS) close();
        } catch {
          close();
        }
      };
      controller.enqueue(encoder.encode(`retry: 3000\n\n`));
      await send();
      timer = setInterval(send, INTERVAL_MS);
      req.signal.addEventListener("abort", close);
    },
    cancel() {
      closed = true;
      if (timer) clearInterval(timer);
    },
  });

  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" } });
});
