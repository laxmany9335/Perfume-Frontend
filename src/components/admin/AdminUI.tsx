import { useId, type ReactNode } from "react";
import { AlertTriangle, Info, Plus, RefreshCw, X } from "lucide-react";
import { cn } from "@/lib/utils";

export function AdminAlert({
  title,
  message,
  tone = "error",
  onRetry,
  onDismiss,
  className,
}: {
  title?: string;
  message: string;
  tone?: "error" | "warning" | "info";
  onRetry?: () => void;
  onDismiss?: () => void;
  className?: string;
}) {
  const Icon = tone === "info" ? Info : AlertTriangle;
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-wrap items-start gap-3 border p-4",
        tone === "error"
          ? "border-sale/40 bg-sale/10"
          : tone === "warning"
            ? "border-brass/40 bg-brass/10"
            : "border-olive/30 bg-olive/10",
        className,
      )}
    >
      <Icon
        className={cn(
          "mt-0.5 size-4 shrink-0",
          tone === "error" ? "text-sale" : tone === "warning" ? "text-brass" : "text-olive",
        )}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <p className="mono-label text-ink">{title ?? "Something went wrong"}</p>
        <p className="mt-1 text-[13px] leading-relaxed text-ink/70">{message}</p>
      </div>
      <div className="flex items-center gap-2">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex h-8 items-center gap-1.5 border border-stone bg-canvas px-2.5 text-ink/70 transition-colors hover:border-ink hover:text-ink"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            <span className="mono-label">Retry</span>
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss message"
            className="inline-flex size-8 items-center justify-center border border-stone bg-canvas text-ink/50 transition-colors hover:border-ink hover:text-ink"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

export function AdminTextArea({
  id,
  label,
  value,
  onChange,
  rows = 4,
  hint,
  placeholder,
  className,
}: {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  hint?: string;
  placeholder?: string;
  className?: string;
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <div className={cn("space-y-2", className)}>
      <label htmlFor={inputId} className="mono-label block text-ink/70">
        {label}
      </label>
      <textarea
        id={inputId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={rows}
        placeholder={placeholder}
        className="w-full border border-stone bg-canvas px-3 py-2.5 font-sans text-[13px] leading-relaxed text-ink outline-none transition-colors placeholder:text-ink/40 focus:border-olive"
      />
      {hint && <p className="text-[11px] leading-relaxed text-ink/45">{hint}</p>}
    </div>
  );
}

export function AdminSelect({
  id,
  label,
  value,
  onChange,
  options,
  hint,
  className,
}: {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  hint?: string;
  className?: string;
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <div className={cn("space-y-2", className)}>
      <label htmlFor={inputId} className="mono-label block text-ink/70">
        {label}
      </label>
      <select
        id={inputId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full border border-stone bg-canvas px-3 font-sans text-[13px] text-ink outline-none transition-colors focus:border-olive"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && <p className="text-[11px] leading-relaxed text-ink/45">{hint}</p>}
    </div>
  );
}

export function AdminIconButton({
  label,
  onClick,
  disabled,
  tone = "neutral",
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: "neutral" | "danger";
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex size-8 items-center justify-center border transition-colors disabled:opacity-30",
        tone === "danger"
          ? "border-sale/30 text-sale hover:border-sale"
          : "border-stone text-ink/55 hover:border-ink hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

export function AdminAddButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-10 items-center gap-2 border border-dashed border-stone px-4 text-ink/65 transition-colors hover:border-ink hover:text-ink"
    >
      <Plus className="size-4" aria-hidden="true" />
      <span className="mono-label">{children}</span>
    </button>
  );
}
