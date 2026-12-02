import Link from "next/link";
import type { ReactNode } from "react";
import { LogOut } from "lucide-react";
import { canAccessCommunity, isAdmin } from "@/lib/access";
import { unreadCount } from "@/server/notifications";
import type { CurrentUser } from "@/server/session";
import { signOutAction } from "@/app/actions";
import { Avatar, GroupBadge, Logo, StatusBadge } from "./ui";
import { MobileNav, SidebarNav } from "./NavLinks";
import { NotificationBell } from "./NotificationBell";

export async function AppShell({ user, children }: { user: CurrentUser; children: ReactNode }) {
  const unread = await unreadCount(user.id);
  const community = canAccessCommunity(user);
  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-slate-200 bg-white px-4 py-5 lg:flex">
        <Link href="/dashboard" className="px-2">
          <Logo />
        </Link>
        <div className="mt-8 flex-1">
          <SidebarNav communityAccess={community} isAdmin={isAdmin(user)} unread={unread} />
        </div>
        <div className="rounded-2xl border border-slate-200 p-3">
          <div className="flex items-center gap-3">
            <Avatar src={user.avatarUrl} name={user.displayName} size={36} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-navy-950">{user.displayName}</p>
              <p className="truncate text-xs text-slate-500">@{user.username}</p>
            </div>
          </div>
          <form action={signOutAction} className="mt-3">
            <button className="flex w-full items-center justify-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100" type="submit">
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          </form>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/80 px-4 py-3 backdrop-blur sm:px-6">
          <Link href="/dashboard" className="lg:hidden">
            <Logo />
          </Link>
          <div className="hidden items-center gap-2 lg:flex">
            <StatusBadge status={user.verificationStatus} />
            <GroupBadge groupId={user.groupId} />
            {user.role === "ADMIN" && <span className="rounded-full bg-navy-900 px-2.5 py-0.5 text-xs font-medium text-white">Admin</span>}
          </div>
          <div className="flex items-center gap-1">
            <NotificationBell initialUnread={unread} />
            <Link href="/settings" className="lg:hidden" aria-label="Settings">
              <Avatar src={user.avatarUrl} name={user.displayName} size={32} />
            </Link>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:pb-12">{children}</main>
      </div>
      <MobileNav communityAccess={community} />
    </div>
  );
}
