import { useDeferredValue, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Search, Star } from "lucide-react";
import { toast } from "sonner";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { ApiError } from "@/lib/api";
import { formatPrice } from "@/lib/catalog";
import { orderStatusLabel, getMyOrders, type AdminOrder, type OrderItem } from "@/lib/commerce";
import { getProductAsset } from "@/lib/media";

export const Route = createFileRoute("/orders/")({
  head: () => ({
    meta: [{ title: "My Orders — gameofperfumes" }, { name: "robots", content: "noindex" }],
  }),
  component: OrdersPageGuard,
});

function OrdersPageGuard() {
  return (
    <RequireAuth>
      <OrdersPage />
    </RequireAuth>
  );
}

function statusDate(order: AdminOrder): string {
  const event = [...order.statusHistory].reverse().find((entry) => entry.status === order.status);
  return new Date(event?.at ?? order.createdAt).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function statusDetails(order: AdminOrder): { title: string; message: string; tone: string } {
  const date = statusDate(order);
  switch (order.status) {
    case "Delivered":
      return {
        title: `Delivered on ${date}`,
        message: "Your item has been delivered.",
        tone: "bg-olive",
      };
    case "Cancelled":
      return {
        title: `Cancelled on ${date}`,
        message: "This order was cancelled.",
        tone: "bg-brass",
      };
    case "Returned":
      return {
        title: `Return requested on ${date}`,
        message: "Your return request is being reviewed.",
        tone: "bg-brass",
      };
    case "Out for delivery":
      return {
        title: "Out for delivery",
        message: "Your courier is on the way.",
        tone: "bg-olive",
      };
    case "Shipped":
      return {
        title: "Dispatched",
        message: order.carrier ? `In transit with ${order.carrier}.` : "Your order is in transit.",
        tone: "bg-olive",
      };
    default:
      return {
        title: `${orderStatusLabel(order.status)} · ${date}`,
        message: "We will update you when your order moves.",
        tone: "bg-brass",
      };
  }
}

function OrderCard({ order, item }: { order: AdminOrder; item: OrderItem }) {
  const asset = getProductAsset({
    imageKey: item.slug,
    alt: `${item.name} perfume bottle`,
    width: 160,
  });
  const status = statusDetails(order);

  return (
    <li className="border border-stone bg-canvas px-5 py-5 transition-colors hover:border-ink sm:px-6">
      <div className="grid gap-5 lg:grid-cols-[84px_minmax(0,1.45fr)_minmax(105px,0.45fr)_minmax(250px,0.8fr)] lg:items-start lg:gap-7">
        <div className="editorial-grain h-20 w-16 border border-stone bg-stone/50 lg:h-24 lg:w-20">
          <img
            src={asset.src}
            alt={asset.alt}
            width={80}
            height={96}
            className="size-full object-cover"
          />
        </div>

        <div className="-mt-[100px] min-w-0 pl-20 lg:mt-0 lg:pl-0">
          <Link
            to="/orders/$id"
            params={{ id: order.orderNumber }}
            className="block truncate font-display text-[22px] leading-tight text-ink hover:text-olive"
          >
            {item.name}
          </Link>
          <p className="mt-2 text-[13px] text-ink/55">
            Size: {item.size} · Quantity: {item.quantity}
          </p>
          <p className="mono-label mt-3 text-ink/40">Order {order.orderNumber}</p>
        </div>

        <p className="border-t border-stone pt-4 font-mono text-[13px] text-ink lg:border-0 lg:pt-1">
          {formatPrice(item.unitPriceCents * item.quantity)}
        </p>

        <div className="border-t border-stone pt-4 lg:border-0 lg:pt-0">
          <p className="flex items-center gap-2 font-sans text-[14px] font-medium text-ink">
            <span className={`size-2.5 shrink-0 rounded-full ${status.tone}`} aria-hidden="true" />
            {status.title}
          </p>
          <p className="mt-2 text-[13px] text-ink/60">{status.message}</p>
          {order.status === "Delivered" ? (
            <Link
              to="/atlas/$slug"
              params={{ slug: item.slug }}
              className="mt-4 inline-flex items-center gap-2 text-[13px] font-medium text-olive hover:text-ink"
            >
              <Star className="size-4" aria-hidden="true" />
              Rate & review product
            </Link>
          ) : (
            <Link
              to="/orders/$id"
              params={{ id: order.orderNumber }}
              className="mt-4 inline-flex text-[13px] font-medium text-olive hover:text-ink"
            >
              View order details →
            </Link>
          )}
        </div>
      </div>
    </li>
  );
}

function OrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  useEffect(() => {
    getMyOrders()
      .then(setOrders)
      .catch((err) => toast.error(err instanceof ApiError ? err.message : "Could not load orders."))
      .finally(() => setLoading(false));
  }, []);

  const cards = orders.flatMap((order) =>
    order.items.map((item, index) => ({ id: `${order.id}-${index}`, order, item })),
  );
  const filteredCards = cards.filter(({ order, item }) => {
    if (!deferredQuery) return true;
    return [item.name, item.size, order.orderNumber, order.status]
      .join(" ")
      .toLowerCase()
      .includes(deferredQuery);
  });

  return (
    <div className="min-h-screen bg-stone/25 py-7 sm:py-10">
      <div className="editorial-container max-w-[1480px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mono-label text-brass">Account</p>
            <h1 className="mt-2 font-display text-[40px] leading-none text-ink sm:text-[48px]">
              My Orders
            </h1>
          </div>
          {!loading && cards.length > 0 && (
            <p className="mono-label text-ink/50">
              {cards.length} {cards.length === 1 ? "item" : "items"} ordered
            </p>
          )}
        </div>

        <label className="mt-7 flex h-12 overflow-hidden border border-stone bg-canvas focus-within:border-olive sm:h-14">
          <span className="flex flex-1 items-center gap-3 px-4">
            <Search className="size-4 shrink-0 text-ink/45" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search your orders here"
              className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink/45"
              aria-label="Search your orders"
            />
          </span>
          <span className="hidden items-center border-l border-stone bg-olive px-6 font-mono text-[11px] uppercase tracking-[0.08em] text-canvas sm:flex">
            Search orders
          </span>
        </label>

        {loading ? (
          <p className="mono-label mt-8 text-ink/60">Loading orders…</p>
        ) : cards.length === 0 ? (
          <div className="mt-5 border border-stone bg-canvas p-8">
            <p className="font-display text-[28px] text-ink">No orders yet.</p>
            <p className="mt-2 text-[14px] text-ink/65">Your purchased flacons will appear here.</p>
            <Link to="/atlas" className="brass-underline-link mono-label mt-5 inline-block">
              Explore the Atlas →
            </Link>
          </div>
        ) : filteredCards.length === 0 ? (
          <div className="mt-5 border border-stone bg-canvas p-8">
            <p className="font-display text-[28px] text-ink">No matching orders.</p>
            <p className="mt-2 text-[14px] text-ink/65">
              Try a product name, size, or order number.
            </p>
          </div>
        ) : (
          <ul className="mt-5 grid gap-3 sm:gap-4">
            {filteredCards.map(({ id, order, item }) => (
              <OrderCard key={id} order={order} item={item} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
