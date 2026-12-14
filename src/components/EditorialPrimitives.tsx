import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { getProductAsset } from "@/lib/media";

interface EditorialButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary";
  fullWidth?: boolean;
}

export function EditorialButton({
  variant = "primary",
  fullWidth = false,
  className,
  type = "button",
  ...props
}: EditorialButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex h-12 items-center justify-center gap-2 rounded-sm px-8 text-[11px] font-medium uppercase tracking-[0.16em] shadow-soft transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary"
          ? "bg-olive text-canvas hover:bg-ink"
          : "border border-ink bg-transparent text-ink hover:bg-ink hover:text-canvas",
        fullWidth && "w-full",
        className,
      )}
      {...props}
    />
  );
}

interface EditorialInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string | undefined;
}

export function EditorialInput({ label, error, id, className, ...props }: EditorialInputProps) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="mono-label block text-ink/70">
        {label}
      </label>
      <input
        id={id}
        className={cn(
          "h-12 w-full rounded-sm border border-transparent bg-stone px-4 font-sans text-[15px] text-ink placeholder:text-ink/50 transition-colors duration-200 focus:border-olive focus:outline-none",
          error && "border-ink",
          className,
        )}
        {...props}
      />
      {error && (
        <p role="alert" className="font-mono text-[11px] text-ink">
          {error}
        </p>
      )}
    </div>
  );
}

export function EditorialTag({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center border border-brass px-[10px] py-[4px] font-mono text-[11px] uppercase leading-none tracking-[0.08em] text-brass",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function EditorialImage({
  imageKey,
  imageUrl,
  alt,
  aspectClass = "aspect-[4/5]",
  priority = false,
  width = 1200,
  className,
}: {
  imageKey: string;
  imageUrl?: string | undefined;
  alt?: string | undefined;
  aspectClass?: string;
  priority?: boolean;
  width?: number | undefined;
  className?: string;
}) {
  const asset = getProductAsset({ imageUrl, imageKey, alt, width });
  return (
    <div className={cn("editorial-grain bg-stone/50", aspectClass, className)}>
      <img
        src={asset.src}
        alt={asset.alt}
        width={asset.width}
        height={asset.height}
        loading={priority ? "eager" : "lazy"}
        decoding={priority ? "sync" : "async"}
        fetchPriority={priority ? "high" : "auto"}
        className="size-full object-cover"
      />
    </div>
  );
}
