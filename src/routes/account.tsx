import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { getMyTickets, requestOtpCode, type SupportTicket } from "@/lib/commerce";
import { pageTransitionVariants } from "@/lib/motion";
import { EditorialButton, EditorialInput } from "@/components/EditorialPrimitives";
import { AddressBook } from "@/components/AddressBook";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "Account — gameofperfumes" },
      {
        name: "description",
        content: "Manage your gameofperfumes account, addresses, and support tickets.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AccountPage,
});

type Mode = "login" | "otp";

function AccountPage() {
  const { user, isReady, isAdmin, login, loginWithOtp, logout, refreshUser } = useAuth();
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
              Manage your saved addresses and keep your gameofperfumes support notes in one place.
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
                <div className="flex items-center justify-end">
                  <Link
                    to="/forgot-password"
                    search={{ redirect: "/account" }}
                    className="mono-label text-ink/60 underline underline-offset-4 transition-colors hover:text-olive"
                  >
                    Forgot password?
                  </Link>
                </div>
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
