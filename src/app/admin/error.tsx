"use client";

import { Button, ErrorState } from "@/components/ui";

export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return <ErrorState description="This admin view failed to load." action={<Button onClick={reset}>Try again</Button>} />;
}
