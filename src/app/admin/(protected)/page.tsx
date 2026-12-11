import Link from "next/link";
import { Users, IdCard, CircleDollarSign, ShieldCheck, type LucideIcon } from "lucide-react";
import {
  getCurrentAdmin,
  countStudents,
  countPermits,
  listAdmins,
  permitsIssuedInRange,
  totalRevenue,
  getTotalExpenses,
  getPermitStatusBreakdown,
  getPermitsByIssuer,
  getPaymentMethodBreakdown,
  listAuditLogs,
} from "@/db/adminQueries";
import { describeAuditEntry } from "@/lib/audit";
import { formatCurrency } from "@/lib/permits";
import { PermitsChart } from "@/components/admin/PermitsChart";
import { DonutBreakdown, type DonutSegment } from "@/components/admin/DonutBreakdown";
import { RANGE_OPTIONS, parseRange, rangeFromDate, rangeLabel, resolveCustomRange } from "@/lib/analyticsRange";
import { AnalyticsFilterBar } from "@/components/admin/AnalyticsFilterBar";

const CATEGORICAL_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
  "var(--color-chart-6)",
];

function colorForKey(key: string) {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return CATEGORICAL_COLORS[hash % CATEGORICAL_COLORS.length];
}

const PAYMENT_METHOD_COLORS: Record<string, string> = {
  Cash: "var(--color-chart-1)",
  MoMo: "var(--color-chart-2)",
  "Free Card": "var(--color-chart-3)",
  "Bank Payment": "var(--color-chart-4)",
};

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
}) {
  const admin = await getCurrentAdmin();
  const params = await searchParams;
  const range = parseRange(params.range);
  const isCustom = range === "custom";
  const customRange = isCustom ? resolveCustomRange(params.from, params.to) : null;
  const from = isCustom ? customRange!.from : rangeFromDate(range);
  const to = isCustom ? customRange!.to : null;

  const [
    studentCount,
    permitCount,
    admins,
    chartData,
    grossRevenue,
    expenseTotal,
    statusBreakdown,
    issuerBreakdown,
    paymentBreakdown,
    recentActivity,
  ] = await Promise.all([
    countStudents(),
    countPermits(),
    listAdmins(),
    permitsIssuedInRange(from, to),
    totalRevenue(from, to),
    getTotalExpenses(from, to),
    getPermitStatusBreakdown(from, to),
    getPermitsByIssuer(from, to),
    getPaymentMethodBreakdown(from, to),
    listAuditLogs({ limit: 6, excludeSuperAdminActors: admin?.role !== "super_admin" }),
  ]);

  const activeAdmins = admins.filter((a) => a.active).length;
  const netRevenue = parseFloat(grossRevenue) - parseFloat(expenseTotal);
  const rangeCaption =
    isCustom && (params.from || params.to)
      ? `${params.from ?? "earliest"} – ${params.to ?? "today"}`
      : rangeLabel(range);

  const statusData: DonutSegment[] = [
    { key: "active", label: "Active", value: statusBreakdown.active, color: "#22c55e" },
    { key: "pending", label: "Pending", value: statusBreakdown.pending, color: "var(--color-gold)" },
    { key: "expired", label: "Expired", value: statusBreakdown.expired, color: "#d4d4d4" },
  ];

  const issuerData: DonutSegment[] = issuerBreakdown.map((i) => ({
    key: i.issuerId,
    label: i.issuerName,
    value: i.count,
    color: colorForKey(i.issuerId),
    secondaryLabel: formatCurrency(i.revenue),
  }));

  const paymentData: DonutSegment[] = paymentBreakdown.map((p) => ({
    key: p.method,
    label: p.method,
    value: p.count,
    color: PAYMENT_METHOD_COLORS[p.method] ?? colorForKey(p.method),
    secondaryLabel: formatCurrency(p.revenue),
  }));

  return (
    <div>
      <p className="mb-4 text-sm text-neutral-500 dark:text-neutral-400">
        Welcome back, <span className="font-semibold text-ink dark:text-neutral-100">{admin?.name}</span>
      </p>

      <AnalyticsFilterBar
        basePath="/admin"
        fields={[
          {
            key: "range",
            label: "Range",
            value: range,
            options: RANGE_OPTIONS.map((r) => ({ value: r.value, label: r.label })),
          },
        ]}
        extraParams={{ from: params.from, to: params.to }}
        dateRange={{ visible: isCustom, from: params.from ?? "", to: params.to ?? "" }}
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard icon={Users} label="Total Students" value={studentCount} />
        <StatCard icon={IdCard} label={`Permits Issued (${rangeCaption})`} value={permitCount} />
        <StatCard
          icon={CircleDollarSign}
          label={`Net Revenue (${rangeCaption})`}
          value={formatCurrency(netRevenue)}
          sublabel={
            parseFloat(expenseTotal) > 0
              ? `after ${formatCurrency(expenseTotal)} in expenses`
              : undefined
          }
        />
        <StatCard icon={ShieldCheck} label="Active Admins" value={activeAdmins} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl bg-white dark:bg-neutral-900 p-6 ring-1 ring-black/5 dark:ring-white/10 lg:col-span-2">
          <h2 className="text-sm font-bold tracking-wide text-neutral-400 dark:text-neutral-500">
            PERMITS ISSUED — {rangeCaption.toUpperCase()}
          </h2>
          <div className="mt-5">
            <PermitsChart data={chartData} />
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-neutral-900 p-6 ring-1 ring-black/5 dark:ring-white/10">
          <h2 className="text-sm font-bold tracking-wide text-neutral-400 dark:text-neutral-500">
            PERMIT STATUS
          </h2>
          <div className="mt-5">
            <DonutBreakdown data={statusData} />
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl bg-white dark:bg-neutral-900 p-6 ring-1 ring-black/5 dark:ring-white/10">
          <h2 className="text-sm font-bold tracking-wide text-neutral-400 dark:text-neutral-500">
            PAYMENT METHOD BREAKDOWN
          </h2>
          <div className="mt-5">
            <DonutBreakdown data={paymentData} />
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-neutral-900 p-6 ring-1 ring-black/5 dark:ring-white/10">
          <h2 className="text-sm font-bold tracking-wide text-neutral-400 dark:text-neutral-500">
            PERMITS ISSUED BY STAFF
          </h2>
          <div className="mt-5">
            <DonutBreakdown data={issuerData} />
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-2xl bg-white dark:bg-neutral-900 p-6 ring-1 ring-black/5 dark:ring-white/10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-bold tracking-wide text-neutral-400 dark:text-neutral-500">
            RECENT ACTIVITY
          </h2>
          <Link
            href="/admin/audit"
            className="text-xs font-semibold text-gold-dark dark:text-gold-light hover:underline"
          >
            view all
          </Link>
        </div>
        <ul className="space-y-4">
          {recentActivity.length === 0 && (
            <li className="text-sm text-neutral-400 dark:text-neutral-500">No activity yet.</li>
          )}
          {recentActivity.map((entry) => (
            <li key={entry.id} className="text-sm">
              <p className="text-ink dark:text-neutral-100">{describeAuditEntry(entry)}</p>
              <p className="mt-0.5 text-xs text-neutral-400 dark:text-neutral-500">
                {entry.actor?.name ?? "Unknown"} &middot;{" "}
                {new Date(entry.createdAt).toLocaleString("en-GB", {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  sublabel,
}: {
  icon: LucideIcon;
  label: string;
  value: number | string;
  sublabel?: string;
}) {
  return (
    <div className="rounded-2xl bg-white dark:bg-neutral-900 p-5 ring-1 ring-black/5 dark:ring-white/10">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gold/10 text-gold-dark dark:text-gold-light">
        <Icon className="h-5 w-5" />
      </div>
      <p className="mt-3 text-2xl font-extrabold text-ink dark:text-neutral-100 sm:text-3xl">{value}</p>
      <p className="mt-1 text-xs font-medium text-neutral-500 dark:text-neutral-400 sm:text-sm">
        {label}
      </p>
      {sublabel && (
        <p className="mt-0.5 text-[11px] text-neutral-400 dark:text-neutral-500">{sublabel}</p>
      )}
    </div>
  );
}
