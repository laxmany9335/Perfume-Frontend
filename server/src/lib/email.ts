import nodemailer, { type Transporter } from "nodemailer";
import { config } from "../config.js";
import type { Order, OrderStatus, Ticket } from "../types.js";

let transporter: Transporter | null = null;
let transportChecked = false;

export function isEmailConfigured(): boolean {
  return Boolean(config.smtpHost && config.smtpUser && config.smtpPass);
}

function getTransporter(): Transporter | null {
  if (transportChecked) return transporter;
  transportChecked = true;
  if (!isEmailConfigured()) {
    console.warn(
      "[email] SMTP is not configured. Emails will be logged instead of sent. " +
        "Set SMTP_HOST/SMTP_USER/SMTP_PASS to enable delivery.",
    );
    return null;
  }
  transporter = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpSecure,
    auth: { user: config.smtpUser, pass: config.smtpPass },
  });
  return transporter;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface MailInput {
  to: string;
  subject: string;
  text: string;
  html: string;
  attachments?: { filename: string; content: Buffer | string; contentType?: string }[];
}

export async function sendMail(input: MailInput): Promise<{ sent: boolean }> {
  const transport = getTransporter();
  if (!transport) {
    console.log(`[email:dev] ${input.subject} -> ${input.to} (not sent: SMTP not configured)`);
    return { sent: false };
  }
  await transport.sendMail({
    from: `"${config.mailFromName}" <${config.mailFromEmail}>`,
    to: input.to,
    subject: input.subject,
    text: input.text,
    html: input.html,
    attachments: input.attachments,
  });
  return { sent: true };
}

function layout(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html>
  <body style="margin:0;background:#f4f1ea;font-family:Helvetica,Arial,sans-serif;color:#1e241c;">
    <div style="max-width:560px;margin:0 auto;padding:32px 20px;">
      <p style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#8a7442;margin:0 0 8px;">gameofperfumes</p>
      <div style="background:#fffdf8;border:1px solid #d8d2c4;padding:28px;">
        <h1 style="font-size:26px;font-weight:400;margin:0 0 18px;">${escapeHtml(title)}</h1>
        ${bodyHtml}
        <p style="margin-top:28px;font-size:11px;color:#7a7a6f;">This message was sent by gameofperfumes. If you did not request it, you can ignore it.</p>
      </div>
    </div>
  </body>
</html>`;
}

export async function sendOtpEmail(email: string, code: string, purpose: string) {
  const title =
    purpose === "reset"
      ? "Reset your password"
      : purpose === "signup"
        ? "Verify your email"
        : "Your sign-in code";
  const text = `${title}. Your 6-digit code is ${code}. It expires in ${Math.round(
    config.otpTtlSeconds / 60,
  )} minutes.`;
  return sendMail({
    to: email,
    subject: `${title} — gameofperfumes`,
    text,
    html: layout(
      title,
      `<p style="font-size:15px;line-height:1.6;">Enter this one-time code to continue:</p>
       <p style="font-size:34px;letter-spacing:0.28em;font-weight:600;margin:20px 0;">${escapeHtml(code)}</p>
       <p style="font-size:14px;color:#5c5c52;">The code expires in ${Math.round(
         config.otpTtlSeconds / 60,
       )} minutes and can be used once.</p>`,
    ),
  });
}

export async function sendWelcomeEmail(email: string, name: string) {
  return sendMail({
    to: email,
    subject: "Welcome to gameofperfumes",
    text: `Welcome${name ? `, ${name}` : ""}. Your account is ready.`,
    html: layout(
      "Your ledger is open",
      `<p style="font-size:15px;line-height:1.6;">Welcome${
        name ? `, ${escapeHtml(name)}` : ""
      }. Your account is ready. Explore the Atlas, track orders, and keep your wearer notes in one place.</p>
       <p><a href="${config.appUrl}/atlas" style="display:inline-block;background:#3f4a32;color:#fff;padding:12px 20px;text-decoration:none;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;">Explore the Atlas</a></p>`,
    ),
  });
}

export async function sendInvoiceEmail(
  order: Order,
  pdf: Buffer,
  invoiceNumber: string,
  invoiceUrl: string,
) {
  return sendMail({
    to: order.email,
    subject: `Invoice ${invoiceNumber} — gameofperfumes`,
    text: `Thank you for your order ${order.orderNumber}. Your invoice ${invoiceNumber} is attached. View it online: ${invoiceUrl}`,
    html: layout(
      "Your invoice is ready",
      `<p style="font-size:15px;line-height:1.6;">Thank you for order <strong>${escapeHtml(
        order.orderNumber,
      )}</strong>. Invoice <strong>${escapeHtml(invoiceNumber)}</strong> is attached.</p>
       <p><a href="${escapeHtml(invoiceUrl)}" style="display:inline-block;background:#3f4a32;color:#fff;padding:12px 20px;text-decoration:none;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;">View invoice online</a></p>`,
    ),
    attachments: [
      { filename: `${invoiceNumber}.pdf`, content: pdf, contentType: "application/pdf" },
    ],
  });
}

export async function sendTicketCreatedEmail(ticket: Ticket) {
  return sendMail({
    to: ticket.email,
    subject: `Ticket ${ticket.ticketNumber} received — gameofperfumes`,
    text: `We have received your ticket ${ticket.ticketNumber}. Our care team aims to reply within 24 hours.`,
    html: layout(
      "We have your request",
      `<p style="font-size:15px;line-height:1.6;">Ticket <strong>${escapeHtml(
        ticket.ticketNumber,
      )}</strong> has been logged under <strong>${escapeHtml(ticket.category)}</strong>.</p>
       <p style="font-size:14px;color:#5c5c52;">Subject: ${escapeHtml(ticket.subject)}</p>
       <p style="font-size:14px;color:#5c5c52;">Our care team aims to reply within 24 hours.</p>`,
    ),
  });
}

export async function sendTicketReplyEmail(ticket: Ticket, message: string, author: string) {
  return sendMail({
    to: ticket.email,
    subject: `Re: ${ticket.ticketNumber} — ${ticket.subject}`,
    text: `${author}: ${message}`,
    html: layout(
      "A reply from our care team",
      `<p style="font-size:14px;color:#5c5c52;">Ticket ${escapeHtml(ticket.ticketNumber)}</p>
       <p style="font-size:15px;line-height:1.6;white-space:pre-wrap;">${escapeHtml(message)}</p>
       <p style="font-size:14px;color:#5c5c52;">— ${escapeHtml(author)}</p>`,
    ),
  });
}

export async function sendOrderStatusEmail(order: Order, status: OrderStatus, note: string) {
  return sendMail({
    to: order.email,
    subject: `Order ${order.orderNumber}: ${status} — gameofperfumes`,
    text: `Your order ${order.orderNumber} is now ${status}. ${note}`,
    html: layout(
      `Order update: ${status}`,
      `<p style="font-size:15px;line-height:1.6;">Order <strong>${escapeHtml(
        order.orderNumber,
      )}</strong> is now <strong>${escapeHtml(status)}</strong>.</p>
       <p style="font-size:14px;color:#5c5c52;">${escapeHtml(note)}</p>
       <p><a href="${config.appUrl}/track?order=${encodeURIComponent(
         order.orderNumber,
       )}&email=${encodeURIComponent(order.email)}" style="display:inline-block;background:#3f4a32;color:#fff;padding:12px 20px;text-decoration:none;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;">Track order</a></p>`,
    ),
  });
}
