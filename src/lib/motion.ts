import type { Variants } from "framer-motion";

export const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;

export const EDITORIAL_VIEWPORT = {
  once: true,
  amount: 0.18,
} as const;

export const revealVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 24,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.6,
      ease: EASE_EDITORIAL,
    },
  },
};

export const staggerContainerVariants: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.08,
    },
  },
};

export const pageTransitionVariants: Variants = {
  initial: { opacity: 0 },
  animate: {
    opacity: 1,
    transition: {
      duration: 0.4,
      ease: EASE_EDITORIAL,
    },
  },
  exit: {
    opacity: 0,
    transition: {
      duration: 0.4,
      ease: EASE_EDITORIAL,
    },
  },
};

export const drawerVariants: Variants = {
  closed: {
    x: "100%",
    transition: { duration: 0.35, ease: EASE_EDITORIAL },
  },
  open: {
    x: 0,
    transition: { duration: 0.4, ease: EASE_EDITORIAL },
  },
};

export const fadeInVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.5, ease: EASE_EDITORIAL } },
};

export const slideUpVariants: Variants = {
  hidden: { opacity: 0, y: 32 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE_EDITORIAL } },
};

export const scaleInVariants: Variants = {
  hidden: { opacity: 0, scale: 0.94 },
  visible: { opacity: 1, scale: 1, transition: { duration: 0.5, ease: EASE_EDITORIAL } },
};

export const cardStaggerVariants: Variants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.06, delayChildren: 0.05 },
  },
};

export const cardRevealVariants: Variants = {
  hidden: { opacity: 0, y: 22, scale: 0.985 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.5, ease: EASE_EDITORIAL },
  },
};

export const mobileMenuVariants: Variants = {
  closed: { opacity: 0, y: -8, height: 0 },
  open: {
    opacity: 1,
    y: 0,
    height: "auto",
    transition: { duration: 0.3, ease: EASE_EDITORIAL },
  },
};

export const heroCopyVariants: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.09, delayChildren: 0.1 } },
};

export const heroItemVariants: Variants = {
  hidden: { opacity: 0, y: 26 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE_EDITORIAL } },
};

export const SPRING_SOFT = { type: "spring", stiffness: 320, damping: 30, mass: 0.7 } as const;
export const SPRING_SNAPPY = { type: "spring", stiffness: 520, damping: 32, mass: 0.6 } as const;
