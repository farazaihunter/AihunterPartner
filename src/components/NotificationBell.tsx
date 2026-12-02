"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";

type Latest = { id: string; title: string; body: string; link: string | null } | null;

/** Near-real-time notifications: Server-Sent Events, falling back to polling. */
export function NotificationBell({ initialUnread }: { initialUnread: number }) {
  const [unread, setUnread] = useState(initialUnread);
  const [toast, setToast] = useState<Latest>(null);
  const lastId = useRef<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    let es: EventSource | null = null;
    let poll: ReturnType<typeof setInterval> | null = null;
    let first = true;

    const handle = (data: { unread: number; latest: Latest }) => {
      setUnread(data.unread);
      if (data.latest && data.latest.id !== lastId.current) {
        if (!first && lastId.current !== null) {
          setToast(data.latest);
          router.refresh();
        }
        lastId.current = data.latest.id;
      }
      first = false;
    };

    const startPolling = () => {
      if (poll) return;
      const tick = async () => {
        const res = await fetch("/api/notifications").catch(() => null);
        if (res?.ok) {
          const json = await res.json();
          handle({ unread: json.unread, latest: json.items?.[0] ?? null });
        }
      };
      tick();
      poll = setInterval(tick, 15_000);
    };

    if (typeof EventSource !== "undefined") {
      es = new EventSource("/api/notifications/stream");
      es.addEventListener("notifications", (e) => handle(JSON.parse((e as MessageEvent).data)));
      let errors = 0;
      es.onerror = () => {
        errors++;
        if (errors > 3) {
          es?.close();
          startPolling();
        }
      };
    } else {
      startPolling();
    }
    return () => {
      es?.close();
      if (poll) clearInterval(poll);
    };
  }, [router]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <>
      <Link href="/notifications" className="relative rounded-xl p-2 text-slate-600 hover:bg-navy-50 hover:text-navy-900" aria-label={`Notifications (${unread} unread)`}>
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white" data-testid="bell-unread">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </Link>
      {toast && (
        <Link href={toast.link ?? "/notifications"} className="fixed bottom-20 right-4 z-50 w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-lift lg:bottom-6" role="status">
          <p className="text-sm font-semibold text-navy-950">{toast.title}</p>
          <p className="mt-1 line-clamp-2 text-sm text-slate-600">{toast.body}</p>
        </Link>
      )}
    </>
  );
}
