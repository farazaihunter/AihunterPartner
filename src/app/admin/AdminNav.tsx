"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Flag, History, LayoutDashboard, Users } from "lucide-react";
import { cn } from "@/components/ui";

const ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/members", label: "Members & queues", icon: Users },
  { href: "/admin/reports", label: "Reports", icon: Flag },
  { href: "/admin/history", label: "Verification history", icon: History },
];

export function AdminNav({ openReports, pending }: { openReports: number; pending: number }) {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Admin">
      {ITEMS.map((i) => {
        const active = i.href === "/admin" ? pathname === "/admin" : pathname.startsWith(i.href);
        const count = i.href === "/admin/reports" ? openReports : i.href === "/admin/members" ? pending : 0;
        return (
          <Link key={i.href} href={i.href} className={cn("flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium", active ? "bg-white text-navy-950 shadow-sm" : "text-navy-100 hover:bg-white/10")}>
            <i.icon className="h-4 w-4" />
            <span className="flex-1">{i.label}</span>
            {count > 0 && <span className={cn("rounded-full px-2 py-0.5 text-xs", active ? "bg-navy-900 text-white" : "bg-white/20 text-white")}>{count}</span>}
          </Link>
        );
      })}
      <Link href="/dashboard" className="flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-navy-200 hover:bg-white/10 lg:mt-6">
        <ArrowLeft className="h-4 w-4" /> Back to app
      </Link>
    </nav>
  );
}
