"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { useState, useRef, useEffect } from "react";
import { setupRecaptcha, sendOTP, verifyOTP } from "@/lib/firebase";
import { getStoredLang, t } from "@/lib/i18n";
import type { RecaptchaVerifier } from "firebase/auth";

type Step = "phone" | "otp" | "name";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function AuthPage() {
  const router = useRouter();
  const lang = getStoredLang();
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const firebaseIdToken = useRef<string | null>(null);

  const handlePhoneSubmit = async () => {
    if (phone.length < 10) return setError("Enter a 10-digit phone number");
    setLoading(true);
    setError("");

    try {
      // Setup invisible reCAPTCHA
      if (!recaptchaRef.current) {
        recaptchaRef.current = setupRecaptcha("send-otp-btn");
      }

      const success = await sendOTP(phone, recaptchaRef.current);
      if (success) {
        setStep("otp");
      } else {
        setError("Failed to send OTP. Please try again.");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Something went wrong";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    if (value.length > 1) value = value.slice(-1);
    if (!/^\d*$/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    if (value && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }

    if (newOtp.every((d) => d) && newOtp.join("").length === 6) {
      handleOtpSubmit(newOtp.join(""));
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpSubmit = async (code: string) => {
    setLoading(true);
    setError("");

    try {
      const idToken = await verifyOTP(code);
      if (idToken) {
        firebaseIdToken.current = idToken;
        setStep("name");
      } else {
        setError("Invalid OTP. Please try again.");
        setOtp(["", "", "", "", "", ""]);
        otpRefs.current[0]?.focus();
      }
    } catch {
      setError("Verification failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleNameSubmit = async () => {
    if (!name.trim()) return setError(t(lang, "enterName"));
    setLoading(true);
    setError("");

    try {
      // Call our backend with Firebase ID token
      const res = await fetch(`${API_URL}/api/v1/auth/firebase-verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firebase_id_token: firebaseIdToken.current,
          name: name.trim(),
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Authentication failed");
      }

      const data = await res.json();
      localStorage.setItem("shikayat_token", data.access_token);
      localStorage.setItem("shikayat_refresh", data.refresh_token);
      localStorage.setItem("shikayat_user_id", data.user_id);
      localStorage.setItem("shikayat_user_name", name.trim());
      localStorage.setItem("shikayat_user_phone", phone);
      router.replace("/complaints");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Something went wrong";
      setError(message);
      setLoading(false);
    }
  };

  useEffect(() => {
    if (step === "otp") otpRefs.current[0]?.focus();
  }, [step]);

  const slideVariants = {
    enter: { x: 40, opacity: 0 },
    center: { x: 0, opacity: 1 },
    exit: { x: -40, opacity: 0 },
  };

  return (
    <div className="relative min-h-dvh flex flex-col">
      <div className="absolute inset-0">
        <div className="absolute top-[10%] left-[-20%] w-[400px] h-[400px] rounded-full bg-[radial-gradient(circle,rgba(255,107,43,0.08)_0%,transparent_70%)]" />
      </div>

      <div className="relative z-10 flex-1 flex flex-col px-6 pt-14 pb-8">
        {/* Back button */}
        <button
          onClick={() => step === "phone" ? router.back() : setStep(step === "otp" ? "phone" : "otp")}
          className="w-10 h-10 rounded-xl bg-[var(--bg-secondary)] flex items-center justify-center mb-8 active:scale-95 transition-transform"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M12 19l-7-7 7-7"/>
          </svg>
        </button>

        {/* Step indicator */}
        <div className="flex gap-2 mb-8">
          {["phone", "otp", "name"].map((s, i) => (
            <div
              key={s}
              className="h-1 rounded-full flex-1 transition-all duration-500"
              style={{
                background: i <= ["phone", "otp", "name"].indexOf(step)
                  ? "linear-gradient(to right, #FF6B2B, #FBBF24)"
                  : "var(--bg-tertiary)",
              }}
            />
          ))}
        </div>

        <AnimatePresence mode="wait">
          {/* Phone Step */}
          {step === "phone" && (
            <motion.div key="phone" variants={slideVariants} initial="enter" animate="center" exit="exit" transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="flex-1 flex flex-col">
              <h2 className="text-2xl font-bold mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
                {t(lang, "enterPhone")}
              </h2>
              <p className="text-[var(--text-secondary)] text-sm mb-8">{t(lang, "phoneSubtitle")}</p>

              <div className="relative mb-4">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 flex items-center gap-2 text-[var(--text-secondary)]">
                  <span className="text-lg">🇮🇳</span>
                  <span className="text-sm font-medium">+91</span>
                  <div className="w-px h-5 bg-[var(--bg-tertiary)]" />
                </div>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => { setPhone(e.target.value.replace(/\D/g, "").slice(0, 10)); setError(""); }}
                  placeholder={t(lang, "phonePlaceholder")}
                  className="w-full pl-24 pr-4 py-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--bg-tertiary)] text-lg font-medium tracking-wider placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--amber-500)] transition-colors"
                  autoFocus
                />
              </div>

              {error && <p className="text-red-400 text-sm mb-4">{error}</p>}

              <div className="mt-auto">
                {/* reCAPTCHA container */}
                <div id="send-otp-btn" />
                <button
                  onClick={handlePhoneSubmit}
                  disabled={loading || phone.length < 10}
                  className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#FF6B2B] to-[#D97706] text-white font-semibold text-base disabled:opacity-40 active:scale-[0.98] transition-all"
                >
                  {loading ? (
                    <span className="inline-block w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    t(lang, "sendOtp")
                  )}
                </button>
              </div>
            </motion.div>
          )}

          {/* OTP Step */}
          {step === "otp" && (
            <motion.div key="otp" variants={slideVariants} initial="enter" animate="center" exit="exit" transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="flex-1 flex flex-col">
              <h2 className="text-2xl font-bold mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
                {t(lang, "enterOtp")}
              </h2>
              <p className="text-[var(--text-secondary)] text-sm mb-8">
                +91 {phone} {t(lang, "otpSentTo")}
              </p>

              <div className="flex gap-3 justify-center mb-6">
                {otp.map((digit, i) => (
                  <input
                    key={i}
                    ref={(el) => { otpRefs.current[i] = el; }}
                    type="text"
                    inputMode="numeric"
                    value={digit}
                    onChange={(e) => handleOtpChange(i, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(i, e)}
                    className="w-12 h-14 rounded-xl bg-[var(--bg-secondary)] border border-[var(--bg-tertiary)] text-center text-xl font-bold focus:outline-none focus:border-[var(--amber-500)] transition-colors"
                    maxLength={1}
                  />
                ))}
              </div>

              {error && <p className="text-red-400 text-sm text-center mb-4">{error}</p>}

              <p className="text-center text-[var(--text-muted)] text-sm">
                {t(lang, "noCode")}{" "}
                <button className="text-[var(--amber-400)] font-medium">{t(lang, "resend")}</button>
              </p>

              {loading && (
                <div className="flex justify-center mt-8">
                  <span className="inline-block w-6 h-6 border-2 border-[var(--amber-500)]/30 border-t-[var(--amber-500)] rounded-full animate-spin" />
                </div>
              )}
            </motion.div>
          )}

          {/* Name Step */}
          {step === "name" && (
            <motion.div key="name" variants={slideVariants} initial="enter" animate="center" exit="exit" transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="flex-1 flex flex-col">
              <h2 className="text-2xl font-bold mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
                {t(lang, "enterName")}
              </h2>
              <p className="text-[var(--text-secondary)] text-sm mb-8">{t(lang, "nameSubtitle")}</p>

              <input
                type="text"
                value={name}
                onChange={(e) => { setName(e.target.value); setError(""); }}
                placeholder={t(lang, "namePlaceholder")}
                className="w-full px-4 py-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--bg-tertiary)] text-lg placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--amber-500)] transition-colors mb-4"
                autoFocus
              />

              {error && <p className="text-red-400 text-sm mb-4">{error}</p>}

              <div className="mt-auto">
                <button
                  onClick={handleNameSubmit}
                  disabled={loading || !name.trim()}
                  className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#FF6B2B] to-[#D97706] text-white font-semibold text-base disabled:opacity-40 active:scale-[0.98] transition-all"
                >
                  {loading ? (
                    <span className="inline-block w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    t(lang, "continue")
                  )}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
