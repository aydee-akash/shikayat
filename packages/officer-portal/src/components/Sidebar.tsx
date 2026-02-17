"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

const NAV_ITEMS = [
  {
    label: "Dashboard",
    path: "/dashboard",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>
      </svg>
    ),
  },
  {
    label: "Complaints",
    path: "/complaints",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>
        <rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M9 14l2 2 4-4"/>
      </svg>
    ),
  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [officerName, setOfficerName] = useState("Officer");
  const [officerDesignation, setOfficerDesignation] = useState("Municipal Officer");
  const [complaintCount, setComplaintCount] = useState<number | null>(null);

  useEffect(() => {
    const name = localStorage.getItem("officer_name");
    const designation = localStorage.getItem("officer_designation");
    if (name) setOfficerName(name);
    if (designation) setOfficerDesignation(designation);

    apiFetch("/api/v1/officer/dashboard/stats")
      .then((data) => setComplaintCount(data.total_complaints ?? 0))
      .catch(() => {});
  }, []);

  return (
    <aside className="fixed left-0 top-0 h-screen w-[240px] bg-[var(--navy-900)] flex flex-col z-40">
      {/* Logo */}
      <div className="px-6 py-6 border-b border-white/5">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#FF6B2B] to-[#FBBF24] flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
          </div>
          <div>
            <p className="text-white text-sm font-bold tracking-wide">Shikayat</p>
            <p className="text-white/30 text-[10px] tracking-wider uppercase">Officer Portal</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const isActive = pathname.startsWith(item.path);
          return (
            <button
              key={item.path}
              onClick={() => router.push(item.path)}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                isActive
                  ? "bg-white/10 text-white"
                  : "text-white/50 hover:bg-white/5 hover:text-white/80"
              }`}
            >
              {item.icon}
              {item.label}
              {item.label === "Complaints" && complaintCount !== null && complaintCount > 0 && (
                <span className="ml-auto bg-[#FF6B2B] text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                  {complaintCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Officer info */}
      <div className="px-4 py-4 border-t border-white/5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-[var(--navy-700)] flex items-center justify-center text-white text-xs font-bold">
            {officerName.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white text-sm font-medium truncate">{officerName}</p>
            <p className="text-white/40 text-xs truncate">{officerDesignation}</p>
          </div>
          <button
            onClick={() => {
              localStorage.clear();
              router.replace("/");
            }}
            className="text-white/30 hover:text-white/60 transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>
            </svg>
          </button>
        </div>
      </div>
    </aside>
  );
}
