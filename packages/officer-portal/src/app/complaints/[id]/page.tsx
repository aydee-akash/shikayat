"use client";

import { motion } from "framer-motion";
import { useRouter, useParams } from "next/navigation";
import { useEffect, useState, useCallback } from "react";
import Sidebar from "@/components/Sidebar";
import { apiFetch, apiUpload } from "@/lib/api";

/* eslint-disable @typescript-eslint/no-explicit-any */

const SECTION_STYLE = "bg-white rounded-xl border border-[var(--navy-100)] p-5 mb-4";
const LABEL_STYLE = "text-[10px] font-semibold text-[var(--navy-400)] uppercase tracking-wider mb-1";
const VALUE_STYLE = "text-sm text-[var(--text-primary)]";

const PRIORITY_BADGE: Record<string, { label: string; color: string; bg: string }> = {
  critical: { label: "CRITICAL", color: "#EF4444", bg: "#FEF2F2" },
  high: { label: "HIGH", color: "#F59E0B", bg: "#FFFBEB" },
  medium: { label: "MEDIUM", color: "#3B82F6", bg: "#EFF6FF" },
  low: { label: "LOW", color: "#94A3B8", bg: "#F1F5F9" },
};

const STATUS_LABEL: Record<string, { label: string; color: string; bg: string }> = {
  registered: { label: "REGISTERED", color: "#3B82F6", bg: "#EFF6FF" },
  assigned: { label: "ASSIGNED", color: "#8B5CF6", bg: "#F5F3FF" },
  in_progress: { label: "IN PROGRESS", color: "#F59E0B", bg: "#FFFBEB" },
  resolved: { label: "RESOLVED", color: "#22C55E", bg: "#F0FDF4" },
  closed: { label: "CLOSED", color: "#6B7280", bg: "#F3F4F6" },
};

