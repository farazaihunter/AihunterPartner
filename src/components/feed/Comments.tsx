"use client";

import { useCallback, useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { apiFetch } from "@/lib/client-fetch";
import { timeAgo } from "@/lib/format";
import { Avatar, Button } from "../ui";
import { ReportButton } from "./ReportButton";

type CommentItem = { id: string; body: string; createdAt: string; author: { id: string; username: string; displayName: string; avatarUrl: string | null } };

export function Comments({ postId, discussionId, count, viewerId, canModerate, defaultOpen = false }: { postId?: string; discussionId?: string; count: number; viewerId: string; canModerate: boolean; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const [items, setItems] = useState<CommentItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [total, setTotal] = useState(count);
  const query = postId ? `postId=${postId}` : `discussionId=${discussionId}`;

  const load = useCallback(async () => {
    setError(null);
    const res = await apiFetch<{ comments: CommentItem[] }>(`/api/comments?${query}`);
    if (res.ok) {
      setItems(res.data.comments);
      setTotal(res.data.comments.length);
    } else setError(res.error);
  }, [query]);

  useEffect(() => {
    if (open && items === null) load();
  }, [open, items, load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setSending(true);
    const res = await apiFetch("/api/comments", { body: { ...(postId ? { postId } : { discussionId }), body } });
    setSending(false);
    if (!res.ok) return setError(res.error);
    setBody("");
    load();
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this comment?")) return;
    const res = await apiFetch(`/api/comments/${id}`, { method: "DELETE" });
    if (res.ok) load();
    else setError(res.error);
  }

  return (
    <div>
      <button type="button" onClick={() => setOpen((o) => !o)} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100" aria-expanded={open}>
        <MessageCircle className="h-3.5 w-3.5" /> {total} {postId ? "feedback" : total === 1 ? "reply" : "replies"}
      </button>
      {open && (
        <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
          {items === null && !error && <p className="text-xs text-slate-500">Loading…</p>}
          {items?.length === 0 && <p className="text-xs text-slate-500">No {postId ? "feedback" : "replies"} yet. Feedback is always optional.</p>}
          {items?.map((c) => (
            <div key={c.id} className="flex gap-2.5" data-testid="comment">
              <Avatar src={c.author.avatarUrl} name={c.author.displayName} size={28} />
              <div className="min-w-0 flex-1 rounded-xl bg-slate-50 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-navy-900">
                    @{c.author.username} <span className="font-normal text-slate-400">· {timeAgo(c.createdAt)}</span>
                  </p>
                  <div className="flex items-center">
                    {(c.author.id === viewerId || canModerate) && (
                      <button type="button" onClick={() => remove(c.id)} className="rounded px-1.5 text-[11px] text-slate-400 hover:text-red-600">Delete</button>
                    )}
                    {c.author.id !== viewerId && <ReportButton targetType="COMMENT" targetId={c.id} label="" />}
                  </div>
                </div>
                <p className="mt-0.5 whitespace-pre-wrap text-sm text-navy-900">{c.body}</p>
              </div>
            </div>
          ))}
          {error && <p className="text-xs text-red-600" role="alert">{error}</p>}
          <form onSubmit={submit} className="flex gap-2">
            <input className="input" value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} placeholder={postId ? "Share constructive feedback (optional)" : "Write a reply"} aria-label="Comment" />
            <Button type="submit" size="sm" loading={sending}>Send</Button>
          </form>
        </div>
      )}
    </div>
  );
}
