import * as React from "react";
import { Link, useLocation, useNavigate, type LinkProps } from "react-router-dom";
import { isRouteLoaded, preloadRoute } from "@/lib/prefetch";
import { clearRememberedScroll } from "@/lib/scrollMemory";
import {
  isEditorialShellRoute,
  navigatePageWithTransition,
} from "@/lib/viewTransition";

export interface TransitionLinkProps extends LinkProps {
  transitionDir?: "page" | "fade" | "next" | "prev";
  resetScrollMemory?: boolean;
  preserveScroll?: boolean;
}

function normalizeComparablePath(path: string): string {
  const stripped = path.split(/[?#]/, 1)[0] || "/";
  const trimmed = stripped.replace(/\/+$/, "");
  return trimmed === "" ? "/" : trimmed;
}

export const TransitionLink = React.forwardRef<HTMLAnchorElement, TransitionLinkProps>(
  function TransitionLink(
    {
      to,
      onClick,
      target,
      replace,
      state,
      transitionDir = "page",
      resetScrollMemory = false,
      preserveScroll = false,
      ...rest
    },
    ref,
  ) {
    const navigate = useNavigate();
    const location = useLocation();

    const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
      onClick?.(e);
      if (e.defaultPrevented) return;
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        e.button !== 0 ||
        Boolean(target)
      ) {
        return;
      }

      const rawTarget = typeof to === "string" ? to : (to.pathname ?? "");
      const targetNorm = normalizeComparablePath(rawTarget);
      const currentNorm = normalizeComparablePath(location.pathname);
      const hashIdx = typeof to === "string" ? rawTarget.indexOf("#") : -1;
      const targetHash =
        typeof to === "string"
          ? hashIdx >= 0
            ? rawTarget.slice(hashIdx)
            : ""
          : (to.hash ?? "");

      if (targetNorm === currentNorm && (!targetHash || targetHash === location.hash)) {
        return;
      }

      e.preventDefault();

      const targetPathname = rawTarget.split(/[?#]/, 1)[0] || "/";
      if (!preserveScroll && (resetScrollMemory || targetNorm === "/" || targetNorm === "/es")) {
        clearRememberedScroll(targetPathname);
      }

      const scrollY = preserveScroll ? window.scrollY : 0;
      const staysInEditorialShell =
        isEditorialShellRoute(location.pathname) &&
        isEditorialShellRoute(targetPathname);

      if (staysInEditorialShell) {
        if (isRouteLoaded(targetPathname)) {
          navigate(to, { replace, state });
          return;
        }
        void preloadRoute(targetPathname, 450).then(() => {
          navigate(to, { replace, state });
        });
        return;
      }

      navigatePageWithTransition(
        () => navigate(to, { replace, state }),
        targetPathname,
        { dir: transitionDir, scrollY },
      );
    };

    return (
      <Link
        ref={ref}
        to={to}
        target={target}
        replace={replace}
        state={state}
        onClick={handleClick}
        {...rest}
      />
    );
  },
);

export default TransitionLink;
