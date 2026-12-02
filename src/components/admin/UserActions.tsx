"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GROUPS } from "@/lib/groups";
import { apiFetch } from "@/lib/client-fetch";
import { Button } from "../ui";

type Props = {
  userId: string;
  username: string;
  verificationStatus: "PENDING" | "APPROVED" | "REJECTED";
  status: "ACTIVE" | "SUSPENDED";
  groupId: number | null;
  suggestedGroupId: number | null;
  groupOverride: boolean;
  compact?: boolean;
};

export function UserActions(p: Props) {
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [groupId, setGroupId] = useState<string>(String(p.groupId ?? p.suggestedGroupId ?? ""));
  const router = useRouter();

  async function act(action: string, extra: Record<string, unknown> = {}) {
    if ((action === "reject" || action === "suspend") && !window.confirm(`${action === "reject" ? "Reject" : "Suspend"} @${p.username}?`)) return;
    setLoading(action);
    setError(null);
    const res = await apiFetch(`/api/admin/users/${p.userId}`, { body: { action, ...extra } });
    setLoading(null);
    if (!res.ok) return setError(res.error);
    router.refresh();
  }

  return (
    <div className="flex flex-col items-stretch gap-2 sm:items-end" data-testid={`actions-${p.username}`}>
      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        {(p.verificationStatus !== "APPROVED" || !p.compact) && (
          <select className="input w-auto py-1.5 text-xs" value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-label="Group">
            <option value="">Group…</option>
            {GROUPS.map((g) => (
              <option key={g.id} value={g.id}>G{g.id} · {g.name.replace(" Creators", "")}</option>
            ))}
          </select>
        )}
        {p.verificationStatus !== "APPROVED" && (
          <Button size="sm" loading={loading === "approve"} onClick={() => act("approve", groupId ? { groupId: Number(groupId) } : {})}>Approve</Button>
        )}
        {p.verificationStatus === "APPROVED" && !p.compact && (
          <Button size="sm" variant="secondary" loading={loading === "set_group"} disabled={!groupId} onClick={() => act("set_group", { groupId: Number(groupId) })}>Set group</Button>
        )}
        {p.verificationStatus !== "REJECTED" && (
          <Button size="sm" variant="secondary" loading={loading === "reject"} onClick={() => act("reject")}>Reject</Button>
        )}
        {!p.compact && p.groupOverride && (
          <Button size="sm" variant="ghost" loading={loading === "clear_group_override"} onClick={() => act("clear_group_override")}>Clear override</Button>
        )}
        {!p.compact && (
          <Button size="sm" variant="ghost" loading={loading === "reverify"} onClick={() => act("reverify")}>Re-verify</Button>
        )}
        {p.status === "ACTIVE" ? (
          <Button size="sm" variant="ghost" className="text-red-600" loading={loading === "suspend"} onClick={() => act("suspend")}>Suspend</Button>
        ) : (
          <Button size="sm" variant="ghost" loading={loading === "unsuspend"} onClick={() => act("unsuspend")}>Unsuspend</Button>
        )}
      </div>
      {error && <p className="text-xs text-red-600" role="alert">{error}</p>}
    </div>
  );
}
