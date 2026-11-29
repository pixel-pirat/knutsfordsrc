import { NextRequest, NextResponse } from "next/server";
import { getCurrentStudent, getStudentWithPermits } from "@/db/queries";
import { generatePermitReceiptPdf } from "@/lib/receipt";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const withPermits = await getStudentWithPermits(student.id);
  const permit = withPermits?.permits.find((p) => p.id === id);
  if (!permit) {
    return NextResponse.json({ error: "Permit not found" }, { status: 404 });
  }

  const pdfBytes = await generatePermitReceiptPdf({
    studentName: `${student.firstName} ${student.lastName}`,
    indexNumber: student.indexNumber,
    referenceNumber: permit.referenceNumber,
    amount: permit.amount,
    paymentMethod: permit.paymentMethod,
    issuedAt: permit.issuedAt,
    expiresAt: permit.expiresAt,
  });

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="receipt-${permit.referenceNumber}.pdf"`,
    },
  });
}
