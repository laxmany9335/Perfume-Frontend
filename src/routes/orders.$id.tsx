import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Circle,
  Copy,
  Download,
  MapPin,
  MessageCircle,
  Package,
  ReceiptText,
  RotateCcw,
  ShieldCheck,
  Star,
  Truck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { ApiError } from "@/lib/api";
import { formatPrice } from "@/lib/catalog";
import { useSiteContent } from "@/lib/content";
import {
  cancelOrder,
  downloadInvoice,
  getOrder,
  orderStatusLabel,
  requestReturn,
  type AdminOrder,
  type OrderStatus,
} from "@/lib/commerce";
import { getProductAsset } from "@/lib/media";

export const Route = createFileRoute("/orders/$id")({
  head: () => ({
    meta: [{ title: "Order — gameofperfumes" }, { name: "robots", content: "noindex" }],
  }),
  component: OrderDetailGuard,
});

function OrderDetailGuard() {
  return (
    <RequireAuth>
      <OrderDetailPage />
    </RequireAuth>
  );
}

type OrderDetail = AdminOrder & {
  canCancel?: boolean;
  cancelReason?: string;
  returnReason?: string;
};

type TimelineStatus = OrderStatus | "Cancelled" | "Returned";

const TIMELINE: readonly OrderStatus[] = [
  "Confirmed",
  "Processing",
  "Packed",
  "Shipped",
  "Out for delivery",
  "Delivered",
];

const STATUS_ICONS: Record<string, typeof Package> = {
  Confirmed: Check,
  Processing: Package,
  Packed: Package,
  Shipped: Truck,
  "Out for delivery": Truck,
  Delivered: Check,
  Cancelled: XCircle,
  Returned: RotateCcw,
};

