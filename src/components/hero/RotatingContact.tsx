import * as React from "react";
import { useEffect, useRef, useState } from "react";
import CopyCheckIcon from "@/components/ui/CopyCheckIcon";
import { usePrefersReducedMotion } from "@/lib/usePrefersReducedMotion";
import discordLogo from "@/assets/Logos/social/discord-blurple.svg";
import instagramLogo from "@/assets/Logos/social/instagram-2022.svg";
import linkedinLogo from "@/assets/Logos/social/linkedin-icon.svg";

interface RotatingContactProps {
  email: string;
  discordUrl: string;
  discordUser: string;
  instagramUrl: string;
  linkedinUrl: string;
  lang?: "EN" | "ES";
  onCopyEmail: (email: string) => Promise<boolean> | void;
}

/* Official Google "G" envelope, four-color Gmail mark. */
function GmailIcon() {
  return (
    <svg className="contact-icon contact-icon--gmail" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#4caf50" d="M45,16.2l-5,2.75l-5,4.75L35,40h7c1.657,0,3-1.343,3-3V16.2z" />
      <path fill="#1e88e5" d="M3,16.2l3.614,1.71L13,23.7V40H6c-1.657,0-3-1.343-3-3V16.2z" />
      <polygon fill="#e53935" points="35,11.2 24,19.45 13,11.2 12,17 13,23.7 24,31.95 35,23.7 36,17" />
      <path fill="#c62828" d="M3,12.298V16.2l10,7.5V11.2L9.876,8.859C9.132,8.301 8.095,8.29 7.331,8.822L3,12.298z" />
      <path fill="#fbc02d" d="M45,12.298V16.2l-10,7.5V11.2l3.124-2.341C38.868,8.301 39.905,8.29 40.669,8.822L45,12.298z" />
    </svg>
  );
}

/* Real brand SVGs: Discord (Blurple), Instagram 2022 and LinkedIn icon. */
const discordIcon = <img className="contact-icon contact-icon--img" src={discordLogo} alt="" aria-hidden="true" draggable={false} />;
const instagramIcon = <img className="contact-icon contact-icon--img" src={instagramLogo} alt="" aria-hidden="true" draggable={false} />;
const linkedinIcon = <img className="contact-icon contact-icon--img" src={linkedinLogo} alt="" aria-hidden="true" draggable={false} />;

interface ContactItem {
  id: string;
  label: string;
  href: string | null;
  icon: React.ReactNode;
  brand: "gmail" | "discord" | "instagram" | "linkedin";
}

export default function RotatingContact({
  email,
  discordUrl,
  discordUser,
  instagramUrl,
  linkedinUrl,
  lang = "EN",
  onCopyEmail,
}: RotatingContactProps) {
  const contacts: ContactItem[] = [
    { id: "gmail", label: email, href: null, icon: <GmailIcon />, brand: "gmail" },
    { id: "discord", label: discordUser, href: discordUrl, icon: discordIcon, brand: "discord" },
    { id: "instagram", label: "@kiluzie", href: instagramUrl, icon: instagramIcon, brand: "instagram" },
    { id: "linkedin", label: "linkedin.com/in/kirianluna", href: linkedinUrl, icon: linkedinIcon, brand: "linkedin" },
  ];

  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<"idle" | "out">("idle");
  const [turns, setTurns] = useState(0);
  const [copied, setCopied] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  // Keep the "Copied" badge mounted briefly after `copied` clears so its
  // exit fade can play instead of vanishing in the same frame.
  const [badgeShown, setBadgeShown] = useState(false);
  const [prevCopied, setPrevCopied] = useState(copied);
  if (prevCopied !== copied) {
    setPrevCopied(copied);
    if (copied) setBadgeShown(true);
  }
  useEffect(() => {
    if (copied || !badgeShown) return;
    const timer = window.setTimeout(() => setBadgeShown(false), 160);
    return () => window.clearTimeout(timer);
  }, [copied, badgeShown]);
  const timerRef = useRef<number | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
    },
    [],
  );

  const rotate = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = null;
    setCopied(false);
    setPhase("out");
    // One full turn per click, always forward — never rewinds or accumulates
    // a half-spin. The rotation lives on the SVG via inline style.
    setTurns((t) => t + 1);

    timerRef.current = window.setTimeout(() => {
      setIndex((i) => (i + 1) % contacts.length);
      setPhase("idle");
    }, 150);
  };

  const handleCopyEmail = async () => {
    try {
      const result = await onCopyEmail(email);
      if (result === false) return;
    } catch {
      return;
    }
    if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
    setCopied(true);
    copiedTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      copiedTimerRef.current = null;
    }, 1800);
  };

  const current = contacts[index];

  return (
    <>
      <button
        type="button"
        className="contact-rotate"
        onClick={rotate}
        title={lang === "ES" ? "Cambiar contacto" : "Change contact"}
        aria-label={lang === "ES" ? "Cambiar contacto" : "Change contact"}
        data-cuelume-press=""
      >
        <svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" style={{ transform: `rotate(${turns * 360}deg)` }}><path d="M224,48V96a8,8,0,0,1-8,8H168a8,8,0,0,1,0-16h28.69L182.06,73.37a79.56,79.56,0,0,0-56.13-23.43h-.45A79.52,79.52,0,0,0,69.59,72.71,8,8,0,0,1,58.41,61.27a96,96,0,0,1,135,.79L208,76.69V48a8,8,0,0,1,16,0ZM186.41,183.29a80,80,0,0,1-112.47-.66L59.31,168H88a8,8,0,0,0,0-16H40a8,8,0,0,0-8,8v48a8,8,0,0,0,16,0V179.31l14.63,14.63A95.43,95.43,0,0,0,130,222.06h.53a95.36,95.36,0,0,0,67.07-27.33,8,8,0,0,0-11.18-11.44Z" /></svg>
      </button>

      {current.href ? (
        <a
          key={current.id}
          className={`contact-value contact-reveal contact-value--${current.brand}${phase === "out" ? " is-out" : ""}`}
          href={current.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={current.label}
        >
          {current.icon}
          <span className="underline underline-offset-4">{current.label}</span>
        </a>
      ) : (
        <button
          key={current.id}
          type="button"
          className={`contact-value contact-reveal contact-value--${current.brand}${phase === "out" ? " is-out" : ""}`}
          onClick={handleCopyEmail}
          data-cuelume-press=""
          title={email}
        >
          {current.icon}
          <span className="underline underline-offset-4">{current.label}</span>
          <CopyCheckIcon copied={copied} className={copied ? "text-[#34d399]" : "text-[#f5f5f5]/60"} />
          <span className="sr-only" aria-live="polite">
            {copied ? (lang === "ES" ? "Copiado" : "Copied") : ""}
          </span>
          {badgeShown && (
            <span
              aria-hidden="true"
              className={`copied-badge font-hero-sans text-[11px] text-[#34d399]${copied ? "" : " is-leaving"}${reducedMotion ? " is-reduced" : ""}`}
            >
              {lang === "ES" ? "Copiado" : "Copied"}
            </span>
          )}
        </button>
      )}
    </>
  );
}
