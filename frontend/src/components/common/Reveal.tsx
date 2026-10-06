import type { CSSProperties, ReactNode } from "react";
import { useReveal } from "../../hooks/useMotion";

interface RevealProps {
  children: ReactNode;
  /** Stagger delay in ms (0–260). Purely presentational. */
  delay?: number;
  className?: string;
  as?: "div" | "section" | "article" | "li";
}

/**
 * One-shot scroll reveal (opacity 0→1, translateY 12px→0). Triggered once
 * via IntersectionObserver; reduced-motion users see content instantly.
 */
export function Reveal({ children, delay = 0, className = "", as = "div" }: RevealProps) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { ref, visible } = useReveal<any>();
  const Tag = as as "div";
  const style = { "--pf-reveal-delay": `${delay}ms` } as CSSProperties;

  return (
    <Tag
      ref={ref}
      style={style}
      className={`pf-reveal${visible ? " is-visible" : ""}${className ? ` ${className}` : ""}`}
    >
      {children}
    </Tag>
  );
}
