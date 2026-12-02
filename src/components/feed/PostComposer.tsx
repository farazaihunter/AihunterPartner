"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Link2 } from "lucide-react";
import { CATEGORIES } from "@/lib/categories";
import { apiFetch } from "@/lib/client-fetch";
import { Alert, Button, Card } from "../ui";

export function PostComposer({ username }: { username: string }) {
  const [xUrl, setXUrl] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("GENERAL");
  const [state, setState] = useState<{ loading: boolean; error?: string; ok?: boolean }>({ loading: false });
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState({ loading: true });
    const res = await apiFetch<{ post: { id: string } }>("/api/feed", { body: { xUrl, content, category } });
    if (!res.ok) return setState({ loading: false, error: res.error });
    setXUrl("");
    setContent("");
    setState({ loading: false, ok: true });
    // Navigate to the new post: a fresh URL guarantees the server list re-renders with it highlighted.
    router.push(`/feed?post=${res.data.post.id}`);
  }

  return (
    <Card className="mb-6 p-5">
      <form onSubmit={submit} className="space-y-3" aria-label="Share a post">
        <p className="text-sm font-medium text-navy-950">Share one of your X posts</p>
        <div className="relative">
          <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" name="xUrl" type="url" required value={xUrl} onChange={(e) => setXUrl(e.target.value)} placeholder={`https://x.com/${username}/status/…`} aria-label="X post link" />
        </div>
        <textarea className="input min-h-[84px]" name="content" required maxLength={600} value={content} onChange={(e) => setContent(e.target.value)} placeholder="What's the post about? What feedback would help?" aria-label="Description" />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <select className="input sm:w-56" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Post category">
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
          <Button type="submit" loading={state.loading}>Share post</Button>
        </div>
        {state.error && <Alert tone="red">{state.error}</Alert>}
        {state.ok && <Alert tone="green">Shared with the community.</Alert>}
        <p className="text-xs text-slate-500">Feedback is voluntary. Asking for likes, reposts or follows in return is not allowed.</p>
      </form>
    </Card>
  );
}
