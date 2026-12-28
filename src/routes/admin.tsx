import {
  Fragment,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  BarChart3,
  ChevronDown,
  FileText,
  Inbox,
  LayoutDashboard,
  Mail,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShoppingCart,
  Star,
  Store,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import type { TerrainType, Territory } from "@/lib/catalog";
import { formatPrice, broadcastCatalogChange } from "@/lib/catalog";
import {
  ORDER_STATUSES,
  TICKET_STATUSES,
  adminCreateProduct,
  adminDeleteProduct,
  adminDeleteReview,
  adminGetOrders,
  adminGetProducts,
  adminGetReviews,
  adminGetSummary,
  adminGetTickets,
  adminModerateReview,
  adminRefundOrder,
  adminRegenerateInvoice,
  adminReplyTicket,
  adminResendInvoice,
  adminUpdateOrder,
  adminUpdateProduct,
  adminUpdateTicket,
  adminUploadProductImage,
  orderStatusLabel,
  type AdminOrder,
  type AdminSummary,
  type OrderStatus,
  type ProductDraft,
  type Review,
  type ReviewModerationStatus,
  type SupportTicket,
  type TicketPriority,
  type TicketStatus,
} from "@/lib/commerce";
import { adminGetSubscribers, adminGetUsers } from "@/lib/admin";
import { errorMessage } from "@/lib/errors";
import { getProductAsset } from "@/lib/media";
import { pageTransitionVariants } from "@/lib/motion";
import { EditorialButton, EditorialInput } from "@/components/EditorialPrimitives";
import { AdminAlert } from "@/components/admin/AdminUI";
import { ContentPanel, NewsletterPanel, UsersPanel } from "@/components/admin/AdminExtraPanels";
import { RequireAdmin } from "@/components/auth/RequireAuth";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin Studio — OGOFF Fragrance" },
      { name: "description", content: "Manage products, orders, support, and reviews." },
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

const PRIORITIES: TicketPriority[] = ["low", "normal", "high", "urgent"];

type AdminSection =
  "overview" | "products" | "orders" | "tickets" | "reviews" | "content" | "users" | "newsletter";

type Tone = "neutral" | "success" | "warning" | "danger" | "info";

const TONE_CLASSES: Record<Tone, string> = {
  neutral: "border-stone bg-canvas-alt text-ink/65",
  success: "border-success/30 bg-success/10 text-success",
  warning: "border-brass/40 bg-brass/10 text-brass",
  danger: "border-sale/30 bg-sale/10 text-sale",
  info: "border-olive/30 bg-olive/10 text-olive",
};

function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase leading-none tracking-[0.08em]",
        TONE_CLASSES[tone],
      )}
    >
      {children}
    </span>
  );
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function errorText(error: unknown, fallback: string): string {
  return errorMessage(error, fallback);
}

function paymentStatusLabel(status?: string | null): string {
  switch (status) {
    case "paid":
      return "Paid online";
    case "paid_on_delivery":
      return "Pay on delivery";
    case "pending":
      return "Payment pending";
    case "failed":
      return "Payment failed";
    case "refunded":
      return "Refunded";
    case "partially_refunded":
      return "Partially refunded";
    default:
      return status ? status.replace(/_/g, " ") : "Unknown";
  }
}

function paymentTone(status?: string | null): Tone {
  if (status === "paid") return "success";
  if (status === "failed") return "danger";
  if (status === "refunded" || status === "partially_refunded") return "warning";
  if (status === "pending") return "warning";
  return "neutral";
}

function orderTone(status: OrderStatus | string): Tone {
  if (status === "Delivered") return "success";
  if (status === "Cancelled" || status === "Returned") return "danger";
  if (status === "Shipped" || status === "Out for delivery") return "info";
  if (status === "Placed" || status === "Confirmed") return "warning";
  return "neutral";
}

function ticketStatusTone(status: TicketStatus): Tone {
  if (status === "RESOLVED") return "success";
  if (status === "OPEN") return "warning";
  if (status === "IN_PROGRESS") return "info";
  return "neutral";
}

function priorityTone(priority: TicketPriority): Tone {
  if (priority === "urgent") return "danger";
  if (priority === "high") return "warning";
  return "neutral";
}

