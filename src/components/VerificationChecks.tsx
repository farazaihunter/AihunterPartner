import { CheckCircle2, CircleHelp, Eye, XCircle } from "lucide-react";
import type { CheckResult } from "@/lib/eligibility";

const icon = {
  pass: <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-label="Passed" />,
  fail: <XCircle className="h-5 w-5 text-red-500" aria-label="Failed" />,
  unknown: <CircleHelp className="h-5 w-5 text-amber-500" aria-label="Needs admin review" />,
  review: <Eye className="h-5 w-5 text-amber-500" aria-label="Needs admin review" />,
};

export function VerificationChecks({ checks }: { checks: CheckResult[] }) {
  if (!checks.length) return null;
  return (
    <ul className="divide-y divide-slate-100" data-testid="verification-checks">
      {checks.map((c) => (
        <li key={c.key} className="flex items-start gap-3 py-3">
          <span className="mt-0.5">{icon[c.status]}</span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-navy-950">{c.label}</p>
            <p className="text-sm text-slate-500">{c.detail}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