function formatDate(iso?: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function paymentLabel(status?: string): string {
  switch (status) {
    case "paid":
      return "Paid online";
    case "paid_on_delivery":
      return "Cash on delivery";
    case "refunded":
      return "Refunded";
    case "partially_refunded":
      return "Partially refunded";
    case "failed":
      return "Payment failed";
    default:
      return "Payment pending";
  }
}

function statusHeadline(order: OrderDetail): { title: string; detail: string; tone: string } {
  const history = order.statusHistory ?? [];
  const latest =
    [...history].reverse().find((entry) => entry.status === order.status) ??
    history[history.length - 1];

  switch (order.status) {
    case "Cancelled":
      return {
        title: `Cancelled on ${formatDate(latest?.at ?? order.createdAt)}`,
        detail: order.cancelReason
          ? `Reason: ${order.cancelReason}`
          : "This order was cancelled. Any eligible refund is returned to the original payment method.",
        tone: "text-sale",
      };
    case "Returned":
      return {
        title: `Return requested on ${formatDate(latest?.at ?? order.createdAt)}`,
        detail: order.returnReason
          ? `Reason: ${order.returnReason}`
          : "Your return request is being reviewed by our atelier team.",
        tone: "text-brass",
      };
    case "Delivered":
      return {
        title: `Delivered on ${formatDate(latest?.at ?? order.createdAt)}`,
        detail: "Your flacon has been delivered. We hope the territory wears well.",
        tone: "text-olive",
      };
    case "Out for delivery":
      return {
        title: "Out for delivery today",
        detail: "Your courier is carrying this order to your address.",
        tone: "text-olive",
      };
    case "Shipped":
      return {
        title: order.carrier ? `Dispatched with ${order.carrier}` : "Dispatched",
        detail: order.trackingNumber
          ? `Tracking number ${order.trackingNumber}`
          : "Your order is in transit.",
        tone: "text-olive",
      };
    default:
      return {
        title: `Arriving by ${formatDate(order.estimatedDelivery)}`,
        detail: "We will keep this page updated as the order moves through the atelier.",
        tone: "text-brass",
      };
  }
}

function OrderDetailPage() {
  const { id } = Route.useParams();
  const content = useSiteContent();
  const brandName = content.brand.name;
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [showUpdates, setShowUpdates] = useState(false);
  const [showAccess, setShowAccess] = useState(false);
  const [action, setAction] = useState<"cancel" | "return" | null>(null);
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setOrder((await getOrder(id)) as OrderDetail);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not load order.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onDownload() {
    if (!order) return;
    setBusy("invoice");
    try {
      await downloadInvoice(order.orderNumber);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not download invoice.");
    } finally {
      setBusy("");
    }
  }

  async function onCopy() {
    if (!order) return;
    try {
      await navigator.clipboard.writeText(order.orderNumber);
      toast.success("Order ID copied.");
    } catch {
      toast.error("Could not copy the order ID.");
    }
  }

  async function onSubmitAction() {
    if (!order || !action) return;
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      toast.error("Please tell us a reason (at least 3 characters).");
      return;
    }
    setBusy(action);
    try {
      if (action === "cancel") {
        await cancelOrder(order.orderNumber, trimmed);
        toast.success("Order cancelled.");
      } else {
        await requestReturn(order.orderNumber, trimmed);
        toast.success("Return requested.");
      }
      setAction(null);
      setReason("");
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not update this order.");
    } finally {
      setBusy("");
    }
  }

  if (loading) {
    return (
      <div className="editorial-section bg-canvas">
        <div className="editorial-container">
          <p className="mono-label text-ink/60">Loading order…</p>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="editorial-section bg-canvas">
        <div className="editorial-container">
          <p className="text-ink/75">Order not found.</p>
          <Link to="/orders" className="brass-underline-link mono-label mt-4 inline-block">
            Back to orders
          </Link>
        </div>
      </div>
    );
  }

  const headline = statusHeadline(order);
  const history = order.statusHistory ?? [];
  const isCancelled = order.status === "Cancelled";
  const isReturned = order.status === "Returned";
  const isDelivered = order.status === "Delivered";
  const itemCount = order.items.reduce((total, item) => total + item.quantity, 0);
  const currentIndex = TIMELINE.indexOf(order.status);
  const firstItem = order.items[0];

  const timeline: Array<{
    status: TimelineStatus;
    at?: string | undefined;
    note?: string | undefined;
    reached: boolean;
    current: boolean;
  }> = TIMELINE.map((status, index) => {
    const event = history.find((entry) => entry.status === status);
    const reached = Boolean(event) || (!isCancelled && !isReturned && currentIndex >= index);
    return {
      status,
      at: event?.at,
      note: event?.note,
      reached,
      current: order.status === status,
    };
  });

  if (isCancelled || isReturned) {
    const event = history.find((entry) => entry.status === order.status);
    timeline.push({
      status: order.status,
      at: event?.at ?? order.createdAt,
      note: event?.note,
      reached: true,
      current: true,
    });
  }

  const address = order.shippingAddress;
  const payment = paymentLabel(order.paymentStatus);

  return (
    <div className="min-h-screen bg-stone/25 py-6 sm:py-10">
      <div className="editorial-container max-w-6xl">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2">
          <Link to="/" className="mono-label text-ink/55 hover:text-olive">
            Home
          </Link>
          <span className="text-ink/30">/</span>
          <Link to="/orders" className="mono-label text-ink/55 hover:text-olive">
            My Orders
          </Link>
          <span className="text-ink/30">/</span>
          <span className="mono-label text-ink">{order.orderNumber}</span>
        </nav>

        <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-[34px] leading-none text-ink sm:text-[44px]">
              Order details
            </h1>
            <p className="mono-label mt-3 text-ink/55">
              Placed {formatDate(order.createdAt)} · {itemCount}{" "}
              {itemCount === 1 ? "item" : "items"}
            </p>
          </div>
          <Link
            to="/orders"
            className="inline-flex h-10 items-center gap-2 rounded-md border border-stone bg-canvas px-4 font-mono text-[11px] uppercase tracking-[0.08em] text-ink transition-colors hover:border-ink"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            All orders
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(300px,0.85fr)]">
          <div className="space-y-5">
            <section className="border border-stone bg-canvas">
              <div className="flex flex-col gap-4 border-b border-stone p-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-full ${
                      isCancelled ? "bg-sale/10 text-sale" : "bg-olive/10 text-olive"
                    }`}
                  >
                    {isCancelled ? (
                      <XCircle className="size-5" aria-hidden="true" />
                    ) : (
                      <Truck className="size-5" aria-hidden="true" />
                    )}
                  </span>
                  <div>
                    <p className={`font-sans text-[16px] font-semibold ${headline.tone}`}>
                      {headline.title}
                    </p>
                    <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-ink/60">
                      {headline.detail}
                    </p>
                    {order.estimatedDelivery && !isCancelled && !isReturned && !isDelivered && (
                      <p className="mono-label mt-2 text-ink/45">
                        Estimated delivery · {formatDate(order.estimatedDelivery)}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Link
                    to="/support"
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border border-stone px-3 font-mono text-[10px] uppercase tracking-[0.08em] text-ink transition-colors hover:border-ink"
                  >
                    <MessageCircle className="size-3.5" aria-hidden="true" />
                    Chat with us
                  </Link>
                  <button
                    type="button"
                    onClick={() => setShowAccess((prev) => !prev)}
                    aria-expanded={showAccess}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border border-stone px-3 font-mono text-[10px] uppercase tracking-[0.08em] text-ink transition-colors hover:border-ink"
                  >
                    <ShieldCheck className="size-3.5" aria-hidden="true" />
                    Manage access
                  </button>
                </div>
              </div>

              {showAccess && (
                <div className="border-b border-stone bg-canvas-alt px-5 py-4">
                  <p className="mono-label text-brass">Who can access this order</p>
                  <p className="mt-2 text-[13px] leading-relaxed text-ink/70">
                    Order updates are visible only to <strong>{order.email}</strong> and the
                    delivery address on file. Contact support if you need to change the email
                    receiving these updates.
                  </p>
                </div>
              )}

              <div className="divide-y divide-stone">
                {order.items.map((item, index) => {
                  const asset = getProductAsset({
                    imageKey: item.slug,
                    alt: `${item.name} flacon`,
                    width: 200,
                  });
                  return (
                    <div key={`${item.slug}-${index}`} className="flex gap-4 p-5 sm:gap-5">
                      <Link
                        to="/atlas/$slug"
                        params={{ slug: item.slug }}
                        className="editorial-grain h-28 w-24 shrink-0 overflow-hidden rounded-md border border-stone bg-stone/40 sm:h-32 sm:w-28"
                      >
                        <img
                          src={asset.src}
                          alt={asset.alt}
                          width={asset.width}
                          height={asset.height}
                          loading="lazy"
                          className="size-full object-cover"
                        />
                      </Link>
                      <div className="min-w-0 flex-1">
                        <Link
                          to="/atlas/$slug"
                          params={{ slug: item.slug }}
                          className="font-display text-[21px] leading-snug text-ink hover:text-olive"
                        >
                          {item.name}
                        </Link>
                        <p className="mt-1 text-[13px] text-ink/55">
                          {item.size} · Qty {item.quantity}
                        </p>
                        <p className="mono-label mt-2 text-ink/45">Sold by {brandName} atelier</p>
                        <p className="mt-3 font-sans text-[16px] font-semibold text-ink">
                          {formatPrice(item.unitPriceCents * item.quantity)}
                        </p>
                        <p className="mt-1 text-[12px] text-ink/45">
                          Inclusive of all taxes · Free delivery
                        </p>
                        <div className="mt-3 flex flex-wrap gap-3">
                          {isDelivered && (
                            <Link
                              to="/atlas/$slug"
                              params={{ slug: item.slug }}
                              hash="reviews"
                              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-olive hover:text-ink"
                            >
                              <Star className="size-4" aria-hidden="true" />
                              Rate your experience
                            </Link>
                          )}
                          <Link
                            to="/support"
                            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink/65 hover:text-ink"
                          >
                            <MessageCircle className="size-4" aria-hidden="true" />
                            Chat with us
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="border border-stone bg-canvas">
              <div className="flex items-center justify-between border-b border-stone px-5 py-4">
                <div>
                  <p className="mono-label text-brass">Order journey</p>
                  <h2 className="mt-1 font-display text-[24px] text-ink">
                    {orderStatusLabel(order.status)}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowUpdates((prev) => !prev)}
                  aria-expanded={showUpdates}
                  className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-olive hover:text-ink"
                >
                  {showUpdates ? "Hide updates" : "See all updates"}
                  <ChevronDown
                    className={`size-3.5 transition-transform ${showUpdates ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              <ol className="px-5 py-5">
                {timeline.map((step, index) => {
                  const Icon = STATUS_ICONS[step.status] ?? Circle;
                  const last = index === timeline.length - 1;
                  return (
                    <li
                      key={`${step.status}-${index}`}
                      className="relative flex gap-4 pb-6 last:pb-0"
                    >
                      {!last && (
                        <span
                          aria-hidden="true"
                          className={`absolute left-[15px] top-8 h-[calc(100%-1.25rem)] w-px ${
                            step.reached ? "bg-olive/40" : "bg-stone"
                          }`}
                        />
                      )}
                      <span
                        className={`relative z-10 inline-flex size-8 shrink-0 items-center justify-center rounded-full border ${
                          step.current
                            ? "border-olive bg-olive text-canvas"
                            : step.reached
                              ? "border-olive/40 bg-olive/10 text-olive"
                              : "border-stone bg-canvas text-ink/30"
                        }`}
                      >
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 pt-0.5">
                        <p
                          className={`font-sans text-[14px] font-medium ${
                            step.reached ? "text-ink" : "text-ink/40"
                          }`}
                        >
                          {orderStatusLabel(step.status)}
                          {step.current && (
                            <span className="mono-label ml-2 text-[9px] text-olive">Current</span>
                          )}
                        </p>
                        {step.at && (
                          <p className="mono-label mt-1 text-[10px] text-ink/45">
                            {formatDateTime(step.at)}
                          </p>
                        )}
                        {step.note && (
                          <p className="mt-1 text-[12px] leading-relaxed text-ink/55">
                            {step.note}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>

              {showUpdates && (
                <div className="border-t border-stone bg-canvas-alt px-5 py-4">
                  <p className="mono-label text-brass">All updates</p>
                  <ul className="mt-3 space-y-3">
                    {[...history].reverse().map((entry, index) => (
                      <li key={`${entry.status}-${entry.at}-${index}`} className="text-[13px]">
                        <p className="font-medium text-ink">{orderStatusLabel(entry.status)}</p>
                        <p className="text-ink/55">{entry.note}</p>
                        <p className="mono-label mt-1 text-[10px] text-ink/40">
                          {formatDateTime(entry.at)}
                        </p>
                      </li>
                    ))}
                    {history.length === 0 && (
                      <li className="text-[13px] text-ink/55">No status updates yet.</li>
                    )}
                  </ul>
                </div>
              )}
            </section>

            {isCancelled && (
              <section className="border border-sale/30 bg-sale/5 p-5">
                <p className="flex items-center gap-2 font-sans text-[14px] font-semibold text-sale">
                  <XCircle className="size-4" aria-hidden="true" />
                  This order was cancelled
                </p>
                <p className="mt-2 text-[13px] leading-relaxed text-ink/70">
                  {order.cancelReason ? `Cancellation reason: ${order.cancelReason}. ` : ""}
                  If you were charged online, any eligible amount is refunded to the original
                  payment method. Reach out to support if the refund has not appeared.
                </p>
                <Link to="/support" className="brass-underline-link mono-label mt-3 inline-block">
                  Contact support
                </Link>
              </section>
            )}

            {(order.canCancel || isDelivered) && (
              <section className="border border-stone bg-canvas p-5">
                {action === null ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-sans text-[14px] font-medium text-ink">
                        Need to change this order?
                      </p>
                      <p className="mt-1 text-[13px] text-ink/60">
                        {order.canCancel
                          ? "You can cancel while the order is still being prepared."
                          : "Request a return and our team will review it."}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAction(order.canCancel ? "cancel" : "return")}
                      className="inline-flex h-10 items-center rounded-md border border-ink/30 px-4 font-mono text-[11px] uppercase tracking-[0.08em] text-ink transition-colors hover:border-ink"
                    >
                      {order.canCancel ? "Cancel order" : "Request return"}
                    </button>
                  </div>
                ) : (
                  <div>
                    <label htmlFor="order-action-reason" className="mono-label text-ink/65">
                      {action === "cancel" ? "Reason for cancellation" : "Reason for return"}
                    </label>
                    <textarea
                      id="order-action-reason"
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      rows={3}
                      className="mt-2 w-full rounded-md border border-stone bg-canvas px-3 py-2 text-[14px] text-ink outline-none focus:border-olive"
                      placeholder="Tell us what happened…"
                    />
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={onSubmitAction}
                        disabled={busy === action}
                        className="inline-flex h-10 items-center rounded-md bg-olive px-4 font-mono text-[11px] uppercase tracking-[0.08em] text-canvas transition-colors hover:bg-ink disabled:opacity-50"
                      >
                        {busy === action ? "Submitting…" : "Submit request"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAction(null);
                          setReason("");
                        }}
                        className="inline-flex h-10 items-center rounded-md border border-stone px-4 font-mono text-[11px] uppercase tracking-[0.08em] text-ink/70 transition-colors hover:border-ink hover:text-ink"
                      >
                        Never mind
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>

          <aside className="space-y-5">
            <section className="border border-stone bg-canvas">
              <div className="flex items-center gap-2 border-b border-stone px-5 py-4">
                <MapPin className="size-4 text-brass" aria-hidden="true" />
                <h2 className="mono-label text-brass">Delivery details</h2>
              </div>
              <div className="px-5 py-4">
                <p className="text-[14px] font-semibold text-ink">{order.fullName}</p>
                <p className="mt-2 text-[13px] leading-relaxed text-ink/70">
                  {address.line1}
                  {address.line2 ? `, ${address.line2}` : ""}
                  <br />
                  {address.city}, {address.region} {address.postalCode}
                  <br />
                  {address.country}
                </p>
                <p className="mt-3 text-[13px] text-ink/60">{order.email}</p>
                {order.carrier && (
                  <p className="mono-label mt-3 text-ink/45">
                    Courier · {order.carrier}
                    {order.trackingNumber ? ` · ${order.trackingNumber}` : ""}
                  </p>
                )}
              </div>
            </section>

            <section className="border border-stone bg-canvas">
              <div className="flex items-center gap-2 border-b border-stone px-5 py-4">
                <ReceiptText className="size-4 text-brass" aria-hidden="true" />
                <h2 className="mono-label text-brass">Price details</h2>
              </div>
              <dl className="space-y-3 px-5 py-4 text-[13px]">
                <div className="flex items-center justify-between">
                  <dt className="text-ink/60">Subtotal</dt>
                  <dd className="text-ink">{formatPrice(order.subtotalCents)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-ink/60">Delivery</dt>
                  <dd className="text-ink">
                    {order.shippingCents === 0 ? "Complimentary" : formatPrice(order.shippingCents)}
                  </dd>
                </div>
                <div className="flex items-center justify-between border-t border-stone pt-3">
                  <dt className="font-sans text-[14px] font-semibold text-ink">Total paid</dt>
                  <dd className="font-sans text-[16px] font-semibold text-ink">
                    {formatPrice(order.totalCents)}
                  </dd>
                </div>
                <p className="text-[11px] text-ink/45">Inclusive of all taxes.</p>
              </dl>
              <div className="border-t border-stone px-5 py-3">
                <p className="mono-label text-ink/50">Payment · {payment}</p>
              </div>
            </section>

            <section className="border border-stone bg-canvas">
              <div className="border-b border-stone px-5 py-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="mono-label text-brass">Order ID</h2>
                  <button
                    type="button"
                    onClick={onCopy}
                    className="inline-flex items-center gap-1 text-[12px] text-ink/55 hover:text-olive"
                    aria-label="Copy order ID"
                  >
                    <Copy className="size-3.5" aria-hidden="true" />
                    Copy
                  </button>
                </div>
                <p className="mt-1 font-mono text-[13px] text-ink">{order.orderNumber}</p>
              </div>
              <div className="flex flex-col gap-2 px-5 py-4">
                <button
                  type="button"
                  onClick={onDownload}
                  disabled={busy === "invoice"}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-ink px-4 font-mono text-[11px] uppercase tracking-[0.08em] text-ink transition-colors hover:bg-ink hover:text-canvas disabled:opacity-50"
                >
                  <Download className="size-4" aria-hidden="true" />
                  {busy === "invoice" ? "Preparing…" : "Download invoice"}
                </button>
                {firstItem && (isDelivered || isCancelled) && (
                  <Link
                    to="/atlas/$slug"
                    params={{ slug: firstItem.slug }}
                    className="inline-flex h-10 items-center justify-center rounded-md border border-stone px-4 font-mono text-[11px] uppercase tracking-[0.08em] text-ink/70 transition-colors hover:border-ink hover:text-ink"
                  >
                    Buy it again
                  </Link>
                )}
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
