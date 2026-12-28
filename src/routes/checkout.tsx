import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Check, CreditCard, Lock, MapPin, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { trackCheckoutStart, trackPurchase } from "@/lib/analytics";
import { formatPrice } from "@/lib/catalog";
import { useSiteContent } from "@/lib/content";
import { createPaymentOrder, verifyPayment } from "@/lib/commerce";
import { submitOrder } from "@/lib/orders.functions";
import { ApiError } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { computeSubtotalCents, useCartStore } from "@/store/cart";
import { pageTransitionVariants } from "@/lib/motion";
import { EditorialButton, EditorialInput } from "@/components/EditorialPrimitives";
import { getProductAsset } from "@/lib/media";
import { AddressBook } from "@/components/AddressBook";
import type { SavedAddress } from "@/lib/commerce";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout — OGOFF Fragrance" },
      {
        name: "description",
        content: "Complete your order for small-batch OGOFF Fragrance extraits.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CheckoutPage,
});

interface FormState {
  email: string;
}

const INITIAL_FORM: FormState = {
  email: "",
};

type PaymentMethod = "online" | "cod";

interface RazorpayPaymentResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, handler: (payload: { error?: { description?: string } }) => void) => void;
}

interface RazorpayConstructor {
  new (options: Record<string, unknown>): RazorpayInstance;
}

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

function loadRazorpay(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(false);
      return;
    }
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function isPaymentUnavailable(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.status === 503 || error.code === "payment_not_configured")
  );
}

