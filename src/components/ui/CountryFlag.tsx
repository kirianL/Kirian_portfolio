import * as React from "react";
import {
  flagAssetUrl,
  isSupportedCountryFlag,
  normalizeCountryCode,
} from "@/lib/countryFlags";

export interface CountryFlagProps {
  code: string | null | undefined;
  className?: string;
}

export default function CountryFlag({ code, className = "" }: CountryFlagProps) {
  const [failedCode, setFailedCode] = React.useState<string | null>(null);
  const upper = normalizeCountryCode(code);

  if (!upper) return null;

  const fallback = (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-[2px] border border-white/[0.14] px-1 py-[1px] font-mono text-[9.5px] leading-none uppercase tracking-[0.06em] text-[#f5f5f59e] ${className}`}
    >
      {upper}
    </span>
  );

  if (!isSupportedCountryFlag(upper) || failedCode === upper) {
    return fallback;
  }

  return (
    <img
      src={flagAssetUrl(upper)}
      alt=""
      aria-hidden="true"
      draggable={false}
      onError={() => setFailedCode(upper)}
      className={`inline-block h-[11px] w-[16px] shrink-0 rounded-[2px] shadow-[0_0_0_1px_rgba(255,255,255,0.14)] ${className}`}
    />
  );
}
