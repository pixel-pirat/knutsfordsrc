import { getCurrentAdmin, listAuditLogs, countAuditLogs } from "@/db/adminQueries";
import { hasPermission } from "@/lib/permissions";
import { AccessRestricted } from "@/components/admin/AccessRestricted";
import { describeAuditEntry } from "@/lib/audit";
import { Pagination } from "@/components/admin/Pagination";
import { PAGE_SIZE, parsePage } from "@/lib/pagination";

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const admin = await getCurrentAdmin();
  if (!admin || !hasPermission(admin, "view_audit_log")) {
    return <AccessRestricted />;
  }

  const { page: pageParam } = await searchParams;
  const page = parsePage(pageParam);
  const excludeSuperAdminActors = admin.role !== "super_admin";

  const [entries, total] = await Promise.all([
    listAuditLogs({ limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE, excludeSuperAdminActors }),
    countAuditLogs(excludeSuperAdminActors),
  ]);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-ink dark:text-neutral-100 sm:text-3xl">
          Audit Trail
        </h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          Every record-affecting action taken by SRC executives ({total} total)
        </p>
      </div>

      <div className="rounded-2xl bg-white dark:bg-neutral-900 ring-1 ring-black/5 dark:ring-white/10">
        <ul className="divide-y divide-black/5 dark:divide-white/10">
          {entries.length === 0 && (
            <li className="px-5 py-10 text-center text-sm text-neutral-400 dark:text-neutral-500">
              No activity yet.
            </li>
          )}
          {entries.map((entry) => (
            <li key={entry.id} className="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-sm text-ink dark:text-neutral-100">{describeAuditEntry(entry)}</p>
                <p className="mt-0.5 text-xs text-neutral-400 dark:text-neutral-500">
                  {entry.actor?.name ?? "Unknown"} ({entry.actor?.email ?? "—"})
                </p>
              </div>
              <span className="shrink-0 text-xs text-neutral-400 dark:text-neutral-500">
                {new Date(entry.createdAt).toLocaleString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <Pagination
        page={page}
        totalPages={Math.max(1, Math.ceil(total / PAGE_SIZE))}
        total={total}
        basePath="/admin/audit"
      />
    </div>
  );
}
