import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  Mail,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Undo2,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import {
  adminDeleteSubscriber,
  adminDeleteUser,
  adminGetContent,
  adminGetSiteContent,
  adminGetSubscribers,
  adminGetUsers,
  adminUpdateContent,
  adminUpdateSiteContent,
  adminUpdateUser,
  type AdminContentKind,
  type AdminSubscriber,
  type AdminUser,
} from "@/lib/admin";
import type { JournalPost, SurveyOption, SurveyStep, WornQuote } from "@/lib/catalog";
import type { SupportFaq } from "@/lib/commerce";
import type { SiteContent } from "@/lib/content";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { EditorialInput } from "@/components/EditorialPrimitives";
import {
  AdminAddButton,
  AdminAlert,
  AdminIconButton,
  AdminSelect,
  AdminTextArea,
} from "@/components/admin/AdminUI";

type ContentTab = "site" | AdminContentKind;

const CONTENT_TABS: Array<{ key: ContentTab; label: string; hint: string }> = [
  { key: "site", label: "Site content", hint: "Hero, navigation, footer, commerce copy" },
  { key: "journal", label: "Journal", hint: "Posts, field notes and essays" },
  { key: "worn-quotes", label: "Worn quotes", hint: "Quotes shown on the storefront" },
  { key: "survey-steps", label: "Survey", hint: "Scent survey questions and weights" },
  { key: "faqs", label: "FAQs", hint: "Support answers" },
];

const FAQ_CATEGORIES = ["Order issue", "Shipping", "Refund", "Payment", "Product", "Other"];

