import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { apiConnector } from "@/lib/apiConnector";
import { API_ROUTES } from "@/lib/apiRoutes";
import { formatPrice } from "@/lib/catalog";
import {
  cancelOrder,
  downloadInvoice,
  getMyTickets,
  requestOtpCode,
  requestReturn,
  type OrderStatus,
  type SupportTicket,
} from "@/lib/commerce";
import { pageTransitionVariants } from "@/lib/motion";
import { EditorialButton, EditorialInput } from "@/components/EditorialPrimitives";
import { AddressBook } from "@/components/AddressBook";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "Account — gameofperfumes" },
      {
        name: "description",
        content: "Manage your gameofperfumes account and view order history.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AccountPage,
});

interface OrderRow {
  id: string;
  orderNumber: string;
  createdAt: string;
  status: OrderStatus;
  totalCents: number;
  items: unknown;
}

type Mode = "login" | "otp";

const CANCELLABLE_STATUSES: OrderStatus[] = ["Placed", "Confirmed", "Processing"];

interface OrderAction {
  orderNumber: string;
  type: "cancel" | "return";
}

function AccountPage() {
  const { user, isReady, isAdmin, login, loginWithOtp, logout, refreshUser } = useAuth();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [otpStage, setOtpStage] = useState<"email" | "code">("email");
  const [otpCode, setOtpCode] = useState("");
  const [otpDevCode, setOtpDevCode] = useState("");
  const [otpSending, setOtpSending] = useState(false);

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [busyOrder, setBusyOrder] = useState<string | null>(null);
  const [orderAction, setOrderAction] = useState<OrderAction | null>(null);
  const [actionReason, setActionReason] = useState("");
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    if (!user) {
      setOrders([]);
      return;
    }
    let active = true;
    setLoadingOrders(true);
    setError("");
    apiConnector
      .get<OrderRow[]>(API_ROUTES.orders.mine)
      .then((data) => {
        if (active) setOrders(data);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load orders.");
        setOrders([]);
      })
      .finally(() => {
        if (active) setLoadingOrders(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!user) {
      setTickets([]);
      return;
    }
    let active = true;
    getMyTickets()
      .then((data) => {
        if (active) setTickets(data);
      })
      .catch(() => {
        if (active) setTickets([]);
      });
    return () => {
      active = false;
    };
  }, [user]);

  async function handleInvoice(orderNumber: string) {
    setOrderAction(null);
    setActionError("");
    setBusyOrder(orderNumber);
    try {
      await downloadInvoice(orderNumber);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not download the invoice.");
    } finally {
      setBusyOrder(null);
    }
  }

  function beginOrderAction(orderNumber: string, type: "cancel" | "return") {
    setActionError("");
    setActionReason("");
    setOrderAction({ orderNumber, type });
  }

  async function submitOrderAction() {
    if (!orderAction) return;
    if (actionReason.trim().length < 3) {
      setActionError("Add a short reason (at least 3 characters).");
      return;
    }
    setBusyOrder(orderAction.orderNumber);
    setActionError("");
    try {
      const result =
        orderAction.type === "cancel"
          ? await cancelOrder(orderAction.orderNumber, actionReason.trim())
          : await requestReturn(orderAction.orderNumber, actionReason.trim());
      const nextStatus: OrderStatus = "cancelled" in result ? "Cancelled" : "Returned";
      setOrders((prev) =>
        prev.map((order) =>
          order.orderNumber === orderAction.orderNumber ? { ...order, status: nextStatus } : order,
        ),
      );
      setOrderAction(null);
      setActionReason("");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not update the order.");
    } finally {
      setBusyOrder(null);
    }
  }

  function switchMode(next: Mode) {
    setMode(next);
    setError("");
    setOtpStage("email");
    setOtpCode("");
    setOtpDevCode("");
  }

  async function handleAuthSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Enter your password.");
      return;
    }

    setSubmitting(true);
    try {
      await login(trimmedEmail, password);
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRequestOtp(event: FormEvent) {
    event.preventDefault();
    setError("");
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    setOtpSending(true);
    try {
      const result = await requestOtpCode(trimmedEmail);
      setOtpStage("code");
      setOtpDevCode(result.code ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the code.");
    } finally {
      setOtpSending(false);
    }
  }

  async function handleVerifyOtp(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError("Enter the 6-digit code.");
      return;
    }
    setSubmitting(true);
    try {
      await loginWithOtp(email.trim(), otpCode.trim(), fullName);
      setOtpCode("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not verify the code.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleSignOut() {
    setError("");
    logout();
  }

  return (
    <motion.div
      variants={pageTransitionVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="editorial-section bg-canvas"
    >
      <div className="editorial-container max-w-5xl">
        <p className="mono-label text-brass">Account Ledger</p>
        <h1 className="mt-4 font-display text-[48px] leading-[1.05] text-ink lg:text-[64px]">
          Account
        </h1>

        {!isReady ? (
          <p className="mono-label mt-10 text-ink/60">Loading account...</p>
        ) : !user ? (
          <div className="mt-10 max-w-xl border border-stone bg-canvas-alt p-8">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["login", "Sign In"],
                  ["otp", "Email OTP"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => switchMode(value)}
                  className={`mono-label rounded-md px-4 py-2 transition-colors duration-200 ${
                    mode === value
                      ? "bg-olive text-canvas"
                      : "border border-stone text-ink/75 hover:border-ink"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <p className="mt-6 font-display text-[28px] text-ink">
              {mode === "login" ? "Sign in to your ledger." : "Sign in without a password."}
            </p>
            <p className="mt-3 text-[15px] leading-relaxed text-ink/70">
              View order history, track dispatches, and keep your gameofperfumes notes in one place.
            </p>
            <p className="mt-3 text-[15px] text-ink/70">
              New here?{" "}
              <Link
                to="/signup"
                search={{ redirect: "/account" }}
                className="text-ink underline underline-offset-4 hover:text-olive"
              >
                Create a verified account →
              </Link>
            </p>

            {mode === "otp" ? (
              otpStage === "email" ? (
                <form onSubmit={handleRequestOtp} noValidate className="mt-6 space-y-4">
                  <EditorialInput
                    id="otp-email"
                    label="Email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                  />
                  <EditorialButton type="submit" fullWidth disabled={otpSending}>
                    {otpSending ? "Sending..." : "Email Me A Code"}
                  </EditorialButton>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} noValidate className="mt-6 space-y-4">
                  <p className="mono-label text-ink/60">
                    Code sent to <span className="text-ink">{email.trim()}</span>
                  </p>
                  <EditorialInput
                    id="otp-code"
                    label="6-Digit Code"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                  />
                  <EditorialInput
                    id="otp-name"
                    label="Full Name (new accounts)"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    autoComplete="name"
                  />
                  {otpDevCode && (
                    <p className="border border-brass/40 bg-canvas px-3 py-2 font-mono text-[11px] tracking-[0.08em] text-ink/75">
                      Development code: <span className="text-brass">{otpDevCode}</span>
                    </p>
                  )}
                  <EditorialButton type="submit" fullWidth disabled={submitting}>
                    {submitting ? "Verifying..." : "Verify & Sign In"}
                  </EditorialButton>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpStage("email");
                      setOtpCode("");
                      setOtpDevCode("");
                      setError("");
                    }}
                    className="mono-label text-ink/60 transition-colors hover:text-ink"
                  >
                    Use a different email
                  </button>
                </form>
              )
            ) : (
              <form onSubmit={handleAuthSubmit} noValidate className="mt-6 space-y-4">
                <EditorialInput
                  id="account-email"
                  label="Email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
                <EditorialInput
                  id="account-password"
                  label="Password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
                <EditorialButton type="submit" fullWidth disabled={submitting}>
                  {submitting ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
                </EditorialButton>
              </form>
            )}

            {error && (
              <p role="alert" className="mono-label mt-4 text-ink">
                {error}
              </p>
            )}
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
            <aside className="lg:col-span-4">
              <div className="border border-stone bg-canvas-alt p-6">
                <p className="mono-label text-brass">Signed In</p>
                <p className="mt-3 font-display text-[24px] text-ink break-words">
                  {user.fullName || user.email}
                </p>
                <p className="mono-label mt-1 text-ink/55 break-words">{user.email}</p>
                <p className="mono-label mt-3 text-ink/55">
                  {isAdmin ? "Administrator" : "Customer"}
                </p>
                <div className="mt-6 space-y-2">
                  {isAdmin && (
                    <Link
                      to="/admin"
                      className="inline-flex h-12 w-full items-center justify-center rounded-md bg-olive px-8 font-mono text-[12px] uppercase tracking-[0.08em] text-canvas transition-colors duration-200 hover:bg-ink"
                    >
                      Open Admin Studio
                    </Link>
                  )}
                  <EditorialButton variant="secondary" onClick={handleSignOut} className="w-full">
                    Sign Out
                  </EditorialButton>
                  <Link
                    to="/support"
                    className="inline-flex h-12 w-full items-center justify-center rounded-md border border-stone px-8 font-mono text-[12px] uppercase tracking-[0.08em] text-ink transition-colors duration-200 hover:border-ink"
                  >
                    Support Center
                  </Link>
                </div>
                {error && (
                  <p role="alert" className="mono-label mt-4 text-ink">
                    {error}
                  </p>
                )}
              </div>
            </aside>

            <section className="lg:col-span-8">
              <div className="mb-12">
                <AddressBook
                  addresses={user.addresses ?? []}
                  defaultName={user.fullName}
                  onChanged={async () => {
                    await refreshUser();
                  }}
                />
              </div>

              <div className="flex items-center justify-between border-b border-stone pb-4">
                <p className="mono-label text-brass">Order History</p>
                <span className="mono-label text-ink/55">{orders.length} orders</span>
              </div>

              {actionError && !orderAction && (
                <p role="alert" className="mono-label mt-4 text-ink">
                  {actionError}
                </p>
              )}

              {loadingOrders ? (
                <p className="mono-label mt-6 text-ink/60">Loading orders...</p>
              ) : orders.length === 0 ? (
                <div className="mt-6 border border-stone bg-canvas-alt p-8">
                  <p className="font-display text-[24px] text-ink">No orders recorded yet.</p>
                  <Link to="/atlas" className="brass-underline-link mono-label mt-4 inline-flex">
                    Explore the Atlas →
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-stone">
                  {orders.map((order) => {
                    const items = Array.isArray(order.items) ? order.items : [];
                    return (
                      <li key={order.id} className="py-5">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div>
                            <p className="font-display text-[24px] text-ink">{order.orderNumber}</p>
                            <p className="mono-label mt-1 text-ink/60">
                              {new Date(order.createdAt).toLocaleDateString()} · {items.length} item
                              {items.length === 1 ? "" : "s"}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="mono-label text-brass">{order.status}</p>
                            <p className="mono-label mt-1 text-ink">
                              {formatPrice(order.totalCents)}
                            </p>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
                          <Link
                            to="/track"
                            search={{ order: order.orderNumber, email: user.email }}
                            className="brass-underline-link mono-label inline-flex"
                          >
                            Track this order →
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleInvoice(order.orderNumber)}
                            disabled={busyOrder === order.orderNumber}
                            className="brass-underline-link mono-label disabled:opacity-50"
                          >
                            {busyOrder === order.orderNumber ? "Preparing..." : "Download invoice"}
                          </button>
                          {CANCELLABLE_STATUSES.includes(order.status) && (
                            <button
                              type="button"
                              onClick={() => beginOrderAction(order.orderNumber, "cancel")}
                              className="brass-underline-link mono-label"
                            >
                              Cancel order
                            </button>
                          )}
                          {order.status === "Delivered" && (
                            <button
                              type="button"
                              onClick={() => beginOrderAction(order.orderNumber, "return")}
                              className="brass-underline-link mono-label"
                            >
                              Request return
                            </button>
                          )}
                        </div>
                        {orderAction?.orderNumber === order.orderNumber && (
                          <div className="mt-4 border border-stone bg-canvas p-4">
                            <p className="mono-label text-ink/65">
                              {orderAction.type === "cancel"
                                ? "Why are you cancelling this order?"
                                : "Why are you returning this order?"}
                            </p>
                            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
                              <div className="flex-1">
                                <EditorialInput
                                  id={`reason-${order.id}`}
                                  label="Reason"
                                  value={actionReason}
                                  onChange={(e) => setActionReason(e.target.value)}
                                />
                              </div>
                              <div className="flex gap-2">
                                <EditorialButton
                                  onClick={submitOrderAction}
                                  disabled={busyOrder === order.orderNumber}
                                >
                                  {busyOrder === order.orderNumber ? "Saving..." : "Confirm"}
                                </EditorialButton>
                                <EditorialButton
                                  variant="secondary"
                                  onClick={() => {
                                    setOrderAction(null);
                                    setActionReason("");
                                    setActionError("");
                                  }}
                                >
                                  Never mind
                                </EditorialButton>
                              </div>
                            </div>
                          </div>
                        )}
                        {actionError && orderAction?.orderNumber === order.orderNumber && (
                          <p role="alert" className="mono-label mt-2 text-ink">
                            {actionError}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="mt-12 flex items-center justify-between border-b border-stone pb-4">
                <p className="mono-label text-brass">Support Tickets</p>
                <Link to="/support" className="brass-underline-link mono-label">
                  Open support →
                </Link>
              </div>

              {tickets.length === 0 ? (
                <div className="mt-6 border border-stone bg-canvas-alt p-8">
                  <p className="font-display text-[24px] text-ink">No tickets open.</p>
                  <p className="mt-2 text-[15px] leading-relaxed text-ink/70">
                    Need help with an order, payment, or return? Raise a ticket and our team will
                    reply within one business day.
                  </p>
                  <Link to="/support" className="brass-underline-link mono-label mt-4 inline-flex">
                    Visit the Support Center →
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-stone">
                  {tickets.map((ticket) => (
                    <li key={ticket.id} className="py-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-display text-[20px] text-ink">{ticket.subject}</p>
                          <p className="mono-label mt-1 text-ink/60">
                            {ticket.ticketNumber} · {ticket.category} ·{" "}
                            {new Date(ticket.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <span className="mono-label text-brass">
                          {ticket.status.replace("_", " ")}
                        </span>
                      </div>
                      <Link
                        to="/support"
                        search={{ ticket: ticket.ticketNumber, email: user.email }}
                        className="brass-underline-link mono-label mt-3 inline-flex"
                      >
                        View conversation →
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </div>
    </motion.div>
  );
}
