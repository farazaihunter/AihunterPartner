export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string; status: number };

/** fetch wrapper for client components: JSON in/out, friendly error strings. */
export async function apiFetch<T = unknown>(url: string, init: { method?: string; body?: unknown } = {}): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method: init.method ?? (init.body ? "POST" : "GET"),
      headers: init.body ? { "Content-Type": "application/json" } : undefined,
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const issue = Array.isArray(data?.issues) && data.issues[0] ? `: ${data.issues[0].path ? data.issues[0].path + " " : ""}${data.issues[0].message}` : "";
      return { ok: false, status: res.status, error: (data?.error ?? `Request failed (${res.status})`) + issue };
    }
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, status: 0, error: "Network error. Check your connection and try again." };
  }
}
