"use client";

import { useState } from "react";
import { useRefresh } from "@/lib/use-refresh";
import { CheckCheck } from "lucide-react";
import { apiFetch } from "@/lib/client-fetch";
import { Button } from "../ui";

export function MarkAllRead({ disabled }: { disabled: boolean }) {
  const [loading, setLoading] = useState(false);
  const refresh = useRefresh();
  return (
    <Button
      variant="secondary"
      size="sm"
      disabled={disabled}
      loading={loading}
      onClick={async () => {
        setLoading(true);
        await apiFetch("/api/notifications", { method: "PATCH", body: { all: true } });
        setLoading(false);
        refresh();
      }}
    >
      <CheckCheck className="h-4 w-4" /> Mark all as read
    </Button>
  );
}
