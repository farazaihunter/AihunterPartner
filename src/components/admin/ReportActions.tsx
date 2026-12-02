"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/client-fetch";
import { Button } from "../ui";

export function ReportActions({ reportId, isUser }: { reportId: string; isUser: boolean }) {
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  async function act(action: "resolve_remove" | "resolve_keep" | "dismiss") {
    setLoading(action);
    const res = await apiFetch(`/api/admin/reports/${reportId}`, { body: { action } });
    setLoading(null);
    if (!res.ok) return setError(res.error);
    router.refresh();
  }
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-2">
        <Button size="sm" variant="danger" loading={loading === "resolve_remove"} onClick={() => act("resolve_remove")}>{isUser ? "Suspend member" : "Remove content"}</Button>
        <Button size="sm" variant="secondary" loading={loading === "resolve_keep"} onClick={() => act("resolve_keep")}>Keep, resolve</Button>
        <Button size="sm" variant="ghost" loading={loading === "dismiss"} onClick={() => act("dismiss")}>Dismiss</Button>
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
