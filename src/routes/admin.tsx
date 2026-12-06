import { useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import type { TerrainType, Territory } from "@/lib/catalog";
import { formatPrice } from "@/lib/catalog";
import {
  ORDER_STATUSES,
  adminCreateProduct,
  adminDeleteProduct,
  adminDeleteReview,
  adminGetOrders,
  adminGetProducts,
  adminGetReviews,
  adminGetSummary,
  adminUpdateOrder,
  adminUpdateProduct,
  adminUploadProductImage,
  orderStatusLabel,
  type AdminOrder,
  type OrderStatus,
  type ProductDraft,
} from "@/lib/commerce";
import { getProductAsset } from "@/lib/media";
import { pageTransitionVariants } from "@/lib/motion";
import { EditorialButton, EditorialInput } from "@/components/EditorialPrimitives";
import { RequireAdmin } from "@/components/auth/RequireAuth";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin Studio — gameofperfumes" },
      { name: "description", content: "Manage products, orders, and reviews." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPageGuard,
});

function AdminPageGuard() {
  return (
    <RequireAdmin>
      <AdminPage />
    </RequireAdmin>
  );
}

const IMAGE_KEYS = [
  "malabar-salt",
  "deccan-cedar",
  "basalt-rain",
  "coorg-neroli",
  "kutch-silt",
  "perfumer-craft",
] as const;

const TERRAINS: TerrainType[] = ["Coastal", "Woodland", "Mineral", "Floral"];

type Tab = "products" | "orders" | "reviews";

interface ProductFormState {
  name: string;
  slug: string;
  terrain_type: TerrainType;
  one_liner: string;
  story: string;
  perfumer_note: string;
  coordinates: string;
  elevation_range: string;
  concentration: string;
  batch_number: string;
  maceration_weeks: string;
  harvest_season: string;
  topo_seed: string;
  image_key: string;
  image_url: string;
  image_public_id: string;
  price50: string;
  price100: string;
  priceSample: string;
  topNotes: string;
  heartNotes: string;
  baseNotes: string;
  sort_order: string;
  is_active: boolean;
}

function centsToInput(cents: number): string {
  return cents === 0 ? "0" : String(cents / 100);
}

function emptyForm(): ProductFormState {
  return {
    name: "",
    slug: "",
    terrain_type: "Coastal",
    one_liner: "",
    story: "",
    perfumer_note: "",
    coordinates: "",
    elevation_range: "",
    concentration: "32% Extrait",
    batch_number: "",
    maceration_weeks: "14",
    harvest_season: "",
    topo_seed: "1",
    image_key: "malabar-salt",
    image_url: "",
    image_public_id: "",
    price50: "195",
    price100: "290",
    priceSample: "38",
    topNotes: "",
    heartNotes: "",
    baseNotes: "",
    sort_order: "100",
    is_active: true,
  };
}

function formFromProduct(product: Territory): ProductFormState {
  return {
    name: product.name,
    slug: product.slug,
    terrain_type: product.terrain_type,
    one_liner: product.one_liner,
    story: product.story,
    perfumer_note: product.perfumer_note,
    coordinates: product.coordinates,
    elevation_range: product.elevation_range,
    concentration: product.concentration,
    batch_number: product.batch_number,
    maceration_weeks: String(product.maceration_weeks),
    harvest_season: product.harvest_season,
    topo_seed: String(product.topo_seed),
    image_key: product.image_key,
    image_url: product.image_url ?? "",
    image_public_id: product.image_public_id ?? "",
    price50: centsToInput(product.price_50ml_cents),
    price100: centsToInput(product.price_100ml_cents),
    priceSample: centsToInput(product.price_sample_cents),
    topNotes: product.top_notes.map((note) => note.name).join(", "),
    heartNotes: product.heart_notes.map((note) => note.name).join(", "),
    baseNotes: product.base_notes.map((note) => note.name).join(", "),
    sort_order: String(product.sort_order),
    is_active: product.is_active !== false,
  };
}

function intOr(value: string, fallback: number): number {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function rupeesToCents(value: string): number {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed * 100)) : 0;
}

function parseNotes(value: string): { name: string; percentage: number; origin: string }[] {
  const names = value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (names.length === 0) return [];
  const percentage = Math.round((100 / names.length) * 10) / 10;
  return names.map((name) => ({ name, percentage, origin: "Atelier" }));
}

