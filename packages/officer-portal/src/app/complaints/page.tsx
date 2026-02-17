"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import { apiFetch } from "@/lib/api";

interface Complaint {
  id: string;
  tracking_number: string;
  title: string;
  category: string;
  status: string;
  priority: string;
  citizen_name: string;
  ward: string;
  phases_count: number;
  created_at: string;
}

const STATUS_BADGE: Record<string, { label: string; color: string; bg: string }> = {
  registered: { label: "Registered", color: "#3B82F6", bg: "#EFF6FF" },
  assigned: { label: "Assigned", color: "#8B5CF6", bg: "#F5F3FF" },
  in_progress: { label: "In Progress", color: "#F59E0B", bg: "#FFFBEB" },
  resolved: { label: "Resolved", color: "#22C55E", bg: "#F0FDF4" },
  closed: { label: "Closed", color: "#6B7280", bg: "#F3F4F6" },
};

const PRIORITY_DOT: Record<string, string> = { critical: "#EF4444", high: "#F59E0B", medium: "#3B82F6", low: "#94A3B8" };

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function ComplaintsPage() {
  const router = useRouter();
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const statusParam = filter !== "all" ? `?status=${filter}` : "";
        const data = await apiFetch(`/api/v1/officer/complaints${statusParam}`);
        const list = Array.isArray(data) ? data : data.complaints ?? data.data ?? [];
        setComplaints(list);
      } catch (err) {
        console.error("Failed to load complaints:", err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [filter]);

  const filtered = complaints.filter((c) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return c.title?.toLowerCase().includes(q) || c.tracking_number?.includes(search);
  });

  const needAttention = complaints.filter(c => c.status === "in_progress" || c.status === "assigned").length;

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1 ml-[240px] p-8">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold" style={{ fontFamily: "'Source Serif 4', serif" }}>Complaints</h1>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                {loading ? "Loading..." : `${complaints.length} total \u2022 ${needAttention} need attention`}
              </p>
            </div>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title or tracking number..."
              className="w-80 px-4 py-2.5 rounded-xl bg-white border border-[var(--navy-200)] text-sm placeholder:text-[var(--navy-400)] focus:outline-none focus:border-[var(--navy-900)]"
            />
          </div>

          {/* Filter tabs */}
          <div className="flex gap-2 mb-6">
            {[
              { key: "all", label: "All" },
              { key: "registered", label: "New" },
              { key: "assigned", label: "Assigned" },
              { key: "in_progress", label: "In Progress" },
              { key: "resolved", label: "Resolved" },
            ].map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  filter === f.key
                    ? "bg-[var(--navy-900)] text-white"
                    : "bg-white border border-[var(--navy-200)] text-[var(--text-secondary)] hover:border-[var(--navy-400)]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Table */}
          <div className="bg-white rounded-2xl border border-[var(--navy-100)] overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-sm text-[var(--text-muted)]">Loading complaints...</div>
            ) : filtered.length === 0 ? (
              <div className="p-12 text-center text-sm text-[var(--text-muted)]">No complaints found</div>
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="border-b border-[var(--navy-100)]">
                    {["Tracking", "Title", "Category", "Status", "Priority", "Citizen", "Ward", "Phases", "Date"].map((h) => (
                      <th key={h} className="text-left text-[10px] font-semibold text-[var(--navy-400)] uppercase tracking-wider px-4 py-3 first:pl-6 last:pr-6">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((c, i) => {
                    const badge = STATUS_BADGE[c.status] || STATUS_BADGE.registered;
                    return (
                      <motion.tr
                        key={c.id}
                        className="table-row-hover border-b border-[var(--navy-50)] last:border-0 cursor-pointer"
                        onClick={() => router.push(`/complaints/${c.id}`)}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: i * 0.03 }}
                      >
                        <td className="pl-6 pr-4 py-3 text-xs font-mono text-[var(--navy-500)]">{c.tracking_number}</td>
                        <td className="px-4 py-3 text-sm font-medium text-[var(--text-primary)] max-w-[250px] truncate">{c.title}</td>
                        <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">{c.category}</td>
                        <td className="px-4 py-3">
                          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full" style={{ color: badge.color, background: badge.bg }}>{badge.label}</span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <div className="w-2 h-2 rounded-full" style={{ background: PRIORITY_DOT[c.priority] || "#94A3B8" }} />
                            <span className="text-xs capitalize text-[var(--text-secondary)]">{c.priority}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">{c.citizen_name}</td>
                        <td className="px-4 py-3 text-xs text-[var(--text-muted)]">{c.ward}</td>
                        <td className="px-4 py-3 text-xs text-[var(--text-muted)]">{c.phases_count ?? 0}</td>
                        <td className="pr-6 pl-4 py-3 text-xs text-[var(--text-muted)]">{formatDate(c.created_at)}</td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </motion.div>
      </main>
    </div>
  );
}
