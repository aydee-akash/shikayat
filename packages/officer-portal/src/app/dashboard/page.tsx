"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import { apiFetch } from "@/lib/api";

interface DashboardStats {
  total_complaints: number;
  pending_count: number;
  in_progress_count: number;
  resolved_count: number;
}

interface RecentComplaint {
  id: string;
  tracking_number: string;
  title: string;
  status: string;
  priority: string;
  citizen_name: string;
  location_address: string;
  category_name: string;
  created_at: string;
  phase_count: number;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  registered: { label: "New", color: "#3B82F6", bg: "rgba(59,130,246,0.1)" },
  assigned: { label: "Assigned", color: "#8B5CF6", bg: "rgba(139,92,246,0.1)" },
  in_progress: { label: "In Progress", color: "#F59E0B", bg: "rgba(245,158,11,0.1)" },
  resolved: { label: "Resolved", color: "#22C55E", bg: "rgba(34,197,94,0.1)" },
  closed: { label: "Closed", color: "#6B7280", bg: "rgba(107,114,128,0.1)" },
};

const PRIORITY_CONFIG: Record<string, { label: string; color: string }> = {
  critical: { label: "Critical", color: "#EF4444" },
  high: { label: "High", color: "#F59E0B" },
  medium: { label: "Medium", color: "#3B82F6" },
  low: { label: "Low", color: "#94A3B8" },
};

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function DashboardPage() {
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [complaints, setComplaints] = useState<RecentComplaint[]>([]);
  const [officerName, setOfficerName] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setOfficerName(localStorage.getItem("officer_name") || "Officer");

    async function load() {
      try {
        const [statsData, complaintsData] = await Promise.all([
          apiFetch("/api/v1/officer/dashboard/stats"),
          apiFetch("/api/v1/officer/complaints?limit=8"),
        ]);
        setStats(statsData);
        const items = Array.isArray(complaintsData) ? complaintsData : complaintsData.complaints ?? [];
        setComplaints(items);
      } catch (err) {
        console.error("Dashboard load failed:", err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const statCards = stats
    ? [
        {
          label: "Total",
          value: stats.total_complaints,
          sub: "complaints assigned",
          color: "#FF6B2B",
          gradient: "from-[#FF6B2B]/8 to-transparent",
          icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FF6B2B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>
              <rect width="8" height="4" x="8" y="2" rx="1"/>
            </svg>
          ),
        },
        {
          label: "Pending",
          value: stats.pending_count,
          sub: "need your action",
          color: "#EF4444",
          gradient: "from-[#EF4444]/8 to-transparent",
          icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#EF4444" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
            </svg>
          ),
        },
        {
          label: "In Progress",
          value: stats.in_progress_count,
          sub: "being worked on",
          color: "#F59E0B",
          gradient: "from-[#F59E0B]/8 to-transparent",
          icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
            </svg>
          ),
        },
        {
          label: "Resolved",
          value: stats.resolved_count,
          sub: stats.total_complaints > 0
            ? `${Math.round((stats.resolved_count / stats.total_complaints) * 100)}% resolution`
            : "0% resolution",
          color: "#22C55E",
          gradient: "from-[#22C55E]/8 to-transparent",
          icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#22C55E" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
            </svg>
          ),
        },
      ]
    : [];

  const needsAttention = complaints.filter((c) => c.status === "registered" || c.status === "assigned");
  const activeWork = complaints.filter((c) => c.status === "in_progress");

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      <Sidebar />

      <main className="flex-1 ml-[240px]">
        {/* Top bar */}
        <div className="sticky top-0 z-10 px-8 py-5 bg-[#F8FAFC]/80 backdrop-blur-xl border-b border-[var(--navy-100)]">
          <div className="flex items-center justify-between">
            <div>
              <motion.h1
                className="text-xl font-bold text-[var(--navy-900)]"
                style={{ fontFamily: "'Source Serif 4', serif" }}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
              >
                Good {new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"}, {officerName.split(" ")[0]}
              </motion.h1>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
              </p>
            </div>
            {stats && stats.pending_count > 0 && (
              <motion.button
                onClick={() => router.push("/complaints")}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EF4444]/10 text-[#EF4444] text-xs font-semibold hover:bg-[#EF4444]/15 transition-colors"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3 }}
              >
                <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse" />
                {stats.pending_count} pending action
              </motion.button>
            )}
          </div>
        </div>

        <div className="px-8 py-6">
          {/* Stat cards */}
          {loading ? (
            <div className="grid grid-cols-4 gap-4 mb-8">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="rounded-2xl p-5 bg-white border border-[var(--navy-100)] animate-pulse h-[110px]" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-4 mb-8">
              {statCards.map((card, i) => (
                <motion.div
                  key={card.label}
                  className={`rounded-2xl p-5 bg-gradient-to-br ${card.gradient} border border-[var(--navy-100)] bg-white relative overflow-hidden`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: i * 0.06 }}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-9 h-9 rounded-xl bg-white border border-[var(--navy-100)] flex items-center justify-center shadow-sm">
                      {card.icon}
                    </div>
                  </div>
                  <p className="text-3xl font-bold tracking-tight" style={{ color: card.color, fontFamily: "'Instrument Sans', sans-serif" }}>
                    {card.value}
                  </p>
                  <p className="text-[11px] text-[var(--navy-500)] mt-1 font-medium">{card.label}</p>
                  <p className="text-[10px] text-[var(--text-muted)] mt-0.5">{card.sub}</p>
                </motion.div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-3 gap-6">
            {/* Needs Attention — left 2/3 */}
            <motion.div
              className="col-span-2 bg-white rounded-2xl border border-[var(--navy-100)] overflow-hidden"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.25 }}
            >
              <div className="px-5 py-4 border-b border-[var(--navy-50)] flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[var(--navy-900)]" style={{ fontFamily: "'Source Serif 4', serif" }}>
                    Needs Attention
                  </h2>
                  <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                    {needsAttention.length} complaint{needsAttention.length !== 1 ? "s" : ""} awaiting action
                  </p>
                </div>
                <button
                  onClick={() => router.push("/complaints")}
                  className="text-[11px] font-semibold text-[var(--navy-500)] hover:text-[var(--navy-900)] transition-colors"
                >
                  View all →
                </button>
              </div>

              {loading ? (
                <div className="p-10 text-center text-sm text-[var(--text-muted)]">Loading...</div>
              ) : needsAttention.length === 0 ? (
                <div className="p-10 text-center">
                  <div className="w-12 h-12 rounded-full bg-[#22C55E]/10 flex items-center justify-center mx-auto mb-3">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#22C55E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                  </div>
                  <p className="text-sm font-medium text-[var(--navy-900)]">All caught up</p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">No complaints need your attention right now</p>
                </div>
              ) : (
                <div className="divide-y divide-[var(--navy-50)]">
                  {needsAttention.slice(0, 5).map((c) => {
                    const status = STATUS_CONFIG[c.status] || STATUS_CONFIG.registered;
                    const priority = PRIORITY_CONFIG[c.priority] || PRIORITY_CONFIG.medium;
                    return (
                      <button
                        key={c.id || c.tracking_number}
                        onClick={() => router.push(`/complaints/${c.id}`)}
                        className="w-full text-left px-5 py-3.5 hover:bg-[var(--navy-50)]/50 transition-colors flex items-center gap-4"
                      >
                        <div className="w-1 h-10 rounded-full" style={{ background: priority.color }} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-[10px] font-mono text-[var(--navy-400)]">{c.tracking_number}</span>
                            <span
                              className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
                              style={{ color: status.color, background: status.bg }}
                            >
                              {status.label}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-[var(--navy-900)] truncate">{c.title}</p>
                          <div className="flex items-center gap-3 mt-1">
                            {c.citizen_name && (
                              <span className="text-[10px] text-[var(--text-muted)]">{c.citizen_name}</span>
                            )}
                            {c.location_address && (
                              <span className="text-[10px] text-[var(--text-muted)] truncate max-w-[200px]">
                                {c.location_address}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-[10px] text-[var(--text-muted)]">{timeAgo(c.created_at)}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </motion.div>

            {/* Right column — quick stats breakdown */}
            <motion.div
              className="space-y-4"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.35 }}
            >
              {/* Active work */}
              <div className="bg-white rounded-2xl border border-[var(--navy-100)] p-5">
                <h3 className="text-sm font-bold text-[var(--navy-900)] mb-3" style={{ fontFamily: "'Source Serif 4', serif" }}>
                  Active Work
                </h3>
                {activeWork.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">No complaints in progress</p>
                ) : (
                  <div className="space-y-3">
                    {activeWork.slice(0, 4).map((c) => (
                      <button
                        key={c.id || c.tracking_number}
                        onClick={() => router.push(`/complaints/${c.id}`)}
                        className="w-full text-left group"
                      >
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
                          <span className="text-[10px] font-mono text-[var(--navy-400)]">{c.tracking_number}</span>
                        </div>
                        <p className="text-xs font-medium text-[var(--navy-800)] group-hover:text-[var(--navy-900)] truncate pl-3.5">
                          {c.title}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Resolution bar */}
              {stats && stats.total_complaints > 0 && (
                <div className="bg-white rounded-2xl border border-[var(--navy-100)] p-5">
                  <h3 className="text-sm font-bold text-[var(--navy-900)] mb-3" style={{ fontFamily: "'Source Serif 4', serif" }}>
                    Resolution Rate
                  </h3>
                  <div className="flex items-end gap-3 mb-3">
                    <span className="text-3xl font-bold text-[#22C55E]" style={{ fontFamily: "'Instrument Sans', sans-serif" }}>
                      {Math.round((stats.resolved_count / stats.total_complaints) * 100)}%
                    </span>
                    <span className="text-xs text-[var(--text-muted)] pb-1">
                      {stats.resolved_count} of {stats.total_complaints}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[var(--navy-100)] rounded-full overflow-hidden">
                    <motion.div
                      className="h-full rounded-full bg-gradient-to-r from-[#22C55E] to-[#4ADE80]"
                      initial={{ width: 0 }}
                      animate={{ width: `${(stats.resolved_count / stats.total_complaints) * 100}%` }}
                      transition={{ duration: 0.8, delay: 0.5, ease: "easeOut" }}
                    />
                  </div>
                  <div className="flex justify-between mt-2">
                    <span className="text-[10px] text-[var(--text-muted)]">Pending: {stats.pending_count}</span>
                    <span className="text-[10px] text-[var(--text-muted)]">In Progress: {stats.in_progress_count}</span>
                  </div>
                </div>
              )}

              {/* Quick action */}
              <button
                onClick={() => router.push("/complaints")}
                className="w-full p-4 rounded-2xl bg-gradient-to-r from-[var(--navy-900)] to-[var(--navy-800)] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>
                  <rect width="8" height="4" x="8" y="2" rx="1"/><path d="M9 14l2 2 4-4"/>
                </svg>
                View All Complaints
              </button>
            </motion.div>
          </div>
        </div>
      </main>
    </div>
  );
}
