import * as React from "react";
import { useEffect, useRef, useState } from "react";
import { ArrowsClockwiseIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import discordLogo from "@/assets/Logos/social/discord-blurple.svg";
import instagramLogo from "@/assets/Logos/social/instagram-2022.svg";
import linkedinLogo from "@/assets/Logos/social/linkedin-icon.svg";

function CopyCheckIcon({ copied }: { copied: boolean }) {
  const reducedMotion = useReducedMotion() ?? false;
  const transition = reducedMotion
    ? { duration: 0 }
    : {
        d: { type: "spring" as const, stiffness: 420, damping: 32, mass: 0.75 },
        opacity: { duration: 0.14, ease: [0.23, 1, 0.32, 1] as const },
      };

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`h-3.5 w-3.5 shrink-0 transition-colors duration-200 ${
        copied ? "text-[#34d399]" : "text-[#f5f5f5]/60"
      }`}
    >
      <motion.path
        initial={false}
        animate={{
          d: copied
            ? "M 4.5 12.5 L 9.5 17.5 L 14.5 12.5 L 19.5 7.5"
            : "M 9 9 L 9 20 L 20 20 L 20 9",
          opacity: 1,
        }}
        transition={transition}
      />
      <motion.path
        initial={false}
        animate={{
          d: copied ? "M 9.5 17.5 L 19.5 7.5" : "M 9 9 L 20 9",
          opacity: copied ? 0 : 1,
        }}
        transition={transition}
      />
      <motion.path
        initial={false}
        animate={{
          d: copied
            ? "M 4.5 12.5 L 4.5 12.5 L 9.5 17.5 L 14.5 12.5 L 14.5 12.5"
            : "M 5.5 15 L 4 15 L 4 4 L 15 4 L 15 5.5",
          opacity: copied ? 0 : 1,
        }}
        transition={transition}
      />
    </svg>
  );
}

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
  const reducedMotion = useReducedMotion() ?? false;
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
        title="Change contact"
        aria-label="Change contact"
        data-cuelume-press=""
      >
        <ArrowsClockwiseIcon
          aria-hidden="true"
          style={{ transform: `rotate(${turns * 360}deg)` }}
        />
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
          <CopyCheckIcon copied={copied} />
          <span className="sr-only" aria-live="polite">
            {copied ? (lang === "ES" ? "Copiado" : "Copied") : ""}
          </span>
          <AnimatePresence initial={false}>
            {copied ? (
              <motion.span
                key="copied-label"
                aria-hidden="true"
                initial={reducedMotion ? false : { opacity: 0, x: -4 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -4 }}
                transition={
                  reducedMotion
                    ? { duration: 0 }
                    : { duration: 0.15, ease: [0.23, 1, 0.32, 1] }
                }
                className="font-hero-sans text-[11px] text-[#34d399]"
              >
                {lang === "ES" ? "Copiado" : "Copied"}
              </motion.span>
            ) : null}
          </AnimatePresence>
        </button>
      )}
    </>
  );
}
