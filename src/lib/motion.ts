import type { Transition, Variants } from "motion/react";

export const SPRING = {
  tactile: { type: "spring", stiffness: 500, damping: 28, mass: 0.8 },
  bouncy: { type: "spring", stiffness: 380, damping: 18, mass: 1.0 },
  flip: { type: "spring", stiffness: 260, damping: 22, mass: 1.0 },
  gentle: { type: "spring", stiffness: 220, damping: 26, mass: 1.0 },
} as const satisfies Record<string, Transition>;

export const CARD_VARIANTS: Variants = {
  hidden: { opacity: 0, y: 24, scale: 0.86, rotate: -4 },
  visible: { opacity: 1, y: 0, scale: 1, rotate: 0, transition: SPRING.bouncy },
  exit: { opacity: 0, y: -16, scale: 0.88, transition: { duration: 0.16 } },
  mistake: {
    x: [0, -10, 10, -8, 8, -4, 4, 0],
    transition: { duration: 0.36, ease: "easeInOut" },
  },
};

export function getNumberToneClass(value: number): string {
  if (value <= 25) return "bg-num-cool text-ink";
  if (value <= 50) return "bg-num-fresh text-ink";
  if (value <= 75) return "bg-num-warm text-ink";
  return "bg-num-hot text-ink";
}
