"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/client-fetch";

function Toggle({ label, description, checked, onChange, name }: { label: string; description: string; checked: boolean; onChange: (v: boolean) => void; name: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-4">
      <span>
        <span className="block text-sm font-medium text-navy-950">{label}</span>
        <span className="block text-sm text-slate-500">{description}</span>
      </span>
      <span className="relative mt-1 inline-flex">
        <input type="checkbox" name={name} className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-6 w-11 rounded-full bg-slate-200 transition peer-checked:bg-navy-900 peer-focus-visible:ring-4 peer-focus-visible:ring-accent/20" />
        <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

export function PrivacyForm({ showInDirectory, showMetrics }: { showInDirectory: boolean; showMetrics: boolean }) {
  const [values, setValues] = useState({ showInDirectory, showMetrics });
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  async function update(patch: Partial<typeof values>) {
    const prev = values;
    setValues({ ...values, ...patch });
    const res = await apiFetch("/api/profile", { method: "PATCH", body: patch });
    if (!res.ok) {
      setValues(prev);
      setMsg({ tone: "err", text: res.error });
    } else setMsg({ tone: "ok", text: "Saved" });
  }

  return (
    <div>
      <div className="divide-y divide-slate-100">
        <Toggle name="showInDirectory" label="Show me in Discover Creators" description="When off, other members can't find your profile in the directory." checked={values.showInDirectory} onChange={(v) => update({ showInDirectory: v })} />
        <Toggle name="showMetrics" label="Show my follower and view counts" description="When off, members see your profile without numbers. Admins can always see them." checked={values.showMetrics} onChange={(v) => update({ showMetrics: v })} />
      </div>
      {msg && <p className={`text-xs ${msg.tone === "ok" ? "text-emerald-700" : "text-red-600"}`} role="status">{msg.text}</p>}
    </div>
  );
}
