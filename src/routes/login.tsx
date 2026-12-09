import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { EditorialButton, EditorialInput } from "@/components/EditorialPrimitives";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
    const value = search["redirect"];
    if (typeof value === "string" && value.startsWith("/") && !value.startsWith("//")) {
      return { redirect: value };
    }
    return {};
  },
  head: () => ({
    meta: [
      { title: "Sign in — gameofperfumes" },
      {
        name: "description",
        content: "Sign in to your gameofperfumes account with a password or a one-time code.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: LoginPage,
});

type Tab = "password" | "otp";

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

function LoginPage() {
  const search = Route.useSearch();
  const redirectTo = search.redirect ?? "/";
  const { login, loginWithOtp, sendOtp, isAuthenticated, loading } = useAuth();

  const [tab, setTab] = useState<Tab>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!loading && isAuthenticated) {
      window.location.replace(redirectTo);
    }
  }, [loading, isAuthenticated, redirectTo]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const resetFeedback = () => {
    setError("");
    setNotice("");
  };

  const handlePassword = async (event: FormEvent) => {
    event.preventDefault();
    resetFeedback();
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    try {
      await login(email.trim(), password, remember);
      toast.success("Signed in");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const sendCode = async () => {
    resetFeedback();
    if (!email.trim()) {
      setError("Enter your email address.");
      return;
    }
    setBusy(true);
    try {
      const result = await sendOtp(email.trim(), "login");
      setOtpSent(true);
      setCooldown(60);
      setNotice(
        result.code
          ? `Verification code sent. Dev code: ${result.code}`
          : "We sent a 6-digit code to your email.",
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleOtp = async (event: FormEvent) => {
    event.preventDefault();
    resetFeedback();
    if (!email.trim() || otp.trim().length !== 6) {
      setError("Enter the 6-digit code.");
      return;
    }
    setBusy(true);
    try {
      await loginWithOtp(email.trim(), otp.trim());
      toast.success("Signed in");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center bg-canvas px-5 py-10">
      <p className="mono-label text-ink/55">Account</p>
      <h1 className="mt-2 font-display text-4xl leading-none text-ink">Sign in</h1>
      <p className="mt-3 text-sm text-ink/70">
        Access your orders, invoices, and support conversations.
      </p>

      <div className="mt-8 flex border-b border-ink/15">
        {(["password", "otp"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setTab(value);
              resetFeedback();
            }}
            className={`-mb-px border-b-2 px-4 py-3 font-mono text-[12px] uppercase tracking-[0.08em] transition-colors ${
              tab === value
                ? "border-olive text-ink"
                : "border-transparent text-ink/45 hover:text-ink"
            }`}
          >
            {value === "password" ? "Password" : "One-time code"}
          </button>
        ))}
      </div>

      {tab === "password" ? (
        <form className="mt-6 space-y-5" onSubmit={handlePassword}>
          <EditorialInput
            id="login-email"
            type="email"
            label="Email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <EditorialInput
            id="login-password"
            type="password"
            label="Password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm text-ink/70">
              <input
                type="checkbox"
                checked={remember}
                onChange={(event) => setRemember(event.target.checked)}
                className="h-4 w-4 accent-olive"
              />
              Keep me signed in
            </label>
            <Link
              to="/forgot-password"
              className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink/70 underline underline-offset-4 hover:text-olive"
            >
              Forgot password?
            </Link>
          </div>
          <EditorialButton type="submit" fullWidth disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </EditorialButton>
        </form>
      ) : (
        <form className="mt-6 space-y-5" onSubmit={handleOtp}>
          <EditorialInput
            id="otp-email"
            type="email"
            label="Email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <EditorialButton
            type="button"
            variant="secondary"
            fullWidth
            onClick={sendCode}
            disabled={busy || cooldown > 0}
          >
            {cooldown > 0
              ? `Resend code in ${cooldown}s`
              : otpSent
                ? "Resend code"
                : "Send one-time code"}
          </EditorialButton>
          {otpSent && (
            <EditorialInput
              id="otp-code"
              inputMode="numeric"
              label="6-digit code"
              autoComplete="one-time-code"
              value={otp}
              maxLength={6}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))}
              required
            />
          )}
          <EditorialButton type="submit" fullWidth disabled={busy || !otpSent}>
            {busy ? "Verifying…" : "Sign in with code"}
          </EditorialButton>
        </form>
      )}

      {error && (
        <p role="alert" className="mt-4 font-mono text-[11px] leading-relaxed text-ink">
          {error}
        </p>
      )}
      {notice && !error && (
        <p className="mt-4 font-mono text-[11px] leading-relaxed text-olive">{notice}</p>
      )}

      <p className="mt-8 text-sm text-ink/70">
        New here?{" "}
        <Link to="/signup" className="text-ink underline underline-offset-4 hover:text-olive">
          Create an account
        </Link>
      </p>
    </div>
  );
}
