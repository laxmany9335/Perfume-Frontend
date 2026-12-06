import { randomBytes, randomInt } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { config } from "../config.js";
import { store } from "./store.js";
import type { Order } from "../types.js";

function pad(value: number, width: number): string {
  return String(value).padStart(width, "0");
}

function dateStamp(date = new Date()): string {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1, 2)}${pad(date.getUTCDate(), 2)}`;
}

export function generateInvoiceNumber(): string {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const candidate = `INV-${dateStamp()}-${pad(randomInt(0, 10000), 4)}`;
    if (!store.hasOrderWithInvoiceNumber(candidate)) return candidate;
  }
  return `INV-${dateStamp()}-${Date.now().toString().slice(-6)}`;
}

export function invoicePublicUrl(token: string): string {
  return `${config.apiPublicUrl}/api/invoices/${token}`;
}

function invoiceFilePath(invoiceNumber: string): string {
  return path.join(config.invoice.storageDir, `${invoiceNumber}.pdf`);
}

function money(cents: number, currency: string): string {
  const amount = cents / 100;
  const code = (currency || "INR").toUpperCase();
  // The built-in PDF fonts do not include the ₹ glyph, so use "Rs." for INR.
  if (code === "INR") {
    return `Rs. ${new Intl.NumberFormat("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount)}`;
  }
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: code,
      minimumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${code} ${amount.toFixed(2)}`;
  }
}

function formatDate(value: string): string {
  try {
    return new Date(value).toLocaleDateString("en-IN", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return value;
  }
}

export interface InvoiceContext {
  invoiceNumber: string;
  invoiceUrl: string;
  taxableValueCents: number;
  gstCents: number;
  totalCents: number;
}

export function invoiceContext(order: Order, token: string): InvoiceContext {
  const rate = config.invoice.gstRate;
  const totalCents = order.totalCents;
  const taxableValueCents = Math.round(totalCents / (1 + rate));
  return {
    invoiceNumber: order.invoiceNumber ?? generateInvoiceNumber(),
    invoiceUrl: invoicePublicUrl(token),
    taxableValueCents,
    gstCents: totalCents - taxableValueCents,
    totalCents,
  };
}

function buildInvoicePdf(order: Order, ctx: InvoiceContext): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const currency = order.currency ?? config.razorpayCurrency;
    const pageWidth = doc.page.width;
    const left = 48;
    const right = pageWidth - 48;
    const ink = "#1e241c";
    const brass = "#8a7442";
    const muted = "#5c5c52";

    // Header band
    doc.rect(0, 0, pageWidth, 118).fill("#f4f1ea");
    let headerX = left;
    if (config.invoice.logoPath && fs.existsSync(config.invoice.logoPath)) {
      try {
        doc.image(config.invoice.logoPath, left, 30, { fit: [56, 56] });
        headerX = left + 70;
      } catch {
        headerX = left;
      }
    }
    doc
      .fill(ink)
      .font("Helvetica-Bold")
      .fontSize(22)
      .text(config.invoice.companyName, headerX, 34, { width: 300 });
    doc
      .fill(muted)
      .font("Helvetica")
      .fontSize(8.5)
      .text(config.invoice.address, headerX, 62, { width: 320 });
    doc.text(`${config.invoice.email}  ·  ${config.invoice.phone}`, headerX, 86, { width: 320 });

    doc
      .fill(brass)
      .font("Helvetica-Bold")
      .fontSize(26)
      .text("TAX INVOICE", left, 34, { align: "right", width: right - left });
    doc
      .fill(ink)
      .font("Helvetica")
      .fontSize(9)
      .text(`Invoice: ${ctx.invoiceNumber}`, left, 68, { align: "right", width: right - left })
      .text(`Order: ${order.orderNumber}`, left, 82, { align: "right", width: right - left })
      .text(`Date: ${formatDate(order.createdAt)}`, left, 96, {
        align: "right",
        width: right - left,
      });

    let y = 140;

    // Billing / shipping
    doc.fill(ink).font("Helvetica-Bold").fontSize(9).text("BILL TO", left, y);
    doc.text("SHIP TO", left + 250, y);
    y += 14;
    doc.font("Helvetica").fontSize(9).fill(muted);
    doc.text(order.fullName, left, y, { width: 220 });
    doc.text(order.email, left, y + 13, { width: 220 });
    const addr = order.shippingAddress;
    const addressLines = [
      addr.line1,
      addr.line2,
      `${addr.city}, ${addr.region} ${addr.postalCode}`,
      addr.country,
    ].filter(Boolean);
    doc.text(addressLines.join("\n"), left, y + 26, { width: 220 });

    doc.text(order.fullName, left + 250, y, { width: 220 });
    doc.text(addressLines.join("\n"), left + 250, y + 13, { width: 220 });

    y += 78;

    // Table header
    doc.rect(left, y, right - left, 22).fill("#3f4a32");
    doc.fill("#ffffff").font("Helvetica-Bold").fontSize(8.5);
    doc.text("ITEM", left + 8, y + 7, { width: 220 });
    doc.text("SIZE", left + 236, y + 7, { width: 60 });
    doc.text("QTY", left + 300, y + 7, { width: 40, align: "right" });
    doc.text("UNIT", left + 344, y + 7, { width: 70, align: "right" });
    doc.text("AMOUNT", left + 420, y + 7, { width: right - left - 428, align: "right" });
    y += 22;

    doc.font("Helvetica").fontSize(9).fill(ink);
    for (const item of order.items) {
      const amount = item.unitPriceCents * item.quantity;
      const rowHeight = 20;
      if (y + rowHeight > doc.page.height - 200) {
        doc.addPage();
        y = 60;
      }
      doc.fill(ink).text(item.name, left + 8, y + 6, { width: 224 });
      doc.fill(muted).text(item.size, left + 236, y + 6, { width: 60 });
      doc.text(String(item.quantity), left + 300, y + 6, { width: 40, align: "right" });
      doc.text(money(item.unitPriceCents, currency), left + 344, y + 6, {
        width: 70,
        align: "right",
      });
      doc.fill(ink).text(money(amount, currency), left + 420, y + 6, {
        width: right - left - 428,
        align: "right",
      });
      doc
        .moveTo(left, y + rowHeight)
        .lineTo(right, y + rowHeight)
        .strokeColor("#e4ded2")
        .lineWidth(0.5)
        .stroke();
      y += rowHeight;
    }

    y += 12;

    // Totals
    const totalsX = right - 230;
    const labelWidth = 120;
    const valueWidth = 110;
    const rows: Array<[string, string, boolean]> = [
      ["Subtotal", money(order.subtotalCents, currency), false],
      [
        "Shipping",
        order.shippingCents === 0 ? "Complimentary" : money(order.shippingCents, currency),
        false,
      ],
    ];
    if (order.discountCents && order.discountCents > 0) {
      rows.push(["Discount", `- ${money(order.discountCents, currency)}`, false]);
    }
    rows.push(["Taxable value", money(ctx.taxableValueCents, currency), false]);
    rows.push([
      `GST (${Math.round(config.invoice.gstRate * 100)}%)`,
      money(ctx.gstCents, currency),
      false,
    ]);

    doc.font("Helvetica").fontSize(9);
    for (const [label, value] of rows) {
      doc.fill(muted).text(label, totalsX, y, { width: labelWidth, align: "right" });
      doc.fill(ink).text(value, totalsX + labelWidth + 6, y, { width: valueWidth, align: "right" });
      y += 16;
    }
    doc
      .moveTo(totalsX, y + 2)
      .lineTo(right, y + 2)
      .strokeColor("#c9c1b2")
      .lineWidth(0.8)
      .stroke();
    y += 10;
    doc.font("Helvetica-Bold").fontSize(12).fill(ink);
    doc.text("Total paid", totalsX, y, { width: labelWidth, align: "right" });
    doc.fill(brass).text(money(ctx.totalCents, currency), totalsX + labelWidth + 6, y, {
      width: valueWidth,
      align: "right",
    });

    // Payment + QR
    y += 46;
    doc.font("Helvetica-Bold").fontSize(9).fill(ink).text("PAYMENT", left, y);
    y += 14;
    doc.font("Helvetica").fontSize(9).fill(muted);
    const method = order.razorpayPaymentId ? "Razorpay (online)" : "Cash on delivery";
    doc.text(`Method: ${method}`, left, y);
    if (order.razorpayPaymentId) {
      doc.text(`Transaction ID: ${order.razorpayPaymentId}`, left, y + 13);
    }
    if (order.razorpayOrderId) {
      doc.text(`Razorpay order: ${order.razorpayOrderId}`, left, y + 26);
    }
    doc.text(`GSTIN: ${config.invoice.gstin}`, left, y + 39);

    // QR code linking to the online invoice
    QRCode.toBuffer(ctx.invoiceUrl, { type: "png", width: 220, margin: 1 })
      .then((qr) => {
        const qrSize = 92;
        doc.image(qr, right - qrSize, y - 6, { fit: [qrSize, qrSize] });
        doc
          .font("Helvetica")
          .fontSize(7)
          .fill(muted)
          .text("Scan to view online", right - 120, y + qrSize - 2, {
            width: 120,
            align: "center",
          });

        doc
          .font("Helvetica")
          .fontSize(8)
          .fill("#7a7a6f")
          .text(
            "This is a computer-generated invoice. For assistance, contact " +
              `${config.supportEmail}.`,
            left,
            doc.page.height - 70,
            { width: right - left, align: "center" },
          );
        doc.end();
      })
      .catch((error) => reject(error));
  });
}

export interface EnsuredInvoice {
  order: Order;
  pdf: Buffer;
  invoiceNumber: string;
  invoiceUrl: string;
  token: string;
}

function persistInvoiceFile(invoiceNumber: string, pdf: Buffer): void {
  fs.mkdirSync(config.invoice.storageDir, { recursive: true });
  fs.writeFileSync(invoiceFilePath(invoiceNumber), pdf);
}

export function readStoredInvoice(invoiceNumber: string): Buffer | null {
  const filePath = invoiceFilePath(invoiceNumber);
  if (!fs.existsSync(filePath)) return null;
  return fs.readFileSync(filePath);
}

/**
 * Creates (or reuses) an invoice for an order: assigns a unique invoice number
 * and public token, renders the PDF, stores it on disk, and persists metadata.
 */
export async function ensureInvoice(
  order: Order,
  options: { regenerate?: boolean } = {},
): Promise<EnsuredInvoice> {
  const hasToken = Boolean(order.invoiceToken);
  const token = hasToken ? (order.invoiceToken as string) : randomBytes(18).toString("hex");
  const invoiceNumber =
    order.invoiceNumber && !options.regenerate ? order.invoiceNumber : generateInvoiceNumber();

  const existing =
    order.invoiceNumber && !options.regenerate ? readStoredInvoice(order.invoiceNumber) : null;

  const ctx = invoiceContext({ ...order, invoiceNumber }, token);
  const pdf = existing ?? (await buildInvoicePdf(order, ctx));
  persistInvoiceFile(invoiceNumber, pdf);

  const updated: Order = {
    ...order,
    invoiceNumber,
    invoiceToken: token,
    invoiceUrl: ctx.invoiceUrl,
    invoiceGeneratedAt: new Date().toISOString(),
  };
  store.updateOrder(updated);

  return {
    order: updated,
    pdf,
    invoiceNumber,
    invoiceUrl: ctx.invoiceUrl,
    token,
  };
}
