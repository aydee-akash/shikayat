"use client";

import { motion } from "framer-motion";
import { useRouter, useParams } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import StatusBadge from "@/components/StatusBadge";
import { apiFetch, apiUpload } from "@/lib/api";
import { getStoredLang, t } from "@/lib/i18n";
import type { LangCode } from "@/lib/i18n";

interface Phase {
  id: string;
  phase_number: number;
  title: string;
  description: string;
  status: string;
  officer_name: string;
  created_at: string;
}

interface ComplaintDetail {
  id: string;
  tracking_number: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  category_name: string;
  location_address: string;
  location_lat: number | null;
  location_lng: number | null;
  language_detected: string;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  officer_name: string;
  officer_designation: string;
  evidence_count: number;
  phases: Phase[];
}

const PRIORITY_CONFIG: Record<string, { label: string; labelEn: string; color: string; bg: string }> = {
  critical: { label: "अत्यंत गंभीर", labelEn: "Critical", color: "#EF4444", bg: "rgba(239,68,68,0.12)" },
  high: { label: "गंभीर", labelEn: "High", color: "#F59E0B", bg: "rgba(245,158,11,0.12)" },
  medium: { label: "सामान्य", labelEn: "Medium", color: "#60A5FA", bg: "rgba(96,165,250,0.12)" },
  low: { label: "कम", labelEn: "Low", color: "#6B7280", bg: "rgba(107,114,128,0.12)" },
};

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function ComplaintDetailPage() {
  const router = useRouter();
  const params = useParams();
  const complaintId = params.id as string;
  const [lang, setLang] = useState<LangCode>("hi");
  const [complaint, setComplaint] = useState<ComplaintDetail | null>(null);
  const [phases, setPhases] = useState<Phase[]>([]);
  const [media, setMedia] = useState<{ id: string; url: string; uploaded_by_type: string; created_at: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => { setLang(getStoredLang()); }, []);

  // Fetch complaint detail and phases
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [detail, phasesData, mediaData] = await Promise.all([
          apiFetch(`/api/v1/complaints/${complaintId}`),
          apiFetch(`/api/v1/complaints/${complaintId}/phases`),
          apiFetch(`/api/v1/complaints/${complaintId}/media`).catch(() => []),
        ]);
        if (cancelled) return;
        setComplaint(detail);
        const phasesList = Array.isArray(phasesData) ? phasesData : phasesData.items ?? phasesData.phases ?? [];
        setPhases(phasesList);
        setMedia(Array.isArray(mediaData) ? mediaData : []);
      } catch (err) {
        if (!cancelled) setError((err as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, [complaintId]);

  // WebSocket for live updates
  useEffect(() => {
    const token = localStorage.getItem("shikayat_token") || "";
    const wsUrl = `${API_URL.replace("http", "ws")}/api/v1/ws/notifications?token=${token}`;

    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => setWsConnected(true);

      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);

        if (data.type === "phase_added" && data.complaint_id === complaintId) {
          const newPhase: Phase = {
            id: data.id || `phase-${Date.now()}`,
            phase_number: data.phase_number,
            title: data.title,
            description: data.description,
            status: data.status || "in_progress",
            officer_name: data.officer_name || "",
            created_at: data.created_at || new Date().toISOString(),
          };
          setPhases((prev) => {
            // Avoid duplicates
            if (prev.some((p) => p.id === newPhase.id)) return prev;
            return [...prev, newPhase];
          });
        }

        if (data.type === "status_change" && data.complaint_id === complaintId) {
          setComplaint((prev) =>
            prev ? { ...prev, status: data.status, updated_at: data.updated_at || prev.updated_at } : prev
          );
        }
      };

      ws.onerror = () => setWsConnected(false);
      ws.onclose = () => setWsConnected(false);
    } catch {
      setWsConnected(false);
    }

    return () => {
      wsRef.current?.close();
    };
  }, [complaintId]);

  const formatDateTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const locale = lang === "en" ? "en-IN" : `${lang}-IN`;
    return date.toLocaleDateString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  };

  if (loading) {
    return (
      <div className="min-h-dvh bg-[var(--bg-primary)] flex items-center justify-center">
        <motion.div
          className="w-8 h-8 rounded-full border-2 border-[var(--bg-tertiary)] border-t-[#FF6B2B]"
          animate={{ rotate: 360 }}
          transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
        />
      </div>
    );
  }

  if (error || !complaint) {
    return (
      <div className="min-h-dvh bg-[var(--bg-primary)] flex flex-col items-center justify-center px-6">
        <p className="text-[var(--text-muted)] text-sm">{lang === "en" ? "Error loading complaint" : "शिकायत लोड करने में त्रुटि"}</p>
        <p className="text-[var(--text-muted)] text-xs mt-1">{error}</p>
        <button
          onClick={() => router.back()}
          className="mt-4 px-4 py-2 rounded-full text-sm font-medium bg-[var(--bg-secondary)] text-[var(--text-secondary)] border border-[var(--bg-tertiary)]"
        >
          {lang === "en" ? "Go back" : "वापस जाएं"}
        </button>
      </div>
    );
  }

  const priorityConfig = PRIORITY_CONFIG[complaint.priority] || PRIORITY_CONFIG.medium;
  const allPhases = complaint.phases?.length ? complaint.phases : phases;

  return (
    <div className="min-h-dvh bg-[var(--bg-primary)] pb-8">
      {/* Header */}
      <div className="sticky top-0 z-20 px-4 pt-4 pb-3 bg-[var(--bg-primary)]/90 backdrop-blur-xl border-b border-[var(--bg-tertiary)]/50">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.back()}
            className="w-9 h-9 rounded-xl bg-[var(--bg-secondary)] flex items-center justify-center active:scale-95 transition-transform"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5M12 19l-7-7 7-7"/>
            </svg>
          </button>
          <div>
            <p className="text-xs font-mono text-[var(--text-muted)]">{complaint.tracking_number}</p>
            <p className="text-sm font-semibold">{t(lang, "complaintDetail")}</p>
          </div>
        </div>
      </div>

      {/* Status + Priority banner */}
      <motion.div
        className="mx-4 mt-4 p-4 rounded-2xl border border-[var(--bg-tertiary)]"
        style={{ background: "var(--bg-secondary)" }}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="flex items-center justify-between mb-3">
          <StatusBadge status={complaint.status} />
          <span
            className="px-2.5 py-1 rounded-full text-[11px] font-semibold"
            style={{ color: priorityConfig.color, background: priorityConfig.bg }}
          >
            {lang === "en" ? priorityConfig.labelEn : priorityConfig.label}
          </span>
        </div>

        <h2 className="text-lg font-bold leading-snug mb-2">{complaint.title}</h2>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{complaint.description}</p>

        {/* Quick info */}
        <div className="grid grid-cols-2 gap-3 mt-4">
          <div className="flex items-center gap-2 text-[var(--text-muted)]">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
            </svg>
            <span className="text-xs">{complaint.location_address}</span>
          </div>
          <div className="flex items-center gap-2 text-[var(--text-muted)]">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/>
            </svg>
            <span className="text-xs">{formatDateTime(complaint.created_at)}</span>
          </div>
          <div className="flex items-center gap-2 text-[var(--text-muted)]">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
            </svg>
            <span className="text-xs">{complaint.officer_name}</span>
          </div>
          <div className="flex items-center gap-2 text-[var(--text-muted)]">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>
            </svg>
            <span className="text-xs">{complaint.evidence_count} {t(lang, "evidence")}</span>
          </div>
        </div>
      </motion.div>

      {/* Evidence Photos */}
      {media.length > 0 && (
        <div className="px-4 mt-6">
          <h3 className="text-base font-bold mb-3" style={{ fontFamily: "'Playfair Display', serif" }}>
            {t(lang, "evidence")}
          </h3>
          {/* Citizen photos */}
          {media.filter((m) => m.uploaded_by_type === "citizen").length > 0 && (
            <div className="mb-3">
              <p className="text-xs text-[var(--text-muted)] mb-2">{lang === "en" ? "Your Photos" : "आपकी फोटो"}</p>
              <div className="grid grid-cols-3 gap-2">
                {media
                  .filter((m) => m.uploaded_by_type === "citizen")
                  .map((m) => (
                    <img key={m.id} src={m.url} className="rounded-xl aspect-square object-cover border border-[var(--bg-tertiary)]" />
                  ))}
              </div>
            </div>
          )}
          {/* Officer photos */}
          {media.filter((m) => m.uploaded_by_type === "officer").length > 0 && (
            <div>
              <p className="text-xs text-[var(--text-muted)] mb-2">{lang === "en" ? "Officer Updates" : "अधिकारी अपडेट"}</p>
              <div className="grid grid-cols-3 gap-2">
                {media
                  .filter((m) => m.uploaded_by_type === "officer")
                  .map((m) => (
                    <img key={m.id} src={m.url} className="rounded-xl aspect-square object-cover border border-[var(--bg-tertiary)]" />
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Phase Timeline */}
      <div className="px-4 mt-6">
        <h3 className="text-base font-bold mb-4" style={{ fontFamily: "'Playfair Display', serif" }}>
          {t(lang, "progressReport")}
          {lang !== "en" && <span className="text-xs font-normal text-[var(--text-muted)] ml-2">Progress Timeline</span>}
        </h3>

        <div className="relative">
          {allPhases.map((phase, i) => {
            const isLast = i === allPhases.length - 1;
            const isCompleted = phase.status === "completed";
            const isActive = phase.status === "in_progress";

            return (
              <motion.div
                key={phase.id}
                className="relative flex gap-4 pb-6"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: i * 0.1 }}
              >
                {/* Timeline line + dot */}
                <div className="relative flex flex-col items-center">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 z-10"
                    style={{
                      background: isCompleted
                        ? "linear-gradient(135deg, #34D399, #059669)"
                        : isActive
                        ? "linear-gradient(135deg, #FBBF24, #D97706)"
                        : "var(--bg-tertiary)",
                      boxShadow: isActive ? "0 0 12px rgba(251,191,36,0.4)" : "none",
                    }}
                  >
                    {isCompleted ? (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                    ) : isActive ? (
                      <motion.div
                        className="w-2.5 h-2.5 rounded-full bg-white"
                        animate={{ scale: [1, 1.3, 1] }}
                        transition={{ duration: 1.5, repeat: Infinity }}
                      />
                    ) : (
                      <div className="w-2 h-2 rounded-full bg-[var(--text-muted)]" />
                    )}
                  </div>

                  {/* Connector line */}
                  {!isLast && (
                    <div
                      className="w-0.5 flex-1 mt-1"
                      style={{
                        background: isCompleted
                          ? "linear-gradient(to bottom, #34D399, #34D39950)"
                          : "var(--bg-tertiary)",
                      }}
                    />
                  )}
                </div>

                {/* Phase content */}
                <div
                  className="flex-1 pb-2 rounded-xl px-3 py-2.5"
                  style={{
                    background: isActive ? "rgba(251,191,36,0.06)" : "transparent",
                    border: isActive ? "1px solid rgba(251,191,36,0.15)" : "1px solid transparent",
                  }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-medium text-[var(--text-muted)]">
                      {t(lang, "phase")} {phase.phase_number}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)]">
                      {formatDateTime(phase.created_at)}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[var(--text-primary)] mb-1">
                    {phase.title}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {phase.description}
                  </p>
                  <p className="text-[10px] text-[var(--text-muted)] mt-1.5">
                    — {phase.officer_name}
                  </p>
                </div>
              </motion.div>
            );
          })}

          {allPhases.length === 0 && (
            <div className="text-center py-8">
              <p className="text-[var(--text-muted)] text-sm">{lang === "en" ? "No progress updates yet" : "अभी कोई प्रगति अपडेट नहीं"}</p>
            </div>
          )}
        </div>
      </div>

      {/* Live update indicator */}
      <div className="mx-4 mt-4 flex items-center justify-center gap-2 py-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--bg-tertiary)]">
        <motion.div
          className="w-2 h-2 rounded-full"
          style={{ background: wsConnected ? "#34D399" : "#6B7280" }}
          animate={{ opacity: [0.3, 1, 0.3] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
        <span className="text-xs text-[var(--text-muted)]">
          {wsConnected
            ? t(lang, "liveUpdates")
            : (lang === "en" ? "Reconnecting..." : "लाइव अपडेट बंद...")}
        </span>
      </div>
    </div>
  );
}
