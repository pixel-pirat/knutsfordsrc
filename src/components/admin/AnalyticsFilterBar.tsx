"use client";

import { useRouter } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type AnalyticsFilterField = {
  key: string;
  label: string;
  /** Currently selected option's value. */
  value: string;
  /** Full option list for this field — include an "All ___" entry yourself if relevant. */
  options: { value: string; label: string }[];
  /** The option value that means "no filter" and should be omitted from the URL. Leave unset if every option is a real, always-present value (e.g. a date range, which has no "unset" state). */
  allValue?: string;
};

export function AnalyticsFilterBar({
  basePath,
  fields,
  /** Preserved on every navigation unless a field or the date range overrides them (e.g. a custom `from`/`to` already in the URL). */
  extraParams,
  /** Shows From/To date inputs — meant for a "Custom range" option alongside the `fields` select list. */
  dateRange,
}: {
  basePath: string;
  fields: AnalyticsFilterField[];
  extraParams?: Record<string, string | undefined>;
  dateRange?: { visible: boolean; from: string; to: string };
}) {
  const router = useRouter();

  function navigate(overrides: Record<string, string | undefined>) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(extraParams ?? {})) {
      if (v && !(k in overrides)) params.set(k, v);
    }
    for (const f of fields) {
      const v = f.key in overrides ? overrides[f.key] : f.value;
      const isAll = f.allValue !== undefined && v === f.allValue;
      if (!isAll && v) params.set(f.key, v);
    }
    for (const [k, v] of Object.entries(overrides)) {
      if (fields.some((f) => f.key === k)) continue;
      if (v) params.set(k, v);
    }
    const qs = params.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
  }

  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl bg-white dark:bg-neutral-900 p-3 ring-1 ring-black/5 dark:ring-white/10">
      {fields.map((f) => (
        <Select
          key={f.key}
          value={f.value || f.allValue || f.options[0]?.value}
          onValueChange={(v) => v && navigate({ [f.key]: v })}
        >
          <SelectTrigger className="h-9 w-auto min-w-36">
            <SelectValue placeholder={f.label} />
          </SelectTrigger>
          <SelectContent>
            {f.options.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ))}
      {dateRange?.visible && (
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={dateRange.from}
            max={dateRange.to || undefined}
            onChange={(e) => navigate({ from: e.target.value })}
            className="h-9 rounded-md border border-black/10 bg-transparent px-2.5 text-sm text-ink dark:border-white/10 dark:text-neutral-100"
          />
          <span className="text-sm text-neutral-400 dark:text-neutral-500">to</span>
          <input
            type="date"
            value={dateRange.to}
            min={dateRange.from || undefined}
            onChange={(e) => navigate({ to: e.target.value })}
            className="h-9 rounded-md border border-black/10 bg-transparent px-2.5 text-sm text-ink dark:border-white/10 dark:text-neutral-100"
          />
        </div>
      )}
    </div>
  );
}
