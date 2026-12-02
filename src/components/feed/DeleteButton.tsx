"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useRefresh } from "@/lib/use-refresh";
import { Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/client-fetch";

export function DeleteButton({ url, label = "Delete", confirmText = "Delete this?", redirectTo }: { url: string; label?: string; confirmText?: string; redirectTo?: string }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const refresh = useRefresh();
  return (
    <button
      type="button"
      disabled={loading}
      onClick={async () => {
        if (!window.confirm(confirmText)) return;
        setLoading(true);
        const res = await apiFetch(url, { method: "DELETE" });
        setLoading(false);
        if (!res.ok) return window.alert(res.error);
        if (redirectTo) router.push(redirectTo);
        refresh();
      }}
      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 hover:text-red-600 disabled:opacity-50"
    >
      <Trash2 className="h-3.5 w-3.5" /> {label}
    </button>
  );
}
