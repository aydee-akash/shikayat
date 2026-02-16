"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LANGUAGES, getStoredLang, setStoredLang, t } from "@/lib/i18n";
import type { LangCode } from "@/lib/i18n";

export default function LandingPage() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [lang, setLang] = useState<LangCode>("hi");

  useEffect(() => {
    setMounted(true);
    setLang(getStoredLang());
    const token = localStorage.getItem("shikayat_token");
    if (token) router.replace("/complaints");
  }, [router]);

  const handleLangChange = (code: LangCode) => {
    setLang(code);
    setStoredLang(code);
  };

  if (!mounted) return null;

  return (
    <div className="relative min-h-dvh flex flex-col overflow-hidden">
      <div className="absolute inset-0">
        <div className="absolute top-[-20%] right-[-30%] w-[500px] h-[500px] rounded-full bg-[radial-gradient(circle,rgba(255,107,43,0.12)_0%,transparent_70%)]" />
        <div className="absolute bottom-[-10%] left-[-20%] w-[400px] h-[400px] rounded-full bg-[radial-gradient(circle,rgba(251,191,36,0.08)_0%,transparent_70%)]" />
      </div>

      <div className="relative z-10 flex-1 flex flex-col justify-between px-6 pb-8 pt-16">
        <div>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FF6B2B] to-[#FBBF24] flex items-center justify-center">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                </svg>
              </div>
              <span className="text-[var(--text-muted)] text-sm font-medium tracking-widest uppercase">Shikayat</span>
            </div>
          </motion.div>

          <motion.h1
            className="text-4xl font-bold leading-[1.1] mt-8 mb-4"
            style={{ fontFamily: "'Playfair Display', serif" }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            key={lang} // Re-animate on language change
          >
            <span className="text-[var(--text-primary)]">{t(lang, "tagline1")}</span>
            <br />
            <span className="bg-gradient-to-r from-[#FF6B2B] to-[#FBBF24] bg-clip-text text-transparent">
              {t(lang, "tagline2")}
            </span>
          </motion.h1>

          <motion.p
            className="text-[var(--text-secondary)] text-base leading-relaxed max-w-[300px]"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            key={`sub-${lang}`}
          >
            {t(lang, "subtitle")}
            {lang !== "en" && t(lang, "subtitleEn") && (
              <span className="block text-[var(--text-muted)] text-sm mt-1">{t(lang, "subtitleEn")}</span>
            )}
          </motion.p>

          {/* Language chips */}
          <motion.div
            className="flex flex-wrap gap-2 mt-6"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.25 }}
          >
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                onClick={() => handleLangChange(l.code)}
                className="px-3 py-1.5 rounded-full text-xs font-medium border transition-all active:scale-95"
                style={{
                  borderColor: lang === l.code ? "var(--amber-500)" : "var(--bg-tertiary)",
                  color: lang === l.code ? "var(--amber-400)" : "var(--text-muted)",
                  background: lang === l.code ? "var(--saffron-glow)" : "transparent",
                }}
              >
                {l.label}
              </button>
            ))}
          </motion.div>
        </div>

        {/* Center orb */}
        <motion.div
          className="flex justify-center my-12"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="relative">
            <div className="absolute inset-[-20px] rounded-full border border-[rgba(255,107,43,0.1)] animate-[orbListening_3s_ease-in-out_infinite]" />
            <div className="absolute inset-[-40px] rounded-full border border-[rgba(255,107,43,0.05)] animate-[orbListening_3s_ease-in-out_infinite_0.5s]" />
            <div className="w-32 h-32 rounded-full bg-gradient-to-br from-[#FF6B2B] to-[#D97706] flex items-center justify-center animate-[orbPulse_2s_ease-in-out_infinite]">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
            </div>
          </div>
        </motion.div>

        {/* CTAs */}
        <motion.div
          className="space-y-3"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          <button
            onClick={() => router.push("/auth")}
            className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#FF6B2B] to-[#D97706] text-white font-semibold text-lg tracking-wide active:scale-[0.98] transition-transform"
          >
            {t(lang, "getStarted")}
          </button>
          <p className="text-center text-[var(--text-muted)] text-xs">
            {t(lang, "availableIn")}
          </p>
        </motion.div>
      </div>
    </div>
  );
}
