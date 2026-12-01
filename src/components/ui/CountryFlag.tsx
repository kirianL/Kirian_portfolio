import * as React from "react";
import AR from "country-flag-icons/react/3x2/AR";
import AT from "country-flag-icons/react/3x2/AT";
import AU from "country-flag-icons/react/3x2/AU";
import BE from "country-flag-icons/react/3x2/BE";
import BO from "country-flag-icons/react/3x2/BO";
import BR from "country-flag-icons/react/3x2/BR";
import CA from "country-flag-icons/react/3x2/CA";
import CH from "country-flag-icons/react/3x2/CH";
import CL from "country-flag-icons/react/3x2/CL";
import CN from "country-flag-icons/react/3x2/CN";
import CO from "country-flag-icons/react/3x2/CO";
import CR from "country-flag-icons/react/3x2/CR";
import CZ from "country-flag-icons/react/3x2/CZ";
import DE from "country-flag-icons/react/3x2/DE";
import DK from "country-flag-icons/react/3x2/DK";
import DO from "country-flag-icons/react/3x2/DO";
import EC from "country-flag-icons/react/3x2/EC";
import ES from "country-flag-icons/react/3x2/ES";
import FI from "country-flag-icons/react/3x2/FI";
import FR from "country-flag-icons/react/3x2/FR";
import GB from "country-flag-icons/react/3x2/GB";
import GR from "country-flag-icons/react/3x2/GR";
import GT from "country-flag-icons/react/3x2/GT";
import HN from "country-flag-icons/react/3x2/HN";
import ID from "country-flag-icons/react/3x2/ID";
import IE from "country-flag-icons/react/3x2/IE";
import IL from "country-flag-icons/react/3x2/IL";
import IN from "country-flag-icons/react/3x2/IN";
import IT from "country-flag-icons/react/3x2/IT";
import JP from "country-flag-icons/react/3x2/JP";
import KR from "country-flag-icons/react/3x2/KR";
import MX from "country-flag-icons/react/3x2/MX";
import NG from "country-flag-icons/react/3x2/NG";
import NI from "country-flag-icons/react/3x2/NI";
import NL from "country-flag-icons/react/3x2/NL";
import NO from "country-flag-icons/react/3x2/NO";
import NZ from "country-flag-icons/react/3x2/NZ";
import PA from "country-flag-icons/react/3x2/PA";
import PE from "country-flag-icons/react/3x2/PE";
import PH from "country-flag-icons/react/3x2/PH";
import PK from "country-flag-icons/react/3x2/PK";
import PL from "country-flag-icons/react/3x2/PL";
import PT from "country-flag-icons/react/3x2/PT";
import PY from "country-flag-icons/react/3x2/PY";
import RO from "country-flag-icons/react/3x2/RO";
import SE from "country-flag-icons/react/3x2/SE";
import SG from "country-flag-icons/react/3x2/SG";
import SV from "country-flag-icons/react/3x2/SV";
import TW from "country-flag-icons/react/3x2/TW";
import UA from "country-flag-icons/react/3x2/UA";
import US from "country-flag-icons/react/3x2/US";
import UY from "country-flag-icons/react/3x2/UY";
import VE from "country-flag-icons/react/3x2/VE";
import VN from "country-flag-icons/react/3x2/VN";
import ZA from "country-flag-icons/react/3x2/ZA";

type FlagComponent = React.ComponentType<
  React.SVGProps<SVGSVGElement> & { title?: string }
>;

const FLAG_MAP: Record<string, FlagComponent> = {
  AR, AT, AU, BE, BO, BR, CA, CH, CL, CN, CO, CR, CZ, DE, DK, DO, EC, ES,
  FI, FR, GB, GR, GT, HN, ID, IE, IL, IN, IT, JP, KR, MX, NG, NI, NL, NO,
  NZ, PA, PE, PH, PK, PL, PT, PY, RO, SE, SG, SV, TW, UA, US, UY, VE, VN, ZA,
};

export interface CountryFlagProps {
  code: string | null | undefined;
  className?: string;
}

export default function CountryFlag({ code, className = "" }: CountryFlagProps) {
  const upper = code ? code.trim().toUpperCase() : "";
  if (!upper) return null;

  const Flag = FLAG_MAP[upper];
  if (Flag) {
    return (
      <Flag
        aria-hidden="true"
        className={`inline-block h-[11px] w-[16px] shrink-0 rounded-[2px] shadow-[0_0_0_1px_rgba(255,255,255,0.14)] ${className}`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-[2px] border border-white/[0.14] px-1 py-[1px] font-mono text-[9.5px] leading-none uppercase tracking-[0.06em] text-[#f5f5f59e] ${className}`}
    >
      {upper}
    </span>
  );
}
