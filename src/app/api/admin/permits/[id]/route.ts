import { NextResponse } from "next/server";
import { requireAdmin, requireSuperAdmin } from "@/lib/adminGuard";
import { getPermitById, deletePermit, updatePermitPaymentMethod, logAudit } from "@/db/adminQueries";
import { getPermitStatus } from "@/lib/permits";
import { permitPaymentMethodUpdateSchema } from "@/lib/validation";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin("view_permits");
  if (error) return error;

  const { id } = await params;
  const permit = await getPermitById(id);
  if (!permit) {
    return NextResponse.json({ error: "Permit not found" }, { status: 404 });
  }

  return NextResponse.json({
    permit: {
      id: permit.id,
      referenceNumber: permit.referenceNumber,
      amount: permit.amount,
      paymentMethod: permit.paymentMethod,
      paymentStatus: permit.paymentStatus,
      cardStatus: permit.cardStatus,
      status: getPermitStatus(permit),
      issuedAt: permit.issuedAt,
      activatedAt: permit.activatedAt,
      expiresAt: permit.expiresAt,
      emailSentAt: permit.emailSentAt,
      issuer: permit.issuer,
      activator: permit.activator,
      student: {
        id: permit.student.id,
        indexNumber: permit.student.indexNumber,
        firstName: permit.student.firstName,
        lastName: permit.student.lastName,
        email: permit.student.email,
        phone: permit.student.phone,
      },
    },
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { admin, error } = await requireAdmin("issue_permit");
  if (error) return error;
  if (!requireSuperAdmin(admin)) {
    return NextResponse.json(
      { error: "Only super admins can edit a permit's payment method" },
      { status: 403 }
    );
  }

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const parsed = permitPaymentMethodUpdateSchema.safeParse(body);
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

  const [updated] = await updatePermitPaymentMethod(id, parsed.data.paymentMethod);

  await logAudit({
    actorId: admin.id,
    action: "permit.update_payment_method",
    targetType: "permit",
    targetId: id,
    metadata: {
      referenceNumber: existing.referenceNumber,
      from: existing.paymentMethod,
      to: parsed.data.paymentMethod,
    },
  });

  return NextResponse.json({
    permit: { id: updated.id, paymentMethod: updated.paymentMethod },
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { admin, error } = await requireAdmin("issue_permit");
  if (error) return error;

  const { id } = await params;
  const permit = await getPermitById(id);
  if (!permit) {
    return NextResponse.json({ error: "Permit not found" }, { status: 404 });
  }

  await deletePermit(id);

  await logAudit({
    actorId: admin.id,
    action: "permit.delete",
    targetType: "permit",
    targetId: id,
    metadata: {
      referenceNumber: permit.referenceNumber,
      studentIndexNumber: permit.student.indexNumber,
    },
  });

  return NextResponse.json({ success: true });
}
