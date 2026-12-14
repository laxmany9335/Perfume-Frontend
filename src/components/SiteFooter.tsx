import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ShieldCheck, Truck } from "lucide-react";
import { subscribeNewsletter } from "@/lib/orders.functions";
import { siteRoute, useSiteContent, type SiteLink } from "@/lib/content";

function FooterLink({ link }: { link: SiteLink }) {
  const className = "mono-label text-canvas/75 transition-colors hover:text-brass";

  if (link.terrain) {
    return (
      <Link to="/atlas" search={{ terrain: link.terrain }} className={className}>
        {link.label}
      </Link>
    );
  }

  return (
    <Link to={siteRoute(link.to)} className={className}>
      {link.label}
    </Link>
  );
}

export function SiteFooter() {
  const content = useSiteContent();
  const { footer, brand } = content;
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setStatus("error");
      setMessage("Enter a valid email address.");
      return;
    }
    setStatus("submitting");
    setMessage("");
    try {
      const res = await subscribeNewsletter({ email: trimmed });
      setStatus("done");
      setEmail("");
      setMessage(
        res.alreadyRegistered
          ? "This address is already on the field ledger."
          : "Recorded. Field dispatches arrive quarterly.",
      );
    } catch {
      setStatus("error");
      setMessage("Unable to record your address right now.");
    }
  }

  return (
    <footer className="bg-ink text-canvas">
      <div className="border-b border-canvas/10">
        <div className="editorial-container flex flex-wrap items-center justify-between gap-4 py-4">
          <p className="flex items-center gap-2 text-[13px] text-canvas/70">
            <Truck className="size-4 text-brass" aria-hidden="true" />
            {footer.shippingNote}
          </p>
          <p className="flex items-center gap-2 text-[13px] text-canvas/70">
            <ShieldCheck className="size-4 text-brass" aria-hidden="true" />
            {footer.secureNote}
          </p>
        </div>
      </div>

      <div className="editorial-container py-14 lg:py-20">
        <div className="grid grid-cols-1 gap-12 md:grid-cols-12">
          <div className="md:col-span-5">
            <Link
              to="/"
              className="font-display text-[38px] font-normal tracking-[-0.01em] text-canvas transition-colors hover:text-brass"
            >
              {brand.name}
            </Link>
            <p className="mt-4 max-w-sm text-[14px] leading-relaxed text-canvas/70">
              {footer.tagline}
            </p>

            <div className="mt-7">
              <p className="mono-label text-brass">{footer.dispatchEyebrow}</p>
              <p className="mt-2 max-w-sm text-[13px] text-canvas/60">{footer.dispatchBody}</p>
              <form
                onSubmit={handleSubmit}
                noValidate
                className="mt-4 flex max-w-md flex-col gap-2 sm:flex-row"
              >
                <label htmlFor="footer-newsletter" className="sr-only">
                  Email address for quarterly field dispatches
                </label>
                <input
                  id="footer-newsletter"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@domain.com"
                  className="h-11 flex-1 rounded-sm border border-canvas/20 bg-canvas/5 px-4 font-sans text-[14px] text-canvas placeholder:text-canvas/40 transition-colors focus:border-brass focus:bg-canvas/10 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={status === "submitting"}
                  className="group inline-flex h-11 items-center justify-center gap-1.5 rounded-sm bg-olive px-5 text-[10px] font-medium uppercase tracking-[0.16em] text-canvas transition-colors hover:bg-canvas hover:text-ink disabled:opacity-50"
                >
                  {status === "submitting" ? "Recording…" : footer.subscribeLabel}
                  <ArrowRight
                    className="size-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              </form>
              {message && (
                <p
                  role="status"
                  className={`mt-2 font-mono text-[11px] ${status === "error" ? "text-sale" : "text-brass"}`}
                >
                  {message}
                </p>
              )}
            </div>
          </div>

          {footer.columns.map((column, index) => (
            <div key={column.heading} className={index === 2 ? "md:col-span-3" : "md:col-span-2"}>
              <p className="mono-label text-brass">{column.heading}</p>
              <ul className="mt-4 space-y-3">
                {column.links.map((link) => (
                  <li key={`${column.heading}-${link.label}`}>
                    <FooterLink link={link} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col justify-between gap-3 border-t border-canvas/15 pt-6 sm:flex-row sm:items-center">
          <span className="mono-label text-brass">{footer.coordinates}</span>
          <span className="mono-label text-canvas/55">
            © {new Date().getFullYear()} {footer.copyrightSuffix}
          </span>
        </div>
      </div>
    </footer>
  );
}
