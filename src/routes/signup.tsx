import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { errorMessage as formatError } from "@/lib/errors";
import { EditorialButton, EditorialInput } from "@/components/EditorialPrimitives";

export const Route = createFileRoute("/signup")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
    const value = search["redirect"];
    if (typeof value === "string" && value.startsWith("/") && !value.startsWith("//")) {
      return { redirect: value };
    }
    return {};
  },
  head: () => ({
    meta: [
      { title: "Create account — OGOFF Fragrance" },
      {
        name: "description",
        content: "Create an OGOFF Fragrance account with a verified email and a secure password.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SignupPage,
});

type Step = 1 | 2 | 3;

function errorMessage(error: unknown): string {
  return formatError(error, "Something went wrong. Please try again.");
}

function passwordIssues(password: string): string[] {
  const issues: string[] = [];
  if (password.length < 8) issues.push("at least 8 characters");
  if (!/[A-Z]/.test(password)) issues.push("one uppercase letter");
  if (!/[0-9]/.test(password)) issues.push("one number");
  if (!/[^A-Za-z0-9]/.test(password)) issues.push("one special character");
  return issues;
}

function SignupPage() {
  const search = Route.useSearch();
  const redirectTo = search.redirect ?? "/";
  const { register, sendOtp, verifyOtp, isAuthenticated, loading } = useAuth();

  const [step, setStep] = useState<Step>(1);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [otpToken, setOtpToken] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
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

  const sendCode = async () => {
    resetFeedback();
    if (!email.trim()) {
      setError("Enter your email address.");
      return;
    }
    setBusy(true);
    try {
      const result = await sendOtp(email.trim(), "signup");
      setStep(2);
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

  const handleVerify = async (event: FormEvent) => {
    event.preventDefault();
    resetFeedback();
    if (otp.trim().length !== 6) {
      setError("Enter the 6-digit code.");
      return;
    }
    setBusy(true);
    try {
      const result = await verifyOtp(email.trim(), otp.trim(), "signup");
      const token = result.otp_token ?? result.signupToken ?? "";
      if (!token) {
        setError(
          "Verification succeeded but no signup token was returned. Please request a new code.",
        );
        return;
      }
      setOtpToken(token);
      setStep(3);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (event: FormEvent) => {
    event.preventDefault();
    resetFeedback();
    const issues = passwordIssues(password);
    if (issues.length > 0) {
      setError(`Password needs ${issues.join(", ")}.`);
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await register({ email: email.trim(), password, name: name.trim(), otpToken });
      toast.success("Account created");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto my-12 flex min-h-[540px] w-full max-w-md flex-col justify-center rounded-[28px] border border-stone/70 bg-canvas px-6 py-10 shadow-lift sm:px-9">
      <p className="mono-label text-ink/55">Account</p>
      <h1 className="mt-2 font-display text-4xl leading-none text-ink">Create account</h1>
      <p className="mt-3 text-sm text-ink/70">
        We verify every email with a one-time code before creating your account.
      </p>

      <ol className="mt-6 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.08em] text-ink/40">
        {(["Email", "Verify", "Password"] as const).map((label, index) => {
          const value = (index + 1) as Step;
          const state = step === value ? "text-ink" : step > value ? "text-brass" : "text-ink/40";
          return (
            <li key={label} className={`flex items-center gap-2 ${state}`}>
              <span className="flex h-5 w-5 items-center justify-center rounded-full border border-current">
                {index + 1}
              </span>
              {label}
              {index < 2 && <span className="text-ink/20">—</span>}
            </li>
          );
        })}
      </ol>

      {step === 1 && (
        <form
          className="mt-6 space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            void sendCode();
          }}
        >
          <EditorialInput
            id="signup-email"
            type="email"
            label="Email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <EditorialButton type="submit" fullWidth disabled={busy}>
            {busy ? "Sending code…" : "Send verification code"}
          </EditorialButton>
        </form>
      )}

      {step === 2 && (
        <form className="mt-6 space-y-5" onSubmit={handleVerify}>
          <p className="text-sm text-ink/70">
            Code sent to <span className="text-ink">{email.trim()}</span>.{" "}
            <button
              type="button"
              className="underline underline-offset-4 hover:text-olive"
              onClick={() => {
                setStep(1);
                setOtp("");
                resetFeedback();
              }}
            >
              Change email
            </button>
          </p>
          <EditorialInput
            id="signup-otp"
            inputMode="numeric"
            label="6-digit code"
            autoComplete="one-time-code"
            value={otp}
            maxLength={6}
            onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))}
            required
          />
          <div className="flex flex-col gap-3 sm:flex-row">
            <EditorialButton type="submit" fullWidth disabled={busy || otp.length !== 6}>
              {busy ? "Verifying…" : "Verify code"}
            </EditorialButton>
            <EditorialButton
              type="button"
              variant="secondary"
              fullWidth
              onClick={sendCode}
              disabled={busy || cooldown > 0}
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
            </EditorialButton>
          </div>
        </form>
      )}

      {step === 3 && (
        <form className="mt-6 space-y-5" onSubmit={handleRegister}>
          <EditorialInput
            id="signup-name"
            label="Full name"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
          <EditorialInput
            id="signup-password"
            type="password"
            label="Password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <EditorialInput
            id="signup-confirm"
            type="password"
            label="Confirm password"
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            required
          />
          <p className="font-mono text-[10px] leading-relaxed text-ink/45">
            Use at least 8 characters with an uppercase letter, a number, and a special character.
          </p>
          <EditorialButton type="submit" fullWidth disabled={busy}>
            {busy ? "Creating account…" : "Create account"}
          </EditorialButton>
        </form>
      )}

      {error && (
        <p
          role="alert"
          className="mt-4 font-mono text-[11px] font-medium leading-relaxed text-sale"
        >
          {error}
        </p>
      )}
      {notice && !error && (
        <p className="mt-4 font-mono text-[11px] font-medium leading-relaxed text-success">
          {notice}
        </p>
      )}

      <p className="mt-8 text-sm text-ink/70">
        Already have an account?{" "}
        <Link to="/login" className="text-ink underline underline-offset-4 hover:text-olive">
          Sign in
        </Link>
      </p>
    </div>
  );
}
