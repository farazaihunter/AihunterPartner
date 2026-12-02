"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck } from "lucide-react";
import { apiFetch } from "@/lib/client-fetch";
import { Button } from "../ui";

export function MarkAllRead({ disabled }: { disabled: boolean }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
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
        router.refresh();
      }}
    >
      <CheckCheck className="h-4 w-4" /> Mark all as read
    </Button>
  );
}
