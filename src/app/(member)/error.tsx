"use client";

import { Button, ErrorState } from "@/components/ui";

export default function MemberError({ reset }: { error: Error; reset: () => void }) {
  return <ErrorState description="We couldn't load this page. Please try again." action={<Button onClick={reset}>Try again</Button>} />;
}
