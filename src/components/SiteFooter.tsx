import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ShieldCheck, Truck } from "lucide-react";
import { subscribeNewsletter } from "@/lib/orders.functions";
import { siteRoute, useSiteContent, type SiteLink } from "@/lib/content";

function FooterLink({ link }: { link: SiteLink }) {
  const className =
    "text-[14px] leading-relaxed text-canvas/75 transition-colors hover:text-gold";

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
          ? "You're already subscribed with this email."
          : "Thanks for subscribing — watch your inbox.",
      );
    } catch {
      setStatus("error");
      setMessage("Couldn't subscribe right now. Please try again.");
    }
  }

  return (
    <footer className="bg-umber text-canvas">
      {/* Newsletter band */}
      <div className="border-b border-canvas/10">
        <div className="editorial-container grid gap-8 py-12 md:grid-cols-12 md:items-center lg:py-14">
          <div className="md:col-span-6">
            <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-gold">
              {footer.dispatchEyebrow}
            </p>
            <h2 className="mt-3 font-display text-[clamp(1.5rem,2.4vw,2rem)] font-medium leading-[1.2] tracking-[-0.01em] text-canvas">
              New batches, early access and notes from the atelier.
            </h2>
            <p className="mt-3 max-w-md text-[14px] leading-relaxed text-canvas/65">
              We email only when there's something worth opening — new batches, early access and
              stories from the atelier. No spam, unsubscribe anytime.
            </p>
          </div>

          <div className="md:col-span-6">
            <form
              onSubmit={handleSubmit}
              noValidate
              className="flex flex-col gap-2.5 sm:flex-row"
            >
              <label htmlFor="footer-newsletter" className="sr-only">
                Email address for newsletter
              </label>
              <input
                id="footer-newsletter"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@domain.com"
                className="h-12 flex-1 rounded-full border border-canvas/20 bg-canvas/5 px-5 text-[14px] text-canvas placeholder:text-canvas/45 transition-colors focus:border-gold focus:outline-none"
              />
              <button
                type="submit"
                disabled={status === "submitting"}
                className="group inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-canvas px-7 text-[13px] font-semibold text-umber transition-colors hover:bg-gold disabled:opacity-50"
              >
                {status === "submitting" ? "Subscribing…" : footer.subscribeLabel}
                <ArrowRight
                  className="size-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
            </form>
            {message && (
              <p
                role="status"
                className={`mt-3 text-[12.5px] ${
                  status === "error" ? "text-rose-300" : "text-gold"
                }`}
              >
                {message}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Main footer */}
      <div className="editorial-container pb-10 pt-14">
        <div className="grid grid-cols-2 gap-x-8 gap-y-10 md:grid-cols-12 md:gap-x-10">
          <div className="col-span-2 md:col-span-5">
            <Link
              to="/"
              className="inline-block font-display text-[34px] font-medium uppercase leading-none tracking-[0.05em] text-canvas transition-colors hover:text-gold"
            >
              {brand.name}
            </Link>
            <p className="mt-1.5 text-[13px] font-medium tracking-[0.01em] text-gold">
              {brand.tagline}
            </p>
            <p className="mt-5 max-w-sm text-[14px] leading-relaxed text-canvas/65">
              {footer.tagline}
            </p>

            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2.5 text-[13px] text-canvas/60">
              <span className="inline-flex items-center gap-2">
                <Truck className="size-4 shrink-0 text-gold" aria-hidden="true" />
                {footer.shippingNote}
              </span>
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="size-4 shrink-0 text-gold" aria-hidden="true" />
                {footer.secureNote}
              </span>
            </div>
          </div>

          {footer.columns.map((column) => (
            <div key={column.heading} className="md:col-span-2">
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-canvas/55">
                {column.heading}
              </p>
              <ul className="mt-4 space-y-2.5">
                {column.links.map((link) => (
                  <li key={`${column.heading}-${link.label}`}>
                    <FooterLink link={link} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col justify-between gap-3 border-t border-canvas/10 pt-6 text-[12.5px] text-canvas/55 sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {footer.copyrightSuffix}
          </p>
          <p>{footer.coordinates}</p>
        </div>
      </div>
    </footer>
  );
}
