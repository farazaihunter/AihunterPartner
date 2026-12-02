"use client";

import { useRouter } from "next/navigation";
import { useCallback, useTransition } from "react";

/** Re-renders the current server components after a mutation (inside a transition, as React 19 expects). */
export function useRefresh() {
  const router = useRouter();
  const [, startTransition] = useTransition();
  return useCallback(() => startTransition(() => router.refresh()), [router]);
}
