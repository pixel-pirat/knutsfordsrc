import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { formatCurrency } from "./permits";

function formatDate(value: Date | string | null) {
  if (!value) return "No expiry set";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export async function generatePermitReceiptPdf({
  studentName,
  indexNumber,
  referenceNumber,
  amount,
  paymentMethod,
  issuedAt,
  expiresAt,
}: {
  studentName: string;
  indexNumber: string;
  referenceNumber: string;
  amount: string | null;
  paymentMethod: string | null;
  issuedAt: Date | string;
  expiresAt: Date | string | null;
}) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([420, 560]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const ink = rgb(0.08, 0.07, 0.05);
  const muted = rgb(0.45, 0.45, 0.45);
  const gold = rgb(0.72, 0.56, 0.15);

  let y = 500;
  const left = 40;

  page.drawText("Knutsford University SRC", {
    x: left,
    y,
    size: 16,
    font: bold,
    color: ink,
  });
  y -= 20;
  page.drawText("Permit Receipt", { x: left, y, size: 12, font, color: gold });
  y -= 30;

  page.drawLine({
    start: { x: left, y },
    end: { x: 380, y },
    thickness: 1,
    color: rgb(0.85, 0.85, 0.85),
  });
  y -= 30;

  const row = (label: string, value: string) => {
    page.drawText(label, { x: left, y, size: 10, font, color: muted });
    page.drawText(value, { x: left + 160, y, size: 11, font: bold, color: ink });
    y -= 26;
  };

  row("Student Name", studentName);
  row("Index Number", indexNumber);
  row("Reference", referenceNumber);
  row("Amount Paid", formatCurrency(amount));
  row("Payment Method", paymentMethod ?? "—");
  row("Date Issued", formatDate(issuedAt));
  row("Expires", formatDate(expiresAt));

  y -= 10;
  page.drawLine({
    start: { x: left, y },
    end: { x: 380, y },
    thickness: 1,
    color: rgb(0.85, 0.85, 0.85),
  });
  y -= 24;

  page.drawText("Please keep this receipt for your records. Your physical", {
    x: left,
    y,
    size: 9,
    font,
    color: muted,
  });
  y -= 14;
  page.drawText("card can be collected from the SRC office.", {
    x: left,
    y,
    size: 9,
    font,
    color: muted,
  });

  return doc.save();
}
