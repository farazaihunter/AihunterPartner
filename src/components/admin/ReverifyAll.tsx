"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/client-fetch";
import { Button } from "../ui";

export function ReverifyAll() {
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  return (
    <div className="flex items-center gap-3">
      {msg && <span className="max-w-xs text-xs text-slate-500">{msg}</span>}
      <Button
        variant="secondary"
        size="sm"
        loading={loading}
        onClick={async () => {
          setLoading(true);
          const res = await apiFetch<{ checked: number; succeeded?: number; skipped?: boolean; reason?: string }>("/api/cron/reverify", { method: "POST" });
          setLoading(false);
          if (!res.ok) return setMsg(res.error);
          setMsg(res.data.skipped ? (res.data.reason ?? "Skipped") : `Re-verified ${res.data.succeeded}/${res.data.checked} members`);
          router.refresh();
        }}
      >
        <RefreshCw className="h-4 w-4" /> Run re-verification
      </Button>
    </div>
  );
}
