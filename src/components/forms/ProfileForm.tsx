"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CATEGORIES } from "@/lib/categories";
import { apiFetch } from "@/lib/client-fetch";
import { Alert, Button } from "../ui";

export function ProfileForm({ headline, niche }: { headline: string | null; niche: string | null }) {
  const [h, setH] = useState(headline ?? "");
  const [n, setN] = useState(niche ?? "");
  const [state, setState] = useState<{ loading: boolean; error?: string; saved?: boolean }>({ loading: false });
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState({ loading: true });
    const res = await apiFetch("/api/profile", { method: "PATCH", body: { headline: h || null, niche: n || null } });
    if (!res.ok) return setState({ loading: false, error: res.error });
    setState({ loading: false, saved: true });
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className="label" htmlFor="headline">Headline</label>
        <input id="headline" className="input" maxLength={160} value={h} onChange={(e) => setH(e.target.value)} placeholder="What you write about, in one line" />
      </div>
      <div>
        <label className="label" htmlFor="niche">Main topic</label>
        <select id="niche" className="input" value={n} onChange={(e) => setN(e.target.value)}>
          <option value="">Not set</option>
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
      </div>
      {state.error && <Alert tone="red">{state.error}</Alert>}
      {state.saved && <Alert tone="green">Profile saved.</Alert>}
      <Button type="submit" loading={state.loading}>Save profile</Button>
    </form>
  );
}