const JOURNAL_IMAGE_KEYS = [
  "journal-monsoon",
  "journal-basalt",
  "journal-maceration",
  "malabar-salt",
  "deccan-cedar",
  "basalt-rain",
  "coorg-neroli",
  "kutch-silt",
];

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function toDraft(tab: ContentTab, data: unknown): unknown {
  return tab === "site" ? JSON.stringify(data, null, 2) : cloneJson(data);
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}`;
}

function updateAt<T>(items: T[], index: number, patch: Partial<T>): T[] {
  return items.map((item, current) => (current === index ? { ...item, ...patch } : item));
}

function removeAt<T>(items: T[], index: number): T[] {
  return items.filter((_, current) => current !== index);
}

function moveAt<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  const [item] = next.splice(index, 1);
  if (item === undefined) return items;
  next.splice(target, 0, item);
  return next;
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function PanelHeader({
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
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="mono-label text-brass">{eyebrow}</p>
        <h2 className="mt-3 font-display text-[24px] leading-tight text-ink">{title}</h2>
        <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-ink/55">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

function ActionButton({
  onClick,
  disabled,
  children,
  tone = "neutral",
}: {
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
  tone?: "neutral" | "primary" | "danger";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex h-10 items-center gap-2 border px-3 transition-colors disabled:opacity-40",
        tone === "primary"
          ? "border-olive bg-olive text-canvas hover:bg-ink"
          : tone === "danger"
            ? "border-sale/30 text-sale hover:border-sale"
            : "border-stone text-ink/70 hover:border-ink hover:text-ink",
      )}
    >
      {children}
    </button>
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

function MiniStat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="border border-stone bg-canvas-alt px-3 py-2.5">
      <p className="mono-label text-ink/45">{label}</p>
      <p className="mt-1 font-display text-[22px] leading-none text-ink">{value}</p>
    </div>
  );
}

function TinyBadge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "success" | "warning" | "danger";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center border px-1.5 py-0.5 font-mono text-[10px] uppercase leading-none tracking-[0.04em]",
        tone === "success"
          ? "border-success/30 bg-success/10 text-success"
          : tone === "warning"
            ? "border-brass/40 bg-brass/10 text-brass"
            : tone === "danger"
              ? "border-sale/30 bg-sale/10 text-sale"
              : "border-stone bg-canvas-alt text-ink/60",
      )}
    >
      {children}
    </span>
  );
}

function SiteContentEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  let parseError = "";
  try {
    JSON.parse(value);
  } catch (error) {
    parseError = error instanceof Error ? error.message : "Invalid JSON";
  }

  return (
    <div className="mt-4">
      {parseError ? (
        <AdminAlert
          tone="warning"
          title="Invalid JSON"
          message={`${parseError}. Fix the highlighted structure before saving.`}
          className="mb-3"
        />
      ) : (
        <div className="mb-3 border border-brass/30 bg-brass/5 p-3">
          <p className="mono-label text-brass">Advanced editor</p>
          <p className="mt-1 text-[12px] leading-relaxed text-ink/60">
            Site content is a nested object. Press Format to clean up indentation, then Save. Keep
            the field names unchanged.
          </p>
        </div>
      )}
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
        aria-label="Site content JSON"
        className="min-h-[520px] w-full border border-stone bg-canvas p-4 font-mono text-[12px] leading-relaxed text-ink outline-none transition-colors focus:border-olive"
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="mono-label text-ink/40">
          {value.length.toLocaleString("en-IN")} characters · JSON
        </p>
        <p className="mono-label text-ink/40">
          Saved content is stored in the cloud and goes live immediately.
        </p>
      </div>
    </div>
  );
}

function FaqEditor({
  value,
  onChange,
}: {
  value: SupportFaq[];
  onChange: (value: SupportFaq[]) => void;
}) {
  function add() {
    onChange([
      ...value,
      {
        id: newId("faq"),
        question: "New question",
        answer: "Add the answer here.",
        category: "General",
      },
    ]);
  }

  return (
    <div className="mt-5 space-y-3">
      {value.length === 0 && (
        <p className="mono-label border border-dashed border-stone px-4 py-8 text-center text-ink/45">
          No FAQs yet. Add the first one below.
        </p>
      )}
      {value.map((faq, index) => (
        <div key={faq.id || index} className="border border-stone bg-canvas p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="mono-label text-brass">FAQ {index + 1}</p>
            <div className="flex items-center gap-1">
              <AdminIconButton
                label="Move FAQ up"
                onClick={() => onChange(moveAt(value, index, -1))}
                disabled={index === 0}
              >
                <ArrowUp className="size-3.5" aria-hidden="true" />
              </AdminIconButton>
              <AdminIconButton
                label="Move FAQ down"
                onClick={() => onChange(moveAt(value, index, 1))}
                disabled={index === value.length - 1}
              >
                <ArrowDown className="size-3.5" aria-hidden="true" />
              </AdminIconButton>
              <AdminIconButton
                label="Delete FAQ"
                tone="danger"
                onClick={() => onChange(removeAt(value, index))}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
              </AdminIconButton>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_180px]">
            <EditorialInput
              id={`faq-question-${index}`}
              label="Question"
              value={faq.question}
              onChange={(event) =>
                onChange(updateAt(value, index, { question: event.target.value }))
              }
            />
            <EditorialInput
              id={`faq-category-${index}`}
              label="Category"
              value={faq.category}
              list="faq-categories"
              onChange={(event) =>
                onChange(updateAt(value, index, { category: event.target.value }))
              }
            />
          </div>
          <AdminTextArea
            id={`faq-answer-${index}`}
            label="Answer"
            value={faq.answer}
            onChange={(answer) => onChange(updateAt(value, index, { answer }))}
            rows={4}
            className="mt-3"
          />
          <p className="mono-label mt-2 text-ink/30">ID: {faq.id}</p>
        </div>
      ))}
      <datalist id="faq-categories">
        {FAQ_CATEGORIES.map((category) => (
          <option key={category} value={category} />
        ))}
      </datalist>
      <AdminAddButton onClick={add}>Add FAQ</AdminAddButton>
    </div>
  );
}

function WornQuotesEditor({
  value,
  onChange,
}: {
  value: WornQuote[];
  onChange: (value: WornQuote[]) => void;
}) {
  function add() {
    onChange([
      ...value,
      {
        id: newId("quote"),
        quote: "New customer quote",
        wearer_name: "Customer name",
        wearer_role: "",
        territory_slug: "",
        territory_name: "",
        sort_order: value.length + 1,
      },
    ]);
  }

  return (
    <div className="mt-5 space-y-3">
      {value.length === 0 && (
        <p className="mono-label border border-dashed border-stone px-4 py-8 text-center text-ink/45">
          No quotes yet. Add the first one below.
        </p>
      )}
      {value.map((quote, index) => (
        <div key={quote.id || index} className="border border-stone bg-canvas p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="mono-label text-brass">Quote {index + 1}</p>
            <div className="flex items-center gap-1">
              <AdminIconButton
                label="Move quote up"
                onClick={() => onChange(moveAt(value, index, -1))}
                disabled={index === 0}
              >
                <ArrowUp className="size-3.5" aria-hidden="true" />
              </AdminIconButton>
              <AdminIconButton
                label="Move quote down"
                onClick={() => onChange(moveAt(value, index, 1))}
                disabled={index === value.length - 1}
              >
                <ArrowDown className="size-3.5" aria-hidden="true" />
              </AdminIconButton>
              <AdminIconButton
                label="Delete quote"
                tone="danger"
                onClick={() => onChange(removeAt(value, index))}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
              </AdminIconButton>
            </div>
          </div>
          <AdminTextArea
            id={`quote-text-${index}`}
            label="Quote"
            value={quote.quote}
            onChange={(text) => onChange(updateAt(value, index, { quote: text }))}
            rows={3}
            className="mt-3"
          />
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <EditorialInput
              id={`quote-name-${index}`}
              label="Wearer name"
              value={quote.wearer_name}
              onChange={(event) =>
                onChange(updateAt(value, index, { wearer_name: event.target.value }))
              }
            />
            <EditorialInput
              id={`quote-role-${index}`}
              label="Wearer role"
              value={quote.wearer_role}
              onChange={(event) =>
                onChange(updateAt(value, index, { wearer_role: event.target.value }))
              }
            />
            <EditorialInput
              id={`quote-slug-${index}`}
              label="Territory slug"
              value={quote.territory_slug}
              placeholder="basalt-rain"
              onChange={(event) =>
                onChange(updateAt(value, index, { territory_slug: event.target.value }))
              }
            />
            <EditorialInput
              id={`quote-territory-${index}`}
              label="Territory name"
              value={quote.territory_name}
              placeholder="Basalt Rain"
              onChange={(event) =>
                onChange(updateAt(value, index, { territory_name: event.target.value }))
              }
            />
            <EditorialInput
              id={`quote-order-${index}`}
              label="Sort order"
              type="number"
              value={quote.sort_order}
              onChange={(event) =>
                onChange(updateAt(value, index, { sort_order: Number(event.target.value) || 0 }))
              }
            />
          </div>
          <p className="mono-label mt-2 text-ink/30">ID: {quote.id}</p>
        </div>
      ))}
      <AdminAddButton onClick={add}>Add quote</AdminAddButton>
    </div>
  );
}

function WeightsEditor({
  weights,
  onChange,
}: {
  weights: Record<string, number>;
  onChange: (value: Record<string, number>) => void;
}) {
  const entries = Object.entries(weights);

  function commit(next: Array<[string, number]>) {
    onChange(Object.fromEntries(next));
  }

  return (
    <div className="mt-2">
      <p className="mono-label text-ink/60">Territory weights</p>
      <p className="mt-1 text-[11px] leading-relaxed text-ink/45">
        Higher numbers push the recommendation toward that territory.
      </p>
      <div className="mt-2 space-y-2">
        {entries.map(([key, weight], index) => (
          <div key={`${key}-${index}`} className="flex items-center gap-2">
            <input
              value={key}
              aria-label={`Territory slug ${index + 1}`}
              onChange={(event) =>
                commit(
                  entries.map(([currentKey, currentWeight], current) =>
                    current === index
                      ? [event.target.value, currentWeight]
                      : [currentKey, currentWeight],
                  ),
                )
              }
              placeholder="territory-slug"
              className="h-9 min-w-0 flex-1 border border-stone bg-canvas px-2 font-mono text-[12px] text-ink outline-none focus:border-olive"
            />
            <input
              type="number"
              value={weight}
              aria-label={`Weight for ${key || `row ${index + 1}`}`}
              onChange={(event) => {
                const parsed = Number(event.target.value);
                commit(
                  entries.map(([currentKey, currentWeight], current) =>
                    current === index
                      ? [currentKey, Number.isFinite(parsed) ? parsed : 0]
                      : [currentKey, currentWeight],
                  ),
                );
              }}
              className="h-9 w-24 border border-stone bg-canvas px-2 font-mono text-[12px] text-ink outline-none focus:border-olive"
            />
            <AdminIconButton
              label={`Remove weight ${index + 1}`}
              tone="danger"
              onClick={() => {
                const next = { ...weights };
                delete next[key];
                onChange(next);
              }}
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
            </AdminIconButton>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() =>
          onChange({
            ...weights,
            [`territory-${Date.now().toString(36)}`]: 1,
          })
        }
        className="mt-2 inline-flex h-8 items-center border border-dashed border-stone px-3 font-mono text-[10px] uppercase tracking-[0.08em] text-ink/60 transition-colors hover:border-ink hover:text-ink"
      >
        Add weight
      </button>
    </div>
  );
}

function SurveyEditor({
  value,
  onChange,
}: {
  value: SurveyStep[];
  onChange: (value: SurveyStep[]) => void;
}) {
  function addStep() {
    onChange([
      ...value,
      {
        stepNumber: String(value.length + 1).padStart(2, "0"),
        prompt: "New survey question",
        subtitle: "",
        options: [
          {
            id: newId("option"),
            label: "New option",
            detail: "",
            weights: {},
          },
        ],
      },
    ]);
  }

  function updateOption(stepIndex: number, optionIndex: number, patch: Partial<SurveyOption>) {
    const step = value[stepIndex];
    if (!step) return;
    onChange(
      updateAt(value, stepIndex, {
        options: updateAt(step.options, optionIndex, patch),
      }),
    );
  }

  return (
    <div className="mt-5 space-y-4">
      {value.length === 0 && (
        <p className="mono-label border border-dashed border-stone px-4 py-8 text-center text-ink/45">
          No survey steps yet. Add the first one below.
        </p>
      )}
      {value.map((step, stepIndex) => (
        <div key={stepIndex} className="border border-stone bg-canvas p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="mono-label text-brass">Step {stepIndex + 1}</p>
            <div className="flex items-center gap-1">
              <AdminIconButton
                label="Move step up"
                onClick={() => onChange(moveAt(value, stepIndex, -1))}
                disabled={stepIndex === 0}
              >
                <ArrowUp className="size-3.5" aria-hidden="true" />
              </AdminIconButton>
              <AdminIconButton
                label="Move step down"
                onClick={() => onChange(moveAt(value, stepIndex, 1))}
                disabled={stepIndex === value.length - 1}
              >
                <ArrowDown className="size-3.5" aria-hidden="true" />
              </AdminIconButton>
              <AdminIconButton
                label="Delete step"
                tone="danger"
                onClick={() => onChange(removeAt(value, stepIndex))}
                disabled={value.length <= 1}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
              </AdminIconButton>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[120px_1fr]">
            <EditorialInput
              id={`survey-number-${stepIndex}`}
              label="Step number"
              value={step.stepNumber}
              onChange={(event) =>
                onChange(updateAt(value, stepIndex, { stepNumber: event.target.value }))
              }
            />
            <EditorialInput
              id={`survey-prompt-${stepIndex}`}
              label="Question"
              value={step.prompt}
              onChange={(event) =>
                onChange(updateAt(value, stepIndex, { prompt: event.target.value }))
              }
            />
          </div>
          <AdminTextArea
            id={`survey-subtitle-${stepIndex}`}
            label="Subtitle"
            value={step.subtitle}
            onChange={(subtitle) => onChange(updateAt(value, stepIndex, { subtitle }))}
            rows={2}
            className="mt-3"
          />

          <div className="mt-4 space-y-3">
            {step.options.map((option, optionIndex) => (
              <div key={optionIndex} className="border border-stone/70 bg-canvas-alt p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="mono-label text-ink/55">Option {optionIndex + 1}</p>
                  <AdminIconButton
                    label="Delete option"
                    tone="danger"
                    onClick={() =>
                      onChange(
                        updateAt(value, stepIndex, {
                          options: removeAt(step.options, optionIndex),
                        }),
                      )
                    }
                    disabled={step.options.length <= 1}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </AdminIconButton>
                </div>
                <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <EditorialInput
                    id={`survey-option-label-${stepIndex}-${optionIndex}`}
                    label="Label"
                    value={option.label}
                    onChange={(event) =>
                      updateOption(stepIndex, optionIndex, { label: event.target.value })
                    }
                  />
                  <EditorialInput
                    id={`survey-option-id-${stepIndex}-${optionIndex}`}
                    label="Option ID"
                    value={option.id}
                    onChange={(event) =>
                      updateOption(stepIndex, optionIndex, { id: event.target.value })
                    }
                  />
                </div>
                <AdminTextArea
                  id={`survey-option-detail-${stepIndex}-${optionIndex}`}
                  label="Detail"
                  value={option.detail}
                  onChange={(detail) => updateOption(stepIndex, optionIndex, { detail })}
                  rows={2}
                  className="mt-2"
                />
                <WeightsEditor
                  weights={option.weights}
                  onChange={(weights) => updateOption(stepIndex, optionIndex, { weights })}
                />
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              onChange(
                updateAt(value, stepIndex, {
                  options: [
                    ...step.options,
                    {
                      id: newId("option"),
                      label: "New option",
                      detail: "",
                      weights: {},
                    },
                  ],
                }),
              )
            }
            className="mt-3 inline-flex h-9 items-center border border-dashed border-stone px-3 font-mono text-[10px] uppercase tracking-[0.08em] text-ink/60 transition-colors hover:border-ink hover:text-ink"
          >
            Add option
          </button>
        </div>
      ))}
      <AdminAddButton onClick={addStep}>Add survey step</AdminAddButton>
    </div>
  );
}

function JournalEditor({
  value,
  onChange,
}: {
  value: JournalPost[];
  onChange: (value: JournalPost[]) => void;
}) {
  function add() {
    const stamp = new Date().toISOString().slice(0, 10);
    onChange([
      ...value,
      {
        id: newId("post"),
        slug: newId("new-journal-post"),
        title: "New journal post",
        subtitle: "",
        category: "FIELD NOTE",
        reading_time_minutes: 3,
        published_date: stamp,
        coordinates: "",
        image_key: "journal-monsoon",
        excerpt: "",
        pull_quote: "",
        body_paragraphs: [],
        sort_order: value.length + 1,
      },
    ]);
  }

  return (
    <div className="mt-5 space-y-4">
      {value.length === 0 && (
        <p className="mono-label border border-dashed border-stone px-4 py-8 text-center text-ink/45">
          No journal posts yet. Add the first one below.
        </p>
      )}
      {value.map((post, index) => (
        <div key={post.id || index} className="border border-stone bg-canvas p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="mono-label text-brass">Post {index + 1}</p>
            <div className="flex items-center gap-1">
              <AdminIconButton
                label="Move post up"
                onClick={() => onChange(moveAt(value, index, -1))}
                disabled={index === 0}
              >
                <ArrowUp className="size-3.5" aria-hidden="true" />
              </AdminIconButton>
              <AdminIconButton
                label="Move post down"
                onClick={() => onChange(moveAt(value, index, 1))}
                disabled={index === value.length - 1}
              >
                <ArrowDown className="size-3.5" aria-hidden="true" />
              </AdminIconButton>
              <AdminIconButton
                label="Delete post"
                tone="danger"
                onClick={() => onChange(removeAt(value, index))}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
              </AdminIconButton>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <EditorialInput
              id={`post-title-${index}`}
              label="Title"
              value={post.title}
              onChange={(event) => onChange(updateAt(value, index, { title: event.target.value }))}
            />
            <EditorialInput
              id={`post-slug-${index}`}
              label="URL slug"
              value={post.slug}
              onChange={(event) => onChange(updateAt(value, index, { slug: event.target.value }))}
            />
            <EditorialInput
              id={`post-subtitle-${index}`}
              label="Subtitle"
              value={post.subtitle}
              onChange={(event) =>
                onChange(updateAt(value, index, { subtitle: event.target.value }))
              }
            />
            <EditorialInput
              id={`post-category-${index}`}
              label="Category"
              value={post.category}
              onChange={(event) =>
                onChange(updateAt(value, index, { category: event.target.value }))
              }
            />
            <EditorialInput
              id={`post-reading-${index}`}
              label="Reading time (minutes)"
              type="number"
              min={0}
              value={post.reading_time_minutes}
              onChange={(event) =>
                onChange(
                  updateAt(value, index, {
                    reading_time_minutes: Number(event.target.value) || 0,
                  }),
                )
              }
            />
            <EditorialInput
              id={`post-date-${index}`}
              label="Published date"
              type="date"
              value={post.published_date}
              onChange={(event) =>
                onChange(updateAt(value, index, { published_date: event.target.value }))
              }
            />
            <EditorialInput
              id={`post-coordinates-${index}`}
              label="Coordinates"
              value={post.coordinates}
              onChange={(event) =>
                onChange(updateAt(value, index, { coordinates: event.target.value }))
              }
            />
            <EditorialInput
              id={`post-image-${index}`}
              label="Image key"
              value={post.image_key}
              list="journal-image-keys"
              onChange={(event) =>
                onChange(updateAt(value, index, { image_key: event.target.value }))
              }
            />
            <EditorialInput
              id={`post-order-${index}`}
              label="Sort order"
              type="number"
              value={post.sort_order}
              onChange={(event) =>
                onChange(updateAt(value, index, { sort_order: Number(event.target.value) || 0 }))
              }
            />
          </div>

          <AdminTextArea
            id={`post-excerpt-${index}`}
            label="Excerpt"
            value={post.excerpt}
            onChange={(excerpt) => onChange(updateAt(value, index, { excerpt }))}
            rows={2}
            className="mt-3"
          />
          <AdminTextArea
            id={`post-quote-${index}`}
            label="Pull quote"
            value={post.pull_quote}
            onChange={(pull_quote) => onChange(updateAt(value, index, { pull_quote }))}
            rows={2}
            className="mt-3"
          />
          <AdminTextArea
            id={`post-body-${index}`}
            label="Body"
            value={post.body_paragraphs.join("\n\n")}
            onChange={(body) =>
              onChange(
                updateAt(value, index, {
                  body_paragraphs: body.split(/\n{2,}/),
                }),
              )
            }
            rows={8}
            hint="Separate paragraphs with a blank line."
            className="mt-3"
          />
          <p className="mono-label mt-2 text-ink/30">
            ID: {post.id} · {post.body_paragraphs.length} paragraph
            {post.body_paragraphs.length === 1 ? "" : "s"}
          </p>
        </div>
      ))}
      <datalist id="journal-image-keys">
        {JOURNAL_IMAGE_KEYS.map((key) => (
          <option key={key} value={key} />
        ))}
      </datalist>
      <AdminAddButton onClick={add}>Add journal post</AdminAddButton>
    </div>
  );
}

export function ContentPanel() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<ContentTab>("site");
  const [draft, setDraft] = useState<unknown>(null);
  const [savedDraft, setSavedDraft] = useState<unknown>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const loadedTabRef = useRef<ContentTab | null>(null);

  const query = useQuery({
    queryKey: ["admin", "content", tab],
    queryFn: () => (tab === "site" ? adminGetSiteContent() : adminGetContent(tab)),
  });

  useEffect(() => {
    if (query.data === undefined) return;
    if (loadedTabRef.current === tab) return;
    loadedTabRef.current = tab;
    setDraft(toDraft(tab, query.data));
    setSavedDraft(toDraft(tab, query.data));
    setError("");
  }, [query.data, tab]);

  const activeTab = CONTENT_TABS.find((entry) => entry.key === tab);
  const dirty =
    draft !== null && savedDraft !== null && JSON.stringify(draft) !== JSON.stringify(savedDraft);

  let jsonError = "";
  if (tab === "site" && typeof draft === "string") {
    try {
      JSON.parse(draft);
    } catch (parseError) {
      jsonError = parseError instanceof Error ? parseError.message : "Invalid JSON";
    }
  }

  function selectTab(next: ContentTab) {
    if (next === tab) return;
    if (dirty && !window.confirm("Discard unsaved changes?")) return;
    loadedTabRef.current = null;
    setTab(next);
    setDraft(null);
    setSavedDraft(null);
    setError("");
  }

  function formatDraft() {
    if (tab !== "site" || typeof draft !== "string") return;
    try {
      setDraft(JSON.stringify(JSON.parse(draft), null, 2));
      setError("");
      toast.success("JSON formatted");
    } catch (formatError) {
      const message = formatError instanceof Error ? formatError.message : "Invalid JSON";
      setError(`Could not format JSON: ${message}`);
      toast.error("Could not format JSON");
    }
  }

  async function reload() {
    if (dirty && !window.confirm("Discard unsaved changes and reload from the server?")) return;
    const result = await query.refetch();
    if (result.error) {
      setError(errorMessage(result.error, "Could not reload this content."));
      return;
    }
    if (result.data !== undefined) {
      setDraft(toDraft(tab, result.data));
      setSavedDraft(toDraft(tab, result.data));
      setError("");
    }
  }

  async function save() {
    if (draft === null) return;
    setError("");

    let payload: unknown = draft;
    if (tab === "site") {
      if (typeof draft !== "string") return;
      try {
        payload = JSON.parse(draft);
      } catch (parseError) {
        const message = parseError instanceof Error ? parseError.message : "Invalid JSON";
        setError(`Could not save: ${message}`);
        toast.error("Could not save: invalid JSON");
        return;
      }
    }

    setBusy(true);
    try {
      const result =
        tab === "site"
          ? await adminUpdateSiteContent(payload as SiteContent)
          : await adminUpdateContent(tab, payload);
      const next = toDraft(tab, result ?? payload);
      setDraft(next);
      setSavedDraft(next);
      queryClient.setQueryData(["admin", "content", tab], cloneJson(result ?? payload));
      if (tab === "site") await queryClient.invalidateQueries({ queryKey: ["site_content"] });
      if (tab === "journal") await queryClient.invalidateQueries({ queryKey: ["journal_posts"] });
      if (tab === "worn-quotes") await queryClient.invalidateQueries({ queryKey: ["worn_quotes"] });
      if (tab === "survey-steps")
        await queryClient.invalidateQueries({ queryKey: ["survey_steps"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "content", tab] });
      toast.success(`${activeTab?.label ?? "Content"} saved`);
    } catch (saveError) {
      const message = errorMessage(saveError, "Could not save the content.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <PanelHeader
        eyebrow="Content desk"
        title="Store content"
        description="Edit the storefront without touching code. Changes are saved to the cloud database and go live immediately."
        actions={
          <>
            <ActionButton onClick={() => void reload()} disabled={query.isFetching}>
              <RefreshCw className={cn("size-4", query.isFetching && "animate-spin")} />
              <span className="mono-label">Reload</span>
            </ActionButton>
            {tab === "site" && (
              <ActionButton onClick={formatDraft} disabled={typeof draft !== "string" || !draft}>
                <span className="mono-label">Format</span>
              </ActionButton>
            )}
            <ActionButton
              onClick={() => {
                if (savedDraft !== null) {
                  setDraft(cloneJson(savedDraft));
                  setError("");
                }
              }}
              disabled={!dirty || busy}
            >
              <Undo2 className="size-4" />
              <span className="mono-label">Discard</span>
            </ActionButton>
            <ActionButton
              tone="primary"
              onClick={() => void save()}
              disabled={busy || query.isLoading || draft === null || !dirty || Boolean(jsonError)}
            >
              <Save className="size-4" />
              <span className="mono-label">{busy ? "Saving..." : "Save changes"}</span>
            </ActionButton>
          </>
        }
      />

      {dirty && <p className="mono-label mt-3 text-brass">Unsaved changes</p>}

      {error && (
        <AdminAlert
          className="mt-4"
          title="Could not complete that change"
          message={error}
          onDismiss={() => setError("")}
        />
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        {CONTENT_TABS.map((entry) => (
          <button
            key={entry.key}
            type="button"
            onClick={() => selectTab(entry.key)}
            className={cn(
              "border px-3 py-2 text-left transition-colors",
              tab === entry.key
                ? "border-olive bg-olive text-canvas"
                : "border-stone text-ink/65 hover:border-ink hover:text-ink",
            )}
          >
            <span className="mono-label block">{entry.label}</span>
            <span
              className={cn(
                "mt-0.5 block text-[11px]",
                tab === entry.key ? "text-canvas/70" : "text-ink/40",
              )}
            >
              {entry.hint}
            </span>
          </button>
        ))}
      </div>

      {query.isLoading ? (
        <p className="mono-label mt-6 text-ink/60">Loading content...</p>
      ) : query.isError ? (
        <AdminAlert
          className="mt-5"
          title="Could not load content"
          message={errorMessage(query.error, "Could not load this content.")}
          onRetry={() => void reload()}
        />
      ) : draft === null ? (
        <p className="mono-label mt-6 text-ink/60">Preparing editor...</p>
      ) : tab === "site" && typeof draft === "string" ? (
        <SiteContentEditor value={draft} onChange={setDraft} />
      ) : tab === "faqs" ? (
        <FaqEditor value={asArray<SupportFaq>(draft)} onChange={setDraft} />
      ) : tab === "worn-quotes" ? (
        <WornQuotesEditor value={asArray<WornQuote>(draft)} onChange={setDraft} />
      ) : tab === "survey-steps" ? (
        <SurveyEditor value={asArray<SurveyStep>(draft)} onChange={setDraft} />
      ) : (
        <JournalEditor value={asArray<JournalPost>(draft)} onChange={setDraft} />
      )}
    </section>
  );
}

export function UsersPanel() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [queryText, setQueryText] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "admin" | "customer">("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<{ id: string; fullName: string; phone: string } | null>(
    null,
  );
  const [savingEdit, setSavingEdit] = useState(false);

  const query = useQuery({ queryKey: ["admin", "users"], queryFn: adminGetUsers });

  async function update(
    id: string,
    patch: {
      fullName?: string;
      phone?: string;
      role?: "customer" | "admin";
      emailVerified?: boolean;
    },
    successMessage: string,
  ) {
    setBusyId(id);
    setError("");
    try {
      await adminUpdateUser(id, patch);
      await queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      toast.success(successMessage);
      return true;
    } catch (updateError) {
      const message = errorMessage(updateError, "Could not update the user.");
      setError(message);
      toast.error(message);
      return false;
    } finally {
      setBusyId(null);
    }
  }

  async function remove(entry: AdminUser) {
    if (!window.confirm(`Delete ${entry.email}? Their active sessions will be revoked.`)) return;
    setBusyId(entry.id);
    setError("");
    try {
      await adminDeleteUser(entry.id);
      await queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      toast.success("User deleted");
    } catch (deleteError) {
      const message = errorMessage(deleteError, "Could not delete the user.");
      setError(message);
      toast.error(message);
    } finally {
      setBusyId(null);
    }
  }

  async function saveEdit() {
    if (!editing) return;
    if (editing.fullName.trim().length === 0) {
      setError("Full name cannot be empty.");
      return;
    }
    setSavingEdit(true);
    const ok = await update(
      editing.id,
      { fullName: editing.fullName.trim(), phone: editing.phone.trim() },
      "User details updated",
    );
    setSavingEdit(false);
    if (ok) setEditing(null);
  }

  const users = query.data ?? [];
  const text = queryText.trim().toLowerCase();
  const filtered = users.filter((entry) => {
    if (roleFilter !== "all" && entry.role !== roleFilter) return false;
    if (!text) return true;
    return [entry.fullName, entry.email, entry.phone]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(text);
  });
  const admins = users.filter((entry) => entry.role === "admin").length;
  const verified = users.filter((entry) => entry.emailVerified).length;

  return (
    <section>
      <PanelHeader
        eyebrow="Accounts"
        title="Users"
        description="Find any customer, fix their details, grant admin access, verify an email, or remove an account."
        actions={
          <ActionButton onClick={() => void query.refetch()} disabled={query.isFetching}>
            <RefreshCw className={cn("size-4", query.isFetching && "animate-spin")} />
            <span className="mono-label">Refresh</span>
          </ActionButton>
        }
      />

      <div className="mt-4 grid grid-cols-3 gap-2">
        <MiniStat label="Accounts" value={users.length} />
        <MiniStat label="Admins" value={admins} />
        <MiniStat label="Verified" value={verified} />
      </div>

      {error && (
        <AdminAlert
          className="mt-4"
          title="User update failed"
          message={error}
          onDismiss={() => setError("")}
        />
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <SearchBox
          value={queryText}
          onChange={setQueryText}
          placeholder="Search name, email, or phone"
        />
        <label className="flex h-10 items-center gap-2 border border-stone bg-canvas px-2">
          <span className="mono-label text-ink/45">Role</span>
          <select
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value as "all" | "admin" | "customer")}
            className="h-full bg-transparent font-mono text-[11px] uppercase tracking-[0.08em] text-ink outline-none"
          >
            <option value="all">All</option>
            <option value="admin">Admin</option>
            <option value="customer">Customer</option>
          </select>
        </label>
        <span className="mono-label ml-auto text-ink/45">
          {filtered.length} of {users.length}
        </span>
      </div>

      {query.isLoading ? (
        <p className="mono-label mt-6 text-ink/60">Loading users...</p>
      ) : query.isError ? (
        <AdminAlert
          className="mt-5"
          title="Could not load users"
          message={errorMessage(query.error, "Could not load users.")}
          onRetry={() => void query.refetch()}
        />
      ) : filtered.length === 0 ? (
        <p className="mono-label mt-6 text-ink/50">
          {users.length === 0 ? "No users yet." : "No users match this search."}
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-stone border border-stone">
          {filtered.map((entry) => {
            const isSelf = entry.id === user?.id;
            const busy = busyId === entry.id;
            const isEditing = editing?.id === entry.id;
            const initial = (entry.fullName || entry.email).trim().charAt(0).toUpperCase();
            return (
              <li key={entry.id} className="bg-canvas p-4">
                <div className="flex flex-wrap items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-olive/10 font-display text-[18px] text-olive">
                    {initial || <UserRound className="size-4" aria-hidden="true" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-[15px] text-ink">
                        {entry.fullName || "Unnamed customer"}
                      </p>
                      {isSelf && <TinyBadge tone="warning">You</TinyBadge>}
                      <TinyBadge tone={entry.role === "admin" ? "success" : "neutral"}>
                        {entry.role}
                      </TinyBadge>
                      <TinyBadge tone={entry.emailVerified ? "success" : "warning"}>
                        {entry.emailVerified ? "Verified" : "Unverified"}
                      </TinyBadge>
                    </div>
                    <p className="mono-label mt-1 text-ink/50">{entry.email}</p>
                    <p className="mono-label mt-1 text-ink/35">
                      Joined {formatDate(entry.createdAt)}
                      {entry.lastLoginAt ? ` · Last login ${formatDate(entry.lastLoginAt)}` : ""}
                      {entry.phone ? ` · ${entry.phone}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setEditing(
                          isEditing
                            ? null
                            : { id: entry.id, fullName: entry.fullName, phone: entry.phone ?? "" },
                        )
                      }
                      disabled={busy}
                      className="inline-flex h-9 items-center gap-1.5 border border-stone px-3 font-mono text-[10px] uppercase tracking-[0.08em] text-ink/65 transition-colors hover:border-ink hover:text-ink disabled:opacity-40"
                    >
                      Edit
                    </button>
                    <select
                      value={entry.role}
                      disabled={isSelf || busy}
                      onChange={(event) =>
                        void update(
                          entry.id,
                          { role: event.target.value === "admin" ? "admin" : "customer" },
                          "Role updated",
                        )
                      }
                      aria-label={`Role for ${entry.email}`}
                      className="h-9 border border-stone bg-canvas px-2 font-mono text-[11px] uppercase tracking-[0.08em] text-ink disabled:opacity-40"
                    >
                      <option value="customer">Customer</option>
                      <option value="admin">Admin</option>
                    </select>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void update(
                          entry.id,
                          { emailVerified: !entry.emailVerified },
                          entry.emailVerified ? "Email marked unverified" : "Email verified",
                        )
                      }
                      className={cn(
                        "inline-flex h-9 items-center border px-3 font-mono text-[10px] uppercase tracking-[0.08em] transition-colors disabled:opacity-40",
                        entry.emailVerified
                          ? "border-success/30 bg-success/10 text-success"
                          : "border-brass/40 bg-brass/10 text-brass",
                      )}
                    >
                      {entry.emailVerified ? "Verified" : "Verify"}
                    </button>
                    <button
                      type="button"
                      disabled={isSelf || busy}
                      onClick={() => void remove(entry)}
                      className="inline-flex h-9 items-center gap-1.5 border border-sale/30 px-3 font-mono text-[10px] uppercase tracking-[0.08em] text-sale transition-colors hover:border-sale disabled:opacity-30"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </div>

                {isEditing && editing && (
                  <div className="mt-3 border-t border-stone pt-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <EditorialInput
                        id={`user-name-${entry.id}`}
                        label="Full name"
                        value={editing.fullName}
                        onChange={(event) =>
                          setEditing({ ...editing, fullName: event.target.value })
                        }
                      />
                      <EditorialInput
                        id={`user-phone-${entry.id}`}
                        label="Phone"
                        value={editing.phone}
                        onChange={(event) => setEditing({ ...editing, phone: event.target.value })}
                      />
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void saveEdit()}
                        disabled={savingEdit}
                        className="inline-flex h-9 items-center gap-1.5 bg-olive px-3 font-mono text-[10px] uppercase tracking-[0.08em] text-canvas transition-colors hover:bg-ink disabled:opacity-50"
                      >
                        <Save className="size-3.5" aria-hidden="true" />
                        {savingEdit ? "Saving..." : "Save details"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(null)}
                        disabled={savingEdit}
                        className="inline-flex h-9 items-center border border-stone px-3 font-mono text-[10px] uppercase tracking-[0.08em] text-ink/65 transition-colors hover:border-ink hover:text-ink disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function exportSubscribers(rows: AdminSubscriber[]) {
  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const csv = [
    "email,subscribed_at",
    ...rows.map((row) => `${escape(row.email)},${escape(row.createdAt)}`),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "ogoff-newsletter.csv";
  link.click();
  URL.revokeObjectURL(url);
}

export function NewsletterPanel() {
  const queryClient = useQueryClient();
  const [queryText, setQueryText] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const query = useQuery({ queryKey: ["admin", "newsletter"], queryFn: adminGetSubscribers });

  async function remove(entry: AdminSubscriber) {
    if (!window.confirm(`Remove ${entry.email} from the newsletter?`)) return;
    setBusyId(entry.id);
    setError("");
    try {
      await adminDeleteSubscriber(entry.id);
      await queryClient.invalidateQueries({ queryKey: ["admin", "newsletter"] });
      toast.success("Subscriber removed");
    } catch (deleteError) {
      const message = errorMessage(deleteError, "Could not remove the subscriber.");
      setError(message);
      toast.error(message);
    } finally {
      setBusyId(null);
    }
  }

  async function copyEmails(rows: AdminSubscriber[]) {
    if (rows.length === 0) return;
    try {
      await navigator.clipboard.writeText(rows.map((row) => row.email).join(", "));
      toast.success(`${rows.length} email${rows.length === 1 ? "" : "s"} copied`);
    } catch {
      setError("Could not copy to the clipboard. Your browser may have blocked access.");
      toast.error("Could not copy emails");
    }
  }

  const subscribers = [...(query.data ?? [])].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  const text = queryText.trim().toLowerCase();
  const filtered = subscribers.filter((entry) => entry.email.toLowerCase().includes(text));

  return (
    <section>
      <PanelHeader
        eyebrow="Dispatch list"
        title="Newsletter"
        description="Every email captured by the storefront. Search, copy, export, or remove an address."
        actions={
          <>
            <ActionButton
              onClick={() => void copyEmails(filtered)}
              disabled={filtered.length === 0}
            >
              <Copy className="size-4" />
              <span className="mono-label">Copy emails</span>
            </ActionButton>
            <ActionButton
              onClick={() => exportSubscribers(filtered)}
              disabled={filtered.length === 0}
            >
              <Download className="size-4" />
              <span className="mono-label">Export CSV</span>
            </ActionButton>
            <ActionButton onClick={() => void query.refetch()} disabled={query.isFetching}>
              <RefreshCw className={cn("size-4", query.isFetching && "animate-spin")} />
              <span className="mono-label">Refresh</span>
            </ActionButton>
          </>
        }
      />

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <MiniStat label="Subscribers" value={subscribers.length} />
        <MiniStat label="Showing" value={filtered.length} />
        <MiniStat
          label="Latest"
          value={
            subscribers[0] ? (
              formatDate(subscribers[0].createdAt)
            ) : (
              <span className="text-[16px]">—</span>
            )
          }
        />
      </div>

      {error && (
        <AdminAlert
          className="mt-4"
          title="Newsletter action failed"
          message={error}
          onDismiss={() => setError("")}
        />
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <SearchBox
          value={queryText}
          onChange={setQueryText}
          placeholder="Search subscriber email"
        />
        <span className="mono-label ml-auto text-ink/45">
          {filtered.length} of {subscribers.length}
        </span>
      </div>

      {query.isLoading ? (
        <p className="mono-label mt-6 text-ink/60">Loading subscribers...</p>
      ) : query.isError ? (
        <AdminAlert
          className="mt-5"
          title="Could not load subscribers"
          message={errorMessage(query.error, "Could not load subscribers.")}
          onRetry={() => void query.refetch()}
        />
      ) : filtered.length === 0 ? (
        <div className="mt-5 border border-dashed border-stone bg-canvas-alt px-6 py-10 text-center">
          <Mail className="mx-auto size-5 text-ink/35" aria-hidden="true" />
          <p className="mt-2 font-display text-[22px] text-ink">
            {subscribers.length === 0 ? "No subscribers yet" : "No matches"}
          </p>
          <p className="mt-1 text-[13px] text-ink/55">
            {subscribers.length === 0
              ? "Storefront signups will appear here."
              : "Try a different email search."}
          </p>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-stone border border-stone">
          {filtered.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-center gap-3 bg-canvas p-4">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] text-ink">{entry.email}</p>
                <p className="mono-label mt-1 text-ink/35">
                  Subscribed {formatDate(entry.createdAt)}
                </p>
              </div>
              <button
                type="button"
                disabled={busyId === entry.id}
                onClick={() => void remove(entry)}
                className="inline-flex h-9 items-center gap-1.5 border border-sale/30 px-3 font-mono text-[10px] uppercase tracking-[0.08em] text-sale transition-colors hover:border-sale disabled:opacity-40"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
