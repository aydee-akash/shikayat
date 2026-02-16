"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useState, useEffect, useCallback } from "react";
import StatusBadge from "@/components/StatusBadge";
import { apiFetch } from "@/lib/api";
import { getStoredLang, t } from "@/lib/i18n";

interface Complaint {
  id: string;
  tracking_number: string;
  title: string;
  status: string;
  priority: string;
  category_name?: string;
  location_address: string;
  created_at: string;
  updated_at: string;
}

const PRIORITY_COLORS: Record<string, string> = {
  critical: "#EF4444",
  high: "#F59E0B",
  medium: "#60A5FA",
  low: "#6B7280",
};

export default function ComplaintsPage() {
  const router = useRouter();
  const [lang, setLang] = useState<"hi" | "ta" | "te" | "bn" | "kn" | "mr" | "en">("hi");
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userName, setUserName] = useState("");

  useEffect(() => {
    setUserName(localStorage.getItem("shikayat_user_name") || "");
    setLang(getStoredLang());
  }, []);

  const fetchComplaints = useCallback(async (status: string) => {
    setLoading(true);
    setError(null);
    try {
      const query = status === "all" ? "" : `?status=${status}`;
      const data = await apiFetch(`/api/v1/complaints${query}`);
      setComplaints(Array.isArray(data) ? data : data.items ?? data.complaints ?? []);
    } catch (err) {
      setError((err as Error).message);
      setComplaints([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchComplaints(filter);
  }, [filter, fetchComplaints]);

  const formatDate = (dateStr: string) => {
    const locale = lang === "en" ? "en-IN" : "hi-IN";
    return new Date(dateStr).toLocaleDateString(locale, { day: "numeric", month: "short" });
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--bg-primary)]">
      {/* Header */}
      <div className="px-5 pt-14 pb-4">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <div className="flex items-center justify-between">
            <p className="text-[var(--text-muted)] text-sm">{t(lang, "hello")}, {userName}</p>
            <button
              onClick={() => {
                localStorage.removeItem("shikayat_token");
                localStorage.removeItem("shikayat_user_name");
                localStorage.removeItem("shikayat_user_id");
                router.replace("/");
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-medium text-[var(--text-muted)] bg-[var(--bg-secondary)] border border-[var(--bg-tertiary)] active:scale-95 transition-transform"
            >
              {lang === "en" ? "Logout" : "लॉगआउट"}
            </button>
          </div>
          <h1 className="text-2xl font-bold mt-1" style={{ fontFamily: "'Playfair Display', serif" }}>
            {t(lang, "myComplaints")}
          </h1>
        </motion.div>

        {/* Filter chips */}
        <motion.div
          className="flex gap-2 mt-4 overflow-x-auto pb-2 -mx-1 px-1"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          {[
            { key: "all", label: t(lang, "all") },
            { key: "in_progress", label: t(lang, "inProgress") },
            { key: "assigned", label: t(lang, "assigned") },
            { key: "resolved", label: t(lang, "resolved") },
          ].map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className="px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all"
              style={{
                background: filter === f.key ? "linear-gradient(135deg, #FF6B2B, #D97706)" : "var(--bg-secondary)",
                color: filter === f.key ? "white" : "var(--text-secondary)",
                border: `1px solid ${filter === f.key ? "transparent" : "var(--bg-tertiary)"}`,
              }}
            >
              {f.label}
            </button>
          ))}
        </motion.div>
      </div>

      {/* Complaints list */}
      <div className="flex-1 px-4 pb-24">
        {loading && (
          <div className="flex items-center justify-center py-20">
            <motion.div
              className="w-8 h-8 rounded-full border-2 border-[var(--bg-tertiary)] border-t-[#FF6B2B]"
              animate={{ rotate: 360 }}
              transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
            />
          </div>
        )}

        {error && !loading && (
          <div className="text-center py-20">
            <p className="text-[var(--text-muted)] text-sm">{t(lang, "connectionError")}</p>
            <button
              onClick={() => fetchComplaints(filter)}
              className="mt-4 px-4 py-2 rounded-full text-sm font-medium bg-[var(--bg-secondary)] text-[var(--text-secondary)] border border-[var(--bg-tertiary)]"
            >
              {lang === "en" ? "Retry" : "पुनः प्रयास करें"}
            </button>
          </div>
        )}

        {!loading && !error && complaints.map((complaint, i) => (
          <motion.button
            key={complaint.id}
            onClick={() => router.push(`/complaints/${complaint.id}`)}
            className="w-full text-left mb-3 p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--bg-tertiary)] active:scale-[0.98] transition-transform"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-start justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className="w-1 h-8 rounded-full" style={{ background: PRIORITY_COLORS[complaint.priority] || "#6B7280" }} />
                <div>
                  <p className="text-xs text-[var(--text-muted)] font-mono">{complaint.tracking_number}</p>
                  <p className="text-sm font-semibold text-[var(--text-primary)] mt-0.5 leading-snug">{complaint.title}</p>
                </div>
              </div>
              <StatusBadge status={complaint.status} />
            </div>
            <div className="flex items-center gap-3 mt-3 ml-3">
              <div className="flex items-center gap-1.5 text-[var(--text-muted)]">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
                </svg>
                <span className="text-[11px]">{complaint.location_address}</span>
              </div>
              <div className="flex items-center gap-1.5 text-[var(--text-muted)]">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                </svg>
                <span className="text-[11px]">{formatDate(complaint.created_at)}</span>
              </div>
            </div>
          </motion.button>
        ))}

        {!loading && !error && complaints.length === 0 && (
          <div className="text-center py-20">
            <p className="text-[var(--text-muted)]">{t(lang, "noComplaints")}</p>
          </div>
        )}
      </div>

      {/* Bottom CTA bar */}
      <motion.div
        className="fixed bottom-0 left-0 right-0 z-30 px-4 pb-5 pt-3 bg-gradient-to-t from-[var(--bg-primary)] via-[var(--bg-primary)] to-transparent"
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", delay: 0.4 }}
      >
        <button
          onClick={() => router.push("/new")}
          className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#FF6B2B] to-[#D97706] text-white font-semibold text-base tracking-wide flex items-center justify-center gap-3 shadow-lg shadow-[rgba(255,107,43,0.25)] active:scale-[0.98] transition-transform"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
          {t(lang, "newComplaint")}
        </button>
      </motion.div>
    </div>
  );
}
