"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/client-fetch";
import { Alert, Button } from "../ui";

export function DeleteAccount({ username, onDeletedAction }: { username: string; onDeletedAction: () => Promise<void> }) {
  const [confirm, setConfirm] = useState("");
  const [state, setState] = useState<{ loading: boolean; error?: string }>({ loading: false });

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setState({ loading: true });
        const res = await apiFetch("/api/account", { method: "DELETE", body: { confirmUsername: confirm } });
        if (!res.ok) return setState({ loading: false, error: res.error });
        await onDeletedAction();
      }}
      className="space-y-3"
    >
      <p className="text-sm text-slate-600">
        This permanently deletes your membership, verification data, posts, comments and discussions. Type <strong>{username}</strong> to confirm.
      </p>
      <input className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder={username} aria-label="Confirm username" />
      {state.error && <Alert tone="red">{state.error}</Alert>}
      <Button type="submit" variant="danger" loading={state.loading} disabled={confirm.toLowerCase() !== username.toLowerCase()}>
        Delete my account
      </Button>
    </form>
  );
}
