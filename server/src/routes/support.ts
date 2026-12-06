import { randomInt, randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { recordAnalyticsEvent } from "../lib/analytics.js";
import { sendTicketCreatedEmail, sendTicketReplyEmail } from "../lib/email.js";
import { ApiError, asyncHandler, notFound } from "../lib/http.js";
import { store } from "../lib/store.js";
import { ticketCreateSchema, ticketReplySchema, ticketUpdateSchema } from "../lib/validation.js";
import type { Ticket, TicketMessage } from "../types.js";
import { optionalAuth, requireAdmin, requireAuth, type AuthedRequest } from "../middleware/auth.js";
import { ticketLimiter } from "../middleware/rateLimit.js";

export const supportRouter = Router();

const ticketLookupSchema = z.object({
  ticketNumber: z.string().trim().min(1).max(40),
  email: z.string().trim().email("Enter a valid email address"),
});

const FAQS = [
  {
    id: "shipping",
    question: "How long does dispatch take?",
    answer:
      "Orders are compounded and packed within 1–2 business days. Standard courier delivery takes 3–6 business days across India, and tracking is emailed at every status change.",
    category: "Order issue",
  },
  {
    id: "returns",
    question: "Can I return an extrait?",
    answer:
      "Unopened bottles can be returned within 7 days of delivery. Request a return from your account under My Orders once the order shows as Delivered.",
    category: "Refund",
  },
  {
    id: "payment",
    question: "Which payment methods are supported?",
    answer:
      "Razorpay checkout supports UPI, credit and debit cards, netbanking, and popular wallets. Online payments are verified server-side before your order is confirmed.",
    category: "Payment",
  },
  {
    id: "invoice",
    question: "Where can I download my invoice?",
    answer:
      "A GST invoice PDF is generated automatically after payment and emailed to you. You can also download it any time from your account under My Orders.",
    category: "Other",
  },
  {
    id: "samples",
    question: "Do you offer samples?",
    answer:
      "Yes. The Complete Atlas Discovery Set includes five 5ml extraits and is the best way to explore the collection before committing to a full flacon.",
    category: "Product",
  },
  {
    id: "cancel",
    question: "How do I cancel an order?",
    answer:
      "Orders can be cancelled from your account before they ship. Once dispatched, please raise a return request after delivery instead.",
    category: "Order issue",
  },
];

function ticketNumber(): string {
  const now = new Date();
  const stamp = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}${String(
    now.getUTCDate(),
  ).padStart(2, "0")}`;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const candidate = `TKT-${stamp}-${String(randomInt(0, 10000)).padStart(4, "0")}`;
    if (!store.findTicketByNumber(candidate)) return candidate;
  }
  return `TKT-${stamp}-${Date.now().toString().slice(-4)}`;
}

function ticketView(ticket: Ticket, includeInternal: boolean) {
  const messages = store.listTicketMessages(ticket.id, includeInternal);
  const overdue =
    !ticket.firstResponseAt &&
    ticket.status !== "RESOLVED" &&
    ticket.status !== "CLOSED" &&
    new Date(ticket.slaDueAt).getTime() < Date.now();
  return { ...ticket, messages, slaOverdue: overdue };
}

supportRouter.get(
  "/support/faqs",
  asyncHandler((_req, res) => {
    res.json(FAQS);
  }),
);

supportRouter.post(
  "/support/tickets",
  ticketLimiter,
  optionalAuth,
  asyncHandler(async (req, res) => {
    const data = ticketCreateSchema.parse(req.body);
    const authUser = (req as AuthedRequest).authUser;
    const account = authUser ? store.findUserById(authUser.id) : undefined;
    const email = (data.email ?? account?.email ?? "").trim().toLowerCase();
    const name = (data.name ?? account?.fullName ?? "").trim();

    if (!email) {
      throw new ApiError(400, "Enter an email so we can reply to you", "email_required");
    }
    if (!name) {
      throw new ApiError(400, "Enter your name", "name_required");
    }

    const now = new Date();
    const ticket: Ticket = {
      id: randomUUID(),
      ticketNumber: ticketNumber(),
      userId: account?.id ?? null,
      email,
      name,
      subject: data.subject,
      category: data.category,
      description: data.description,
      status: "OPEN",
      priority: "normal",
      attachments: data.attachments,
      slaDueAt: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    store.addTicket(ticket);

    const firstMessage: TicketMessage = {
      id: randomUUID(),
      ticketId: ticket.id,
      senderId: account?.id ?? null,
      senderRole: "customer",
      senderName: name,
      message: data.description,
      isInternal: false,
      createdAt: now.toISOString(),
    };
    store.addTicketMessage(firstMessage);

    void sendTicketCreatedEmail(ticket).catch((error) => {
      console.error("[email] Could not send ticket created email", error);
    });
    recordAnalyticsEvent({
      eventType: "ticket_created",
      userId: account?.id ?? null,
      metadata: { category: ticket.category },
    });

    res.status(201).json(ticketView(ticket, false));
  }),
);

supportRouter.post(
  "/support/tickets/lookup",
  asyncHandler((req, res) => {
    const { ticketNumber: number, email } = ticketLookupSchema.parse(req.body);
    const ticket = store.findTicketByNumber(number);
    if (!ticket || ticket.email.toLowerCase() !== email.trim().toLowerCase()) {
      throw notFound("No ticket matches that number and email");
    }
    res.json(ticketView(ticket, false));
  }),
);

supportRouter.get(
  "/support/tickets/me",
  requireAuth,
  asyncHandler((req, res) => {
    const authUser = (req as AuthedRequest).authUser!;
    res.json(store.ticketsForUser(authUser.id).map((ticket) => ticketView(ticket, false)));
  }),
);

function loadTicketForActor(
  ticketNumberValue: string,
  authUser: AuthedRequest["authUser"],
  email?: string,
): Ticket {
  const ticket = store.findTicketByNumber(ticketNumberValue);
  if (!ticket) throw notFound("Ticket not found");
  const isAdmin = authUser?.role === "admin";
  const isOwner = authUser && ticket.userId === authUser.id;
  const emailMatches =
    typeof email === "string" && ticket.email.toLowerCase() === email.trim().toLowerCase();
  if (!isAdmin && !isOwner && !emailMatches) {
    throw new ApiError(403, "You do not have access to this ticket", "forbidden");
  }
  return ticket;
}

supportRouter.get(
  "/support/tickets/:ticketNumber",
  optionalAuth,
  asyncHandler((req, res) => {
    const authUser = (req as AuthedRequest).authUser;
    const emailParam = typeof req.query.email === "string" ? req.query.email : undefined;
    const ticket = loadTicketForActor(req.params.ticketNumber ?? "", authUser, emailParam);
    res.json(ticketView(ticket, authUser?.role === "admin"));
  }),
);

supportRouter.post(
  "/support/tickets/:ticketNumber/messages",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const authUser = (req as AuthedRequest).authUser;
    const body = req.body as { email?: unknown } | undefined;
    const email = typeof body?.email === "string" ? body.email : undefined;
    const ticket = loadTicketForActor(req.params.ticketNumber ?? "", authUser, email);
    const data = ticketReplySchema.parse(req.body);

    const isAdmin = authUser?.role === "admin";
    if (data.isInternal && !isAdmin) {
      throw new ApiError(403, "Internal notes are admin-only", "forbidden");
    }
    if (ticket.status === "CLOSED" && !isAdmin) {
      throw new ApiError(409, "This ticket is closed. Please raise a new ticket.", "ticket_closed");
    }

    const now = new Date();
    const account = authUser ? store.findUserById(authUser.id) : undefined;
    const message: TicketMessage = {
      id: randomUUID(),
      ticketId: ticket.id,
      senderId: account?.id ?? null,
      senderRole: isAdmin ? "admin" : "customer",
      senderName: isAdmin ? (account?.fullName ?? "Support") : (account?.fullName ?? ticket.name),
      message: data.message,
      isInternal: data.isInternal,
      createdAt: now.toISOString(),
    };
    store.addTicketMessage(message);

    const patch: Partial<Ticket> = { updatedAt: now.toISOString() };
    if (isAdmin) {
      if (!ticket.firstResponseAt) patch.firstResponseAt = now.toISOString();
      if (ticket.status === "OPEN") patch.status = "IN_PROGRESS";
    } else if (ticket.status === "RESOLVED") {
      patch.status = "IN_PROGRESS";
    }
    if (message.senderRole === "admin" && !data.isInternal) {
      void sendTicketReplyEmail({ ...ticket, ...patch }, data.message, message.senderName).catch(
        (error) => console.error("[email] Could not send ticket reply email", error),
      );
    }
    store.updateTicket({ ...ticket, ...patch });

    res.status(201).json({ message, ticket: ticketView({ ...ticket, ...patch }, isAdmin) });
  }),
);

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

supportRouter.get(
  "/admin/tickets",
  requireAdmin,
  asyncHandler((req, res) => {
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const tickets = store
      .listTickets()
      .filter((ticket) => (status ? ticket.status === status : true))
      .map((ticket) => ticketView(ticket, true));
    res.json(tickets);
  }),
);

supportRouter.patch(
  "/admin/tickets/:ticketNumber",
  requireAdmin,
  asyncHandler((req, res) => {
    const ticket = store.findTicketByNumber(req.params.ticketNumber ?? "");
    if (!ticket) throw notFound("Ticket not found");
    const data = ticketUpdateSchema.parse(req.body);
    const now = new Date().toISOString();
    const updated: Ticket = {
      ...ticket,
      status: data.status ?? ticket.status,
      priority: data.priority ?? ticket.priority,
      assignedTo: data.assignedTo !== undefined ? data.assignedTo || undefined : ticket.assignedTo,
      resolvedAt: data.status === "RESOLVED" && !ticket.resolvedAt ? now : ticket.resolvedAt,
      closedAt: data.status === "CLOSED" && !ticket.closedAt ? now : ticket.closedAt,
      updatedAt: now,
    };
    store.updateTicket(updated);
    res.json(ticketView(updated, true));
  }),
);
