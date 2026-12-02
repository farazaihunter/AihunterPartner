"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Compass, LayoutDashboard, Newspaper, Settings, Shield, User, Users } from "lucide-react";
import { cn } from "./ui";

export const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, community: false },
  { href: "/profile", label: "My Profile", icon: User, community: false },
  { href: "/discover", label: "Discover Creators", icon: Compass, community: true },
  { href: "/feed", label: "Community Feed", icon: Newspaper, community: true },
  { href: "/group", label: "My Group", icon: Users, community: true },
  { href: "/notifications", label: "Notifications", icon: Bell, community: false },
  { href: "/settings", label: "Settings", icon: Settings, community: false },
] as const;

function isActive(pathname: string, href: string) {
  if (href === "/group") return pathname === "/group" || pathname.startsWith("/groups") || pathname.startsWith("/discussions");
  if (href === "/discover") return pathname.startsWith("/discover") || pathname.startsWith("/creators");
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SidebarNav({ communityAccess, isAdmin, unread }: { communityAccess: boolean; isAdmin: boolean; unread: number }) {
  const pathname = usePathname();
  return (
    <nav className="space-y-1" aria-label="Main">
      {NAV.map((item) => {
        const locked = item.community && !communityAccess;
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={locked ? "/dashboard?locked=1" : item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
              active ? "bg-navy-900 text-white shadow-sm" : "text-slate-600 hover:bg-navy-50 hover:text-navy-900",
              locked && "opacity-50",
            )}
          >
            <item.icon className="h-4 w-4" />
            <span className="flex-1">{item.label}</span>
            {item.href === "/notifications" && unread > 0 && (
              <span className={cn("rounded-full px-2 py-0.5 text-xs", active ? "bg-white/20" : "bg-accent text-white")}>{unread}</span>
            )}
          </Link>
        );
      })}
      {isAdmin && (
        <Link
          href="/admin"
          className={cn("mt-4 flex items-center gap-3 rounded-xl border border-navy-100 px-3 py-2.5 text-sm font-medium text-navy-800 transition hover:bg-navy-50", pathname.startsWith("/admin") && "bg-navy-900 text-white")}
        >
          <Shield className="h-4 w-4" /> Admin Dashboard
        </Link>
      )}
    </nav>
  );
}

export function MobileNav({ communityAccess }: { communityAccess: boolean }) {
  const pathname = usePathname();
  const items = NAV.filter((n) => ["/dashboard", "/discover", "/feed", "/group", "/notifications"].includes(n.href));
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden" aria-label="Mobile">
      {items.map((item) => {
        const locked = item.community && !communityAccess;
        const active = isActive(pathname, item.href);
        return (
          <Link key={item.href} href={locked ? "/dashboard?locked=1" : item.href} className={cn("flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium", active ? "text-navy-900" : "text-slate-500", locked && "opacity-50")}>
            <item.icon className="h-5 w-5" />
            {item.label.replace("Community ", "").replace(" Creators", "").replace("My ", "")}
          </Link>
        );
      })}
    </nav>
  );
}