function CheckoutPage() {
  const items = useCartStore((s) => s.items);
  const clearCart = useCartStore((s) => s.clearCart);
  const { user, refreshUser } = useAuth();
  const { commerce } = useSiteContent();
  const freeShippingThresholdCents = commerce.freeShippingThresholdCents;

  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [selectedAddress, setSelectedAddress] = useState<SavedAddress | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("online");

  useEffect(() => {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      email: prev.email || user.email,
    }));
    setSelectedAddress((current) => {
      const addresses = user.addresses ?? [];
      return (
        addresses.find((address) => address.id === current?.id) ??
        addresses.find((address) => address.isDefault) ??
        addresses[0] ??
        null
      );
    });
  }, [user]);

  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [submitting, setSubmitting] = useState<PaymentMethod | null>(null);
  const [submitError, setSubmitError] = useState("");

  const subtotalCents = computeSubtotalCents(items);
  const shippingCents =
    subtotalCents === 0 || subtotalCents >= freeShippingThresholdCents
      ? 0
      : commerce.standardShippingCents;
  const totalCents = subtotalCents + shippingCents;
  const itemCount = items.reduce((count, item) => count + item.quantity, 0);
  const remainingForFreeShipping = Math.max(0, freeShippingThresholdCents - subtotalCents);
  const freeShippingProgress =
    subtotalCents === 0
      ? 0
      : Math.min(100, (subtotalCents / Math.max(1, freeShippingThresholdCents)) * 100);

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  function validate(): boolean {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (!form.email.trim() || !form.email.includes("@"))
      next.email = "Enter a valid email address.";
    setErrors(next);
    if (!user) {
      setSubmitError("Sign in to add or select a delivery address before payment.");
      return false;
    }
    if (!selectedAddress) {
      setSubmitError("Add and select a delivery address before payment.");
      return false;
    }
    return Object.keys(next).length === 0;
  }

  function shippingInput() {
    if (!selectedAddress) throw new Error("Select a delivery address before payment.");
    return {
      email: form.email.trim(),
      fullName: selectedAddress.fullName,
      line1: selectedAddress.line1,
      line2: selectedAddress.line2,
      city: selectedAddress.city,
      region: selectedAddress.region,
      postalCode: selectedAddress.postalCode,
      country: selectedAddress.country,
      ...(selectedAddress.latitude !== undefined ? { latitude: selectedAddress.latitude } : {}),
      ...(selectedAddress.longitude !== undefined ? { longitude: selectedAddress.longitude } : {}),
      savedAddressId: selectedAddress.id,
    };
  }

  function cartInput() {
    return items.map((item) => ({
      slug: item.slug,
      size: item.size,
      quantity: item.quantity,
    }));
  }

  function finishOrder(orderNumber: string, email: string, message: string) {
    trackPurchase({ orderNumber, totalCents, itemCount: items.length });
    clearCart();
    toast.success(message);
    const params = new URLSearchParams({ order: orderNumber, email });
    window.location.assign(`/track?${params.toString()}`);
  }

  async function placeCashOnDelivery(email: string) {
    const confirmation = await submitOrder({ ...shippingInput(), items: cartInput() });
    finishOrder(confirmation.orderNumber, confirmation.email, "Order placed. Pay on delivery.");
  }

  async function handleOnlinePayment(email: string) {
    // 1) Create PENDING order + Razorpay order on the backend.
    const order = await createPaymentOrder({ ...shippingInput(), items: cartInput() });

    const ready = await loadRazorpay();
    if (!ready) throw new Error("Could not load the payment window. Please try again.");

    // 2) Open Razorpay with backend-provided key/order only.
    await new Promise<void>((resolve, reject) => {
      const Razorpay = window.Razorpay;
      if (!Razorpay) {
        reject(new Error("Payment window is unavailable."));
        return;
      }
      const checkout = new Razorpay({
        key: order.key_id,
        amount: order.amount,
        currency: order.currency,
        name: "OGOFF Fragrance",
        description: `Order ${order.orderNumber}`,
        order_id: order.razorpay_order_id,
        prefill: { name: selectedAddress?.fullName ?? user?.fullName ?? "", email },
        notes: { orderNumber: order.orderNumber, internalOrderId: order.internal_order_id },
        theme: { color: "#2E221D" },
        config: {
          display: {
            preferences: {
              show_default_blocks: true,
            },
          },
        },
        handler: (response: RazorpayPaymentResponse) => {
          // 3) Verify on backend; backend marks the order paid.
          verifyPayment({
            internal_order_id: order.internal_order_id,
            orderNumber: order.orderNumber,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          })
            .then((verified) => {
              finishOrder(
                verified.orderNumber,
                email,
                "Payment verified. Your order is confirmed.",
              );
              resolve();
            })
            .catch((error: unknown) =>
              reject(
                error instanceof ApiError
                  ? error
                  : new Error("Payment verification failed. Please contact support."),
              ),
            );
        },
        modal: {
          ondismiss: () => {
            toast.error("Payment cancelled. Your order is saved as pending — you can retry.");
            reject(new Error("Payment cancelled. Your pending order can be retried."));
          },
        },
      });
      checkout.on("payment.failed", (payload) => {
        const message = payload.error?.description ?? "Payment failed. Please try again.";
        toast.error(message);
        reject(new Error(message));
      });
      checkout.open();
    });
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitError("");
    if (!validate()) return;
    if (items.length === 0) {
      setSubmitError("Your bag is empty.");
      return;
    }

    const email = form.email.trim();
    setSubmitting(paymentMethod);
    trackCheckoutStart({ itemCount: items.length, totalCents });

    try {
      if (paymentMethod === "cod") {
        await placeCashOnDelivery(email);
        return;
      }

      try {
        await handleOnlinePayment(email);
      } catch (error) {
        if (isPaymentUnavailable(error)) {
          toast.info(
            "Online payments are unavailable right now — placing a cash-on-delivery order.",
          );
          await placeCashOnDelivery(email);
          return;
        }
        throw error;
      }
    } catch (err) {
      const message = errorMessage(err, "Could not place order.");
      setSubmitError(message);
      if (!(err instanceof Error && err.message.startsWith("Payment cancelled"))) {
        toast.error(message);
      }
    } finally {
      setSubmitting(null);
    }
  }

  const busy = submitting !== null;

  return (
    <motion.div
      variants={pageTransitionVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="editorial-section bg-canvas"
    >
      <div className="editorial-container">
        <div className="flex flex-col justify-between gap-8 border-b border-stone pb-8 lg:flex-row lg:items-end">
          <div>
            <p className="mono-label text-brass">Secure checkout</p>
            <h1 className="mt-4 font-display text-[30px] leading-tight text-ink lg:text-[36px]">
              Checkout
            </h1>
            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-ink/65">
              Choose your delivery address, pick a payment method and place your order.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { icon: Truck, label: "Free shipping over ₹180" },
              { icon: ShieldCheck, label: "Secure payments" },
              { icon: RotateCcw, label: "30-day returns" },
            ].map(({ icon: Icon, label }) => (
              <span
                key={label}
                className="inline-flex items-center gap-2 border border-stone bg-canvas-alt px-3.5 py-2"
              >
                <Icon className="size-4 text-brass" aria-hidden="true" />
                <span className="mono-label text-ink">{label}</span>
              </span>
            ))}
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-12 lg:mt-12 lg:grid-cols-12">
          <form onSubmit={handleSubmit} noValidate className="space-y-6 lg:col-span-7">
            <section className="border border-stone bg-canvas-alt p-6 sm:p-8">
              <div className="mb-6 flex items-start justify-between gap-4">
                <div>
                  <p className="mono-label text-brass">01 · Contact</p>
                  <h2 className="mt-2 text-[19px] font-semibold leading-tight tracking-[-0.01em] text-ink">
                    Email for order updates
                  </h2>
                </div>
                <ShieldCheck className="size-5 text-brass" aria-hidden="true" />
              </div>
              <div className="max-w-md">
                <EditorialInput
                  id="checkout-email"
                  label="Email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setField("email", e.target.value)}
                  error={errors.email}
                  autoComplete="email"
                />
              </div>
            </section>

            <section className="border border-stone bg-canvas-alt p-6 sm:p-8">
              <div className="mb-6 flex items-start justify-between gap-4">
                <div>
                  <p className="mono-label text-brass">02 · Delivery address</p>
                  <h2 className="mt-2 text-[19px] font-semibold leading-tight tracking-[-0.01em] text-ink">
                    Where should we deliver?
                  </h2>
                </div>
                <MapPin className="size-5 text-brass" aria-hidden="true" />
              </div>
              {user ? (
                <>
                  <p className="mb-6 max-w-xl text-[14px] leading-relaxed text-ink/65">
                    Select a saved delivery address, or add one with Google Maps before continuing
                    to payment.
                  </p>
                  <AddressBook
                    addresses={user.addresses ?? []}
                    defaultName={user.fullName}
                    {...(selectedAddress?.id ? { selectedAddressId: selectedAddress.id } : {})}
                    onSelect={setSelectedAddress}
                    onChanged={async () => {
                      await refreshUser();
                    }}
                  />
                </>
              ) : (
                <div className="border border-dashed border-stone bg-canvas p-6 sm:p-7">
                  <p className="text-[18px] font-semibold tracking-[-0.01em] text-ink">
                    Checkout needs an account.
                  </p>
                  <p className="mt-2 text-[14px] leading-relaxed text-ink/65">
                    Sign in or create an account to save your delivery address and track your
                    orders. It only takes a minute.
                  </p>
                  <Link to="/account" className="brass-underline-link mono-label mt-5 inline-flex">
                    Sign in or create an account →
                  </Link>
                </div>
              )}
            </section>

            <section className="border border-stone bg-canvas-alt p-6 sm:p-8">
              <div className="mb-6 flex items-start justify-between gap-4">
                <div>
                  <p className="mono-label text-brass">03 · Payment</p>
                  <h2 className="mt-2 text-[19px] font-semibold leading-tight tracking-[-0.01em] text-ink">
                    How to pay
                  </h2>
                </div>
                <Lock className="size-5 text-brass" aria-hidden="true" />
              </div>
              <div className="grid gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("online")}
                  aria-pressed={paymentMethod === "online"}
                  className={`flex items-start gap-4 border p-5 text-left transition-colors duration-200 ${
                    paymentMethod === "online"
                      ? "border-olive bg-canvas shadow-[inset_4px_0_0_var(--olive)]"
                      : "border-stone bg-canvas/50 hover:border-ink"
                  }`}
                >
                  <span
                    className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border ${
                      paymentMethod === "online"
                        ? "border-olive bg-olive text-canvas"
                        : "border-stone"
                    }`}
                  >
                    {paymentMethod === "online" && <Check className="size-3" aria-hidden="true" />}
                  </span>
                  <CreditCard className="mt-0.5 size-5 shrink-0 text-brass" aria-hidden="true" />
                  <span className="flex-1">
                    <span className="flex flex-wrap items-center gap-2 text-[16px] font-semibold text-ink">
                      Pay securely online
                      <span className="border border-brass/60 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.04em] text-brass">
                        Recommended
                      </span>
                    </span>
                    <span className="mt-0.5 block text-[14px] text-ink/60">
                      UPI, cards, netbanking, and wallets via Razorpay.
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod("cod")}
                  aria-pressed={paymentMethod === "cod"}
                  className={`flex items-start gap-4 border p-5 text-left transition-colors duration-200 ${
                    paymentMethod === "cod"
                      ? "border-olive bg-canvas shadow-[inset_4px_0_0_var(--olive)]"
                      : "border-stone bg-canvas/50 hover:border-ink"
                  }`}
                >
                  <span
                    className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border ${
                      paymentMethod === "cod" ? "border-olive bg-olive text-canvas" : "border-stone"
                    }`}
                  >
                    {paymentMethod === "cod" && <Check className="size-3" aria-hidden="true" />}
                  </span>
                  <Truck className="mt-0.5 size-5 shrink-0 text-brass" aria-hidden="true" />
                  <span className="flex-1">
                    <span className="block font-display text-[20px] text-ink">
                      Cash on delivery
                    </span>
                    <span className="mt-0.5 block text-[14px] text-ink/60">
                      Pay the courier when your order arrives.
                    </span>
                  </span>
                </button>
              </div>
            </section>

            {submitError && (
              <p
                role="alert"
                className="rounded-xl border border-sale/35 bg-sale/5 px-4 py-3 font-mono text-[12px] font-medium text-sale"
              >
                {submitError}
              </p>
            )}

            <div className="border border-olive bg-olive p-2">
              <EditorialButton
                type="submit"
                fullWidth
                disabled={busy || items.length === 0 || !user || !selectedAddress}
                className="bg-canvas text-ink hover:bg-brass hover:text-ink"
              >
                {submitting === "online"
                  ? "Opening secure payment..."
                  : submitting === "cod"
                    ? "Placing Order..."
                    : paymentMethod === "cod"
                      ? `Place Order · ${formatPrice(totalCents)}`
                      : `Proceed to Payment · ${formatPrice(totalCents)}`}
              </EditorialButton>
              <p className="mono-label flex items-center justify-center gap-2 px-3 py-2 text-center text-canvas/70">
                <Lock className="size-3" aria-hidden="true" />
                Payments are processed securely. We never store card details.
              </p>
            </div>
          </form>

          <aside className="lg:col-span-5">
            <div className="sticky top-24 space-y-3">
              <section className="border border-stone bg-canvas-alt">
                <div className="flex items-center justify-between border-b border-stone px-5 py-4 sm:px-6">
                  <div>
                    <p className="mono-label text-ink/55">Order details</p>
                    <p className="mt-1 font-display text-[22px] leading-none text-ink">
                      {itemCount} {itemCount === 1 ? "item" : "items"} in your bag
                    </p>
                  </div>
                  <Link to="/atlas" className="mono-label text-brass hover:text-ink">
                    Continue shopping
                  </Link>
                </div>

                {items.length === 0 ? (
                  <div className="p-6">
                    <p className="text-[15px] text-ink/70">Your bag is empty.</p>
                    <Link to="/atlas" className="brass-underline-link mono-label mt-4 inline-flex">
                      Browse fragrances →
                    </Link>
                  </div>
                ) : (
                  <ul className="divide-y divide-stone px-5 sm:px-6">
                    {items.map((item) => {
                      const asset = getProductAsset({
                        imageUrl: item.imageUrl,
                        imageKey: item.imageKey,
                        alt: `${item.name} bottle`,
                      });
                      return (
                        <li key={item.key} className="flex gap-4 py-5">
                          <div className="editorial-grain h-20 w-16 shrink-0 border border-stone bg-stone/50">
                            <img
                              src={asset.src}
                              alt={asset.alt}
                              width={64}
                              height={80}
                              className="size-full object-cover"
                            />
                          </div>
                          <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                            <div className="flex justify-between gap-3">
                              <div className="min-w-0">
                                <p className="font-display text-[21px] leading-tight text-ink">
                                  {item.name}
                                </p>
                                <p className="mono-label mt-1 text-ink/55">{item.sizeLabel}</p>
                              </div>
                              <span className="shrink-0 font-mono text-[12px] text-ink">
                                {formatPrice(item.unitPriceCents * item.quantity)}
                              </span>
                            </div>
                            <span className="w-fit border border-stone bg-canvas px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink/65">
                              Qty {item.quantity}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section className="border border-stone bg-canvas-alt px-5 py-4 sm:px-6">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-brass" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="mono-label text-ink/55">Deliver to</p>
                    {selectedAddress ? (
                      <>
                        <p className="mt-1 font-display text-[19px] leading-none text-ink">
                          {selectedAddress.fullName} · {selectedAddress.postalCode}
                        </p>
                        <p className="mt-1.5 text-[13px] leading-relaxed text-ink/65">
                          {selectedAddress.line1}, {selectedAddress.city}, {selectedAddress.region}
                        </p>
                      </>
                    ) : (
                      <p className="mt-1 text-[13px] leading-relaxed text-ink/65">
                        Select a delivery address to see it here.
                      </p>
                    )}
                  </div>
                </div>
              </section>

              <section className="border border-stone bg-canvas-alt">
                <p className="border-b border-stone px-5 py-4 font-mono text-[11px] uppercase tracking-[0.08em] text-ink/55 sm:px-6">
                  Order summary
                </p>
                <div className="space-y-3 px-5 py-5 sm:px-6">
                  <div className="flex items-center justify-between gap-4 text-[14px]">
                    <span className="text-ink/65">
                      Subtotal ({itemCount} {itemCount === 1 ? "item" : "items"})
                    </span>
                    <span className="font-mono text-[12px] text-ink">
                      {formatPrice(subtotalCents)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 text-[14px]">
                    <span className="text-ink/65">Shipping</span>
                    <span
                      className={`font-mono text-[12px] ${shippingCents === 0 ? "text-olive" : "text-ink"}`}
                    >
                      {shippingCents === 0 ? "FREE" : formatPrice(shippingCents)}
                    </span>
                  </div>
                  {remainingForFreeShipping > 0 && (
                    <div className="border-y border-stone py-3">
                      <p className="text-[12px] leading-relaxed text-ink/65">
                        Add {formatPrice(remainingForFreeShipping)} more for free shipping.
                      </p>
                      <div className="mt-2 h-1 w-full bg-stone">
                        <div
                          className="h-full bg-brass transition-[width] duration-500"
                          style={{ width: `${freeShippingProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                  <div className="flex items-center justify-between border-t border-ink pt-4">
                    <span className="font-display text-[24px] leading-none text-ink">
                      Total amount
                    </span>
                    <span className="font-display text-[26px] leading-none text-brass">
                      {formatPrice(totalCents)}
                    </span>
                  </div>
                </div>
              </section>

              <p className="border border-dashed border-stone bg-canvas px-5 py-4 text-[12px] leading-relaxed text-ink/65">
                Free shipping on orders over {formatPrice(freeShippingThresholdCents)}. Unopened
                bottles can be returned within 30 days of delivery.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </motion.div>
  );
}
