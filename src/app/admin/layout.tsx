import { prisma } from "@/lib/db";
import { requireAdmin } from "@/server/session";
import { AdminNav } from "./AdminNav";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "Admin", template: "%s · Admin · AIHunter Partner" } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const [openReports, pending] = await Promise.all([prisma.report.count({ where: { status: "OPEN" } }), prisma.user.count({ where: { verificationStatus: "PENDING" } })]);
  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <aside className="bg-navy-950 px-4 py-4 lg:fixed lg:inset-y-0 lg:w-64 lg:py-6">
        <div className="mb-4 flex items-center justify-between px-2 lg:mb-8 lg:block">
          <div className="flex items-center gap-2 text-white">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white text-sm font-bold text-navy-950">AP</span>
            <span className="font-semibold">Admin</span>
          </div>
          <p className="text-xs text-navy-300 lg:mt-2">@{admin.username}</p>
        </div>
        <AdminNav openReports={openReports} pending={pending} />
      </aside>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:ml-64 lg:py-8">{children}</main>
    </div>
  );
}