function toDraft(form: ProductFormState): ProductDraft {
  const draft: ProductDraft = {
    name: form.name.trim(),
    terrain_type: form.terrain_type,
    one_liner: form.one_liner.trim(),
    story: form.story.trim(),
    perfumer_note: form.perfumer_note.trim(),
    coordinates: form.coordinates.trim(),
    elevation_range: form.elevation_range.trim(),
    concentration: form.concentration.trim() || "32% Extrait",
    batch_number: form.batch_number.trim(),
    maceration_weeks: intOr(form.maceration_weeks, 14),
    harvest_season: form.harvest_season.trim(),
    topo_seed: intOr(form.topo_seed, 1),
    image_key: form.image_key,
    image_url: form.image_url.trim(),
    image_public_id: form.image_public_id.trim(),
    price_50ml_cents: rupeesToCents(form.price50),
    price_100ml_cents: rupeesToCents(form.price100),
    price_sample_cents: rupeesToCents(form.priceSample),
    top_notes: parseNotes(form.topNotes),
    heart_notes: parseNotes(form.heartNotes),
    base_notes: parseNotes(form.baseNotes),
    sort_order: intOr(form.sort_order, 100),
    is_active: form.is_active,
  };
  if (form.slug.trim()) draft.slug = form.slug.trim();
  return draft;
}

function SelectField({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="mono-label block text-ink/70">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 w-full rounded-[2px] border border-transparent bg-stone px-3 font-sans text-[15px] text-ink transition-colors focus:border-olive focus:outline-none"
      >
        {children}
      </select>
    </div>
  );
}

function TextAreaField({
  id,
  label,
  value,
  onChange,
  rows = 3,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="mono-label block text-ink/70">
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        rows={rows}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-[2px] border border-transparent bg-stone px-4 py-3 font-sans text-[15px] text-ink transition-colors focus:border-olive focus:outline-none"
      />
    </div>
  );
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Could not read the image file."));
    reader.readAsDataURL(file);
  });
}

