"use client";

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

const TREND_DATA = [
  { day: "Mon", complaints: 12, resolved: 8 },
  { day: "Tue", complaints: 18, resolved: 14 },
  { day: "Wed", complaints: 15, resolved: 12 },
  { day: "Thu", complaints: 22, resolved: 16 },
  { day: "Fri", complaints: 19, resolved: 18 },
  { day: "Sat", complaints: 8, resolved: 7 },
  { day: "Sun", complaints: 5, resolved: 4 },
];

const CATEGORY_DATA = [
  { name: "Roads", value: 35, color: "#FF6B2B" },
  { name: "Water", value: 22, color: "#3B82F6" },
  { name: "Drainage", value: 18, color: "#8B5CF6" },
  { name: "Electricity", value: 12, color: "#F59E0B" },
  { name: "Garbage", value: 8, color: "#22C55E" },
  { name: "Other", value: 5, color: "#94A3B8" },
];

export default function DashboardCharts() {
  return (
    <div className="grid grid-cols-5 gap-4">
      {/* Trend chart */}
      <div className="col-span-3 bg-white rounded-2xl border border-[var(--navy-100)] p-6">
        <h3 className="text-sm font-bold text-[var(--text-primary)] mb-1" style={{ fontFamily: "'Source Serif 4', serif" }}>
          Complaint Trends
        </h3>
        <p className="text-xs text-[var(--text-muted)] mb-4">Last 7 days</p>

        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={TREND_DATA}>
            <defs>
              <linearGradient id="fillComplaints" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#FF6B2B" stopOpacity={0.15}/>
                <stop offset="95%" stopColor="#FF6B2B" stopOpacity={0}/>
              </linearGradient>
              <linearGradient id="fillResolved" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#22C55E" stopOpacity={0.15}/>
                <stop offset="95%" stopColor="#22C55E" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
            <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
            <Tooltip
              contentStyle={{
                background: "#0F172A",
                border: "none",
                borderRadius: "8px",
                fontSize: "12px",
                color: "white",
              }}
            />
            <Area type="monotone" dataKey="complaints" stroke="#FF6B2B" strokeWidth={2} fill="url(#fillComplaints)" />
            <Area type="monotone" dataKey="resolved" stroke="#22C55E" strokeWidth={2} fill="url(#fillResolved)" />
          </AreaChart>
        </ResponsiveContainer>

        <div className="flex items-center gap-6 mt-2">
          <div className="flex items-center gap-2">
            <div className="w-3 h-0.5 rounded bg-[#FF6B2B]" />
            <span className="text-[11px] text-[var(--text-muted)]">New complaints</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-0.5 rounded bg-[#22C55E]" />
            <span className="text-[11px] text-[var(--text-muted)]">Resolved</span>
          </div>
        </div>
      </div>

      {/* Category distribution */}
      <div className="col-span-2 bg-white rounded-2xl border border-[var(--navy-100)] p-6">
        <h3 className="text-sm font-bold text-[var(--text-primary)] mb-1" style={{ fontFamily: "'Source Serif 4', serif" }}>
          By Category
        </h3>
        <p className="text-xs text-[var(--text-muted)] mb-4">Distribution this month</p>

        <ResponsiveContainer width="100%" height={160}>
          <PieChart>
            <Pie
              data={CATEGORY_DATA}
              cx="50%"
              cy="50%"
              innerRadius={45}
              outerRadius={70}
              paddingAngle={3}
              dataKey="value"
              stroke="none"
            >
              {CATEGORY_DATA.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>

        <div className="space-y-2 mt-2">
          {CATEGORY_DATA.map((cat) => (
            <div key={cat.name} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-sm" style={{ background: cat.color }} />
                <span className="text-xs text-[var(--text-secondary)]">{cat.name}</span>
              </div>
              <span className="text-xs font-semibold text-[var(--text-primary)]">{cat.value}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
