import Link from "next/link";
import {
  getCurrentAdmin,
  getAdminById,
  getAdminPermitStats,
  listPermitsByAdmin,
  countPermitsByAdmin,
  getPaymentMethodBreakdownByAdmin,
} from "@/db/adminQueries";
import { AccessRestricted } from "@/components/admin/AccessRestricted";
import { PAGE_SIZE, parsePage } from "@/lib/pagination";
import { parseRange, rangeFromDate, rangeLabel, resolveCustomRange } from "@/lib/analyticsRange";
import { AdminDetailClient } from "./AdminDetailClient";

export default async function AdminDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    issuedPage?: string;
    activatedPage?: string;
    range?: string;
    from?: string;
    to?: string;
  }>;
}) {
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "super_admin") {
    return <AccessRestricted />;
  }

  const { id } = await params;
  const {
    issuedPage: issuedPageParam,
    activatedPage: activatedPageParam,
    range: rangeParam,
    from: fromParam,
    to: toParam,
  } = await searchParams;
  const issuedPage = parsePage(issuedPageParam);
  const activatedPage = parsePage(activatedPageParam);
  const range = parseRange(rangeParam);
  const isCustom = range === "custom";
  const customRange = isCustom ? resolveCustomRange(fromParam, toParam) : null;
  const from = isCustom ? customRange!.from : rangeFromDate(range);
  const to = isCustom ? customRange!.to : null;
  const rangeCaption =
    isCustom && (fromParam || toParam)
      ? `${fromParam ?? "earliest"} – ${toParam ?? "today"}`
      : rangeLabel(range);

  const target = await getAdminById(id);
  if (!target) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl bg-white dark:bg-neutral-900 px-6 py-20 text-center ring-1 ring-black/5 dark:ring-white/10">
        <p className="text-base font-semibold text-ink dark:text-neutral-100">Admin Not Found</p>
        <Link href="/admin/admins" className="mt-3 text-sm text-gold-dark dark:text-gold-light hover:underline">
          Back to admins
        </Link>
      </div>
    );
  }

  const [stats, issuedPermits, issuedTotal, activatedPermits, activatedTotal, paymentMethodBreakdown] =
    await Promise.all([
      getAdminPermitStats(id, from, to),
      listPermitsByAdmin({
        adminId: id,
        role: "issuer",
        limit: PAGE_SIZE,
        offset: (issuedPage - 1) * PAGE_SIZE,
        from,
        to,
      }),
      countPermitsByAdmin(id, "issuer", from, to),
      listPermitsByAdmin({
        adminId: id,
        role: "activator",
        limit: PAGE_SIZE,
        offset: (activatedPage - 1) * PAGE_SIZE,
        from,
        to,
      }),
      countPermitsByAdmin(id, "activator", from, to),
      getPaymentMethodBreakdownByAdmin(id, from, to),
    ]);

  function serializePermit(p: (typeof issuedPermits)[number]) {
    return {
      id: p.id,
      referenceNumber: p.referenceNumber,
      amount: p.amount,
      paymentMethod: p.paymentMethod,
      paymentStatus: p.paymentStatus,
      cardStatus: p.cardStatus,
      issuedAt: p.issuedAt.toISOString(),
      activatedAt: p.activatedAt ? p.activatedAt.toISOString() : null,
      expiresAt: p.expiresAt ? p.expiresAt.toISOString() : null,
      student: p.student,
      issuer: p.issuer,
      activator: p.activator,
    };
  }

  return (
    <AdminDetailClient
      admin={{
        id: target.id,
        name: target.name,
        email: target.email,
        role: target.role,
        permissions: target.permissions,
        active: target.active,
        createdAt: target.createdAt.toISOString(),
      }}
      stats={stats}
      paymentMethodBreakdown={paymentMethodBreakdown}
      issuedPermits={issuedPermits.map(serializePermit)}
      issuedTotal={issuedTotal}
      issuedPage={issuedPage}
      activatedPermits={activatedPermits.map(serializePermit)}
      activatedTotal={activatedTotal}
      activatedPage={activatedPage}
      range={range}
      isCustom={isCustom}
      rangeCaption={rangeCaption}
      fromParam={fromParam ?? ""}
      toParam={toParam ?? ""}
    />
  );
}
