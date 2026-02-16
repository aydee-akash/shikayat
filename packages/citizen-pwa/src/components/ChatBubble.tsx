"use client";

import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { t } from "@/lib/i18n";
import type { LangCode } from "@/lib/i18n";

const LocationCard = dynamic(() => import("./LocationCard"), { ssr: false });

const AGENT_LABEL: Record<LangCode, string> = {
  hi: "शिकायत",
  ta: "ஷிகாயத்",
  te: "షికాయత్",
  bn: "শিকায়ত",
  kn: "ಶಿಕಾಯತ್",
  mr: "शिकायत",
  en: "Shikayat",
};

/** Lightweight inline markdown: **bold**, \n → <br/> */
function renderMarkdown(text: string) {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>;
    }
    // Split on newlines within each text segment
    const lines = part.split("\n");
    return lines.map((line, j) => (
      <span key={`${i}-${j}`}>
        {j > 0 && <br />}
        {line}
      </span>
    ));
  });
}

interface Message {
  id: string;
  role: "user" | "agent";
  text: string;
  timestamp?: string;
  toolCall?: string;
  imageUrl?: string;
  location?: { lat: number; lng: number };
  showLocationButton?: boolean;
  showPhotoButton?: boolean;
}

interface ChatBubbleProps {
  message: Message;
  index: number;
  lang?: LangCode;
  onShareLocation?: () => void;
  onSharePhoto?: () => void;
}

export default function ChatBubble({ message, index, lang = "hi", onShareLocation, onSharePhoto }: ChatBubbleProps) {
  const isAgent = message.role === "agent";

  return (
    <motion.div
      className={`flex ${isAgent ? "justify-start" : "justify-end"} mb-3`}
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3, delay: index * 0.05, ease: [0.22, 1, 0.36, 1] }}
    >
      <div
        className={`max-w-[85%] px-4 py-3 ${
          isAgent
            ? "bg-[var(--bg-secondary)] rounded-2xl rounded-tl-md border border-[var(--bg-tertiary)]"
            : "bg-gradient-to-br from-[#FF6B2B]/20 to-[#D97706]/10 rounded-2xl rounded-tr-md border border-[#FF6B2B]/20"
        }`}
      >
        {/* Agent indicator */}
        {isAgent && (
          <div className="flex items-center gap-1.5 mb-1.5">
            <div className="w-4 h-4 rounded-full bg-gradient-to-br from-[#FF6B2B] to-[#FBBF24] flex items-center justify-center">
              <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
            </div>
            <span className="text-[10px] font-medium text-[var(--amber-400)] tracking-wider uppercase">
              {AGENT_LABEL[lang] || "Shikayat"}
            </span>
          </div>
        )}

        {/* Uploaded image */}
        {message.imageUrl && (
          <img src={message.imageUrl} alt="uploaded" className="rounded-xl max-w-full mb-2" />
        )}

        {/* Location map */}
        {message.location && (
          <div className="mb-2">
            <LocationCard lat={message.location.lat} lng={message.location.lng} />
          </div>
        )}

        {message.text && (
          <p className="text-sm leading-relaxed text-[var(--text-primary)]">
            {isAgent ? renderMarkdown(message.text) : message.text}
          </p>
        )}

        {/* Tool call indicator */}
        {message.toolCall && (
          <div className="mt-2 flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[var(--bg-tertiary)]/50">
            <div className="w-1.5 h-1.5 rounded-full bg-[var(--amber-400)]" />
            <span className="text-[10px] text-[var(--text-muted)]">{message.toolCall}</span>
          </div>
        )}

        {/* Action buttons — inline in agent message */}
        {(message.showLocationButton || message.showPhotoButton) && (
          <div className="mt-3 flex flex-col gap-2">
            {message.showLocationButton && onShareLocation && (
              <button
                onClick={onShareLocation}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[#3B82F6]/10 border border-[#3B82F6]/20 active:scale-[0.98] transition-transform"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                  <circle cx="12" cy="10" r="3"/>
                </svg>
                <span className="text-xs font-medium text-[#60A5FA]">{t(lang, "shareLocation")}</span>
              </button>
            )}
            {message.showPhotoButton && onSharePhoto && (
              <button
                onClick={onSharePhoto}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[var(--amber-500)]/10 border border-[var(--amber-500)]/20 active:scale-[0.98] transition-transform"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--amber-400)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="18" height="18" x="3" y="3" rx="2" ry="2"/>
                  <circle cx="9" cy="9" r="2"/>
                  <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>
                </svg>
                <span className="text-xs font-medium text-[var(--amber-400)]">{t(lang, "sharePhoto")}</span>
              </button>
            )}
          </div>
        )}

        {/* Timestamp */}
        {message.timestamp && (
          <p className="text-[10px] text-[var(--text-muted)] mt-1.5 text-right">{message.timestamp}</p>
        )}
      </div>
    </motion.div>
  );
}