export default function ComplaintDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [caseFile, setCaseFile] = useState<any>(null);
  const [phases, setPhases] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [phaseTitle, setPhaseTitle] = useState("");
  const [phaseDesc, setPhaseDesc] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [actionLoading, setActionLoading] = useState("");
  const [media, setMedia] = useState<{ id: string; url: string; uploaded_by_type: string }[]>([]);
  const [phaseFiles, setPhaseFiles] = useState<File[]>([]);

  const fetchData = useCallback(async () => {
    try {
      const [data, mediaData] = await Promise.all([
        apiFetch(`/api/v1/officer/complaints/${id}`),
        apiFetch(`/api/v1/complaints/${id}/media`).catch(() => []),
      ]);
      setCaseFile(data);
      setPhases(data.phases ?? []);
      setMedia(Array.isArray(mediaData) ? mediaData : []);
    } catch (err) {
      console.error("Failed to load complaint:", err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleAddPhase = async () => {
    if (!phaseTitle.trim()) return;
    setSubmitting(true);
    setSuccessMsg("");
    try {
      await apiFetch(`/api/v1/complaints/${id}/phases`, {
        method: "POST",
        body: JSON.stringify({ title: phaseTitle, description: phaseDesc }),
      });
      // Upload attached photos
      for (const file of phaseFiles) {
        try {
          await apiUpload(`/api/v1/complaints/${id}/media`, file);
        } catch (err) {
          console.error("Failed to upload photo:", err);
        }
      }
      setPhaseTitle("");
      setPhaseDesc("");
      setPhaseFiles([]);
      setSuccessMsg("Phase update added! Citizen has been notified.");
      await fetchData();
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch (err) {
      console.error("Failed to add phase:", err);
      alert("Failed to add phase update. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (status: string) => {
    const reason = status === "rejected" ? prompt("Reason for rejection:") ?? "" : "";
    if (status === "rejected" && reason === "") return;
    setActionLoading(status);
    try {
      await apiFetch(`/api/v1/complaints/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status, reason }),
      });
      setSuccessMsg(`Complaint marked as ${status}.`);
      await fetchData();
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch (err) {
      console.error("Failed to update status:", err);
      alert("Failed to update status. Please try again.");
    } finally {
      setActionLoading("");
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 ml-[240px] p-8">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-[var(--navy-100)] rounded w-64" />
            <div className="h-4 bg-[var(--navy-50)] rounded w-96" />
            <div className="grid grid-cols-3 gap-6 mt-6">
              <div className="col-span-2 space-y-4">
                {[0, 1, 2].map((i) => <div key={i} className="h-40 bg-white rounded-xl border border-[var(--navy-100)]" />)}
              </div>
              <div className="space-y-4">
                <div className="h-60 bg-white rounded-xl border border-[var(--navy-100)]" />
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!caseFile) {
    return (
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 ml-[240px] p-8">
          <p className="text-[var(--text-muted)]">Complaint not found.</p>
          <button onClick={() => router.back()} className="mt-4 text-sm text-[var(--navy-500)] hover:underline">Go back</button>
        </main>
      </div>
    );
  }

  const cf = caseFile;
  const complaint = cf.complaint ?? cf;
  const citizen = cf.citizen ?? {};
  const location = cf.location ?? complaint.location ?? {};
  const severity = cf.severity ?? complaint.severity ?? {};
  const timeline = cf.timeline ?? complaint.timeline ?? {};
  const impact = cf.impact ?? complaint.impact ?? {};
  const evidence = cf.evidence ?? complaint.evidence ?? [];
  const previousEfforts = cf.previous_efforts ?? complaint.previous_efforts ?? {};
  const conversationStats = cf.conversation_stats ?? complaint.conversation_stats ?? {};
  const trackingNumber = cf.tracking_number ?? complaint.tracking_number ?? "";
  const priority = complaint.priority ?? cf.priority ?? "medium";
  const status = complaint.status ?? cf.status ?? "registered";
  const category = complaint.category ?? cf.category ?? "";
  const description = complaint.description ?? cf.description ?? "";
  const citizenName = citizen.name ?? cf.citizen_name ?? "";

  const priorityBadge = PRIORITY_BADGE[priority] || PRIORITY_BADGE.medium;
  const statusBadge = STATUS_LABEL[status] || STATUS_LABEL.registered;

  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <main className="flex-1 ml-[240px] p-8">
        {/* Success message */}
        {successMsg && (
          <motion.div
            className="mb-4 px-4 py-3 rounded-lg bg-green-50 border border-green-200 text-green-700 text-sm font-medium"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {successMsg}
          </motion.div>
        )}

        {/* Header */}
        <motion.div
          className="flex items-center gap-4 mb-6"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <button
            onClick={() => router.back()}
            className="w-9 h-9 rounded-lg border border-[var(--navy-200)] flex items-center justify-center hover:bg-[var(--navy-50)] transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--navy-500)" strokeWidth="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold" style={{ fontFamily: "'Source Serif 4', serif" }}>{trackingNumber}</h1>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold" style={{ background: priorityBadge.bg, color: priorityBadge.color }}>{priorityBadge.label}</span>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold" style={{ background: statusBadge.bg, color: statusBadge.color }}>{statusBadge.label}</span>
            </div>
            <p className="text-sm text-[var(--text-secondary)] mt-0.5">{category} {citizenName ? `\u2022 Filed by ${citizenName}` : ""}</p>
          </div>
        </motion.div>

        <div className="grid grid-cols-3 gap-6">
          {/* Left: Case file details (2 cols) */}
          <div className="col-span-2 space-y-4">
            {/* Problem Description */}
            <motion.div className={SECTION_STYLE} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
              <h3 className="text-sm font-bold mb-3 flex items-center gap-2" style={{ fontFamily: "'Source Serif 4', serif" }}>
                <span className="w-6 h-6 rounded bg-red-50 flex items-center justify-center text-red-500 text-xs">!</span>
                Problem Description
              </h3>
              <p className={VALUE_STYLE + " leading-relaxed"}>{description}</p>
            </motion.div>

            {/* Location */}
            {location.address && (
              <motion.div className={SECTION_STYLE} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                <h3 className="text-sm font-bold mb-3 flex items-center gap-2" style={{ fontFamily: "'Source Serif 4', serif" }}>
                  <span className="w-6 h-6 rounded bg-blue-50 flex items-center justify-center text-blue-500 text-xs">{"\u{1F4CD}"}</span>
                  Location
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div><p className={LABEL_STYLE}>Address</p><p className={VALUE_STYLE}>{location.address}</p></div>
                  {location.landmark && <div><p className={LABEL_STYLE}>Landmark</p><p className={VALUE_STYLE}>{location.landmark}</p></div>}
                  <div><p className={LABEL_STYLE}>Ward / Zone</p><p className={VALUE_STYLE}>{location.ward ?? ""} {location.zone ? `\u2022 ${location.zone}` : ""}</p></div>
                  {location.pin_code && <div><p className={LABEL_STYLE}>PIN Code</p><p className={VALUE_STYLE}>{location.pin_code}</p></div>}
                  {location.citizen_description && (
                    <div className="col-span-2">
                      <p className={LABEL_STYLE}>Citizen&apos;s Description</p>
                      <p className={VALUE_STYLE + " italic text-[var(--navy-500)]"}>"{location.citizen_description}"</p>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {/* Severity Assessment */}
            {severity.level && (
              <motion.div className={SECTION_STYLE} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
                <h3 className="text-sm font-bold mb-3 flex items-center gap-2" style={{ fontFamily: "'Source Serif 4', serif" }}>
                  <span className="w-6 h-6 rounded bg-red-50 flex items-center justify-center text-red-500 text-xs">{"\u26A0\uFE0F"}</span>
                  Severity Assessment
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: "Injuries Reported", value: severity.injuries?.reported, detail: severity.injuries?.details, danger: true },
                    { label: "Safety Hazard", value: severity.safety_hazard?.active, detail: severity.safety_hazard?.type, danger: true },
                    { label: "Health Risk", value: severity.health_risk?.active, detail: severity.health_risk?.details, danger: true },
                    { label: "Traffic Blocked", value: severity.traffic_blocked, detail: "", danger: false },
                    { label: "Access Blocked", value: severity.access_blocked, detail: "", danger: false },
                  ].map((item) => (
                    <div key={item.label} className={`p-3 rounded-lg border ${item.value ? (item.danger ? "bg-red-50/50 border-red-100" : "bg-amber-50/50 border-amber-100") : "bg-[var(--navy-50)] border-[var(--navy-100)]"}`}>
                      <div className="flex items-center gap-2 mb-1">
                        <div className={`w-2 h-2 rounded-full ${item.value ? (item.danger ? "bg-red-500" : "bg-amber-500") : "bg-[var(--navy-300)]"}`} />
                        <span className="text-xs font-semibold text-[var(--text-secondary)]">{item.label}</span>
                      </div>
                      {item.detail && <p className="text-xs text-[var(--text-secondary)] ml-4">{item.detail}</p>}
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Timeline + Impact */}
            {(timeline.started || impact.estimated_affected) && (
              <div className="grid grid-cols-2 gap-4">
                {timeline.started && (
                  <motion.div className={SECTION_STYLE + " !mb-0"} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
                    <h3 className="text-sm font-bold mb-3" style={{ fontFamily: "'Source Serif 4', serif" }}>{"\u{1F4C5}"} Timeline</h3>
                    <div className="space-y-2">
                      <div><p className={LABEL_STYLE}>Started</p><p className="text-xs text-[var(--text-primary)]">{timeline.started}</p></div>
                      {timeline.frequency && <div><p className={LABEL_STYLE}>Frequency</p><p className="text-xs text-[var(--text-primary)]">{timeline.frequency}</p></div>}
                      {timeline.worst_time && <div><p className={LABEL_STYLE}>Worst Time</p><p className="text-xs text-[var(--text-primary)]">{timeline.worst_time}</p></div>}
                      {timeline.recent_incident && <div><p className={LABEL_STYLE}>Recent Incident</p><p className="text-xs text-red-500 font-medium">{timeline.recent_incident}</p></div>}
                      {timeline.getting_worse !== undefined && (
                        <div className="flex items-center gap-2 mt-2">
                          <div className={`px-2 py-0.5 rounded text-[10px] font-bold ${timeline.getting_worse ? "bg-red-50 text-red-500" : "bg-green-50 text-green-600"}`}>
                            {timeline.getting_worse ? "\u2191 GETTING WORSE" : "\u2192 STABLE"}
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}

                {impact.estimated_affected && (
                  <motion.div className={SECTION_STYLE + " !mb-0"} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
                    <h3 className="text-sm font-bold mb-3" style={{ fontFamily: "'Source Serif 4', serif" }}>{"\u{1F465}"} Impact</h3>
                    <div className="space-y-2">
                      <div><p className={LABEL_STYLE}>People Affected</p><p className="text-xs text-[var(--text-primary)] font-semibold">{impact.estimated_affected}</p></div>
                      {impact.affected_groups && (
                        <div><p className={LABEL_STYLE}>Affected Groups</p>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {(impact.affected_groups as string[]).map((g: string) => (
                              <span key={g} className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--navy-50)] border border-[var(--navy-100)] text-[var(--navy-600)]">{g}</span>
                            ))}
                          </div>
                        </div>
                      )}
                      {impact.economic_impact && <div><p className={LABEL_STYLE}>Economic Impact</p><p className="text-xs text-[var(--text-primary)]">{impact.economic_impact}</p></div>}
                    </div>
                  </motion.div>
                )}
              </div>
            )}

            {/* Previous Efforts */}
            {previousEfforts.reported_before && (
              <motion.div className={SECTION_STYLE} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
                <h3 className="text-sm font-bold mb-3" style={{ fontFamily: "'Source Serif 4', serif" }}>{"\u{1F4DC}"} Previous Efforts</h3>
                <div className="space-y-2 text-xs text-[var(--text-secondary)]">
                  {previousEfforts.details && <p>{"\u2022"} <strong>Previous Reports:</strong> {previousEfforts.details}</p>}
                  {previousEfforts.official_response && <p>{"\u2022"} <strong>Official Response:</strong> {previousEfforts.official_response}</p>}
                  {previousEfforts.temp_fixes && <p>{"\u2022"} <strong>Community Action:</strong> {previousEfforts.temp_fixes}</p>}
                </div>
              </motion.div>
            )}

            {/* Evidence Photos */}
            {media.length > 0 && (
              <motion.div className={SECTION_STYLE} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
                <h3 className="text-sm font-bold mb-3" style={{ fontFamily: "'Source Serif 4', serif" }}>Evidence ({media.length} photos)</h3>
                {media.filter((m) => m.uploaded_by_type === "citizen").length > 0 && (
                  <div className="mb-3">
                    <p className="text-[10px] font-semibold text-[var(--navy-400)] uppercase tracking-wider mb-2">Citizen Photos</p>
                    <div className="grid grid-cols-3 gap-2">
                      {media.filter((m) => m.uploaded_by_type === "citizen").map((m) => (
                        <img key={m.id} src={m.url} className="rounded-lg aspect-square object-cover border border-[var(--navy-100)]" />
                      ))}
                    </div>
                  </div>
                )}
                {media.filter((m) => m.uploaded_by_type === "officer").length > 0 && (
                  <div>
                    <p className="text-[10px] font-semibold text-[var(--navy-400)] uppercase tracking-wider mb-2">Officer Photos</p>
                    <div className="grid grid-cols-3 gap-2">
                      {media.filter((m) => m.uploaded_by_type === "officer").map((m) => (
                        <img key={m.id} src={m.url} className="rounded-lg aspect-square object-cover border border-[var(--navy-100)]" />
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </div>

          {/* Right: Progress + Phase Update (1 col) */}
          <div className="space-y-4">
            {/* Progress Timeline */}
            <motion.div className={SECTION_STYLE} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
              <h3 className="text-sm font-bold mb-4" style={{ fontFamily: "'Source Serif 4', serif" }}>
                Progress Timeline
              </h3>
              {phases.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No progress updates yet.</p>
              ) : (
                <div className="space-y-0">
                  {phases.map((phase: any, i: number) => {
                    const isCompleted = phase.status === "completed";
                    const isActive = phase.status === "in_progress";
                    return (
                      <div key={phase.id ?? i} className="flex gap-3 pb-4 last:pb-0">
                        <div className="flex flex-col items-center">
                          <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                            isCompleted ? "bg-green-500" : isActive ? "bg-amber-500" : "bg-[var(--navy-200)]"
                          }`}>
                            {isCompleted ? (
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                            ) : (
                              <div className="w-2 h-2 rounded-full bg-white" />
                            )}
                          </div>
                          {i < phases.length - 1 && <div className={`w-0.5 flex-1 mt-1 ${isCompleted ? "bg-green-200" : "bg-[var(--navy-100)]"}`} />}
                        </div>
                        <div className="flex-1 pb-2">
                          <p className="text-xs font-semibold">{phase.title}</p>
                          <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-relaxed">{phase.description}</p>
                          <p className="text-[10px] text-[var(--text-muted)] mt-1">{phase.officer ?? ""} {phase.date ? `\u2022 ${phase.date}` : ""}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>

            {/* Add Phase Update */}
            <motion.div className={SECTION_STYLE} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
              <h3 className="text-sm font-bold mb-3" style={{ fontFamily: "'Source Serif 4', serif" }}>
                Add Progress Update
              </h3>
              <p className="text-xs text-[var(--text-muted)] mb-3">
                Citizens see this update in real-time on their app
              </p>
              <input
                type="text"
                value={phaseTitle}
                onChange={(e) => setPhaseTitle(e.target.value)}
                placeholder="Phase title (e.g., 'Repair completed')"
                className="w-full px-3 py-2.5 rounded-lg bg-[var(--navy-50)] border border-[var(--navy-100)] text-sm placeholder:text-[var(--navy-400)] focus:outline-none focus:border-[var(--navy-900)] mb-2"
              />
              <textarea
                value={phaseDesc}
                onChange={(e) => setPhaseDesc(e.target.value)}
                placeholder="Details of what was done..."
                rows={3}
                className="w-full px-3 py-2.5 rounded-lg bg-[var(--navy-50)] border border-[var(--navy-100)] text-sm placeholder:text-[var(--navy-400)] focus:outline-none focus:border-[var(--navy-900)] resize-none mb-2"
              />
              {/* Photo attachment */}
              <div className="mb-3">
                <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-[var(--navy-200)] text-xs text-[var(--navy-400)] cursor-pointer hover:bg-[var(--navy-50)] transition-colors">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>
                  </svg>
                  Attach photos of fix/progress
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []);
                      setPhaseFiles((prev) => [...prev, ...files]);
                      e.target.value = "";
                    }}
                  />
                </label>
                {phaseFiles.length > 0 && (
                  <div className="flex gap-2 mt-2 flex-wrap">
                    {phaseFiles.map((f, i) => (
                      <div key={i} className="relative">
                        <img
                          src={URL.createObjectURL(f)}
                          className="w-16 h-16 rounded-lg object-cover border border-[var(--navy-100)]"
                        />
                        <button
                          onClick={() => setPhaseFiles((prev) => prev.filter((_, j) => j !== i))}
                          className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] flex items-center justify-center"
                        >
                          x
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <button
                onClick={handleAddPhase}
                disabled={!phaseTitle.trim() || submitting}
                className="w-full py-2.5 rounded-lg bg-[var(--navy-900)] text-white text-sm font-semibold disabled:opacity-40 hover:bg-[var(--navy-800)] transition-colors"
              >
                {submitting ? "Submitting..." : "Submit Update & Notify Citizen"}
              </button>
            </motion.div>

            {/* Quick Actions */}
            <motion.div className={SECTION_STYLE} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
              <h3 className="text-sm font-bold mb-3" style={{ fontFamily: "'Source Serif 4', serif" }}>Quick Actions</h3>
              <div className="space-y-2">
                <button
                  onClick={() => handleStatusChange("resolved")}
                  disabled={actionLoading === "resolved" || status === "resolved"}
                  className="w-full py-2 rounded-lg border border-green-200 text-green-700 text-xs font-semibold hover:bg-green-50 transition-colors disabled:opacity-40"
                >
                  {actionLoading === "resolved" ? "Updating..." : "\u2713 Mark as Resolved"}
                </button>
                <button className="w-full py-2 rounded-lg border border-[var(--navy-200)] text-[var(--navy-600)] text-xs font-semibold hover:bg-[var(--navy-50)] transition-colors">
                  {"\u21AA"} Reassign to Another Officer
                </button>
                <button
                  onClick={() => handleStatusChange("rejected")}
                  disabled={actionLoading === "rejected"}
                  className="w-full py-2 rounded-lg border border-red-200 text-red-500 text-xs font-semibold hover:bg-red-50 transition-colors disabled:opacity-40"
                >
                  {actionLoading === "rejected" ? "Updating..." : "\u2715 Reject Complaint"}
                </button>
              </div>
            </motion.div>

            {/* Conversation Stats */}
            {conversationStats.total_turns && (
              <div className="rounded-xl bg-[var(--navy-50)] border border-[var(--navy-100)] p-4 text-center">
                <p className="text-[10px] text-[var(--navy-400)] uppercase tracking-wider">AI Conversation</p>
                <p className="text-lg font-bold text-[var(--navy-900)] mt-1">{conversationStats.total_turns} turns</p>
                <p className="text-xs text-[var(--navy-500)]">{conversationStats.evidence_count ?? 0} evidence items collected</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
