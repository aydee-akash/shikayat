"use client";

import { useEffect, useState } from "react";

const STATUS_CONFIG: Record<string, { label: string; labelHi: string; color: string; bg: string }> = {
  registered: { label: "Registered", labelHi: "दर्ज", color: "#60A5FA", bg: "rgba(96,165,250,0.12)" },
  assigned: { label: "Assigned", labelHi: "सौंपा गया", color: "#A78BFA", bg: "rgba(167,139,250,0.12)" },
  in_progress: { label: "In Progress", labelHi: "कार्यवाही जारी", color: "#FBBF24", bg: "rgba(251,191,36,0.12)" },
  resolved: { label: "Resolved", labelHi: "हल हुआ", color: "#34D399", bg: "rgba(52,211,153,0.12)" },
  closed: { label: "Closed", labelHi: "बंद", color: "#6B7280", bg: "rgba(107,114,128,0.12)" },
  rejected: { label: "Rejected", labelHi: "अस्वीकृत", color: "#EF4444", bg: "rgba(239,68,68,0.12)" },
};

export default function StatusBadge({ status }: { status: string }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.registered;
  const [isEn, setIsEn] = useState(false);

  useEffect(() => {
    setIsEn(localStorage.getItem("shikayat_lang") === "en");
  }, []);

  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold"
      style={{ color: config.color, background: config.bg }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: config.color }} />
      {isEn ? config.label : config.labelHi}
    </span>
  );
}
