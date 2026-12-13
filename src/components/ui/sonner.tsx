import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      closeButton
      toastOptions={{
        duration: 7000,
        classNames: {
          toast:
            "group toast !rounded-none !border-stone !bg-canvas !font-sans !text-[13px] !text-ink !shadow-xl",
          error: "!border-sale/50 !bg-canvas !text-sale",
          success: "!border-success/50 !bg-canvas !text-success",
          warning: "!border-brass/50 !bg-canvas !text-brass",
          info: "!border-olive/40 !bg-canvas !text-ink",
          title: "!font-sans !text-[13px] !font-medium",
          description: "!text-[12px] !text-ink/60",
          actionButton: "!rounded-none !bg-olive !font-mono !text-[11px] !text-canvas",
          cancelButton: "!rounded-none !bg-canvas-alt !font-mono !text-[11px] !text-ink",
          closeButton: "!border-stone !bg-canvas !text-ink/60 hover:!text-ink",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
