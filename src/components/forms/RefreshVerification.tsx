"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/client-fetch";
import { Button } from "../ui";

export function RefreshVerification() {
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        variant="secondary"
        size="sm"
        loading={loading}
        onClick={async () => {
          setLoading(true);
          setMsg(null);
          const res = await apiFetch("/api/verification", { method: "POST" });
          setLoading(false);
          setMsg(res.ok ? "Metrics refreshed from X." : res.error);
          if (res.ok) router.refresh();
        }}
      >
        <RefreshCw className="h-4 w-4" /> Refresh from X
      </Button>
      {msg && <p className="max-w-[16rem] text-xs text-slate-500">{msg}</p>}
    </div>
  );
}
