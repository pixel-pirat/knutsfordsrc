"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { UserAvatar } from "@/components/UserAvatar";
import { formatCurrency, getPermitStatus, permitStatusBadge, paymentFulfilmentBadge } from "@/lib/permits";
import { AdminDialog, type AdminRow } from "../AdminDialog";
import { PermitDialog } from "../../permits/PermitDialog";
import { BarBreakdown, type BarSegment } from "@/components/admin/BarBreakdown";
import { AnalyticsFilterBar } from "@/components/admin/AnalyticsFilterBar";
import { RANGE_OPTIONS, type RangeValue } from "@/lib/analyticsRange";

type PermitRow = {
  id: string;
  referenceNumber: string;
  amount: string | null;
  paymentMethod: string | null;
  paymentStatus: string | null;
  cardStatus: string;
  issuedAt: string;
  activatedAt: string | null;
  expiresAt: string | null;
  student: { firstName: string; lastName: string; indexNumber: string } | null;
  issuer: { id: string; name: string } | null;
  activator: { id: string; name: string } | null;
};

type Stats = {
  issuedCount: number;
  issuedRevenue: string;
  activatedCount: number;
};

type PaymentMethodBreakdownRow = {
  method: string;
  count: number;
  revenue: string;
};

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function AdminDetailClient({
  admin,
  stats,
  paymentMethodBreakdown,
  issuedPermits,
  issuedTotal,
  issuedPage,
  activatedPermits,
  activatedTotal,
  activatedPage,
  range,
  isCustom,
  rangeCaption,
  fromParam,
  toParam,
}: {
  admin: AdminRow;
  stats: Stats;
  paymentMethodBreakdown: PaymentMethodBreakdownRow[];
  issuedPermits: PermitRow[];
  issuedTotal: number;
  issuedPage: number;
  activatedPermits: PermitRow[];
  activatedTotal: number;
  activatedPage: number;
  range: RangeValue;
  isCustom: boolean;
  rangeCaption: string;
  fromParam: string;
  toParam: string;
}) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [permitDialogOpen, setPermitDialogOpen] = useState(false);
  const [selectedPermitId, setSelectedPermitId] = useState<string | null>(null);

  function openPermit(id: string) {
    setSelectedPermitId(id);
    setPermitDialogOpen(true);
  }

  function pagerHref(nextIssuedPage: number, nextActivatedPage: number) {
    const params = new URLSearchParams();
    if (nextIssuedPage > 1) params.set("issuedPage", String(nextIssuedPage));
    if (nextActivatedPage > 1) params.set("activatedPage", String(nextActivatedPage));
    if (range !== "30d") params.set("range", range);
    if (fromParam) params.set("from", fromParam);
    if (toParam) params.set("to", toParam);
    const qs = params.toString();
    return qs ? `/admin/admins/${admin.id}?${qs}` : `/admin/admins/${admin.id}`;
  }

  const issuedTotalPages = Math.max(1, Math.ceil(issuedTotal / 20));
  const activatedTotalPages = Math.max(1, Math.ceil(activatedTotal / 20));

  const paymentMethodData: BarSegment[] = paymentMethodBreakdown.map((p) => ({
    key: p.method,
    label: p.method,
    count: p.count,
    revenue: parseFloat(p.revenue),
  }));

  return (
    <div>
      <Link
        href="/admin/admins"
        className="mb-4 inline-block text-sm font-semibold text-gold-dark hover:underline dark:text-gold-light"
      >
        ← Back to admins
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-white dark:bg-neutral-900 p-5 ring-1 ring-black/5 dark:ring-white/10">
        <div className="flex items-center gap-4">
          <UserAvatar name={admin.name} avatarUrl={null} size="lg" className="h-14 w-14 shrink-0" />
          <div>
            <div className="flex items-center gap-2">
              <p className="text-lg font-bold text-ink dark:text-neutral-100">{admin.name}</p>
              <Badge variant="outline" className="capitalize text-[10px]">
                {admin.role.replace("_", " ")}
              </Badge>
              <Badge
                variant="outline"
                className={
                  admin.active
                    ? "border-green-200 bg-green-50 text-green-700 text-[10px]"
                    : "border-neutral-200 bg-neutral-100 text-neutral-500 text-[10px]"
                }
              >
                {admin.active ? "Active" : "Deactivated"}
              </Badge>
            </div>
            <p className="mt-0.5 text-sm text-neutral-500 dark:text-neutral-400">{admin.email}</p>
            <p className="mt-0.5 text-xs text-neutral-400 dark:text-neutral-500">
              Added {formatDate(admin.createdAt)}
            </p>
          </div>
        </div>
        {admin.role !== "super_admin" && (
          <Button variant="outline" onClick={() => setEditOpen(true)}>
            Edit Permissions
          </Button>
        )}
      </div>

      <div className="mt-5">
        <AnalyticsFilterBar
          basePath={`/admin/admins/${admin.id}`}
          fields={[
            {
              key: "range",
              label: "Range",
              value: range,
              options: RANGE_OPTIONS.map((r) => ({ value: r.value, label: r.label })),
            },
          ]}
          extraParams={{ from: fromParam, to: toParam }}
          dateRange={{ visible: isCustom, from: fromParam, to: toParam }}
        />
      </div>

      <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-white dark:bg-neutral-900 p-5 ring-1 ring-black/5 dark:ring-white/10">
          <p className="text-2xl font-extrabold text-ink dark:text-neutral-100">{stats.issuedCount}</p>
          <p className="mt-1 text-sm font-medium text-neutral-500 dark:text-neutral-400">
            Permits Created ({rangeCaption})
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-neutral-900 p-5 ring-1 ring-black/5 dark:ring-white/10">
          <p className="text-2xl font-extrabold text-ink dark:text-neutral-100">
            {formatCurrency(stats.issuedRevenue)}
          </p>
          <p className="mt-1 text-sm font-medium text-neutral-500 dark:text-neutral-400">
            Revenue Collected ({rangeCaption})
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-neutral-900 p-5 ring-1 ring-black/5 dark:ring-white/10">
          <p className="text-2xl font-extrabold text-ink dark:text-neutral-100">{stats.activatedCount}</p>
          <p className="mt-1 text-sm font-medium text-neutral-500 dark:text-neutral-400">
            Permits Activated ({rangeCaption})
          </p>
        </div>
      </div>

      <div className="mt-6 rounded-2xl bg-white dark:bg-neutral-900 p-6 ring-1 ring-black/5 dark:ring-white/10">
        <h2 className="text-sm font-bold tracking-wide text-neutral-400 dark:text-neutral-500">
          PAYMENT METHODS
        </h2>
        <p className="mt-0.5 text-xs text-neutral-400 dark:text-neutral-500">
          Breakdown of permits this admin created, by how they were paid ({rangeCaption})
        </p>
        <div className="mt-4">
          <BarBreakdown data={paymentMethodData} formatSecondary={(d) => formatCurrency(d.revenue)} />
        </div>
      </div>

      <div className="mt-6">
        <h2 className="mb-3 text-sm font-bold tracking-wide text-neutral-400 dark:text-neutral-500">
          PERMITS CREATED
        </h2>
        <div className="rounded-2xl bg-white dark:bg-neutral-900 ring-1 ring-black/5 dark:ring-white/10">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead className="hidden sm:table-cell">Issued</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Activated By</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {issuedPermits.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-neutral-400 dark:text-neutral-500">
                    No permits created yet.
                  </TableCell>
                </TableRow>
              )}
              {issuedPermits.map((p) => {
                const status = getPermitStatus(p);
                return (
                  <TableRow key={p.id} className="cursor-pointer" onClick={() => openPermit(p.id)}>
                    <TableCell>
                      <p className="font-medium text-ink dark:text-neutral-100">
                        {p.student?.firstName} {p.student?.lastName}
                      </p>
                      <p className="text-xs text-neutral-400 dark:text-neutral-500">{p.student?.indexNumber}</p>
                    </TableCell>
                    <TableCell className="text-neutral-700 dark:text-neutral-300">
                      {formatCurrency(p.amount)}
                      {p.paymentStatus === "partial" && (
                        <Badge variant="outline" className={`ml-1.5 text-[10px] ${paymentFulfilmentBadge.partial}`}>
                          Partial
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="hidden text-neutral-500 sm:table-cell dark:text-neutral-400">
                      {formatDate(p.issuedAt)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={`capitalize ${permitStatusBadge[status]}`}>
                        {status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-neutral-700 dark:text-neutral-300">
                      {p.activator?.name ?? (status === "pending" ? "Not yet" : "—")}
                      {p.activator && p.activator.id === admin.id && (
                        <span className="ml-1 text-xs text-neutral-400 dark:text-neutral-500">(self)</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        {issuedTotalPages > 1 && (
          <div className="flex items-center justify-between px-1 py-3">
            <p className="text-xs text-neutral-400 dark:text-neutral-500">
              Page {issuedPage} of {issuedTotalPages} &middot; {issuedTotal} total
            </p>
            <div className="flex gap-2">
              <Link
                href={pagerHref(Math.max(1, issuedPage - 1), activatedPage)}
                aria-disabled={issuedPage <= 1}
                className={`rounded-md border border-black/10 dark:border-white/10 px-3 py-1.5 text-xs font-semibold ${
                  issuedPage <= 1
                    ? "pointer-events-none opacity-40"
                    : "text-ink dark:text-neutral-100 hover:bg-black/5 dark:hover:bg-white/10"
                }`}
              >
                Previous
              </Link>
              <Link
                href={pagerHref(Math.min(issuedTotalPages, issuedPage + 1), activatedPage)}
                aria-disabled={issuedPage >= issuedTotalPages}
                className={`rounded-md border border-black/10 dark:border-white/10 px-3 py-1.5 text-xs font-semibold ${
                  issuedPage >= issuedTotalPages
                    ? "pointer-events-none opacity-40"
                    : "text-ink dark:text-neutral-100 hover:bg-black/5 dark:hover:bg-white/10"
                }`}
              >
                Next
              </Link>
            </div>
          </div>
        )}
      </div>

      <div className="mt-6">
        <h2 className="mb-3 text-sm font-bold tracking-wide text-neutral-400 dark:text-neutral-500">
          PERMITS ACTIVATED
        </h2>
        <p className="mb-3 -mt-2 text-xs text-neutral-400 dark:text-neutral-500">
          Permits this admin marked as given (card active)
        </p>
        <div className="rounded-2xl bg-white dark:bg-neutral-900 ring-1 ring-black/5 dark:ring-white/10">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead className="hidden sm:table-cell">Activated</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Issued By</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activatedPermits.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-neutral-400 dark:text-neutral-500">
                    No permits activated yet.
                  </TableCell>
                </TableRow>
              )}
              {activatedPermits.map((p) => {
                const status = getPermitStatus(p);
                const issuedBySelf = p.issuer?.id === admin.id;
                return (
                  <TableRow key={p.id} className="cursor-pointer" onClick={() => openPermit(p.id)}>
                    <TableCell>
                      <p className="font-medium text-ink dark:text-neutral-100">
                        {p.student?.firstName} {p.student?.lastName}
                      </p>
                      <p className="text-xs text-neutral-400 dark:text-neutral-500">{p.student?.indexNumber}</p>
                    </TableCell>
                    <TableCell className="text-neutral-700 dark:text-neutral-300">
                      {formatCurrency(p.amount)}
                    </TableCell>
                    <TableCell className="hidden text-neutral-500 sm:table-cell dark:text-neutral-400">
                      {p.activatedAt ? formatDate(p.activatedAt) : "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={`capitalize ${permitStatusBadge[status]}`}>
                        {status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-neutral-700 dark:text-neutral-300">
                      {p.issuer?.name ?? "—"}
                      {issuedBySelf && (
                        <span className="ml-1 text-xs text-neutral-400 dark:text-neutral-500">(self)</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        {activatedTotalPages > 1 && (
          <div className="flex items-center justify-between px-1 py-3">
            <p className="text-xs text-neutral-400 dark:text-neutral-500">
              Page {activatedPage} of {activatedTotalPages} &middot; {activatedTotal} total
            </p>
            <div className="flex gap-2">
              <Link
                href={pagerHref(issuedPage, Math.max(1, activatedPage - 1))}
                aria-disabled={activatedPage <= 1}
                className={`rounded-md border border-black/10 dark:border-white/10 px-3 py-1.5 text-xs font-semibold ${
                  activatedPage <= 1
                    ? "pointer-events-none opacity-40"
                    : "text-ink dark:text-neutral-100 hover:bg-black/5 dark:hover:bg-white/10"
                }`}
              >
                Previous
              </Link>
              <Link
                href={pagerHref(issuedPage, Math.min(activatedTotalPages, activatedPage + 1))}
                aria-disabled={activatedPage >= activatedTotalPages}
                className={`rounded-md border border-black/10 dark:border-white/10 px-3 py-1.5 text-xs font-semibold ${
                  activatedPage >= activatedTotalPages
                    ? "pointer-events-none opacity-40"
                    : "text-ink dark:text-neutral-100 hover:bg-black/5 dark:hover:bg-white/10"
                }`}
              >
                Next
              </Link>
            </div>
          </div>
        )}
      </div>

      <AdminDialog admin={admin} open={editOpen} onOpenChange={setEditOpen} onSuccess={() => router.refresh()} />
      <PermitDialog
        permitId={selectedPermitId}
        open={permitDialogOpen}
        onOpenChange={setPermitDialogOpen}
        onSuccess={() => router.refresh()}
      />
    </div>
  );
}
