import { Search } from "lucide-react";
import { CATEGORIES } from "@/lib/categories";
import { GROUPS } from "@/lib/groups";

/** Plain GET form: filters live in the URL, so results are shareable and work without JS. */
export function FilterBar({
  action,
  q,
  group,
  category,
  categoryParam = "category",
  categoryLabel = "All categories",
  searchPlaceholder = "Search by username",
}: {
  action: string;
  q?: string;
  group?: number;
  category?: string;
  categoryParam?: string;
  categoryLabel?: string;
  searchPlaceholder?: string;
}) {
  return (
    <form action={action} method="get" className="card mb-6 grid gap-3 p-3 sm:grid-cols-[1fr_auto_auto_auto]" role="search">
      <label className="relative">
        <span className="sr-only">Search</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input name="q" defaultValue={q} placeholder={searchPlaceholder} className="input pl-9" />
      </label>
      <select name="group" defaultValue={group ?? ""} className="input sm:w-48" aria-label="Group">
        <option value="">All groups</option>
        {GROUPS.map((g) => (
          <option key={g.id} value={g.id}>Group {g.id} · {g.name.replace(" Creators", "")}</option>
        ))}
      </select>
      <select name={categoryParam} defaultValue={category ?? ""} className="input sm:w-48" aria-label="Category">
        <option value="">{categoryLabel}</option>
        {CATEGORIES.map((c) => (
          <option key={c.value} value={c.value}>{c.label}</option>
        ))}
      </select>
      <button type="submit" className="rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-navy-800">Apply</button>
    </form>
  );
}
