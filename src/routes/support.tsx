import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import {
  createSupportTicket,
  getSupportFaqs,
  lookupSupportTicket,
  replyToTicket,
  TICKET_CATEGORIES,
  type SupportFaq,
  type SupportTicket,
  type TicketCategory,
} from "@/lib/commerce";
import { errorMessage } from "@/lib/errors";
import { pageTransitionVariants } from "@/lib/motion";
import { EditorialButton, EditorialInput } from "@/components/EditorialPrimitives";

export const Route = createFileRoute("/support")({
  validateSearch: (search: Record<string, unknown>): { ticket?: string; email?: string } => {
    const result: { ticket?: string; email?: string } = {};
    const ticket = search["ticket"];
    const email = search["email"];
    if (typeof ticket === "string" && ticket.trim()) result.ticket = ticket.trim();
    if (typeof email === "string" && email.trim()) result.email = email.trim();
    return result;
  },
  head: () => ({
    meta: [
      { title: "Help & Support — OGOFF Fragrance" },
      {
        name: "description",
        content:
          "Find answers about orders, payments and returns, or send us a message and we'll reply within one business day.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SupportPage,
});

function formatDateTime(value: string): string {
  try {
    return new Date(value).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return value;
  }
}

function statusLabel(status: SupportTicket["status"]): string {
  return status.replace("_", " ").toLowerCase();
}

function SupportPage() {
  const search = Route.useSearch();
  const { user } = useAuth();

  const [faqs, setFaqs] = useState<SupportFaq[]>([]);
  const [openFaq, setOpenFaq] = useState<string | null>(null);

  const [email, setEmail] = useState(search.email ?? "");
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState<TicketCategory>("Order issue");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [created, setCreated] = useState<SupportTicket | null>(null);

  const [lookupNumber, setLookupNumber] = useState(search.ticket ?? "");
  const [lookupEmail, setLookupEmail] = useState(search.email ?? "");
  const [lookupError, setLookupError] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [activeTicket, setActiveTicket] = useState<SupportTicket | null>(null);

  const [reply, setReply] = useState("");
  const [replyError, setReplyError] = useState("");
  const [replying, setReplying] = useState(false);
  const [autoRan, setAutoRan] = useState(false);

  useEffect(() => {
    getSupportFaqs()
      .then(setFaqs)
      .catch(() => setFaqs([]));
  }, []);

  useEffect(() => {
    if (!user) return;
    setEmail((prev) => prev || user.email);
    setName((prev) => prev || user.fullName);
  }, [user]);

  async function runLookup(ticketNumber: string, lookupMail: string) {
    setLookupLoading(true);
    setLookupError("");
    try {
      const ticket = await lookupSupportTicket(ticketNumber, lookupMail);
      setActiveTicket(ticket);
      setCreated(null);
    } catch (err) {
      setActiveTicket(null);
      setLookupError(errorMessage(err, "Could not find that request."));
    } finally {
      setLookupLoading(false);
    }
  }

  useEffect(() => {
    if (autoRan) return;
    const ticket = search.ticket?.trim();
    const mail = search.email?.trim();
    if (ticket && mail) {
      setAutoRan(true);
      void runLookup(ticket, mail);
    }
  }, [autoRan, search.ticket, search.email]);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setFormError("");
    if (subject.trim().length < 4) {
      setFormError("Add a short subject.");
      return;
    }
    if (description.trim().length < 20) {
      setFormError("Describe the issue in a little more detail.");
      return;
    }
    if (!email.trim().includes("@")) {
      setFormError("Enter a valid email address.");
      return;
    }
    setSubmitting(true);
    try {
      const payload: Parameters<typeof createSupportTicket>[0] = {
        email: email.trim(),
        subject: subject.trim(),
        category,
        description: description.trim(),
      };
      if (name.trim()) payload.name = name.trim();
      const ticket = await createSupportTicket(payload);
      setCreated(ticket);
      setActiveTicket(ticket);
      setSubject("");
      setDescription("");
    } catch (err) {
      setFormError(errorMessage(err, "Could not send your message."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLookup(event: FormEvent) {
    event.preventDefault();
    if (!lookupNumber.trim() || !lookupEmail.trim().includes("@")) {
      setLookupError("Enter a ticket number and the email used to raise it.");
      return;
    }
    await runLookup(lookupNumber.trim(), lookupEmail.trim());
  }

  async function handleReply(event: FormEvent) {
    event.preventDefault();
    if (!activeTicket) return;
    if (reply.trim().length === 0) {
      setReplyError("Write a reply first.");
      return;
    }
    setReplying(true);
    setReplyError("");
    try {
      const result = await replyToTicket(
        activeTicket.ticketNumber,
        reply.trim(),
        user ? undefined : activeTicket.email,
      );
      setActiveTicket(result.ticket);
      setReply("");
    } catch (err) {
      setReplyError(errorMessage(err, "Could not send your reply."));
    } finally {
      setReplying(false);
    }
  }

  const messages = (activeTicket?.messages ?? []).filter((message) => !message.isInternal);

  return (
    <motion.div
      variants={pageTransitionVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="editorial-section bg-canvas"
    >
      <div className="editorial-container">
        <p className="mono-label text-brass">Help &amp; Support</p>
        <h1 className="mt-4 font-display text-[30px] leading-tight text-ink lg:text-[36px]">
          Support Center
        </h1>
        <p className="mt-4 max-w-xl text-[17px] leading-[1.6] text-ink/70">
          Find answers to common questions below, or send us a message and we&apos;ll reply within
          one business day.
        </p>

        <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-12">
          <aside className="space-y-6 lg:col-span-5">
            <div className="border border-stone bg-canvas-alt p-6">
              <p className="mono-label text-brass">Frequently asked questions</p>
              <ul className="mt-4 divide-y divide-stone">
                {faqs.length === 0 ? (
                  <li className="py-4">
                    <p className="mono-label text-ink/65">Loading questions...</p>
                  </li>
                ) : (
                  faqs.map((faq) => {
                    const open = openFaq === faq.id;
                    return (
                      <li key={faq.id}>
                        <button
                          type="button"
                          onClick={() => setOpenFaq(open ? null : faq.id)}
                          className="flex w-full items-start justify-between gap-4 py-4 text-left"
                        >
                          <span className="font-display text-[19px] leading-snug text-ink">
                            {faq.question}
                          </span>
                          <span className="mono-label shrink-0 text-brass">{open ? "−" : "+"}</span>
                        </button>
                        {open && (
                          <p className="pb-4 text-[15px] leading-relaxed text-ink/70">
                            {faq.answer}
                          </p>
                        )}
                      </li>
                    );
                  })
                )}
              </ul>
            </div>

            <form onSubmit={handleLookup} noValidate className="border border-stone bg-canvas p-6">
              <p className="mono-label text-brass">Check an existing request</p>
              <div className="mt-4 space-y-4">
                <EditorialInput
                  id="lookup-ticket"
                  label="Request number"
                  value={lookupNumber}
                  onChange={(e) => setLookupNumber(e.target.value)}
                  placeholder="TKT-20260101-0001"
                  autoComplete="off"
                />
                <EditorialInput
                  id="lookup-email"
                  label="Email"
                  type="email"
                  value={lookupEmail}
                  onChange={(e) => setLookupEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>
              <EditorialButton
                type="submit"
                variant="secondary"
                fullWidth
                disabled={lookupLoading}
                className="mt-5"
              >
                {lookupLoading ? "Searching..." : "View conversation"}
              </EditorialButton>
              {lookupError && (
                <p role="alert" className="mono-label mt-4 text-sale">
                  {lookupError}
                </p>
              )}
            </form>
          </aside>

          <section className="lg:col-span-7">
            {activeTicket ? (
              <div className="border border-stone bg-canvas-alt p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="mono-label text-brass">{activeTicket.ticketNumber}</p>
                    <p className="mt-1 font-display text-[28px] leading-tight text-ink">
                      {activeTicket.subject}
                    </p>
                    <p className="mono-label mt-1 text-ink/65">
                      {activeTicket.category} · opened {formatDateTime(activeTicket.createdAt)}
                    </p>
                  </div>
                  <span className="inline-flex items-center border border-brass px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-brass">
                    {statusLabel(activeTicket.status)}
                  </span>
                </div>

                <div className="mt-6 space-y-4 border-t border-stone pt-5">
                  {messages.map((message) => {
                    const fromSupport = message.senderRole !== "customer";
                    return (
                      <div
                        key={message.id}
                        className={`max-w-[90%] border p-4 ${
                          fromSupport
                            ? "border-brass/40 bg-canvas"
                            : "ml-auto border-stone bg-canvas-alt"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <p className="mono-label text-brass">
                            {fromSupport ? "OGOFF Support" : message.senderName}
                          </p>
                          <p className="mono-label text-ink/60">
                            {formatDateTime(message.createdAt)}
                          </p>
                        </div>
                        <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-ink/80">
                          {message.message}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {activeTicket.status === "CLOSED" ? (
                  <p className="mono-label mt-6 border-t border-stone pt-4 text-ink/65">
                    This request is closed. Send a new message if you need more help.
                  </p>
                ) : (
                  <form
                    onSubmit={handleReply}
                    noValidate
                    className="mt-6 border-t border-stone pt-5"
                  >
                    <label htmlFor="ticket-reply" className="mono-label text-ink/65">
                      Reply
                    </label>
                    <textarea
                      id="ticket-reply"
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                      rows={4}
                      className="mt-2 w-full border border-stone bg-canvas px-4 py-3 text-[15px] text-ink outline-none focus:border-ink"
                      placeholder="Add more detail for our team..."
                    />
                    <div className="mt-3 flex flex-wrap gap-3">
                      <EditorialButton type="submit" disabled={replying}>
                        {replying ? "Sending..." : "Send reply"}
                      </EditorialButton>
                      <EditorialButton
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          setActiveTicket(null);
                          setCreated(null);
                          setReply("");
                          setReplyError("");
                        }}
                      >
                        Close
                      </EditorialButton>
                    </div>
                    {replyError && (
                      <p role="alert" className="mono-label mt-3 text-sale">
                        {replyError}
                      </p>
                    )}
                  </form>
                )}
              </div>
            ) : (
              <form
                onSubmit={handleCreate}
                noValidate
                className="border border-stone bg-canvas-alt p-6"
              >
                <p className="mono-label text-brass">Send us a message</p>
                <p className="mt-3 text-[15px] leading-relaxed text-ink/70">
                  Tell us what happened and we&apos;ll get back to you within one business day.
                </p>

                <div className="mt-5 space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <EditorialInput
                      id="ticket-name"
                      label="Name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="name"
                    />
                    <EditorialInput
                      id="ticket-email"
                      label="Email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                    />
                  </div>
                  <EditorialInput
                    id="ticket-subject"
                    label="Subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                  />
                  <div>
                    <label htmlFor="ticket-category" className="mono-label text-ink/65">
                      Category
                    </label>
                    <select
                      id="ticket-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as TicketCategory)}
                      className="mt-2 w-full border border-stone bg-canvas px-4 py-3 text-[15px] text-ink outline-none focus:border-ink"
                    >
                      {TICKET_CATEGORIES.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ticket-description" className="mono-label text-ink/65">
                      What can we help with?
                    </label>
                    <textarea
                      id="ticket-description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      rows={6}
                      className="mt-2 w-full border border-stone bg-canvas px-4 py-3 text-[15px] text-ink outline-none focus:border-ink"
                      placeholder="Share order numbers, dates, and anything you have already tried..."
                    />
                  </div>
                </div>

                {formError && (
                  <p role="alert" className="mono-label mt-4 text-sale">
                    {formError}
                  </p>
                )}

                <EditorialButton type="submit" fullWidth disabled={submitting} className="mt-5">
                  {submitting ? "Sending..." : "Send message"}
                </EditorialButton>

                {created && (
                  <p className="mono-label mt-4 text-ink/65">
                    Request {created.ticketNumber} created. A confirmation has been emailed to{" "}
                    {created.email}.
                  </p>
                )}

                <p className="mono-label mt-4 text-ink/65">
                  Have an existing request?{" "}
                  <Link to="/track" className="text-brass hover:text-ink">
                    Track an order
                  </Link>{" "}
                  or use the lookup panel.
                </p>
              </form>
            )}
          </section>
        </div>
      </div>
    </motion.div>
  );
}
