import Image from "next/image";
import Link from "next/link";
import { Download } from "lucide-react";
import { getPermitStatus, permitStatusBadge, formatCurrency } from "@/lib/permits";

type OverviewPermit = {
  id: string;
  referenceNumber: string;
  amount: string | null;
  paymentMethod: string | null;
  issuedAt: Date;
  expiresAt: Date | null;
  cardStatus: string;
};

function formatDate(value: Date | string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function PermitsOverview({ permits }: { permits: OverviewPermit[] }) {
  const latest = permits[0];
  const activeCount = permits.filter((p) => getPermitStatus(p) === "active").length;
  const recent = permits.slice(0, 5);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-ink dark:text-neutral-100 sm:text-3xl">
          SRC Permits
        </h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          Your SRC permit status, history and downloadable receipts
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="relative overflow-hidden rounded-2xl bg-ink p-6 sm:p-8">
            <span className="text-xs font-bold tracking-wide text-gold-light">
              {latest ? "LATEST PERMIT" : "NO PERMIT YET"}
            </span>
            <div className="mt-4 flex flex-wrap items-start justify-between gap-6">
              {latest ? (
                <div>
                  <p className="text-4xl font-extrabold text-white sm:text-5xl">
                    {formatCurrency(latest.amount)}
                  </p>
                  <p className="mt-3 text-sm font-semibold capitalize text-gold-light">
                    {getPermitStatus(latest)}
                  </p>
                  <p className="mt-4 font-mono text-sm text-neutral-300">
                    {latest.referenceNumber}
                  </p>
                  <p className="text-sm text-neutral-300">
                    Issued {formatDate(latest.issuedAt)}
                    {latest.expiresAt && <> · Expires {formatDate(latest.expiresAt)}</>}
                  </p>
                  <a
                    href={`/api/permits/${latest.id}/receipt`}
                    className="mt-6 inline-flex items-center gap-2 rounded-md bg-gold px-6 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-gold-light"
                  >
                    <Download className="h-4 w-4" />
                    Download Receipt
                  </a>
                </div>
              ) : (
                <p className="text-sm text-neutral-300">
                  Once the SRC office issues you a permit, it will appear here.
                </p>
              )}
              <Image
                src="/logo.png"
                alt="Knutsford University crest"
                width={440}
                height={398}
                className="hidden h-32 w-auto shrink-0 opacity-90 sm:block"
              />
            </div>
          </div>

          <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10 sm:p-8">
            <div className="grid grid-cols-3 gap-4 text-center sm:text-left">
              <div>
                <p className="text-sm font-semibold text-neutral-400 dark:text-neutral-500">
                  Permits Issued
                </p>
                <p className="mt-2 text-lg font-bold text-ink dark:text-neutral-100 sm:text-xl">
                  {permits.length}
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-neutral-400 dark:text-neutral-500">Active</p>
                <p className="mt-2 text-lg font-bold text-ink dark:text-neutral-100 sm:text-xl">
                  {activeCount}
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-neutral-400 dark:text-neutral-500">
                  Latest Amount
                </p>
                <p className="mt-2 text-lg font-bold text-ink dark:text-neutral-100 sm:text-xl">
                  {latest ? formatCurrency(latest.amount) : "—"}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10">
            <h2 className="text-lg font-extrabold text-ink dark:text-neutral-100">QUICK LINKS</h2>
            <ul className="mt-4 space-y-2.5">
              <li>
                <Link
                  href="/dashboard/permits"
                  className="text-sm text-neutral-700 transition-colors hover:text-gold-dark dark:text-neutral-300"
                >
                  View all permits
                </Link>
              </li>
              <li>
                <Link
                  href="/dashboard/market"
                  className="text-sm text-neutral-700 transition-colors hover:text-gold-dark dark:text-neutral-300"
                >
                  Visit the Market
                </Link>
              </li>
              <li>
                <Link
                  href="/dashboard/games"
                  className="text-sm text-neutral-700 transition-colors hover:text-gold-dark dark:text-neutral-300"
                >
                  Tournament of Power
                </Link>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10">
            <h2 className="text-base font-bold text-ink dark:text-neutral-100">Need Help?</h2>
            <p className="mt-2 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
              For any permit or SRC related inquiries, contact the SRC office.
            </p>
            <Link
              href="/dashboard/complaints"
              className="mt-4 block w-full rounded-md bg-gold px-4 py-2.5 text-center text-sm font-semibold text-ink transition-colors hover:bg-gold-light"
            >
              Contact Support
            </Link>
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-2xl bg-white p-6 ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10 sm:p-8">
        <h2 className="text-xl font-extrabold text-ink dark:text-neutral-100">Recent Permits</h2>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="border-b border-black/10 bg-neutral-50 text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:border-white/10 dark:bg-neutral-900 dark:text-neutral-400">
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Issued</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Receipt</th>
              </tr>
            </thead>
            <tbody>
              {recent.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-neutral-400 dark:text-neutral-500">
                    No permits issued yet — once the SRC office issues you a permit
                    it will appear here.
                  </td>
                </tr>
              ) : (
                recent.map((permit) => {
                  const status = getPermitStatus(permit);
                  return (
                    <tr key={permit.id} className="border-b border-black/5 dark:border-white/10">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-ink dark:text-neutral-100">
                        {permit.referenceNumber}
                      </td>
                      <td className="px-4 py-3 text-neutral-500 dark:text-neutral-400">
                        {formatDate(permit.issuedAt)}
                      </td>
                      <td className="px-4 py-3 text-neutral-500 dark:text-neutral-400">
                        {formatCurrency(permit.amount)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${permitStatusBadge[status]}`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <a
                          href={`/api/permits/${permit.id}/receipt`}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold-dark hover:underline dark:text-gold-light"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download
                        </a>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
