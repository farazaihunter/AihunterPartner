"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/client-fetch";
import { Alert, Button, Card } from "../ui";

export function DiscussionComposer({ groupId, kind }: { groupId: number; kind: "DISCUSSION" | "INTRODUCTION" }) {
  const intro = kind === "INTRODUCTION";
  const [title, setTitle] = useState(intro ? "Hi, I'm new here" : "");
  const [body, setBody] = useState("");
  const [state, setState] = useState<{ loading: boolean; error?: string }>({ loading: false });
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState({ loading: true });
    const res = await apiFetch<{ discussion: { id: string } }>("/api/discussions", { body: { groupId, kind, title, body } });
    if (!res.ok) return setState({ loading: false, error: res.error });
    setBody("");
    if (!intro) setTitle("");
    setState({ loading: false });
    router.push(`/discussions/${res.data.discussion.id}`);
  }

  return (
    <Card className="mb-4 p-5">
      <form onSubmit={submit} className="space-y-3" aria-label={intro ? "Introduce yourself" : "Start a discussion"}>
        <p className="text-sm font-medium text-navy-950">{intro ? "Introduce yourself to the group" : "Start a discussion"}</p>
        <input className="input" required minLength={3} maxLength={140} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" aria-label="Title" />
        <textarea className="input min-h-[96px]" required maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)} placeholder={intro ? "Who are you, what do you post about, what are you working on?" : "What do you want to discuss?"} aria-label="Body" />
        {state.error && <Alert tone="red">{state.error}</Alert>}
        <div className="flex justify-end">
          <Button type="submit" loading={state.loading}>{intro ? "Post introduction" : "Post discussion"}</Button>
        </div>
      </form>
    </Card>
  );
}
