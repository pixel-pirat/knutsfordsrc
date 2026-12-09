import { getPermitStatus } from "@/lib/permits";
import { buildTimeBuckets } from "@/lib/analyticsRange";

export type PermitAnalyticsRow = {
  issuedAt: Date;
  expiresAt: Date | null;
  cardStatus: string;
  amount: string | null;
  paymentMethod: string | null;
  paymentStatus: string | null;
  issuerId: string;
  issuerName: string;
  activatedById: string | null;
  activatedByName: string | null;
  program: string | null;
  level: string | null;
  studyMode: string | null;
};

function amountOf(row: PermitAnalyticsRow) {
  return row.amount ? parseFloat(row.amount) : 0;
}

export function buildPermitAnalytics(
  rows: PermitAnalyticsRow[],
  from: Date | null,
  to: Date | null = null
) {
  const totals = {
    count: rows.length,
    revenue: rows.reduce((sum, r) => sum + amountOf(r), 0),
  };

  const earliest =
    rows.length > 0
      ? rows.reduce((min, r) => (r.issuedAt < min ? r.issuedAt : min), rows[0].issuedAt)
      : null;
  const buckets = buildTimeBuckets(from, earliest, to);
  const timeSeries = buckets.map((b) => {
    const inBucket = rows.filter((r) => r.issuedAt >= b.start && r.issuedAt < b.end);
    return {
      day: b.label,
      count: inBucket.length,
      revenue: inBucket.reduce((sum, r) => sum + amountOf(r), 0).toFixed(2),
    };
  });

  const statusBreakdown = { active: 0, pending: 0, expired: 0 };
  for (const r of rows) statusBreakdown[getPermitStatus(r)] += 1;

  const fulfilmentBreakdown = { paid: 0, partial: 0 };
  for (const r of rows) {
    if (r.paymentStatus === "partial") fulfilmentBreakdown.partial += 1;
    else fulfilmentBreakdown.paid += 1;
  }

  const paymentBreakdown = groupBy(rows, (r) => r.paymentMethod ?? "Unspecified");
  const programBreakdown = groupBy(rows, (r) => r.program ?? "Unspecified");
  const levelBreakdown = groupBy(rows, (r) => (r.level ? `Level ${r.level}` : "Unspecified"));
  const issuerBreakdown = groupBy(
    rows,
    (r) => r.issuerName,
    (r) => r.issuerId
  );
  const activatorBreakdown = groupBy(
    rows.filter((r) => r.cardStatus === "active" && r.activatedById),
    (r) => r.activatedByName ?? "Unspecified",
    (r) => r.activatedById ?? "unspecified"
  );

  return {
    totals,
    timeSeries,
    statusBreakdown,
    fulfilmentBreakdown,
    paymentBreakdown,
    programBreakdown,
    levelBreakdown,
    issuerBreakdown,
    activatorBreakdown,
  };
}

function groupBy(
  rows: PermitAnalyticsRow[],
  labelFn: (r: PermitAnalyticsRow) => string,
  keyFn?: (r: PermitAnalyticsRow) => string
) {
  const map = new Map<string, { key: string; label: string; count: number; revenue: number }>();
  for (const r of rows) {
    const label = labelFn(r);
    const key = keyFn ? keyFn(r) : label;
    const entry = map.get(key) ?? { key, label, count: 0, revenue: 0 };
    entry.count += 1;
    entry.revenue += amountOf(r);
    map.set(key, entry);
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}
