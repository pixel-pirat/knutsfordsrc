"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  formatCurrency,
  getPermitStatus,
  permitStatusBadge,
  paymentFulfilmentBadge,
  type PaymentFulfilment,
} from "@/lib/permits";

const PAYMENT_METHODS = ["Cash", "MoMo", "Bank Payment", "Free Card"] as const;
const INDEX_NUMBER_PATTERN = /^261\d{5}$/;

type StudentResult = {
  id: string;
  indexNumber: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  program: string | null;
  level: string | null;
};

type PermitDetail = {
  id: string;
  referenceNumber: string;
  amount: string | null;
  paymentMethod: string | null;
  paymentStatus: string | null;
  cardStatus: string;
  status: string;
  issuedAt: string;
  activatedAt: string | null;
  expiresAt: string | null;
  emailSentAt: string | null;
  issuer: { id: string; name: string } | null;
  activator: { id: string; name: string } | null;
  student: {
    id: string;
    indexNumber: string;
    firstName: string;
    lastName: string;
    email: string | null;
    phone: string | null;
  };
};

export function PermitDialog({
  permitId,
  open,
  onOpenChange,
  onSuccess,
  preselectedStudent,
}: {
  permitId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
  preselectedStudent?: StudentResult;
}) {
  const mode = permitId ? "view" : "create";

  // --- create mode state ---
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<StudentResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [selected, setSelected] = useState<StudentResult | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [expiryPreview, setExpiryPreview] = useState<string | null>(null);
  const [hasExpiryDate, setHasExpiryDate] = useState(false);
  const [fullAmount, setFullAmount] = useState(0);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<{
    referenceNumber: string;
    amount: string;
    expiresAt: string;
    studentName: string;
    emailSent: boolean;
    paymentStatus: string | null;
  } | null>(null);

  // --- inline quick-create-student state ---
  const [programs, setPrograms] = useState<{ id: string; name: string }[]>([]);
  const [showQuickCreate, setShowQuickCreate] = useState(false);
  const [newFirstName, setNewFirstName] = useState("");
  const [newLastName, setNewLastName] = useState("");
  const [newIndexNumber, setNewIndexNumber] = useState("");
  const [newProgram, setNewProgram] = useState("");
  const [quickCreateError, setQuickCreateError] = useState<string | null>(null);
  const [quickCreating, setQuickCreating] = useState(false);
  const [newStudentTempPassword, setNewStudentTempPassword] = useState<string | null>(null);

  // --- view mode state ---
  const [detail, setDetail] = useState<PermitDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState("");
  const [topUpMethod, setTopUpMethod] = useState("");
  const [loggingPayment, setLoggingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [editingPaymentMethod, setEditingPaymentMethod] = useState(false);
  const [editedPaymentMethod, setEditedPaymentMethod] = useState("");
  const [savingPaymentMethod, setSavingPaymentMethod] = useState(false);
  const [paymentMethodError, setPaymentMethodError] = useState<string | null>(null);

  // Reset transient UI state when the dialog opens for a (possibly new) permit,
  // following React's "adjust state during render" pattern rather than an effect.
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  const openKey = open ? (permitId ?? "create") : null;
  if (openKey !== openedFor) {
    setOpenedFor(openKey);
    if (openKey) {
      setFormError(null);
      setFieldErrors({});
      setActionError(null);
      setActionMessage(null);
      setConfirmingDelete(false);
      setShowPaymentForm(false);
      setTopUpAmount("");
      setTopUpMethod("");
      setPaymentError(null);
      setEditingPaymentMethod(false);
      setEditedPaymentMethod("");
      setPaymentMethodError(null);
      if (permitId) {
        setLoading(true);
      } else {
        setQuery("");
        setResults([]);
        setSelected(preselectedStudent ?? null);
        setAmount("");
        setPaymentMethod("");
        setCreated(null);
        setDetail(null);
        setShowQuickCreate(false);
        setNewFirstName("");
        setNewLastName("");
        setNewIndexNumber("");
        setNewProgram("");
        setQuickCreateError(null);
        setNewStudentTempPassword(null);
      }
    }
  }

  useEffect(() => {
    if (!open || !permitId) return;
    fetch(`/api/admin/permits/${permitId}`)
      .then((res) => res.json())
      .then((data) => setDetail(data.permit))
      .finally(() => setLoading(false));
  }, [open, permitId]);

  useEffect(() => {
    if (!open) return;
    fetch("/api/admin/settings/permit-config")
      .then((res) => res.json())
      .then((data) => setFullAmount(data.permitConfig?.defaultAmount ?? 0))
      .catch(() => setFullAmount(0));
    fetch("/api/admin/me")
      .then((res) => res.json())
      .then((data) => setIsSuperAdmin(data.admin?.role === "super_admin"))
      .catch(() => setIsSuperAdmin(false));
  }, [open]);

  useEffect(() => {
    if (!open || permitId) return;
    fetch("/api/programs")
      .then((res) => res.json())
      .then((data) => setPrograms(data.programs ?? []))
      .catch(() => setPrograms([]));
  }, [open, permitId]);

  useEffect(() => {
    if (!open || permitId) return;
    fetch("/api/admin/settings/permit-expiry")
      .then((res) => res.json())
      .then((data) => {
        const date = typeof data.date === "string" ? data.date : null;
        setHasExpiryDate(Boolean(date));
        setExpiryPreview(
          date
            ? new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })
            : null
        );
      })
      .catch(() => {
        setHasExpiryDate(false);
        setExpiryPreview(null);
      });
  }, [open, permitId]);

  useEffect(() => {
    if (selected || query.trim().length < 2) return;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/admin/students/search?q=${encodeURIComponent(query.trim())}`);
        const data = await res.json();
        setResults(data.students ?? []);
        setShowResults(true);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query, selected]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowResults(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  function close() {
    onOpenChange(false);
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    if (!selected) {
      setFormError("Search for and select a student first.");
      return;
    }
    const amountNumber = Number(amount);
    if (!amount || Number.isNaN(amountNumber) || amountNumber <= 0) {
      setFieldErrors({ amount: "Enter the amount paid" });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/permits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: selected.id,
          amount: amountNumber,
          paymentMethod,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? "Something went wrong. Please try again.");
        return;
      }
      setCreated({
        referenceNumber: data.permit.referenceNumber,
        amount: data.permit.amount,
        expiresAt: data.permit.expiresAt,
        studentName: `${data.student.firstName} ${data.student.lastName}`,
        emailSent: data.emailSent,
        paymentStatus: data.permit.paymentStatus,
      });
      onSuccess?.();
    } catch {
      setFormError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function resetCreateForm() {
    setSelected(preselectedStudent ?? null);
    setQuery("");
    setAmount("");
    setPaymentMethod("");
    setCreated(null);
    setFormError(null);
  }

  function openQuickCreate() {
    setQuickCreateError(null);
    setNewStudentTempPassword(null);
    setNewFirstName("");
    setNewLastName("");
    setNewProgram("");
    setNewIndexNumber(INDEX_NUMBER_PATTERN.test(query.trim()) ? query.trim() : "");
    setShowQuickCreate(true);
    setShowResults(false);
  }

  async function handleQuickCreateStudent(e: FormEvent) {
    e.preventDefault();
    setQuickCreateError(null);

    if (!newFirstName.trim() || !newLastName.trim()) {
      setQuickCreateError("Enter the student's first and last name");
      return;
    }
    if (!INDEX_NUMBER_PATTERN.test(newIndexNumber.trim())) {
      setQuickCreateError("Index number must start with 261 and be followed by 5 digits (e.g. 26103254)");
      return;
    }

    setQuickCreating(true);
    try {
      const res = await fetch("/api/admin/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          indexNumber: newIndexNumber.trim(),
          firstName: newFirstName.trim(),
          lastName: newLastName.trim(),
          program: newProgram,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setQuickCreateError(data.error ?? "Failed to create student");
        return;
      }
      setSelected({
        id: data.student.id,
        indexNumber: data.student.indexNumber,
        firstName: data.student.firstName,
        lastName: data.student.lastName,
        email: null,
        phone: null,
        program: newProgram || null,
        level: null,
      });
      setNewStudentTempPassword(data.temporaryPassword);
      setShowQuickCreate(false);
      setQuery("");
    } catch {
      setQuickCreateError("Failed to create student");
    } finally {
      setQuickCreating(false);
    }
  }

  async function handleResend() {
    if (!detail) return;
    setResending(true);
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await fetch(`/api/admin/permits/${detail.id}/resend`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error ?? "Failed to resend email");
        return;
      }
      setDetail((d) => (d ? { ...d, emailSentAt: data.emailSentAt } : d));
      setActionMessage("Receipt email sent.");
    } catch {
      setActionError("Failed to resend email");
    } finally {
      setResending(false);
    }
  }

  async function toggleCardStatus() {
    if (!detail) return;
    const next = detail.cardStatus === "active" ? "pending" : "active";
    setTogglingStatus(true);
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await fetch(`/api/admin/permits/${detail.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cardStatus: next }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error ?? "Failed to update status");
        return;
      }
      const refreshed = await fetch(`/api/admin/permits/${detail.id}`).then((r) => r.json());
      setDetail(refreshed.permit);
      onSuccess?.();
    } catch {
      setActionError("Failed to update status");
    } finally {
      setTogglingStatus(false);
    }
  }

  async function handleLogPayment(e: FormEvent) {
    e.preventDefault();
    if (!detail) return;
    setPaymentError(null);
    const additionalAmount = Number(topUpAmount);
    if (!topUpAmount || Number.isNaN(additionalAmount) || additionalAmount <= 0) {
      setPaymentError("Enter the amount being paid");
      return;
    }
    setLoggingPayment(true);
    try {
      const res = await fetch(`/api/admin/permits/${detail.id}/payment`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ additionalAmount, paymentMethod: topUpMethod }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPaymentError(data.error ?? "Failed to log payment");
        return;
      }
      setDetail((d) =>
        d
          ? {
              ...d,
              amount: data.permit.amount,
              paymentMethod: data.permit.paymentMethod,
              paymentStatus: data.permit.paymentStatus,
            }
          : d
      );
      setShowPaymentForm(false);
      setTopUpAmount("");
      setTopUpMethod("");
      setActionMessage("Payment logged.");
      onSuccess?.();
    } catch {
      setPaymentError("Failed to log payment");
    } finally {
      setLoggingPayment(false);
    }
  }

  function startEditPaymentMethod() {
    if (!detail) return;
    setEditedPaymentMethod(detail.paymentMethod ?? "");
    setPaymentMethodError(null);
    setEditingPaymentMethod(true);
  }

  async function handleSavePaymentMethod() {
    if (!detail) return;
    if (!editedPaymentMethod) {
      setPaymentMethodError("Select a payment method");
      return;
    }
    setPaymentMethodError(null);
    setSavingPaymentMethod(true);
    try {
      const res = await fetch(`/api/admin/permits/${detail.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentMethod: editedPaymentMethod }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPaymentMethodError(data.error ?? "Failed to update payment method");
        return;
      }
      setDetail((d) => (d ? { ...d, paymentMethod: data.permit.paymentMethod } : d));
      setEditingPaymentMethod(false);
      onSuccess?.();
    } catch {
      setPaymentMethodError("Failed to update payment method");
    } finally {
      setSavingPaymentMethod(false);
    }
  }

  async function handleDelete() {
    if (!detail) return;
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    setDeleting(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/admin/permits/${detail.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setActionError(data.error ?? "Failed to delete permit");
        setConfirmingDelete(false);
        return;
      }
      onSuccess?.();
      close();
    } catch {
      setActionError("Failed to delete permit");
      setConfirmingDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        {mode === "create" && !created && (
          <>
            <DialogHeader>
              <DialogTitle>Create New Permit</DialogTitle>
              <DialogDescription>
                Search for a student, confirm their details, then record the payment.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              <div ref={containerRef} className="relative">
                <Label htmlFor="permitStudentSearch">Student</Label>
                {selected ? (
                  <div className="mt-1.5 rounded-xl bg-neutral-50 dark:bg-neutral-900 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-ink dark:text-neutral-100">
                          {selected.firstName} {selected.lastName}
                        </p>
                        <p className="text-sm text-neutral-500 dark:text-neutral-400">{selected.indexNumber}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(null);
                          setQuery("");
                          setNewStudentTempPassword(null);
                        }}
                        className="shrink-0 text-xs font-semibold text-gold-dark dark:text-gold-light hover:underline"
                      >
                        change
                      </button>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                      <div>
                        <dt className="text-neutral-400 dark:text-neutral-500">Email</dt>
                        <dd className="break-words text-neutral-700 dark:text-neutral-300">{selected.email ?? "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-neutral-400 dark:text-neutral-500">Phone</dt>
                        <dd className="break-words text-neutral-700 dark:text-neutral-300">{selected.phone ?? "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-neutral-400 dark:text-neutral-500">Programme</dt>
                        <dd className="break-words text-neutral-700 dark:text-neutral-300">{selected.program ?? "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-neutral-400 dark:text-neutral-500">Level</dt>
                        <dd className="text-neutral-700 dark:text-neutral-300">
                          {selected.level ? `Level ${selected.level}` : "—"}
                        </dd>
                      </div>
                    </dl>
                    {newStudentTempPassword && (
                      <p className="mt-3 rounded-lg bg-gold/10 px-3 py-2 text-xs text-ink dark:text-neutral-100">
                        New student account created — temporary password:{" "}
                        <span className="font-mono font-semibold">{newStudentTempPassword}</span>
                      </p>
                    )}
                  </div>
                ) : showQuickCreate ? (
                  <div className="mt-1.5 space-y-3 rounded-xl bg-neutral-50 dark:bg-neutral-900 p-4">
                    <p className="text-sm font-semibold text-ink dark:text-neutral-100">Create New Student</p>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor="quickCreateFirstName">First Name</Label>
                        <Input
                          id="quickCreateFirstName"
                          className="mt-1.5"
                          value={newFirstName}
                          onChange={(e) => setNewFirstName(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label htmlFor="quickCreateLastName">Last Name</Label>
                        <Input
                          id="quickCreateLastName"
                          className="mt-1.5"
                          value={newLastName}
                          onChange={(e) => setNewLastName(e.target.value)}
                        />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="quickCreateIndexNumber">Index Number</Label>
                      <Input
                        id="quickCreateIndexNumber"
                        autoComplete="off"
                        className="mt-1.5"
                        placeholder="26103254"
                        value={newIndexNumber}
                        onChange={(e) => setNewIndexNumber(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label>Programme</Label>
                      <Select value={newProgram} onValueChange={(v) => setNewProgram(v ?? "")}>
                        <SelectTrigger className="mt-1.5 w-full">
                          <SelectValue placeholder="Select programme" />
                        </SelectTrigger>
                        <SelectContent>
                          {programs.map((p) => (
                            <SelectItem key={p.id} value={p.name}>
                              {p.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {quickCreateError && (
                      <p className="text-xs text-red-600 dark:text-red-400">{quickCreateError}</p>
                    )}
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => setShowQuickCreate(false)}>
                        Cancel
                      </Button>
                      <Button type="button" size="sm" onClick={handleQuickCreateStudent} disabled={quickCreating}>
                        {quickCreating ? "Creating…" : "Create Student"}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <Input
                      id="permitStudentSearch"
                      autoComplete="off"
                      className="mt-1.5"
                      placeholder="Search by index number or name…"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onFocus={() => setShowResults(true)}
                    />
                    {showResults && query.trim().length >= 2 && (
                      <div className="absolute z-10 mt-1.5 w-full rounded-xl bg-white dark:bg-neutral-900 p-1.5 shadow-lg ring-1 ring-black/10 dark:ring-white/10">
                        {searching && (
                          <p className="px-3 py-2 text-sm text-neutral-400 dark:text-neutral-500">Searching…</p>
                        )}
                        {!searching && results.length === 0 && (
                          <p className="px-3 py-2 text-sm text-neutral-400 dark:text-neutral-500">
                            No students found.
                          </p>
                        )}
                        {!searching &&
                          results.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                setSelected(s);
                                setQuery("");
                                setResults([]);
                                setShowResults(false);
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm hover:bg-black/5 dark:hover:bg-white/10"
                            >
                              <span className="font-medium text-ink dark:text-neutral-100">
                                {s.firstName} {s.lastName}
                              </span>
                              <span className="text-xs text-neutral-400 dark:text-neutral-500">{s.indexNumber}</span>
                            </button>
                          ))}
                        {!searching && (
                          <button
                            type="button"
                            onClick={openQuickCreate}
                            className="mt-0.5 flex w-full items-center gap-1.5 rounded-lg border-t border-black/5 px-3 py-2.5 text-left text-sm font-medium text-gold-dark dark:border-white/10 dark:text-gold-light hover:bg-black/5 dark:hover:bg-white/10"
                          >
                            + Create new student
                          </button>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="permitAmount">Amount Paid (GHS)</Label>
                  <Input
                    id="permitAmount"
                    type="number"
                    min="0"
                    step="0.01"
                    className="mt-1.5"
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                  {fieldErrors.amount && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.amount}</p>
                  )}
                  {!fieldErrors.amount && fullAmount > 0 && amount && Number(amount) > 0 && Number(amount) < fullAmount && (
                    <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                      This is a partial payment of {formatCurrency(fullAmount)} due &mdash; the permit will be
                      marked pending fulfilment until the balance is paid.
                    </p>
                  )}
                </div>
                <div>
                  <Label>Expires</Label>
                  <p className="mt-1.5 flex h-8 items-center text-sm text-neutral-600 dark:text-neutral-300">
                    {expiryPreview ?? "—"}
                  </p>
                  <p className="mt-1 text-xs text-neutral-400 dark:text-neutral-500">
                    {hasExpiryDate
                      ? "Set by the super admin"
                      : "No expiry policy set yet — this permit won't expire"}
                  </p>
                </div>
              </div>

              <div>
                <Label>Payment Method</Label>
                <Select value={paymentMethod} onValueChange={(v) => setPaymentMethod(v ?? "")}>
                  <SelectTrigger className="mt-1.5 w-full">
                    <SelectValue placeholder="Select payment method" />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_METHODS.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {formError && (
                <p className="rounded-md bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-sm text-red-600 dark:text-red-400">
                  {formError}
                </p>
              )}

              <DialogFooter>
                <Button type="button" variant="outline" onClick={close}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Creating…" : "Create Permit"}
                </Button>
              </DialogFooter>
            </form>
          </>
        )}

        {mode === "create" && created && (
          <>
            <DialogHeader>
              <DialogTitle>Permit Created</DialogTitle>
            </DialogHeader>
            <div className="text-center">
              <span className="inline-flex rounded-full bg-green-50 dark:bg-green-950/40 px-3 py-1 text-xs font-semibold text-green-700 dark:text-green-400">
                {created.referenceNumber}
              </span>
              <p className="mt-3 text-sm text-neutral-500 dark:text-neutral-400">
                {formatCurrency(created.amount)} &middot; {created.studentName}
              </p>
              {created.paymentStatus === "partial" && (
                <p className="mt-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                  Partial payment — pending fulfilment. The card can&rsquo;t be marked as given until the balance
                  is paid.
                </p>
              )}
              <p className="mt-1 text-xs text-neutral-400 dark:text-neutral-500">
                Expires{" "}
                {new Date(created.expiresAt).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </p>
              <p className="mt-3 text-xs text-neutral-400 dark:text-neutral-500">
                {created.emailSent
                  ? "Receipt emailed to the student."
                  : "Receipt email not sent (student has no email on file, or email isn't configured yet)."}
              </p>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={resetCreateForm}>
                Create Another
              </Button>
              <Button onClick={close}>Done</Button>
            </DialogFooter>
          </>
        )}

        {mode === "view" && (
          <>
            <DialogHeader>
              <DialogTitle>Permit Details</DialogTitle>
            </DialogHeader>
            {loading || !detail ? (
              <p className="py-8 text-center text-sm text-neutral-400 dark:text-neutral-500">Loading…</p>
            ) : (
              <div className="space-y-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-base font-semibold text-ink dark:text-neutral-100">{detail.referenceNumber}</p>
                    <p className="text-sm text-neutral-500 dark:text-neutral-400">
                      {detail.student.firstName} {detail.student.lastName} &middot;{" "}
                      {detail.student.indexNumber}
                    </p>
                    <Link
                      href={`/admin/students/${detail.student.id}`}
                      className="text-xs font-semibold text-gold-dark hover:underline dark:text-gold-light"
                    >
                      View student record
                    </Link>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <Badge variant="outline" className={`capitalize ${permitStatusBadge[getPermitStatus(detail)]}`}>
                      {getPermitStatus(detail)}
                    </Badge>
                    {detail.paymentStatus && (
                      <Badge
                        variant="outline"
                        className={paymentFulfilmentBadge[detail.paymentStatus as PaymentFulfilment]}
                      >
                        {detail.paymentStatus === "partial" ? "Partial — Pending Fulfilment" : "Paid in Full"}
                      </Badge>
                    )}
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-4 rounded-xl bg-neutral-50 dark:bg-neutral-900 p-4 text-sm">
                  <div>
                    <dt className="text-xs text-neutral-400 dark:text-neutral-500">Amount Paid</dt>
                    <dd className="font-semibold text-ink dark:text-neutral-100">{formatCurrency(detail.amount)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-neutral-400 dark:text-neutral-500">Payment Method</dt>
                    {editingPaymentMethod ? (
                      <div className="mt-1 flex items-center gap-1.5">
                        <Select value={editedPaymentMethod} onValueChange={(v) => setEditedPaymentMethod(v ?? "")}>
                          <SelectTrigger className="h-8 w-full text-sm">
                            <SelectValue placeholder="Select method" />
                          </SelectTrigger>
                          <SelectContent>
                            {PAYMENT_METHODS.map((m) => (
                              <SelectItem key={m} value={m}>
                                {m}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <button
                          type="button"
                          onClick={handleSavePaymentMethod}
                          disabled={savingPaymentMethod}
                          className="shrink-0 text-xs font-semibold text-gold-dark dark:text-gold-light hover:underline disabled:opacity-60"
                        >
                          {savingPaymentMethod ? "Saving…" : "Save"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingPaymentMethod(false)}
                          disabled={savingPaymentMethod}
                          className="shrink-0 text-xs text-neutral-400 hover:underline dark:text-neutral-500"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <dd className="flex items-center gap-1.5 text-neutral-700 dark:text-neutral-300">
                        {detail.paymentMethod ?? "—"}
                        {isSuperAdmin && (
                          <button
                            type="button"
                            onClick={startEditPaymentMethod}
                            className="text-xs font-semibold text-gold-dark dark:text-gold-light hover:underline"
                          >
                            Edit
                          </button>
                        )}
                      </dd>
                    )}
                    {paymentMethodError && (
                      <p className="mt-1 text-xs text-red-600 dark:text-red-400">{paymentMethodError}</p>
                    )}
                  </div>
                  <div>
                    <dt className="text-xs text-neutral-400 dark:text-neutral-500">Issued By</dt>
                    <dd className="text-neutral-700 dark:text-neutral-300">{detail.issuer?.name ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-neutral-400 dark:text-neutral-500">Activated By</dt>
                    <dd className="text-neutral-700 dark:text-neutral-300">{detail.activator?.name ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-neutral-400 dark:text-neutral-500">Date Paid</dt>
                    <dd className="text-neutral-700 dark:text-neutral-300">
                      {new Date(detail.issuedAt).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-neutral-400 dark:text-neutral-500">Expires</dt>
                    <dd className="text-neutral-700 dark:text-neutral-300">
                      {detail.expiresAt
                        ? new Date(detail.expiresAt).toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })
                        : "—"}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-neutral-400 dark:text-neutral-500">Receipt Email</dt>
                    <dd className="text-neutral-700 dark:text-neutral-300">
                      {detail.emailSentAt
                        ? `Sent ${new Date(detail.emailSentAt).toLocaleString("en-GB", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}`
                        : "Not sent yet"}
                      {" · "}
                      {detail.student.email ?? "no email on file"}
                    </dd>
                  </div>
                </dl>

                {detail.paymentStatus === "partial" && (
                  <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 p-4">
                    {!showPaymentForm ? (
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm text-amber-700 dark:text-amber-400">
                          {fullAmount > 0
                            ? `${formatCurrency(fullAmount - (detail.amount ? parseFloat(detail.amount) : 0))} still due.`
                            : "Payment is still partial."}
                        </p>
                        <Button type="button" size="sm" onClick={() => setShowPaymentForm(true)}>
                          Log Payment
                        </Button>
                      </div>
                    ) : (
                      <form onSubmit={handleLogPayment} className="space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <Label htmlFor="topUpAmount">Amount Being Paid</Label>
                            <Input
                              id="topUpAmount"
                              type="number"
                              min="0"
                              step="0.01"
                              className="mt-1.5"
                              placeholder="0.00"
                              value={topUpAmount}
                              onChange={(e) => setTopUpAmount(e.target.value)}
                            />
                          </div>
                          <div>
                            <Label>Payment Method</Label>
                            <Select value={topUpMethod} onValueChange={(v) => setTopUpMethod(v ?? "")}>
                              <SelectTrigger className="mt-1.5 w-full">
                                <SelectValue placeholder="Select method" />
                              </SelectTrigger>
                              <SelectContent>
                                {PAYMENT_METHODS.map((m) => (
                                  <SelectItem key={m} value={m}>
                                    {m}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                        {paymentError && (
                          <p className="text-xs text-red-600 dark:text-red-400">{paymentError}</p>
                        )}
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setShowPaymentForm(false)}
                          >
                            Cancel
                          </Button>
                          <Button type="submit" size="sm" disabled={loggingPayment}>
                            {loggingPayment ? "Logging…" : "Log Payment"}
                          </Button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {actionError && (
                  <p className="rounded-md bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-sm text-red-600 dark:text-red-400">
                    {actionError}
                  </p>
                )}
                {actionMessage && (
                  <p className="rounded-md bg-green-50 dark:bg-green-950/40 px-3.5 py-2.5 text-sm text-green-700 dark:text-green-400">
                    {actionMessage}
                  </p>
                )}
              </div>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="destructive"
                onClick={handleDelete}
                disabled={deleting || !detail}
                className="mr-auto"
              >
                {deleting ? "Deleting…" : confirmingDelete ? "Confirm Delete?" : "Delete Permit"}
              </Button>
              <Button type="button" variant="outline" onClick={close}>
                Close
              </Button>
              {detail && getPermitStatus(detail) !== "expired" && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={toggleCardStatus}
                  disabled={
                    togglingStatus || (detail.cardStatus !== "active" && detail.paymentStatus === "partial")
                  }
                  title={
                    detail.cardStatus !== "active" && detail.paymentStatus === "partial"
                      ? "Full payment is required before this permit can be marked as given"
                      : undefined
                  }
                >
                  {togglingStatus
                    ? "Updating…"
                    : detail.cardStatus === "active"
                      ? "Mark as Pending"
                      : "Mark as Given"}
                </Button>
              )}
              <Button type="button" onClick={handleResend} disabled={resending || !detail}>
                {resending ? "Sending…" : "Resend Email"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
