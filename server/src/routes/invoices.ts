import { Router } from "express";
import { config } from "../config.js";
import { escapeHtml, sendInvoiceEmail } from "../lib/email.js";
import { ApiError, asyncHandler, notFound } from "../lib/http.js";
import { ensureInvoice, invoiceContext } from "../lib/invoice.js";
import { store } from "../lib/store.js";
import type { Order } from "../types.js";
import { requireAdmin, requireAuth, type AuthedRequest } from "../middleware/auth.js";

export const invoicesRouter = Router();

function money(cents: number, currency: string): string {
  const amount = cents / 100;
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: (currency || "INR").toUpperCase(),
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

function renderInvoiceHtml(order: Order): string {
  const ctx = order.invoiceToken
    ? invoiceContext(order, order.invoiceToken)
    : {
        invoiceNumber: order.invoiceNumber ?? "",
        invoiceUrl: "",
        taxableValueCents: 0,
        gstCents: 0,
        totalCents: order.totalCents,
      };
  const currency = order.currency ?? config.razorpayCurrency;
  const rows = order.items
    .map(
      (item) => `<tr>
        <td>${escapeHtml(item.name)}</td>
        <td>${escapeHtml(item.size)}</td>
        <td style="text-align:right">${item.quantity}</td>
        <td style="text-align:right">${escapeHtml(money(item.unitPriceCents, currency))}</td>
        <td style="text-align:right">${escapeHtml(
          money(item.unitPriceCents * item.quantity, currency),
        )}</td>
      </tr>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Invoice ${escapeHtml(ctx.invoiceNumber)} — ${escapeHtml(config.invoice.companyName)}</title>
  <style>
    body{margin:0;background:#f4f1ea;font-family:Helvetica,Arial,sans-serif;color:#1e241c;}
    .wrap{max-width:820px;margin:0 auto;padding:32px 20px;}
    .card{background:#fffdf8;border:1px solid #d8d2c4;padding:32px;}
    h1{font-size:26px;font-weight:400;margin:0;}
    .muted{color:#5c5c52;font-size:13px;line-height:1.6;}
    table{width:100%;border-collapse:collapse;margin-top:20px;}
    th{background:#3f4a32;color:#fff;font-size:11px;text-align:left;padding:8px;}
    td{padding:8px;border-bottom:1px solid #e4ded2;font-size:13px;vertical-align:top;}
    .totals{margin-top:16px;margin-left:auto;width:280px;font-size:13px;}
    .totals div{display:flex;justify-content:space-between;padding:4px 0;}
    .totals .grand{border-top:1px solid #c9c1b2;margin-top:6px;padding-top:8px;font-weight:bold;color:#8a7442;}
    .btn{display:inline-block;background:#3f4a32;color:#fff;padding:12px 20px;text-decoration:none;font-size:12px;letter-spacing:.08em;text-transform:uppercase;}
    .grid{display:flex;gap:32px;flex-wrap:wrap;margin-top:20px;}
    .grid>div{flex:1;min-width:220px;}
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:16px;">
        <div>
          <h1>${escapeHtml(config.invoice.companyName)}</h1>
          <p class="muted">${escapeHtml(config.invoice.address)}<br/>${escapeHtml(
            config.invoice.email,
          )} · ${escapeHtml(config.invoice.phone)}<br/>GSTIN: ${escapeHtml(config.invoice.gstin)}</p>
        </div>
        <div style="text-align:right">
          <p style="font-size:20px;color:#8a7442;margin:0;">TAX INVOICE</p>
          <p class="muted">Invoice: ${escapeHtml(ctx.invoiceNumber)}<br/>Order: ${escapeHtml(
            order.orderNumber,
          )}<br/>Date: ${escapeHtml(new Date(order.createdAt).toLocaleDateString("en-IN"))}</p>
        </div>
      </div>

      <div class="grid">
        <div>
          <p class="muted"><strong style="color:#1e241c">BILL TO</strong><br/>
          ${escapeHtml(order.fullName)}<br/>${escapeHtml(order.email)}</p>
        </div>
        <div>
          <p class="muted"><strong style="color:#1e241c">SHIP TO</strong><br/>
          ${escapeHtml(order.fullName)}<br/>
          ${escapeHtml(order.shippingAddress.line1)}<br/>
          ${order.shippingAddress.line2 ? `${escapeHtml(order.shippingAddress.line2)}<br/>` : ""}
          ${escapeHtml(order.shippingAddress.city)}, ${escapeHtml(
            order.shippingAddress.region,
          )} ${escapeHtml(order.shippingAddress.postalCode)}<br/>
          ${escapeHtml(order.shippingAddress.country)}</p>
        </div>
      </div>

      <table>
        <thead><tr><th>Item</th><th>Size</th><th style="text-align:right">Qty</th><th style="text-align:right">Unit</th><th style="text-align:right">Amount</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>

      <div class="totals">
        <div><span>Subtotal</span><span>${escapeHtml(money(order.subtotalCents, currency))}</span></div>
        <div><span>Shipping</span><span>${escapeHtml(
          order.shippingCents === 0 ? "Complimentary" : money(order.shippingCents, currency),
        )}</span></div>
        ${
          order.discountCents
            ? `<div><span>Discount</span><span>- ${escapeHtml(money(order.discountCents, currency))}</span></div>`
            : ""
        }
        <div><span>Taxable value</span><span>${escapeHtml(money(ctx.taxableValueCents, currency))}</span></div>
        <div><span>GST (${Math.round(config.invoice.gstRate * 100)}%)</span><span>${escapeHtml(
          money(ctx.gstCents, currency),
        )}</span></div>
        <div class="grand"><span>Total paid</span><span>${escapeHtml(
          money(ctx.totalCents, currency),
        )}</span></div>
      </div>

      <p class="muted" style="margin-top:24px;">
        Payment method: ${order.razorpayPaymentId ? "Razorpay (online)" : "Cash on delivery"}${
          order.razorpayPaymentId
            ? `<br/>Transaction ID: ${escapeHtml(order.razorpayPaymentId)}`
            : ""
        }
      </p>

      <p style="margin-top:24px;">
        <a class="btn" href="/api/invoices/${encodeURIComponent(order.invoiceToken ?? "")}/pdf">Download PDF</a>
      </p>
      <p class="muted">This is a computer-generated invoice. For assistance contact ${escapeHtml(
        config.supportEmail,
      )}.</p>
    </div>
  </div>
</body>
</html>`;
}

invoicesRouter.get(
  "/invoices/:token",
  asyncHandler(async (req, res) => {
    const token = req.params.token ?? "";
    const order = store.findOrderByInvoiceToken(token);
    if (!order) throw notFound("Invoice not found");
    res.type("html").send(renderInvoiceHtml(order));
  }),
);

invoicesRouter.get(
  "/invoices/:token/pdf",
  asyncHandler(async (req, res) => {
    const token = req.params.token ?? "";
    const order = store.findOrderByInvoiceToken(token);
    if (!order) throw notFound("Invoice not found");
    const invoice = await ensureInvoice(order);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${invoice.invoiceNumber}.pdf"`);
    res.send(invoice.pdf);
  }),
);

invoicesRouter.get(
  "/orders/:orderNumber/invoice",
  requireAuth,
  asyncHandler(async (req, res) => {
    const authUser = (req as AuthedRequest).authUser!;
    const orderNumber = req.params.orderNumber ?? "";
    const found = store.findOrderByNumber(orderNumber);
    if (!found) throw notFound("Order not found");
    if (found.userId !== authUser.id && authUser.role !== "admin") {
      throw new ApiError(403, "You do not have access to this invoice", "forbidden");
    }
    const invoice = await ensureInvoice(found);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${invoice.invoiceNumber}.pdf"`);
    res.send(invoice.pdf);
  }),
);

invoicesRouter.post(
  "/admin/orders/:orderNumber/invoice/regenerate",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const orderNumber = req.params.orderNumber ?? "";
    const order = store.findOrderByNumber(orderNumber);
    if (!order) throw notFound("Order not found");
    const invoice = await ensureInvoice(order, { regenerate: true });
    res.json({
      invoiceNumber: invoice.invoiceNumber,
      invoiceUrl: invoice.invoiceUrl,
      regenerated: true,
    });
  }),
);

invoicesRouter.post(
  "/admin/orders/:orderNumber/invoice/resend",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const orderNumber = req.params.orderNumber ?? "";
    const order = store.findOrderByNumber(orderNumber);
    if (!order) throw notFound("Order not found");
    const invoice = await ensureInvoice(order);
    const result = await sendInvoiceEmail(
      invoice.order,
      invoice.pdf,
      invoice.invoiceNumber,
      invoice.invoiceUrl,
    );
    res.json({
      invoiceNumber: invoice.invoiceNumber,
      invoiceUrl: invoice.invoiceUrl,
      emailed: result.sent,
    });
  }),
);