function reviewStatus(review: Review): ReviewModerationStatus {
  return review.status ?? "approved";
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-brass" aria-label={`${rating} out of 5`}>
      {Array.from({ length: 5 }).map((_, index) => (
        <Star
          key={index}
          className={cn("size-3.5", index < rating ? "fill-brass" : "fill-transparent opacity-40")}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

function StatCard({
  label,
  value,
  hint,
  tone = "neutral",
  onClick,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: Tone;
  onClick?: () => void;
}) {
  const content = (
    <>
      <p className="mono-label text-ink/55">{label}</p>
      <p className="mt-2 font-display text-[26px] leading-none text-ink">{value}</p>
      {hint && <p className="mono-label mt-2 text-ink/45">{hint}</p>}
    </>
  );
  const className = cn(
    "border p-4 text-left transition-colors",
    TONE_CLASSES[tone],
    onClick && "hover:border-ink",
  );
  if (!onClick) return <div className={className}>{content}</div>;
  return (
    <button type="button" onClick={onClick} className={className}>
      {content}
    </button>
  );
}

function SectionIntro({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone pb-5">
      <div className="max-w-2xl">
        <p className="mono-label text-brass">{eyebrow}</p>
        <h2 className="mt-2 font-display text-[30px] leading-tight text-ink">{title}</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-ink/60">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="border border-dashed border-stone bg-canvas-alt px-6 py-10 text-center">
      <p className="font-display text-[22px] text-ink">{title}</p>
      <p className="mt-2 text-[13px] text-ink/55">{description}</p>
    </div>
  );
}

function Toolbar({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 border border-stone bg-canvas-alt px-4 py-3">
      {children}
    </div>
  );
}

function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="flex h-10 min-w-[220px] flex-1 items-center gap-2 border border-stone bg-canvas px-3">
      <Search className="size-4 text-ink/40" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-full w-full bg-transparent font-sans text-[13px] text-ink placeholder:text-ink/45 focus:outline-none"
      />
    </label>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <label className="flex h-10 items-center gap-2 border border-stone bg-canvas px-2">
      <span className="mono-label text-ink/45">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-full bg-transparent font-mono text-[11px] uppercase tracking-[0.06em] text-ink focus:outline-none"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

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
        onChange={(event) => onChange(event.target.value)}
        className="h-12 w-full rounded-lg border border-ink/15 bg-canvas px-3 font-sans text-[15px] text-ink transition-colors hover:border-ink/25 focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/15"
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
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  hint?: string;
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
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-ink/15 bg-canvas px-4 py-3 font-sans text-[15px] text-ink transition-colors hover:border-ink/25 focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/15"
      />
      {hint && <p className="text-[11px] text-ink/45">{hint}</p>}
    </div>
  );
}

function FormGroup({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="mt-6 border-t border-stone pt-5">
      <p className="mono-label text-brass">{title}</p>
      {description && <p className="mt-1 text-[12px] leading-relaxed text-ink/50">{description}</p>}
      <div className="mt-4">{children}</div>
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
      setUploadError(errorText(err, "Could not upload the image."));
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
        toast.success(`${draft.name} updated`);
      } else {
        await adminCreateProduct(draft);
        toast.success(`${draft.name} created`);
      }
      onSaved();
    } catch (err) {
      setError(errorText(err, "Could not save the product."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="border border-brass bg-canvas p-6">
      <div className="flex items-center justify-between gap-4 border-b border-stone pb-4">
        <div>
          <p className="mono-label text-brass">{product ? "Edit product" : "New product"}</p>
          <p className="mt-1 font-display text-[24px] text-ink">
            {product ? product.name : "Add a territory"}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="mono-label text-ink/60 transition-colors hover:text-ink"
        >
          Close
        </button>
      </div>

      {error && (
        <AdminAlert
          className="mt-4"
          title="Could not save this product"
          message={error}
          onDismiss={() => setError("")}
        />
      )}

      <FormGroup title="Essentials" description="Shown at the top of the product card.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <EditorialInput
            id="p-name"
            label="Name"
            value={form.name}
            onChange={(event) => set("name", event.target.value)}
          />
          <EditorialInput
            id="p-slug"
            label={product ? "Slug" : "Slug (optional)"}
            value={form.slug}
            onChange={(event) => set("slug", event.target.value)}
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
          <EditorialInput
            id="p-sort"
            label="Sort order"
            type="number"
            min="0"
            value={form.sort_order}
            onChange={(event) => set("sort_order", event.target.value)}
          />
        </div>
        <div className="mt-4">
          <TextAreaField
            id="p-one-liner"
            label="One-line summary"
            value={form.one_liner}
            onChange={(value) => set("one_liner", value)}
            rows={2}
          />
        </div>
      </FormGroup>

      <FormGroup title="Pricing" description="Enter amounts in rupees; saved as paise.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <EditorialInput
            id="p-price-50"
            label="50ml price (₹)"
            type="number"
            min="0"
            step="0.01"
            value={form.price50}
            onChange={(event) => set("price50", event.target.value)}
          />
          <EditorialInput
            id="p-price-100"
            label="100ml price (₹)"
            type="number"
            min="0"
            step="0.01"
            value={form.price100}
            onChange={(event) => set("price100", event.target.value)}
          />
          <EditorialInput
            id="p-price-sample"
            label="5ml sample (₹)"
            type="number"
            min="0"
            step="0.01"
            value={form.priceSample}
            onChange={(event) => set("priceSample", event.target.value)}
          />
        </div>
      </FormGroup>

      <FormGroup title="Photography" description="A custom upload overrides the fallback artwork.">
        <div className="border border-stone bg-canvas-alt p-4">
          <div className="flex flex-wrap items-start gap-4">
            <img
              src={preview.src}
              alt={preview.alt}
              className="h-32 w-24 shrink-0 border border-stone bg-stone/40 object-cover"
            />
            <div className="min-w-[220px] flex-1 space-y-3">
              <div className="max-w-xs">
                <SelectField
                  id="p-image"
                  label="Fallback artwork"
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
              <p className="text-[13px] leading-relaxed text-ink/60">
                Portrait image, JPG/PNG/WEBP/AVIF up to 8 MB. Uploading replaces the image across
                the storefront.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex h-11 cursor-pointer items-center justify-center rounded-[2px] bg-olive px-5 font-mono text-[11px] uppercase tracking-[0.08em] text-canvas transition-colors hover:bg-ink">
                  {uploading ? "Uploading..." : form.image_url ? "Replace photo" : "Upload photo"}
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
              {form.image_url && (
                <p className="mono-label break-all text-ink/40">{form.image_url}</p>
              )}
              {uploadError && (
                <p role="alert" className="mono-label text-sale">
                  {uploadError}
                </p>
              )}
            </div>
          </div>
        </div>
      </FormGroup>

      <FormGroup title="Story">
        <div className="space-y-4">
          <TextAreaField
            id="p-story"
            label="Story"
            value={form.story}
            onChange={(value) => set("story", value)}
            rows={3}
          />
          <TextAreaField
            id="p-perfumer"
            label="Perfumer's note"
            value={form.perfumer_note}
            onChange={(value) => set("perfumer_note", value)}
            rows={2}
          />
        </div>
      </FormGroup>

      <FormGroup title="Composition" description="Separate note names with commas.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <TextAreaField
            id="p-top-notes"
            label="Top notes"
            value={form.topNotes}
            onChange={(value) => set("topNotes", value)}
            rows={2}
          />
          <TextAreaField
            id="p-heart-notes"
            label="Heart notes"
            value={form.heartNotes}
            onChange={(value) => set("heartNotes", value)}
            rows={2}
          />
          <TextAreaField
            id="p-base-notes"
            label="Base notes"
            value={form.baseNotes}
            onChange={(value) => set("baseNotes", value)}
            rows={2}
          />
        </div>
      </FormGroup>

      <FormGroup title="Provenance">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <EditorialInput
            id="p-coordinates"
            label="Coordinates"
            value={form.coordinates}
            onChange={(event) => set("coordinates", event.target.value)}
            placeholder="15.4909° N · 73.8278° E"
          />
          <EditorialInput
            id="p-elevation"
            label="Elevation range"
            value={form.elevation_range}
            onChange={(event) => set("elevation_range", event.target.value)}
            placeholder="12m – 340m"
          />
          <EditorialInput
            id="p-concentration"
            label="Concentration"
            value={form.concentration}
            onChange={(event) => set("concentration", event.target.value)}
          />
          <EditorialInput
            id="p-batch"
            label="Batch number"
            value={form.batch_number}
            onChange={(event) => set("batch_number", event.target.value)}
          />
          <EditorialInput
            id="p-maceration"
            label="Maceration weeks"
            type="number"
            min="0"
            value={form.maceration_weeks}
            onChange={(event) => set("maceration_weeks", event.target.value)}
          />
          <EditorialInput
            id="p-harvest"
            label="Harvest season"
            value={form.harvest_season}
            onChange={(event) => set("harvest_season", event.target.value)}
          />
          <EditorialInput
            id="p-topo"
            label="Topo seed"
            type="number"
            min="0"
            value={form.topo_seed}
            onChange={(event) => set("topo_seed", event.target.value)}
          />
        </div>
      </FormGroup>

      <FormGroup title="Publishing">
        <label className="inline-flex items-center gap-3">
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={(event) => set("is_active", event.target.checked)}
            className="size-4 accent-[var(--olive)]"
          />
          <span className="mono-label text-ink/70">Published in the public Atlas</span>
        </label>
      </FormGroup>

      <div className="mt-6 flex flex-wrap gap-3">
        <EditorialButton type="submit" disabled={saving}>
          {saving ? "Saving..." : product ? "Save changes" : "Create product"}
        </EditorialButton>
        <EditorialButton variant="secondary" onClick={onClose}>
          Cancel
        </EditorialButton>
      </div>
    </form>
  );
}

function PublishToggle({ product, onSaved }: { product: Territory; onSaved: () => void }) {
  const [busy, setBusy] = useState(false);
  const published = product.is_active !== false;

  async function toggle() {
    setBusy(true);
    try {
      await adminUpdateProduct(product.slug, { is_active: !published });
      toast.success(`${product.name} ${published ? "moved to draft" : "published"}`);
      onSaved();
    } catch (err) {
      toast.error(errorText(err, "Could not update publication."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void toggle()}
      disabled={busy}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] transition-colors disabled:opacity-50",
        published
          ? "border-success/30 bg-success/10 text-success hover:border-success"
          : "border-stone bg-canvas-alt text-ink/55 hover:border-ink",
      )}
      title={published ? "Click to unpublish" : "Click to publish"}
    >
      {busy ? "..." : published ? "Published" : "Draft"}
    </button>
  );
}

function ProductsPanel({
  products,
  isLoading,
  isError,
  error,
  onRetry,
  onRefresh,
  openNew,
  onOpenedNew,
}: {
  products: Territory[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  onRefresh: () => void;
  openNew?: boolean;
  onOpenedNew?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [terrain, setTerrain] = useState("all");
  const [status, setStatus] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Territory | null>(null);

  useEffect(() => {
    if (!openNew) return;
    setEditing(null);
    setFormOpen(true);
    onOpenedNew?.();
  }, [openNew, onOpenedNew]);

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    return products.filter((product) => {
      if (terrain !== "all" && product.terrain_type !== terrain) return false;
      if (status === "published" && product.is_active === false) return false;
      if (status === "draft" && product.is_active !== false) return false;
      if (!text) return true;
      return [product.name, product.slug, product.one_liner, product.terrain_type]
        .join(" ")
        .toLowerCase()
        .includes(text);
    });
  }, [products, query, terrain, status]);

  async function handleDelete(product: Territory) {
    if (!window.confirm(`Delete "${product.name}"? This cannot be undone.`)) return;
    try {
      await adminDeleteProduct(product.slug);
      toast.success(`${product.name} deleted`);
      onRefresh();
    } catch (err) {
      toast.error(errorText(err, "Could not delete the product."));
    }
  }

  return (
    <section>
      <SectionIntro
        eyebrow="Catalog"
        title="Products"
        description="Create territories, adjust pricing and artwork, and control what appears in the Atlas."
        actions={
          <>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex h-10 items-center gap-2 border border-stone px-3 text-ink/70 transition-colors hover:border-ink hover:text-ink"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              <span className="mono-label">Refresh</span>
            </button>
            <EditorialButton
              className="h-10 px-5"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="size-4" aria-hidden="true" />
              New product
            </EditorialButton>
          </>
        }
      />

      <div className="mt-5">
        <Toolbar>
          <SearchBox value={query} onChange={setQuery} placeholder="Search name, slug or summary" />
          <FilterSelect
            label="Terrain"
            value={terrain}
            onChange={setTerrain}
            options={[
              { value: "all", label: "All" },
              ...TERRAINS.map((value) => ({ value, label: value })),
            ]}
          />
          <FilterSelect
            label="Status"
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: "All" },
              { value: "published", label: "Published" },
              { value: "draft", label: "Draft" },
            ]}
          />
          <span className="mono-label ml-auto text-ink/45">
            {filtered.length} of {products.length}
          </span>
        </Toolbar>
      </div>

      {formOpen && (
        <div className="mt-5">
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
              onRefresh();
            }}
          />
        </div>
      )}

      {isLoading ? (
        <p className="mono-label mt-5 text-ink/60">Loading products...</p>
      ) : isError ? (
        <AdminAlert
          className="mt-5"
          title="Could not load products"
          message={errorText(error, "Could not load products.")}
          onRetry={onRetry}
        />
      ) : filtered.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            title={products.length === 0 ? "No products yet" : "No products match these filters"}
            description={
              products.length === 0
                ? "Create the first territory to open the Atelier."
                : "Try a different search, terrain, or status."
            }
          />
        </div>
      ) : (
        <>
          <ul className="mt-5 space-y-3 lg:hidden">
            {filtered.map((product) => (
              <li key={product.id} className="border border-stone bg-canvas p-4">
                <div className="flex items-start gap-3">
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
                    className="h-16 w-12 shrink-0 border border-stone bg-stone/40 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-[20px] leading-tight text-ink">
                      {product.name}
                    </p>
                    <p className="truncate mono-label text-ink/45">{product.slug}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="mono-label text-ink/70">{product.terrain_type}</span>
                      <span className="mono-label text-ink/70">
                        {formatPrice(product.price_50ml_cents)}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-stone/70 pt-3">
                  <PublishToggle product={product} onSaved={onRefresh} />
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(product);
                        setFormOpen(true);
                      }}
                      className="mono-label inline-flex items-center gap-1 text-ink/70 transition-colors hover:text-ink"
                    >
                      <Pencil className="size-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(product)}
                      className="mono-label inline-flex items-center gap-1 text-ink/45 transition-colors hover:text-sale"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-5 hidden overflow-x-auto border border-stone lg:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-stone bg-canvas-alt">
                  <th className="mono-label px-4 py-3 text-ink/60">Product</th>
                  <th className="mono-label px-4 py-3 text-ink/60">Terrain</th>
                  <th className="mono-label px-4 py-3 text-ink/60">50ml</th>
                  <th className="mono-label px-4 py-3 text-ink/60">Status</th>
                  <th className="mono-label px-4 py-3 text-right text-ink/60">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((product) => (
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
                          <p className="font-display text-[20px] leading-tight text-ink">
                            {product.name}
                          </p>
                          <p className="mono-label text-ink/45">{product.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="mono-label px-4 py-3 text-ink/70">{product.terrain_type}</td>
                    <td className="mono-label px-4 py-3 text-ink/70">
                      {formatPrice(product.price_50ml_cents)}
                    </td>
                    <td className="px-4 py-3">
                      <PublishToggle product={product} onSaved={onRefresh} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-4">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(product);
                            setFormOpen(true);
                          }}
                          className="mono-label inline-flex items-center gap-1 text-ink/70 transition-colors hover:text-ink"
                        >
                          <Pencil className="size-3.5" aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(product)}
                          className="mono-label inline-flex items-center gap-1 text-ink/45 transition-colors hover:text-sale"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

function OrderRow({ order, onRefresh }: { order: AdminOrder; onRefresh: () => void }) {
  const [open, setOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [carrier, setCarrier] = useState(order.carrier ?? "");
  const [tracking, setTracking] = useState(order.trackingNumber ?? "");
  const [trackingUrl, setTrackingUrl] = useState(order.courierTrackingUrl ?? "");
  const [estimated, setEstimated] = useState(
    order.estimatedDelivery ? order.estimatedDelivery.slice(0, 10) : "",
  );
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [action, setAction] = useState<"refund" | "resend" | "regenerate" | null>(null);

  const history = Array.isArray(order.statusHistory) ? order.statusHistory : [];
  const refundable = order.paymentStatus === "paid" || order.paymentStatus === "partially_refunded";

  async function handleUpdate(event: FormEvent) {
    event.preventDefault();
    if (trackingUrl.trim() && !/^https?:\/\//i.test(trackingUrl.trim())) {
      toast.error("Tracking URL must start with http:// or https://");
      return;
    }
    setSaving(true);
    try {
      const payload: {
        status: OrderStatus;
        note?: string;
        trackingNumber: string;
        carrier: string;
        courierTrackingUrl: string;
        estimatedDelivery?: string;
      } = {
        status,
        trackingNumber: tracking.trim(),
        carrier: carrier.trim(),
        courierTrackingUrl: trackingUrl.trim(),
      };
      if (note.trim()) payload.note = note.trim();
      if (estimated) payload.estimatedDelivery = new Date(`${estimated}T00:00:00`).toISOString();
      else payload.estimatedDelivery = "";
      await adminUpdateOrder(order.orderNumber, payload);
      toast.success(`Order ${order.orderNumber} updated`);
      setNote("");
      onRefresh();
    } catch (err) {
      toast.error(errorText(err, "Could not update the order."));
    } finally {
      setSaving(false);
    }
  }

  async function handleRefund() {
    if (
      !window.confirm(
        `Refund the remaining paid balance for ${order.orderNumber}? This cannot be undone.`,
      )
    ) {
      return;
    }
    setAction("refund");
    try {
      const result = await adminRefundOrder(order.orderNumber, {
        reason: "Refund issued from admin console",
      });
      toast.success(`Refunded ${formatPrice(result.refund.amountCents)}`);
      onRefresh();
    } catch (err) {
      toast.error(errorText(err, "Could not issue the refund."));
    } finally {
      setAction(null);
    }
  }

  async function handleResend() {
    setAction("resend");
    try {
      const result = await adminResendInvoice(order.orderNumber);
      toast.success(
        result.emailed === false
          ? `Invoice ${result.invoiceNumber} regenerated (email not sent)`
          : `Invoice ${result.invoiceNumber} emailed`,
      );
    } catch (err) {
      toast.error(errorText(err, "Could not resend the invoice."));
    } finally {
      setAction(null);
    }
  }

  async function handleRegenerate() {
    setAction("regenerate");
    try {
      const result = await adminRegenerateInvoice(order.orderNumber);
      toast.success(`Invoice ${result.invoiceNumber} regenerated`);
    } catch (err) {
      toast.error(errorText(err, "Could not regenerate the invoice."));
    } finally {
      setAction(null);
    }
  }

  const city = order.shippingAddress?.city;
  const region = order.shippingAddress?.region;

  return (
    <li className="border border-stone bg-canvas">
      <div className="flex flex-wrap items-start justify-between gap-4 p-5">
        <div className="min-w-[220px]">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-display text-[22px] leading-none text-ink">{order.orderNumber}</p>
            <Badge tone={orderTone(order.status)}>{orderStatusLabel(order.status)}</Badge>
            <Badge tone={paymentTone(order.paymentStatus)}>
              {paymentStatusLabel(order.paymentStatus)}
            </Badge>
          </div>
          <p className="mono-label mt-2 text-ink/60">
            {order.fullName} · {order.email}
          </p>
          <p className="mono-label mt-1 text-ink/45">
            {formatDate(order.createdAt)} · {order.items.length} item
            {order.items.length === 1 ? "" : "s"}
            {city ? ` · ${city}${region ? `, ${region}` : ""}` : ""}
          </p>
        </div>
        <div className="text-right">
          <p className="font-display text-[22px] leading-none text-ink">
            {formatPrice(order.totalCents)}
          </p>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="mono-label mt-3 inline-flex items-center gap-1 text-ink/60 transition-colors hover:text-ink"
          >
            {open ? "Hide" : "Manage order"}
            <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-stone/70 px-5 py-3">
        {order.items.map((item) => (
          <span
            key={`${item.slug}-${item.size}`}
            className="inline-flex items-center gap-1 rounded-full border border-stone bg-canvas-alt px-2.5 py-1 font-mono text-[10px] text-ink/65"
          >
            {item.quantity}× {item.name} · {item.size}
          </span>
        ))}
      </div>

      {open && (
        <div className="border-t border-stone bg-canvas-alt/60 p-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_260px]">
            <form onSubmit={handleUpdate} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                onChange={(event) => setCarrier(event.target.value)}
                placeholder="e.g. BlueDart"
              />
              <EditorialInput
                id={`tracking-${order.id}`}
                label="Tracking number"
                value={tracking}
                onChange={(event) => setTracking(event.target.value)}
              />
              <EditorialInput
                id={`tracking-url-${order.id}`}
                label="Tracking URL"
                value={trackingUrl}
                onChange={(event) => setTrackingUrl(event.target.value)}
                placeholder="https://..."
              />
              <EditorialInput
                id={`estimate-${order.id}`}
                label="Estimated delivery"
                type="date"
                value={estimated}
                onChange={(event) => setEstimated(event.target.value)}
              />
              <EditorialInput
                id={`note-${order.id}`}
                label="Timeline note (optional)"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Handed to courier at Pune atelier"
              />
              <div className="flex items-center gap-3 sm:col-span-2">
                <EditorialButton type="submit" disabled={saving}>
                  {saving ? "Updating..." : "Save order"}
                </EditorialButton>
              </div>
            </form>

            <div className="space-y-3">
              <div className="border border-stone bg-canvas p-4">
                <p className="mono-label text-brass">Shipping address</p>
                <p className="mt-2 text-[13px] leading-relaxed text-ink/70">
                  {order.shippingAddress?.line1}
                  {order.shippingAddress?.line2 ? (
                    <>
                      <br />
                      {order.shippingAddress.line2}
                    </>
                  ) : null}
                  <br />
                  {[city, region, order.shippingAddress?.postalCode].filter(Boolean).join(", ")}
                  <br />
                  {order.shippingAddress?.country}
                </p>
              </div>

              <div className="border border-stone bg-canvas p-4">
                <p className="mono-label text-brass">Document actions</p>
                <div className="mt-3 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => void handleResend()}
                    disabled={action !== null}
                    className="inline-flex h-9 items-center justify-between border border-stone px-3 text-ink/75 transition-colors hover:border-ink hover:text-ink disabled:opacity-50"
                  >
                    <span className="mono-label">Email invoice</span>
                    <Mail className="size-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRegenerate()}
                    disabled={action !== null}
                    className="inline-flex h-9 items-center justify-between border border-stone px-3 text-ink/75 transition-colors hover:border-ink hover:text-ink disabled:opacity-50"
                  >
                    <span className="mono-label">Regenerate PDF</span>
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                  </button>
                  {refundable && (
                    <button
                      type="button"
                      onClick={() => void handleRefund()}
                      disabled={action !== null}
                      className="inline-flex h-9 items-center justify-between border border-sale/40 px-3 text-sale transition-colors hover:border-sale disabled:opacity-50"
                    >
                      <span className="mono-label">Issue refund</span>
                      <span className="mono-label">{action === "refund" ? "..." : "₹"}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="border border-stone bg-canvas p-4">
                <button
                  type="button"
                  onClick={() => setShowHistory((value) => !value)}
                  className="flex w-full items-center justify-between"
                >
                  <span className="mono-label text-brass">Timeline</span>
                  <ChevronDown
                    className={cn(
                      "size-3.5 text-ink/50 transition-transform",
                      showHistory && "rotate-180",
                    )}
                  />
                </button>
                {showHistory ? (
                  <ol className="mt-3 space-y-3">
                    {history.length === 0 ? (
                      <li className="mono-label text-ink/45">No history yet.</li>
                    ) : (
                      [...history].reverse().map((event, index) => (
                        <li key={`${event.at}-${index}`} className="border-l border-stone pl-3">
                          <p className="mono-label text-ink/70">{orderStatusLabel(event.status)}</p>
                          <p className="mt-0.5 text-[12px] leading-snug text-ink/55">
                            {event.note}
                          </p>
                          <p className="mono-label mt-0.5 text-ink/40">
                            {formatDateTime(event.at)}
                          </p>
                        </li>
                      ))
                    )}
                  </ol>
                ) : (
                  <p className="mono-label mt-2 text-ink/45">
                    {history.length} update{history.length === 1 ? "" : "s"}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </li>
  );
}

function OrdersPanel({
  orders,
  isLoading,
  isError,
  error,
  onRetry,
  onRefresh,
}: {
  orders: AdminOrder[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  onRefresh: () => void;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");

  const sorted = useMemo(
    () => [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [orders],
  );

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    return sorted.filter((order) => {
      if (status !== "all" && order.status !== status) return false;
      if (!text) return true;
      return [order.orderNumber, order.email, order.fullName]
        .join(" ")
        .toLowerCase()
        .includes(text);
    });
  }, [sorted, query, status]);

  return (
    <section>
      <SectionIntro
        eyebrow="Dispatch ledger"
        title="Orders"
        description="Track fulfilment, update courier details, manage invoices, and issue refunds."
        actions={
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex h-10 items-center gap-2 border border-stone px-3 text-ink/70 transition-colors hover:border-ink hover:text-ink"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            <span className="mono-label">Refresh</span>
          </button>
        }
      />

      <div className="mt-5">
        <Toolbar>
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder="Search order number, name or email"
          />
          <FilterSelect
            label="Status"
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: "All" },
              ...ORDER_STATUSES.map((value) => ({ value, label: orderStatusLabel(value) })),
            ]}
          />
          <span className="mono-label ml-auto text-ink/45">
            {filtered.length} of {orders.length}
          </span>
        </Toolbar>
      </div>

      {isLoading ? (
        <p className="mono-label mt-6 text-ink/60">Loading orders...</p>
      ) : isError ? (
        <AdminAlert
          className="mt-5"
          title="Could not load orders"
          message={errorText(error, "Could not load orders.")}
          onRetry={onRetry}
        />
      ) : filtered.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            title={orders.length === 0 ? "No orders yet" : "No orders match these filters"}
            description={
              orders.length === 0
                ? "Orders will appear here as soon as customers check out."
                : "Try a different search or status."
            }
          />
        </div>
      ) : (
        <ul className="mt-5 space-y-4">
          {filtered.map((order) => (
            <OrderRow key={order.id} order={order} onRefresh={onRefresh} />
          ))}
        </ul>
      )}
    </section>
  );
}

function TicketCard({ ticket, onRefresh }: { ticket: SupportTicket; onRefresh: () => void }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<TicketStatus>(ticket.status);
  const [priority, setPriority] = useState<TicketPriority>(ticket.priority);
  const [assignedTo, setAssignedTo] = useState(ticket.assignedTo ?? "");
  const [reply, setReply] = useState("");
  const [internal, setInternal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [replying, setReplying] = useState(false);

  const messages = ticket.messages ?? [];

  async function saveSettings() {
    setSaving(true);
    try {
      await adminUpdateTicket(ticket.ticketNumber, {
        status,
        priority,
        assignedTo: assignedTo.trim(),
      });
      toast.success(`Ticket ${ticket.ticketNumber} updated`);
      onRefresh();
    } catch (err) {
      toast.error(errorText(err, "Could not update the ticket."));
    } finally {
      setSaving(false);
    }
  }

  async function sendReply(event: FormEvent) {
    event.preventDefault();
    if (!reply.trim()) return;
    setReplying(true);
    try {
      await adminReplyTicket(ticket.ticketNumber, reply.trim(), { isInternal: internal });
      toast.success(internal ? "Internal note added" : "Reply sent");
      setReply("");
      onRefresh();
    } catch (err) {
      toast.error(errorText(err, "Could not send the reply."));
    } finally {
      setReplying(false);
    }
  }

  return (
    <li className="border border-stone bg-canvas">
      <div className="flex flex-wrap items-start justify-between gap-3 p-5">
        <div className="min-w-[220px]">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-display text-[20px] leading-none text-ink">{ticket.subject}</p>
            <Badge tone={ticketStatusTone(ticket.status)}>{ticket.status.replace("_", " ")}</Badge>
            <Badge tone={priorityTone(ticket.priority)}>{ticket.priority}</Badge>
            {ticket.slaOverdue && (
              <Badge tone="danger">
                <AlertTriangle className="size-3" aria-hidden="true" /> SLA overdue
              </Badge>
            )}
          </div>
          <p className="mono-label mt-2 text-ink/60">
            {ticket.ticketNumber} · {ticket.name} · {ticket.email}
          </p>
          <p className="mono-label mt-1 text-ink/45">
            {ticket.category} · opened {formatDate(ticket.createdAt)} · {messages.length} message
            {messages.length === 1 ? "" : "s"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="mono-label inline-flex items-center gap-1 text-ink/60 transition-colors hover:text-ink"
        >
          {open ? "Hide" : "Open ticket"}
          <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
        </button>
      </div>

      {open && (
        <div className="border-t border-stone bg-canvas-alt/60 p-5">
          <p className="border border-stone bg-canvas p-4 text-[13px] leading-relaxed text-ink/75">
            {ticket.description}
          </p>

          <div className="mt-4 space-y-3">
            {messages.length === 0 ? (
              <p className="mono-label text-ink/45">No messages yet.</p>
            ) : (
              messages.map((message) => (
                <div
                  key={message.id}
                  className={cn(
                    "border p-3",
                    message.senderRole === "admin"
                      ? "border-olive/30 bg-olive/5"
                      : "border-stone bg-canvas",
                  )}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mono-label text-ink/75">{message.senderName}</span>
                    <span className="mono-label text-ink/40">{message.senderRole}</span>
                    {message.isInternal && <Badge tone="warning">Internal</Badge>}
                    <span className="mono-label ml-auto text-ink/40">
                      {formatDateTime(message.createdAt)}
                    </span>
                  </div>
                  <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed text-ink/70">
                    {message.message}
                  </p>
                </div>
              ))
            )}
          </div>

          <form onSubmit={sendReply} className="mt-4 border border-stone bg-canvas p-4">
            <TextAreaField
              id={`reply-${ticket.id}`}
              label={internal ? "Internal note" : "Reply to customer"}
              value={reply}
              onChange={setReply}
              rows={3}
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-[12px] text-ink/65">
                <input
                  type="checkbox"
                  checked={internal}
                  onChange={(event) => setInternal(event.target.checked)}
                  className="size-4 accent-[var(--olive)]"
                />
                Internal note (not emailed)
              </label>
              <EditorialButton type="submit" disabled={replying || !reply.trim()}>
                {replying ? "Sending..." : internal ? "Add note" : "Send reply"}
              </EditorialButton>
            </div>
          </form>

          <div className="mt-4 grid grid-cols-1 gap-3 border border-stone bg-canvas p-4 sm:grid-cols-4">
            <SelectField
              id={`ticket-status-${ticket.id}`}
              label="Status"
              value={status}
              onChange={(value) => setStatus(value as TicketStatus)}
            >
              {TICKET_STATUSES.map((entry) => (
                <option key={entry} value={entry}>
                  {entry.replace("_", " ")}
                </option>
              ))}
            </SelectField>
            <SelectField
              id={`ticket-priority-${ticket.id}`}
              label="Priority"
              value={priority}
              onChange={(value) => setPriority(value as TicketPriority)}
            >
              {PRIORITIES.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </SelectField>
            <EditorialInput
              id={`ticket-assignee-${ticket.id}`}
              label="Assigned to"
              value={assignedTo}
              onChange={(event) => setAssignedTo(event.target.value)}
              placeholder="e.g. Priya"
            />
            <div className="flex items-end">
              <EditorialButton
                className="h-12 w-full"
                onClick={() => void saveSettings()}
                disabled={saving}
              >
                {saving ? "Saving..." : "Save"}
              </EditorialButton>
            </div>
          </div>
        </div>
      )}
    </li>
  );
}

function TicketsPanel({
  tickets,
  isLoading,
  isError,
  error,
  onRetry,
  onRefresh,
}: {
  tickets: SupportTicket[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  onRefresh: () => void;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [priority, setPriority] = useState("all");

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    return tickets.filter((ticket) => {
      if (status === "open" && ticket.status !== "OPEN" && ticket.status !== "IN_PROGRESS") {
        return false;
      }
      if (status !== "all" && status !== "open" && ticket.status !== status) return false;
      if (priority !== "all" && ticket.priority !== priority) return false;
      if (!text) return true;
      return [ticket.ticketNumber, ticket.subject, ticket.email, ticket.name]
        .join(" ")
        .toLowerCase()
        .includes(text);
    });
  }, [tickets, query, status, priority]);

  return (
    <section>
      <SectionIntro
        eyebrow="Concierge desk"
        title="Support tickets"
        description="Read conversations, reply, add internal notes, and keep SLAs on track."
        actions={
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex h-10 items-center gap-2 border border-stone px-3 text-ink/70 transition-colors hover:border-ink hover:text-ink"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            <span className="mono-label">Refresh</span>
          </button>
        }
      />

      <div className="mt-5">
        <Toolbar>
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder="Search ticket, subject, name or email"
          />
          <FilterSelect
            label="Status"
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: "All" },
              { value: "open", label: "Open + in progress" },
              ...TICKET_STATUSES.map((value) => ({
                value,
                label: value.replace("_", " "),
              })),
            ]}
          />
          <FilterSelect
            label="Priority"
            value={priority}
            onChange={setPriority}
            options={[
              { value: "all", label: "All" },
              ...PRIORITIES.map((value) => ({ value, label: value })),
            ]}
          />
          <span className="mono-label ml-auto text-ink/45">
            {filtered.length} of {tickets.length}
          </span>
        </Toolbar>
      </div>

      {isLoading ? (
        <p className="mono-label mt-6 text-ink/60">Loading tickets...</p>
      ) : isError ? (
        <AdminAlert
          className="mt-5"
          title="Could not load tickets"
          message={errorText(error, "Could not load tickets.")}
          onRetry={onRetry}
        />
      ) : filtered.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            title={tickets.length === 0 ? "No tickets yet" : "No tickets match these filters"}
            description={
              tickets.length === 0
                ? "Customer support conversations will appear here."
                : "Try a different search, status or priority."
            }
          />
        </div>
      ) : (
        <ul className="mt-5 space-y-4">
          {filtered.map((ticket) => (
            <TicketCard key={ticket.id} ticket={ticket} onRefresh={onRefresh} />
          ))}
        </ul>
      )}
    </section>
  );
}

function ReviewCard({ review, onRefresh }: { review: Review; onRefresh: () => void }) {
  const [busy, setBusy] = useState(false);
  const current = reviewStatus(review);

  async function moderate(status: ReviewModerationStatus) {
    setBusy(true);
    try {
      await adminModerateReview(review.id, { status });
      toast.success(`Review ${status}`);
      onRefresh();
    } catch (err) {
      toast.error(errorText(err, "Could not update the review."));
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm("Delete this review?")) return;
    setBusy(true);
    try {
      await adminDeleteReview(review.id);
      toast.success("Review deleted");
      onRefresh();
    } catch (err) {
      toast.error(errorText(err, "Could not delete the review."));
    } finally {
      setBusy(false);
    }
  }

  const tone: Tone =
    current === "approved"
      ? "success"
      : current === "pending"
        ? "warning"
        : current === "flagged"
          ? "warning"
          : "danger";

  return (
    <li className="border border-stone bg-canvas p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-display text-[22px] leading-tight text-ink">{review.title}</p>
            <Badge tone={tone}>{current}</Badge>
          </div>
          <p className="mono-label mt-1 text-ink/55">
            {review.productSlug} · {review.authorName} · {review.rating}★
          </p>
        </div>
        <Stars rating={review.rating} />
      </div>
      <p className="mt-3 text-[14px] leading-relaxed text-ink/70">{review.body}</p>
      <p className="mono-label mt-2 text-ink/40">{formatDateTime(review.createdAt)}</p>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-stone/70 pt-4">
        <button
          type="button"
          onClick={() => void moderate("approved")}
          disabled={busy || current === "approved"}
          className="inline-flex h-9 items-center border border-success/30 bg-success/10 px-3 font-mono text-[10px] uppercase tracking-[0.08em] text-success transition-colors hover:border-success disabled:opacity-40"
        >
          Approve
        </button>
        <button
          type="button"
          onClick={() => void moderate("flagged")}
          disabled={busy || current === "flagged"}
          className="inline-flex h-9 items-center border border-brass/40 bg-brass/10 px-3 font-mono text-[10px] uppercase tracking-[0.08em] text-brass transition-colors hover:border-brass disabled:opacity-40"
        >
          Flag
        </button>
        <button
          type="button"
          onClick={() => void moderate("rejected")}
          disabled={busy || current === "rejected"}
          className="inline-flex h-9 items-center border border-sale/30 bg-sale/10 px-3 font-mono text-[10px] uppercase tracking-[0.08em] text-sale transition-colors hover:border-sale disabled:opacity-40"
        >
          Reject
        </button>
        <button
          type="button"
          onClick={() => void handleDelete()}
          disabled={busy}
          className="mono-label ml-auto text-ink/45 transition-colors hover:text-sale disabled:opacity-40"
        >
          Delete
        </button>
      </div>
    </li>
  );
}

function ReviewsPanel({
  reviews,
  isLoading,
  isError,
  error,
  onRetry,
  onRefresh,
}: {
  reviews: Review[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  onRefresh: () => void;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    return reviews.filter((review) => {
      if (status !== "all" && reviewStatus(review) !== status) return false;
      if (!text) return true;
      return [review.title, review.body, review.authorName, review.productSlug]
        .join(" ")
        .toLowerCase()
        .includes(text);
    });
  }, [reviews, query, status]);

  return (
    <section>
      <SectionIntro
        eyebrow="Customer reviews"
        title="Reviews"
        description="Approve, flag, or reject customer reviews before they shape the storefront."
        actions={
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex h-10 items-center gap-2 border border-stone px-3 text-ink/70 transition-colors hover:border-ink hover:text-ink"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            <span className="mono-label">Refresh</span>
          </button>
        }
      />

      <div className="mt-5">
        <Toolbar>
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder="Search review, author or product"
          />
          <FilterSelect
            label="Status"
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: "All" },
              { value: "pending", label: "Pending" },
              { value: "approved", label: "Approved" },
              { value: "flagged", label: "Flagged" },
              { value: "rejected", label: "Rejected" },
            ]}
          />
          <span className="mono-label ml-auto text-ink/45">
            {filtered.length} of {reviews.length}
          </span>
        </Toolbar>
      </div>

      {isLoading ? (
        <p className="mono-label mt-6 text-ink/60">Loading reviews...</p>
      ) : isError ? (
        <AdminAlert
          className="mt-5"
          title="Could not load reviews"
          message={errorText(error, "Could not load reviews.")}
          onRetry={onRetry}
        />
      ) : filtered.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            title={reviews.length === 0 ? "No reviews yet" : "No reviews match these filters"}
            description={
              reviews.length === 0
                ? "Customer reviews will appear here for moderation."
                : "Try a different search or status."
            }
          />
        </div>
      ) : (
        <ul className="mt-5 space-y-4">
          {filtered.map((review) => (
            <ReviewCard key={review.id} review={review} onRefresh={onRefresh} />
          ))}
        </ul>
      )}
    </section>
  );
}

function Overview({
  summary,
  products,
  orders,
  reviews,
  tickets,
  usersCount,
  go,
  onNewProduct,
}: {
  summary: AdminSummary | undefined;
  products: Territory[];
  orders: AdminOrder[];
  reviews: Review[];
  tickets: SupportTicket[];
  usersCount: number;
  go: (section: AdminSection) => void;
  onNewProduct: () => void;
}) {
  const openOrders = orders.filter(
    (order) => order.status !== "Delivered" && order.status !== "Cancelled",
  );
  const openTickets = tickets.filter(
    (ticket) => ticket.status === "OPEN" || ticket.status === "IN_PROGRESS",
  );
  const pendingReviews = reviews.filter((review) => {
    const status = reviewStatus(review);
    return status === "pending" || status === "flagged";
  });
  const recentOrders = [...orders]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);
  const overdueTickets = tickets.filter((ticket) => ticket.slaOverdue);

  return (
    <section>
      <SectionIntro
        eyebrow="Overview"
        title="Today at the atelier"
        description="A single view of revenue, fulfilment, support, customers and catalog health."
        actions={
          <>
            <button
              type="button"
              onClick={onNewProduct}
              className="inline-flex h-10 items-center gap-2 bg-olive px-4 text-canvas transition-colors hover:bg-ink"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span className="mono-label">New product</span>
            </button>
          </>
        }
      />

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Revenue"
          value={formatPrice(summary?.revenueCents ?? 0)}
          hint="Excluding cancelled"
          tone="success"
        />
        <StatCard
          label="Orders"
          value={summary?.orders ?? orders.length}
          hint={`${openOrders.length} open`}
          tone="info"
          onClick={() => go("orders")}
        />
        <StatCard
          label="Open tickets"
          value={openTickets.length}
          hint={overdueTickets.length > 0 ? `${overdueTickets.length} SLA overdue` : "Within SLA"}
          tone={overdueTickets.length > 0 ? "danger" : "neutral"}
          onClick={() => go("tickets")}
        />
        <StatCard
          label="Reviews to review"
          value={pendingReviews.length}
          hint={`${reviews.length} total`}
          tone={pendingReviews.length > 0 ? "warning" : "neutral"}
          onClick={() => go("reviews")}
        />
        <StatCard
          label="Products"
          value={summary?.products ?? products.length}
          hint={`${summary?.activeProducts ?? products.filter((p) => p.is_active !== false).length} published`}
          onClick={() => go("products")}
        />
        <StatCard
          label="Customers"
          value={usersCount}
          hint="Registered accounts"
          onClick={() => go("users")}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="border border-stone bg-canvas p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <p className="mono-label text-brass">Recent orders</p>
            <button
              type="button"
              onClick={() => go("orders")}
              className="mono-label text-ink/55 transition-colors hover:text-ink"
            >
              View all →
            </button>
          </div>
          {recentOrders.length === 0 ? (
            <p className="mono-label mt-4 text-ink/45">No orders yet.</p>
          ) : (
            <div className="mt-3 divide-y divide-stone">
              {recentOrders.map((order) => (
                <div
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3"
                >
                  <div>
                    <p className="text-[15px] font-medium leading-tight text-ink">
                      {order.orderNumber}
                    </p>
                    <p className="mono-label text-ink/50">
                      {order.fullName} · {formatDate(order.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge tone={orderTone(order.status)}>{orderStatusLabel(order.status)}</Badge>
                    <span className="mono-label text-ink/70">{formatPrice(order.totalCents)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border border-stone bg-canvas p-5">
          <div className="flex items-center justify-between">
            <p className="mono-label text-brass">Support queue</p>
            <button
              type="button"
              onClick={() => go("tickets")}
              className="mono-label text-ink/55 transition-colors hover:text-ink"
            >
              View all →
            </button>
          </div>
          {openTickets.length === 0 ? (
            <p className="mono-label mt-4 text-ink/45">No open tickets.</p>
          ) : (
            <ul className="mt-3 divide-y divide-stone">
              {openTickets.slice(0, 5).map((ticket) => (
                <li key={ticket.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] text-ink">{ticket.subject}</p>
                    <p className="mono-label text-ink/45">{ticket.ticketNumber}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {ticket.slaOverdue && <Badge tone="danger">Overdue</Badge>}
                    <Badge tone={priorityTone(ticket.priority)}>{ticket.priority}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

const NAV: Array<{
  key: AdminSection;
  label: string;
  icon: typeof LayoutDashboard;
  group: string;
}> = [
  { key: "overview", label: "Overview", icon: LayoutDashboard, group: "Studio" },
  { key: "products", label: "Products", icon: Package, group: "Commerce" },
  { key: "orders", label: "Orders", icon: ShoppingCart, group: "Commerce" },
  { key: "users", label: "Users", icon: Users, group: "Customers" },
  { key: "newsletter", label: "Newsletter", icon: Mail, group: "Customers" },
  { key: "content", label: "Content", icon: FileText, group: "Content" },
  { key: "tickets", label: "Tickets", icon: Inbox, group: "Support" },
  { key: "reviews", label: "Reviews", icon: Star, group: "Support" },
];

function AdminPage() {
  const { user, isReady, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [section, setSection] = useState<AdminSection>("overview");
  const [pendingNewProduct, setPendingNewProduct] = useState(false);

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
  const ticketsQuery = useQuery({
    queryKey: ["admin", "tickets"],
    queryFn: adminGetTickets,
    enabled: isAdmin,
  });
  const usersQuery = useQuery({
    queryKey: ["admin", "users"],
    queryFn: adminGetUsers,
    enabled: isAdmin,
  });
  const subscribersQuery = useQuery({
    queryKey: ["admin", "newsletter"],
    queryFn: adminGetSubscribers,
    enabled: isAdmin,
  });

  const products = useMemo(() => productsQuery.data ?? [], [productsQuery.data]);
  const orders = useMemo(() => ordersQuery.data ?? [], [ordersQuery.data]);
  const reviews = useMemo(() => reviewsQuery.data ?? [], [reviewsQuery.data]);
  const tickets = useMemo(() => ticketsQuery.data ?? [], [ticketsQuery.data]);

  const openOrders = orders.filter(
    (order) => order.status !== "Delivered" && order.status !== "Cancelled",
  ).length;
  const openTickets = tickets.filter(
    (ticket) => ticket.status === "OPEN" || ticket.status === "IN_PROGRESS",
  ).length;
  const pendingReviews = reviews.filter((review) => {
    const status = reviewStatus(review);
    return status === "pending" || status === "flagged";
  }).length;

  const counts: Record<AdminSection, number | null> = {
    overview: null,
    products: products.length,
    orders: openOrders,
    tickets: openTickets,
    reviews: pendingReviews,
    content: null,
    users: usersQuery.data?.length ?? null,
    newsletter: subscribersQuery.data?.length ?? null,
  };

  function refreshProducts() {
    void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "summary"] });
    void queryClient.invalidateQueries({ queryKey: ["territories"] });
    broadcastCatalogChange();
  }

  function refreshOrders() {
    void queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "summary"] });
  }

  function refreshReviews() {
    void queryClient.invalidateQueries({ queryKey: ["admin", "reviews"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "summary"] });
  }

  function refreshTickets() {
    void queryClient.invalidateQueries({ queryKey: ["admin", "tickets"] });
  }

  function refreshAll() {
    void queryClient.invalidateQueries({ queryKey: ["admin"] });
    void queryClient.invalidateQueries({ queryKey: ["territories"] });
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
          <h1 className="mt-4 font-display text-[30px] leading-tight text-ink">Admin Studio</h1>
          <p className="mt-3 text-[16px] leading-relaxed text-ink/70">
            {user
              ? "This account does not have administrator access."
              : "Sign in with an administrator account to manage products, orders, and reviews."}
          </p>
          <Link
            to="/account"
            className="mt-6 inline-flex h-12 items-center justify-center rounded-[2px] bg-olive px-8 font-mono text-[12px] uppercase tracking-[0.08em] text-canvas transition-colors hover:bg-ink"
          >
            {user ? "Switch account" : "Sign in"}
          </Link>
        </div>
      </div>
    );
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
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mono-label text-brass">Atelier Console</p>
            <h1 className="mt-3 font-display text-[26px] leading-tight text-ink lg:text-[32px]">
              Admin Studio
            </h1>
            <p className="mt-2 text-[14px] text-ink/55">
              Catalog, orders, customers and content in one place.
            </p>
          </div>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <p className="mono-label text-ink/55">{user.email}</p>
            <button
              type="button"
              onClick={refreshAll}
              className="inline-flex h-9 items-center gap-2 border border-stone px-3 text-ink/70 transition-colors hover:border-ink hover:text-ink"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              <span className="mono-label">Refresh all</span>
            </button>
          </div>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-[210px_1fr]">
          <nav aria-label="Admin sections" className="lg:sticky lg:top-24 lg:self-start">
            <ul className="flex flex-wrap gap-2 lg:flex-col">
              {NAV.map((item, index) => {
                const Icon = item.icon;
                const active = section === item.key;
                const count = counts[item.key];
                const showGroup = index === 0 || NAV[index - 1]?.group !== item.group;
                return (
                  <Fragment key={item.key}>
                    {showGroup && (
                      <li className={cn("hidden shrink-0 lg:block", index > 0 && "pt-3")}>
                        <p className="mono-label px-3 pb-1 text-ink/35">{item.group}</p>
                      </li>
                    )}
                    <li className="shrink-0 lg:shrink">
                      <button
                        type="button"
                        onClick={() => setSection(item.key)}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex w-full items-center gap-2 whitespace-nowrap rounded-[2px] border px-3 py-2.5 text-left transition-colors",
                          active
                            ? "border-olive bg-olive text-canvas"
                            : "border-stone text-ink/70 hover:border-ink hover:text-ink",
                        )}
                      >
                        <Icon className="size-4" aria-hidden="true" />
                        <span className="mono-label">{item.label}</span>
                        {count !== null && count > 0 && (
                          <span
                            className={cn(
                              "ml-auto rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none",
                              active ? "bg-canvas/20 text-canvas" : "bg-canvas-alt text-ink/60",
                            )}
                          >
                            {count}
                          </span>
                        )}
                      </button>
                    </li>
                  </Fragment>
                );
              })}
            </ul>
            <div className="mt-4 flex gap-2">
              <Link
                to="/atlas"
                className="inline-flex h-9 flex-1 items-center justify-center gap-2 border border-stone px-2 text-ink/60 transition-colors hover:border-ink hover:text-ink"
              >
                <Store className="size-4" aria-hidden="true" />
                <span className="mono-label">Storefront</span>
              </Link>
              <Link
                to="/admin-analytics"
                className="inline-flex h-9 flex-1 items-center justify-center gap-2 border border-stone px-2 text-ink/60 transition-colors hover:border-ink hover:text-ink"
              >
                <BarChart3 className="size-4" aria-hidden="true" />
                <span className="mono-label">Analytics</span>
              </Link>
            </div>
          </nav>

          <div className="min-w-0">
            {section === "overview" && (
              <Overview
                summary={summaryQuery.data}
                products={products}
                orders={orders}
                reviews={reviews}
                tickets={tickets}
                usersCount={usersQuery.data?.length ?? 0}
                go={setSection}
                onNewProduct={() => {
                  setSection("products");
                  setPendingNewProduct(true);
                }}
              />
            )}
            {section === "products" && (
              <ProductsPanel
                products={products}
                isLoading={productsQuery.isLoading}
                isError={productsQuery.isError}
                error={productsQuery.error}
                onRetry={() => void productsQuery.refetch()}
                onRefresh={refreshProducts}
                openNew={pendingNewProduct}
                onOpenedNew={() => setPendingNewProduct(false)}
              />
            )}
            {section === "orders" && (
              <OrdersPanel
                orders={orders}
                isLoading={ordersQuery.isLoading}
                isError={ordersQuery.isError}
                error={ordersQuery.error}
                onRetry={() => void ordersQuery.refetch()}
                onRefresh={refreshOrders}
              />
            )}
            {section === "tickets" && (
              <TicketsPanel
                tickets={tickets}
                isLoading={ticketsQuery.isLoading}
                isError={ticketsQuery.isError}
                error={ticketsQuery.error}
                onRetry={() => void ticketsQuery.refetch()}
                onRefresh={refreshTickets}
              />
            )}
            {section === "reviews" && (
              <ReviewsPanel
                reviews={reviews}
                isLoading={reviewsQuery.isLoading}
                isError={reviewsQuery.isError}
                error={reviewsQuery.error}
                onRetry={() => void reviewsQuery.refetch()}
                onRefresh={refreshReviews}
              />
            )}
            {section === "content" && <ContentPanel />}
            {section === "users" && <UsersPanel />}
            {section === "newsletter" && <NewsletterPanel />}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
