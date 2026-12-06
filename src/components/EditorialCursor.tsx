import { useEffect, useState } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";

/**
 * Custom small desktop cursor: olive dot that expands to a brass ring
 * on clickable items only. Automatically disabled on touch devices and
 * when prefers-reduced-motion is enabled.
 */
export function EditorialCursor() {
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [interactive, setInteractive] = useState(false);

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);
  const smoothX = useSpring(mouseX, { stiffness: 420, damping: 34, mass: 0.4 });
  const smoothY = useSpring(mouseY, { stiffness: 420, damping: 34, mass: 0.4 });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const pointerFine = window.matchMedia("(pointer: fine)").matches;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!pointerFine || reducedMotion) return;

    setEnabled(true);

    const onMove = (event: MouseEvent) => {
      mouseX.set(event.clientX);
      mouseY.set(event.clientY);
      setVisible(true);

      const target = event.target as HTMLElement | null;
      const clickable = target?.closest(
        'a, button, [role="button"], input, select, textarea, label[for], [data-cursor="interactive"]',
      );
      setInteractive(Boolean(clickable));
    };

    const onLeave = () => setVisible(false);

    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [mouseX, mouseY]);

  if (!enabled) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ x: smoothX, y: smoothY }}
      animate={{
        opacity: visible ? 1 : 0,
        width: interactive ? 28 : 9,
        height: interactive ? 28 : 9,
        marginLeft: interactive ? -14 : -4.5,
        marginTop: interactive ? -14 : -4.5,
        backgroundColor: interactive ? "transparent" : "var(--olive)",
        borderColor: interactive ? "var(--brass)" : "transparent",
        borderWidth: interactive ? 1.5 : 0,
      }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="pointer-events-none fixed left-0 top-0 z-[90] rounded-full"
    />
  );
}
