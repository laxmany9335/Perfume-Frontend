import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { formatPrice } from "@/lib/catalog";
import { trackOrder, orderStatusLabel, type TrackedOrder } from "@/lib/commerce";
import { errorMessage } from "@/lib/errors";
import { pageTransitionVariants } from "@/lib/motion";
import { EditorialButton, EditorialInput } from "@/components/EditorialPrimitives";

export const Route = createFileRoute("/track")({
  validateSearch: (search: Record<string, unknown>): { order?: string; email?: string } => {
    const result: { order?: string; email?: string } = {};
    const order = search["order"];
    const email = search["email"];
    if (typeof order === "string" && order.trim()) result.order = order.trim();
    if (typeof email === "string" && email.trim()) result.email = email.trim();
    return result;
  },
  head: () => ({
    meta: [
      { title: "Track Order — OGOFF Fragrance" },
      {
        name: "description",
        content: "Track your OGOFF Fragrance order from dispatch to delivery.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TrackPage,
});

function formatDateTime(value: string): string {
  try {
    return new Date(value).toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return value;
  }
}

function formatDay(value: string): string {
  try {
    return new Date(value).toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return value;
  }
}

function TrackPage() {
  const search = Route.useSearch();
  const [orderNumber, setOrderNumber] = useState(search.order ?? "");
  const [email, setEmail] = useState(search.email ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<TrackedOrder | null>(null);
  const [autoRan, setAutoRan] = useState(false);

  const runLookup = useCallback(async (orderNo: string, mail: string) => {
    setLoading(true);
    setError("");
    try {
      const data = await trackOrder({ orderNumber: orderNo, email: mail });
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(errorMessage(err, "Could not find that order."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (autoRan) return;
    const orderNo = search.order?.trim();
    const mail = search.email?.trim();
    if (orderNo && mail) {
      setAutoRan(true);
      void runLookup(orderNo, mail);
    }
  }, [autoRan, search.order, search.email, runLookup]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!orderNumber.trim()) {
      setError("Enter your order number.");
      return;
    }
    if (!email.trim().includes("@")) {
      setError("Enter the email used at checkout.");
      return;
    }
    void runLookup(orderNumber.trim(), email.trim());
  }

  return (
    <motion.div
      variants={pageTransitionVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="editorial-section bg-canvas"
    >
      <div className="editorial-container">
        <p className="mono-label text-brass">Order Tracking</p>
        <h1 className="mt-4 font-display text-[30px] leading-tight text-ink lg:text-[36px]">
          Track Order
        </h1>
        <p className="mt-4 max-w-xl text-[17px] leading-[1.6] text-ink/70">
          Enter the order number from your confirmation email and the email you used at checkout
          to see your order status.
        </p>

        <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <form
              onSubmit={handleSubmit}
              noValidate
              className="border border-stone bg-canvas-alt p-6"
            >
              <div className="space-y-4">
                <EditorialInput
                  id="track-order"
                  label="Order Number"
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  placeholder="OGOFF-26-123456"
                  autoComplete="off"
                />
                <EditorialInput
                  id="track-email"
                  label="Email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@domain.com"
                  autoComplete="email"
                />
              </div>
              <EditorialButton type="submit" fullWidth disabled={loading} className="mt-5">
                {loading ? "Searching..." : "Track order"}
              </EditorialButton>
              {error && (
                <p role="alert" className="mono-label mt-4 text-ink">
                  {error}
                </p>
              )}
              <p className="mono-label mt-4 text-ink/65">
                Have an account?{" "}
                <Link to="/account" className="text-brass hover:text-ink">
                  View all orders
                </Link>
              </p>
            </form>
          </div>

          <div className="lg:col-span-8">
            {!result ? (
              <div className="flex h-full min-h-48 items-center justify-center border border-dashed border-stone p-8 text-center">
                <p className="mono-label text-ink/60">
                  {loading
                    ? "Loading order details..."
                    : "Enter your order number and email to see your order status."}
                </p>
              </div>
            ) : (
              <div className="space-y-8">
                <div className="border border-stone bg-canvas-alt p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="mono-label text-brass">Order</p>
                      <p className="mt-1 font-display text-[28px] text-ink">{result.orderNumber}</p>
                      <p className="mono-label mt-1 text-ink/65">
                        Placed {formatDay(result.createdAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="inline-flex items-center border border-brass px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-brass">
                        {orderStatusLabel(result.status)}
                      </span>
                      <p className="mono-label mt-2 text-ink/65">
                        Est. delivery {formatDay(result.estimatedDelivery)}
                      </p>
                    </div>
                  </div>

                  {(result.trackingNumber || result.carrier) && (
                    <dl className="mt-6 grid grid-cols-1 gap-3 border-t border-stone pt-4 sm:grid-cols-2">
                      {result.carrier && (
                        <div>
                          <dt className="mono-label text-ink/65">Carrier</dt>
                          <dd className="mono-label mt-1 text-ink">{result.carrier}</dd>
                        </div>
                      )}
                      {result.trackingNumber && (
                        <div>
                          <dt className="mono-label text-ink/65">Tracking number</dt>
                          <dd className="mono-label mt-1 text-ink">
                            {result.courierTrackingUrl ? (
                              <a
                                href={result.courierTrackingUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="underline decoration-brass/50 underline-offset-4 hover:text-brass"
                              >
                                {result.trackingNumber}
                              </a>
                            ) : (
                              result.trackingNumber
                            )}
                          </dd>
                        </div>
                      )}
                    </dl>
                  )}
                </div>

                <div className="border border-stone bg-canvas p-6">
                  <p className="mono-label text-brass">Status history</p>
                  <ol className="mt-5 space-y-0">
                    {result.statusHistory.map((event, index) => {
                      const isLast = index === result.statusHistory.length - 1;
                      return (
                        <li
                          key={`${event.status}-${event.at}-${index}`}
                          className="relative flex gap-4 pb-6 last:pb-0"
                        >
                          <div className="flex flex-col items-center">
                            <span
                              className={`mt-1 size-2.5 rounded-full ${
                                isLast ? "bg-brass" : "border border-brass/50 bg-canvas"
                              }`}
                            />
                            {!isLast && <span className="mt-1 w-px flex-1 bg-stone" />}
                          </div>
                          <div className="pb-1">
                            <p className={`mono-label ${isLast ? "text-brass" : "text-ink/65"}`}>
                              {orderStatusLabel(event.status)}
                            </p>
                            <p className="mt-1 text-[15px] leading-relaxed text-ink/75">
                              {event.note}
                            </p>
                            <p className="mono-label mt-1 text-ink/60">
                              {formatDateTime(event.at)}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>

                <div className="border border-stone bg-canvas-alt p-6">
                  <p className="mono-label text-brass">Contents</p>
                  <ul className="mt-4 divide-y divide-stone">
                    {result.items.map((item, index) => (
                      <li
                        key={`${item.slug}-${index}`}
                        className="flex items-center justify-between gap-4 py-3"
                      >
                        <div>
                          <p className="font-display text-[20px] text-ink">{item.name}</p>
                          <p className="mono-label text-ink/65">
                            {item.size} × {item.quantity}
                          </p>
                        </div>
                        <span className="mono-label text-ink">
                          {formatPrice(item.unitPriceCents * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 space-y-2 border-t border-stone pt-4">
                    <div className="flex justify-between">
                      <span className="mono-label text-ink/65">Subtotal</span>
                      <span className="mono-label text-ink">
                        {formatPrice(result.subtotalCents)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="mono-label text-ink/65">Shipping</span>
                      <span className="mono-label text-ink">
                        {result.shippingCents === 0
                          ? "Free"
                          : formatPrice(result.shippingCents)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-stone pt-3">
                      <span className="mono-label text-ink">Total</span>
                      <span className="mono-label text-brass">
                        {formatPrice(result.totalCents)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="border border-stone bg-canvas p-6">
                  <p className="mono-label text-brass">Shipping to</p>
                  <p className="mt-3 text-[15px] leading-relaxed text-ink/75">
                    {result.fullName}
                    <br />
                    {result.shippingAddress.line1}
                    {result.shippingAddress.line2 ? (
                      <>
                        <br />
                        {result.shippingAddress.line2}
                      </>
                    ) : null}
                    <br />
                    {result.shippingAddress.city}, {result.shippingAddress.region}{" "}
                    {result.shippingAddress.postalCode}
                    <br />
                    {result.shippingAddress.country}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
