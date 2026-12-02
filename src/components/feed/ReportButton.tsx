"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { apiFetch } from "@/lib/client-fetch";
import { Button } from "../ui";

const REASONS = [
  ["spam", "Spam"],
  ["engagement_exchange", "Engagement exchange / reciprocity bait"],
  ["harassment", "Harassment"],
  ["impersonation", "Impersonation"],
  ["inappropriate", "Inappropriate content"],
  ["other", "Other"],
] as const;

export function ReportButton({ targetType, targetId, label = "Report" }: { targetType: "POST" | "COMMENT" | "DISCUSSION" | "USER"; targetId: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>("spam");
  const [details, setDetails] = useState("");
  const [state, setState] = useState<{ loading: boolean; error?: string; done?: boolean }>({ loading: false });

  if (state.done) return <span className="text-xs text-emerald-700">Reported. Thanks.</span>;

  return (
    <div className="relative inline-block">
      <button type="button" onClick={() => setOpen((o) => !o)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 hover:text-red-600" aria-expanded={open} aria-label={label || "Report"}>
        <Flag className="h-3.5 w-3.5" /> {label}
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-lift" role="dialog" aria-label="Report">
          <p className="text-sm font-medium text-navy-950">Report to moderators</p>
          <select className="input mt-3" value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason">
            {REASONS.map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
          <textarea className="input mt-2 min-h-[64px]" maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Details (optional)" />
          {state.error && <p className="mt-2 text-xs text-red-600">{state.error}</p>}
          <div className="mt-3 flex justify-end gap-2">
            <Button size="sm" variant="ghost" type="button" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              size="sm"
              variant="danger"
              type="button"
              loading={state.loading}
              onClick={async () => {
                setState({ loading: true });
                const res = await apiFetch("/api/reports", { body: { targetType, targetId, reason, details: details || undefined } });
                setState(res.ok ? { loading: false, done: true } : { loading: false, error: res.error });
              }}
            >
              Submit report
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
