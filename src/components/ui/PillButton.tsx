import * as React from "react";
import TransitionLink from "@/components/ui/TransitionLink";
import { prefetchRoute, useTrajectoryPrefetch } from "@/lib/prefetch";

interface PillButtonProps {
  variant?: "primary-light" | "secondary-dark";
  href?: string;
  type?: "button" | "submit";
  external?: boolean;
  className?: string;
  ariaLabel?: string;
  onClick?: React.MouseEventHandler<HTMLElement>;
  children: React.ReactNode;
}

const baseStyles =
  "group relative inline-flex items-center justify-center gap-1.5 h-[38px] px-4 rounded-[10px] font-hero-sans text-[14px] font-medium leading-none tracking-[-0.005em] transition-[background-color,color,border-color,transform] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] select-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d1c5ad] hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.97] after:content-[''] after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:opacity-0 hover:after:opacity-100 after:transition-opacity after:duration-160";

export default function PillButton({
  variant = "primary-light",
  href,
  type = "button",
  external = false,
  className = "",
  ariaLabel,
  onClick,
  children,
}: PillButtonProps) {
  const variantStyles =
    variant === "primary-light"
      ? "bg-gradient-to-b from-[#f5f5f5] to-[#e5e5e5] text-[#0a0a0a] shadow-[0_0_0_0.5px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.75),0_1px_2px_rgba(0,0,0,0.28),0_4px_10px_rgba(0,0,0,0.18)] hover:from-white hover:to-[#ededed] after:shadow-[0_6px_18px_rgba(255,255,255,0.16)]"
      : "bg-gradient-to-b from-[#1a1a1a] to-[#121212] text-[#a3a3a3] border border-white/[0.08] shadow-[0_0_0_0.5px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.08),inset_0_0_0_1px_rgba(255,255,255,0.04),0_1px_2px_rgba(0,0,0,0.35),0_4px_10px_rgba(0,0,0,0.24)] hover:from-[#222222] hover:to-[#181818] hover:text-[#f5f5f5] hover:border-white/[0.18] after:shadow-[0_6px_18px_rgba(0,0,0,0.45)]";

  const classes = `${baseStyles} ${variantStyles} ${className}`.trim();

  const isExternal = Boolean(href && /^(?:https?:|mailto:)/.test(href));
  const opensNewTab = Boolean(href && /^https?:/.test(href));

  const { ref: prefetchRef, onFocus: prefetchFocus, onTouchStart: prefetchTouch } =
    useTrajectoryPrefetch<HTMLAnchorElement>(
      () => {
        if (href && !external && !isExternal) prefetchRoute(href);
      },
      { enabled: Boolean(href && !external && !isExternal) },
    );

  if (href) {
    if (external || isExternal) {
      return (
        <a
          href={href}
          target={opensNewTab ? "_blank" : undefined}
          rel={opensNewTab ? "noopener noreferrer" : undefined}
          aria-label={ariaLabel}
          data-cuelume-press="page"
          onClick={onClick}
          className={classes}
        >
          {children}
        </a>
      );
    }

    return (
      <TransitionLink
        to={href}
        ref={prefetchRef as React.Ref<HTMLAnchorElement>}
        aria-label={ariaLabel}
        onFocus={prefetchFocus}
        onTouchStart={prefetchTouch}
        data-cuelume-press="page"
        onClick={onClick}
        className={classes}
      >
        {children}
      </TransitionLink>
    );
  }

  return (
    <button
      type={type}
      aria-label={ariaLabel}
      data-cuelume-press=""
      onClick={onClick}
      className={classes}
    >
      {children}
    </button>
  );
}
