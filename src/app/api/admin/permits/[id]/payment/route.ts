import { NextResponse } from "next/server";
import { permitPaymentSchema } from "@/lib/validation";
import { requireAdmin } from "@/lib/adminGuard";
import {
  getPermitById,
  addPermitPayment,
  logAudit,
  getJsonSetting,
  PERMIT_CONFIG_KEY,
} from "@/db/adminQueries";
import { getPermitStatus, getFullAmountThreshold, getPaymentFulfilment, type PermitConfig } from "@/lib/permits";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { admin, error } = await requireAdmin("issue_permit");
  if (error) return error;

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const parsed = permitPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const existing = await getPermitById(id);
  if (!existing) {
    return NextResponse.json({ error: "Permit not found" }, { status: 404 });
  }
  if (getPermitStatus(existing) === "expired") {
    return NextResponse.json(
      { error: "This permit has expired and can no longer be updated" },
      { status: 400 }
    );
  }
  if (existing.paymentStatus !== "partial") {
    return NextResponse.json(
      { error: "This permit has already been paid in full" },
      { status: 400 }
    );
  }

  const previousAmount = existing.amount ? parseFloat(existing.amount) : 0;
  const newAmount = previousAmount + parsed.data.additionalAmount;

  const permitConfig = await getJsonSetting<PermitConfig>(PERMIT_CONFIG_KEY);
  const fullAmount = getFullAmountThreshold(permitConfig);
  const paymentStatus = getPaymentFulfilment(newAmount, fullAmount);

  const [updated] = await addPermitPayment(
    id,
    newAmount.toFixed(2),
    paymentStatus,
    parsed.data.paymentMethod || undefined
  );

  await logAudit({
    actorId: admin.id,
    action: "permit.payment",
    targetType: "permit",
    targetId: id,
    metadata: {
      referenceNumber: existing.referenceNumber,
      addedAmount: parsed.data.additionalAmount.toFixed(2),
      previousAmount: previousAmount.toFixed(2),
      newAmount: newAmount.toFixed(2),
      paymentStatus,
    },
  });

  return NextResponse.json({
    permit: {
      id: updated.id,
      amount: updated.amount,
      paymentMethod: updated.paymentMethod,
      paymentStatus: updated.paymentStatus,
    },
  });
}