function ProductForm({
  product,
  onClose,
  onSaved,
}: {
  product: Territory | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<ProductFormState>(() =>
    product ? formFromProduct(product) : emptyForm(),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  function set<K extends keyof ProductFormState>(key: K, value: ProductFormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  const preview = getProductAsset({
    imageUrl: form.image_url || undefined,
    imageKey: form.image_key,
    alt: `${form.name || "Product"} photograph`,
    width: 640,
  });

  async function handleImageFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploadError("");
    if (!file.type.startsWith("image/")) {
      setUploadError("Choose a PNG, JPG, WEBP, or AVIF image.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setUploadError("Images must be 8 MB or smaller.");
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      const uploaded = await adminUploadProductImage(dataUrl);
      set("image_url", uploaded.url);
      set("image_public_id", uploaded.publicId);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Could not upload the image.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (form.name.trim().length < 2) {
      setError("Enter a product name.");
      return;
    }
    if (form.one_liner.trim().length < 2) {
      setError("Add a one-line summary.");
      return;
    }
    setSaving(true);
    try {
      const draft = toDraft(form);
      if (product) {
        await adminUpdateProduct(product.slug, draft);
      } else {
        await adminCreateProduct(draft);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the product.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="border border-brass bg-canvas p-6">
      <div className="flex items-center justify-between gap-4 border-b border-stone pb-4">
        <p className="mono-label text-brass">{product ? `Edit ${product.name}` : "New Product"}</p>
        <button
          type="button"
          onClick={onClose}
          className="mono-label text-ink/60 transition-colors hover:text-ink"
        >
          Close
        </button>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <EditorialInput
          id="p-name"
          label="Name"
          value={form.name}
          onChange={(e) => set("name", e.target.value)}
        />
        <EditorialInput
          id="p-slug"
          label={product ? "Slug" : "Slug (optional)"}
          value={form.slug}
          onChange={(e) => set("slug", e.target.value)}
          placeholder="auto-from-name"
        />
        <SelectField
          id="p-terrain"
          label="Terrain"
          value={form.terrain_type}
          onChange={(value) => set("terrain_type", value as TerrainType)}
        >
          {TERRAINS.map((terrain) => (
            <option key={terrain} value={terrain}>
              {terrain}
            </option>
          ))}
        </SelectField>
        <SelectField
          id="p-image"
          label="Fallback Image"
          value={form.image_key}
          onChange={(value) => set("image_key", value)}
        >
          {IMAGE_KEYS.map((key) => (
            <option key={key} value={key}>
              {key}
            </option>
          ))}
        </SelectField>
      </div>

      <div className="mt-4 border border-stone bg-canvas-alt p-4">
        <div className="flex flex-wrap items-start gap-4">
          <img
            src={preview.src}
            alt={preview.alt}
            className="h-32 w-24 shrink-0 border border-stone bg-stone/40 object-cover"
          />
          <div className="min-w-[220px] flex-1 space-y-3">
            <p className="mono-label text-ink/70">Product Photo (Cloudinary)</p>
            <p className="text-[13px] leading-relaxed text-ink/60">
              Upload a portrait image in JPG, PNG, WEBP, or AVIF, up to 8 MB. It overrides the
              fallback image across the storefront.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex h-11 cursor-pointer items-center justify-center rounded-[2px] bg-olive px-5 font-mono text-[11px] uppercase tracking-[0.08em] text-canvas transition-colors hover:bg-ink">
                {uploading ? "Uploading..." : form.image_url ? "Replace Photo" : "Upload Photo"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/avif"
                  className="sr-only"
                  onChange={(event) => void handleImageFile(event)}
                  disabled={uploading}
                />
              </label>
              {form.image_url && (
                <button
                  type="button"
                  onClick={() => {
                    set("image_url", "");
                    set("image_public_id", "");
                  }}
                  className="mono-label text-ink/55 transition-colors hover:text-ink"
                >
                  Remove custom photo
                </button>
              )}
            </div>
            {form.image_url && <p className="mono-label break-all text-ink/40">{form.image_url}</p>}
            {uploadError && (
              <p role="alert" className="mono-label text-ink">
                {uploadError}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-4">
        <TextAreaField
          id="p-one-liner"
          label="One-Line Summary"
          value={form.one_liner}
          onChange={(value) => set("one_liner", value)}
          rows={2}
        />
      </div>
      <div className="mt-4">
        <TextAreaField
          id="p-story"
          label="Story"
          value={form.story}
          onChange={(value) => set("story", value)}
          rows={3}
        />
      </div>
      <div className="mt-4">
        <TextAreaField
          id="p-perfumer"
          label="Perfumer's Note"
          value={form.perfumer_note}
          onChange={(value) => set("perfumer_note", value)}
          rows={2}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <EditorialInput
          id="p-price-50"
          label="50ml Price (INR)"
          type="number"
          min="0"
          step="0.01"
          value={form.price50}
          onChange={(e) => set("price50", e.target.value)}
        />
        <EditorialInput
          id="p-price-100"
          label="100ml Price (INR)"
          type="number"
          min="0"
          step="0.01"
          value={form.price100}
          onChange={(e) => set("price100", e.target.value)}
        />
        <EditorialInput
          id="p-price-sample"
          label="5ml Sample (INR)"
          type="number"
          min="0"
          step="0.01"
          value={form.priceSample}
          onChange={(e) => set("priceSample", e.target.value)}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <EditorialInput
          id="p-coordinates"
          label="Coordinates"
          value={form.coordinates}
          onChange={(e) => set("coordinates", e.target.value)}
          placeholder="15.4909° N · 73.8278° E"
        />
        <EditorialInput
          id="p-elevation"
          label="Elevation Range"
          value={form.elevation_range}
          onChange={(e) => set("elevation_range", e.target.value)}
          placeholder="12m – 340m"
        />
        <EditorialInput
          id="p-concentration"
          label="Concentration"
          value={form.concentration}
          onChange={(e) => set("concentration", e.target.value)}
        />
        <EditorialInput
          id="p-batch"
          label="Batch Number"
          value={form.batch_number}
          onChange={(e) => set("batch_number", e.target.value)}
        />
        <EditorialInput
          id="p-maceration"
          label="Maceration Weeks"
          type="number"
          min="0"
          value={form.maceration_weeks}
          onChange={(e) => set("maceration_weeks", e.target.value)}
        />
        <EditorialInput
          id="p-harvest"
          label="Harvest Season"
          value={form.harvest_season}
          onChange={(e) => set("harvest_season", e.target.value)}
        />
        <EditorialInput
          id="p-topo"
          label="Topo Seed"
          type="number"
          min="0"
          value={form.topo_seed}
          onChange={(e) => set("topo_seed", e.target.value)}
        />
        <EditorialInput
          id="p-sort"
          label="Sort Order"
          type="number"
          min="0"
          value={form.sort_order}
          onChange={(e) => set("sort_order", e.target.value)}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <TextAreaField
          id="p-top-notes"
          label="Top Notes (comma separated)"
          value={form.topNotes}
          onChange={(value) => set("topNotes", value)}
          rows={2}
        />
        <TextAreaField
          id="p-heart-notes"
          label="Heart Notes (comma separated)"
          value={form.heartNotes}
          onChange={(value) => set("heartNotes", value)}
          rows={2}
        />
        <TextAreaField
          id="p-base-notes"
          label="Base Notes (comma separated)"
          value={form.baseNotes}
          onChange={(value) => set("baseNotes", value)}
          rows={2}
        />
      </div>

      <label className="mt-5 inline-flex items-center gap-3">
        <input
          type="checkbox"
          checked={form.is_active}
          onChange={(e) => set("is_active", e.target.checked)}
          className="size-4 accent-[var(--olive)]"
        />
        <span className="mono-label text-ink/70">Published in the public Atlas</span>
      </label>

      {error && (
        <p role="alert" className="mono-label mt-4 text-ink">
          {error}
        </p>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <EditorialButton type="submit" disabled={saving}>
          {saving ? "Saving..." : product ? "Save Changes" : "Create Product"}
        </EditorialButton>
        <EditorialButton variant="secondary" onClick={onClose}>
          Cancel
        </EditorialButton>
      </div>
    </form>
  );
}

function OrderCard({ order, onSaved }: { order: AdminOrder; onSaved: () => void }) {
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [tracking, setTracking] = useState(order.trackingNumber ?? "");
  const [carrier, setCarrier] = useState(order.carrier ?? "");
  const [trackingUrl, setTrackingUrl] = useState(order.courierTrackingUrl ?? "");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function handleUpdate(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSaved(false);
    setSaving(true);
    try {
      const payload: {
        status: OrderStatus;
        note?: string;
        trackingNumber: string;
        carrier: string;
        courierTrackingUrl: string;
      } = {
        status,
        trackingNumber: tracking.trim(),
        carrier: carrier.trim(),
        courierTrackingUrl: trackingUrl.trim(),
      };
      if (note.trim()) payload.note = note.trim();
      await adminUpdateOrder(order.orderNumber, payload);
      setNote("");
      setSaved(true);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the order.");
    } finally {
      setSaving(false);
    }
  }

  const history = Array.isArray(order.statusHistory) ? order.statusHistory : [];
  const latest = history[history.length - 1];

  return (
    <li className="border border-stone bg-canvas p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-display text-[24px] text-ink">{order.orderNumber}</p>
          <p className="mono-label mt-1 text-ink/55">
            {order.fullName} · {order.email}
          </p>
          <p className="mono-label mt-1 text-ink/45">
            {new Date(order.createdAt).toLocaleDateString()} · {order.items.length} item
            {order.items.length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="text-right">
          <p className="mono-label text-brass">{orderStatusLabel(order.status)}</p>
          <p className="mono-label mt-1 text-ink">{formatPrice(order.totalCents)}</p>
        </div>
      </div>

      {latest && (
        <p className="mono-label mt-3 text-ink/45">
          Latest: {latest.note} · {new Date(latest.at).toLocaleString()}
        </p>
      )}

      <form onSubmit={handleUpdate} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SelectField
          id={`status-${order.id}`}
          label="Status"
          value={status}
          onChange={(value) => setStatus(value as OrderStatus)}
        >
          {ORDER_STATUSES.map((entry) => (
            <option key={entry} value={entry}>
              {orderStatusLabel(entry)}
            </option>
          ))}
        </SelectField>
        <EditorialInput
          id={`carrier-${order.id}`}
          label="Carrier"
          value={carrier}
          onChange={(e) => setCarrier(e.target.value)}
          placeholder="e.g. BlueDart"
        />
        <EditorialInput
          id={`tracking-${order.id}`}
          label="Tracking Number"
          value={tracking}
          onChange={(e) => setTracking(e.target.value)}
        />
        <EditorialInput
          id={`tracking-url-${order.id}`}
          label="Tracking URL"
          value={trackingUrl}
          onChange={(e) => setTrackingUrl(e.target.value)}
          placeholder="https://..."
        />
        <EditorialInput
          id={`note-${order.id}`}
          label="Timeline Note (optional)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Handed to courier at Pune atelier"
        />
        <div className="flex items-center gap-3 sm:col-span-2">
          <EditorialButton type="submit" disabled={saving}>
            {saving ? "Updating..." : "Update Order"}
          </EditorialButton>
          {saved && <span className="mono-label text-brass">Saved</span>}
          {error && (
            <span role="alert" className="mono-label text-ink">
              {error}
            </span>
          )}
        </div>
      </form>
    </li>
  );
}

function AdminPage() {
  const { user, isReady, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("products");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Territory | null>(null);

  const summaryQuery = useQuery({
    queryKey: ["admin", "summary"],
    queryFn: adminGetSummary,
    enabled: isAdmin,
  });
  const productsQuery = useQuery({
    queryKey: ["admin", "products"],
    queryFn: adminGetProducts,
    enabled: isAdmin,
  });
  const ordersQuery = useQuery({
    queryKey: ["admin", "orders"],
    queryFn: adminGetOrders,
    enabled: isAdmin,
  });
  const reviewsQuery = useQuery({
    queryKey: ["admin", "reviews"],
    queryFn: adminGetReviews,
    enabled: isAdmin,
  });

  function refreshCatalog() {
    void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "summary"] });
    void queryClient.invalidateQueries({ queryKey: ["territories"] });
  }

  function refreshOrders() {
    void queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "summary"] });
  }

  function refreshReviews() {
    void queryClient.invalidateQueries({ queryKey: ["admin", "reviews"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "summary"] });
  }

  async function handleDeleteProduct(slug: string) {
    if (!window.confirm(`Delete product "${slug}"? This cannot be undone.`)) return;
    try {
      await adminDeleteProduct(slug);
      refreshCatalog();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Could not delete the product.");
    }
  }

  async function handleDeleteReview(id: string) {
    if (!window.confirm("Delete this review?")) return;
    try {
      await adminDeleteReview(id);
      refreshReviews();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Could not delete the review.");
    }
  }

  if (!isReady) {
    return (
      <div className="editorial-section bg-canvas">
        <div className="editorial-container">
          <p className="mono-label text-ink/60">Loading studio...</p>
        </div>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="editorial-section bg-canvas">
        <div className="editorial-container max-w-xl">
          <p className="mono-label text-brass">Restricted</p>
          <h1 className="mt-4 font-display text-[40px] text-ink">Admin Studio</h1>
          <p className="mt-3 text-[16px] leading-relaxed text-ink/70">
            {user
              ? "This account does not have administrator access."
              : "Sign in with an administrator account to manage products, orders, and reviews."}
          </p>
          <Link
            to="/account"
            className="mt-6 inline-flex h-12 items-center justify-center rounded-[2px] bg-olive px-8 font-mono text-[12px] uppercase tracking-[0.08em] text-canvas transition-colors hover:bg-ink"
          >
            {user ? "Switch Account" : "Sign In"}
          </Link>
        </div>
      </div>
    );
  }

  const summary = summaryQuery.data;

  return (
    <motion.div
      variants={pageTransitionVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="editorial-section bg-canvas"
    >
      <div className="editorial-container">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mono-label text-brass">Atelier Console</p>
            <h1 className="mt-3 font-display text-[44px] leading-[1.05] text-ink lg:text-[56px]">
              Admin Studio
            </h1>
          </div>
          <div className="text-right">
            <p className="mono-label text-ink/55">{user.email}</p>
            <Link
              to="/admin-analytics"
              className="brass-underline-link mono-label mt-2 inline-flex"
            >
              View Analytics →
            </Link>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ["Products", summary?.products ?? 0],
            ["Published", summary?.activeProducts ?? 0],
            ["Orders", summary?.orders ?? 0],
            ["Open", summary?.openOrders ?? 0],
            ["Reviews", summary?.reviews ?? 0],
            ["Revenue", formatPrice(summary?.revenueCents ?? 0)],
          ].map(([label, value]) => (
            <div key={String(label)} className="border border-stone bg-canvas-alt p-4">
              <p className="mono-label text-ink/55">{label}</p>
              <p className="mt-2 font-display text-[24px] leading-none text-ink">{value}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap gap-2 border-b border-stone pb-4">
          {(
            [
              ["products", "Products"],
              ["orders", "Orders"],
              ["reviews", "Reviews"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setTab(value)}
              className={`mono-label rounded-[2px] px-4 py-2 transition-colors ${
                tab === value
                  ? "bg-olive text-canvas"
                  : "border border-stone text-ink/75 hover:border-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "products" && (
          <section className="mt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="mono-label text-brass">Catalog</p>
              <EditorialButton
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                New Product
              </EditorialButton>
            </div>

            {formOpen && (
              <div className="mt-6">
                <ProductForm
                  key={editing?.slug ?? "new"}
                  product={editing}
                  onClose={() => {
                    setFormOpen(false);
                    setEditing(null);
                  }}
                  onSaved={() => {
                    setFormOpen(false);
                    setEditing(null);
                    refreshCatalog();
                  }}
                />
              </div>
            )}

            <div className="mt-6 overflow-x-auto border border-stone">
              <table className="w-full min-w-[640px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-stone bg-canvas-alt">
                    <th className="mono-label px-4 py-3 text-ink/60">Product</th>
                    <th className="mono-label px-4 py-3 text-ink/60">Terrain</th>
                    <th className="mono-label px-4 py-3 text-ink/60">50ml</th>
                    <th className="mono-label px-4 py-3 text-ink/60">Status</th>
                    <th className="mono-label px-4 py-3 text-ink/60">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {productsQuery.isLoading ? (
                    <tr>
                      <td colSpan={5} className="mono-label px-4 py-6 text-ink/60">
                        Loading products...
                      </td>
                    </tr>
                  ) : productsQuery.data && productsQuery.data.length > 0 ? (
                    productsQuery.data.map((product) => (
                      <tr key={product.id} className="border-b border-stone last:border-b-0">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <img
                              src={
                                getProductAsset({
                                  imageUrl: product.image_url,
                                  imageKey: product.image_key,
                                  alt: product.name,
                                  width: 160,
                                }).src
                              }
                              alt=""
                              loading="lazy"
                              className="h-14 w-11 shrink-0 border border-stone bg-stone/40 object-cover"
                            />
                            <div>
                              <p className="font-display text-[20px] text-ink">{product.name}</p>
                              <p className="mono-label text-ink/45">{product.slug}</p>
                            </div>
                          </div>
                        </td>
                        <td className="mono-label px-4 py-3 text-ink/70">{product.terrain_type}</td>
                        <td className="mono-label px-4 py-3 text-ink/70">
                          {formatPrice(product.price_50ml_cents)}
                        </td>
                        <td className="mono-label px-4 py-3">
                          <span
                            className={product.is_active === false ? "text-ink/45" : "text-brass"}
                          >
                            {product.is_active === false ? "Draft" : "Published"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(product);
                                setFormOpen(true);
                              }}
                              className="mono-label text-ink/70 transition-colors hover:text-ink"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteProduct(product.slug)}
                              className="mono-label text-ink/45 transition-colors hover:text-ink"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="mono-label px-4 py-6 text-ink/60">
                        No products yet. Create the first one.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === "orders" && (
          <section className="mt-8">
            <div className="flex items-center justify-between gap-3">
              <p className="mono-label text-brass">Dispatch Ledger</p>
              <span className="mono-label text-ink/55">{ordersQuery.data?.length ?? 0} orders</span>
            </div>
            {ordersQuery.isLoading ? (
              <p className="mono-label mt-6 text-ink/60">Loading orders...</p>
            ) : ordersQuery.data && ordersQuery.data.length > 0 ? (
              <ul className="mt-6 space-y-4">
                {ordersQuery.data.map((order) => (
                  <OrderCard key={order.id} order={order} onSaved={refreshOrders} />
                ))}
              </ul>
            ) : (
              <p className="mono-label mt-6 text-ink/60">No orders yet.</p>
            )}
          </section>
        )}

        {tab === "reviews" && (
          <section className="mt-8">
            <div className="flex items-center justify-between gap-3">
              <p className="mono-label text-brass">Wearer Reports</p>
              <span className="mono-label text-ink/55">
                {reviewsQuery.data?.length ?? 0} reviews
              </span>
            </div>
            {reviewsQuery.isLoading ? (
              <p className="mono-label mt-6 text-ink/60">Loading reviews...</p>
            ) : reviewsQuery.data && reviewsQuery.data.length > 0 ? (
              <ul className="mt-6 space-y-4">
                {reviewsQuery.data.map((review) => (
                  <li key={review.id} className="border border-stone bg-canvas p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-display text-[22px] text-ink">{review.title}</p>
                        <p className="mono-label mt-1 text-ink/55">
                          {review.productSlug} · {review.authorName} · {review.rating}★
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteReview(review.id)}
                        className="mono-label text-ink/45 transition-colors hover:text-ink"
                      >
                        Delete
                      </button>
                    </div>
                    <p className="mt-2 text-[15px] leading-relaxed text-ink/70">{review.body}</p>
                    <p className="mono-label mt-2 text-ink/40">
                      {new Date(review.createdAt).toLocaleString()}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mono-label mt-6 text-ink/60">No reviews yet.</p>
            )}
          </section>
        )}
      </div>
    </motion.div>
  );
}
