"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useState } from "react";

type TestOfficer = {
  email: string;
  name: string;
  designation: string;
  role: string;
  accent: string;
};

const TEST_OFFICERS: TestOfficer[] = [
  { email: "road.inspector@shikayat.dev", name: "Rajesh Kumar",  designation: "Road Inspector",         role: "Roads & Potholes",  accent: "#F59E0B" },
  { email: "water.engineer@shikayat.dev", name: "Priya Sharma",  designation: "Water Supply Engineer",  role: "Water Supply",      accent: "#3B82F6" },
  { email: "sanitation@shikayat.dev",     name: "Amit Patel",    designation: "Sanitation Head",        role: "Drainage · Garbage",accent: "#10B981" },
  { email: "electrical@shikayat.dev",     name: "Sunita Devi",   designation: "Electrical Engineer",    role: "Electricity · Lights",accent: "#FACC15" },
  { email: "ward.officer@shikayat.dev",   name: "Vikram Singh",  designation: "Ward Officer",           role: "Parks · Encroachment",accent: "#8B5CF6" },
  { email: "building@shikayat.dev",       name: "Neha Gupta",    designation: "Building Inspector",     role: "Building",          accent: "#64748B" },
  { email: "traffic@shikayat.dev",        name: "Arjun Reddy",   designation: "Traffic Officer",        role: "Traffic & Parking", accent: "#EF4444" },
];

const TEST_PASSWORD = "shikayat123";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [quickLoadingEmail, setQuickLoadingEmail] = useState<string | null>(null);
  const [error, setError] = useState("");

  const performLogin = async (loginEmail: string, loginPassword: string) => {
    setError("");
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/v1/auth/officer/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });

      if (!res.ok) {
        setError("Invalid credentials");
        return false;
      }

      const data = await res.json();
      localStorage.setItem("officer_token", data.access_token);
      localStorage.setItem("officer_refresh", data.refresh_token);
      localStorage.setItem("officer_id", data.user_id);
      if (data.name) localStorage.setItem("officer_name", data.name);
      if (data.designation) localStorage.setItem("officer_designation", data.designation);

      if (!data.name) {
        try {
          const meRes = await fetch(
            `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/v1/auth/me`,
            { headers: { Authorization: `Bearer ${data.access_token}` } }
          );
          if (meRes.ok) {
            const me = await meRes.json();
            if (me.name) localStorage.setItem("officer_name", me.name);
            if (me.designation) localStorage.setItem("officer_designation", me.designation);
          }
        } catch {
          // Non-critical — sidebar will show fallback
        }
      }

      router.replace("/dashboard");
      return true;
    } catch {
      setError("Server connection failed");
      return false;
    }
  };

  const handleLogin = async () => {
    if (!email || !password) return setError("Please enter email and password");
    setLoading(true);
    const ok = await performLogin(email, password);
    if (!ok) setLoading(false);
  };

  const handleQuickLogin = async (officer: TestOfficer) => {
    if (loading || quickLoadingEmail) return;
    setQuickLoadingEmail(officer.email);
    setEmail(officer.email);
    setPassword(TEST_PASSWORD);
    const ok = await performLogin(officer.email, TEST_PASSWORD);
    if (!ok) setQuickLoadingEmail(null);
  };

  return (
    <div className="relative min-h-screen flex">
      {/* Left panel — branding */}
      <div className="hidden lg:flex lg:w-[42%] bg-[var(--navy-900)] relative overflow-hidden flex-col justify-between p-12">
        <div className="absolute inset-0 opacity-10">
          <svg width="100%" height="100%">
            <defs>
              <pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse">
                <path d="M 60 0 L 0 0 0 60" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="0.5"/>
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid)"/>
          </svg>
        </div>

        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#FF6B2B] to-[#FBBF24] flex items-center justify-center">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
            </div>
            <span className="text-white/60 text-sm font-semibold tracking-[0.2em] uppercase">
              Shikayat
            </span>
          </div>
        </div>

        <div className="relative z-10">
          <h1 className="text-4xl text-white font-bold leading-tight mb-4" style={{ fontFamily: "'Source Serif 4', serif" }}>
            Officer Portal
          </h1>
          <p className="text-white/50 text-base leading-relaxed max-w-md">
            Manage civic complaints, track resolutions, and serve citizens effectively. Your actions here directly improve lives.
          </p>

          <div className="flex items-center gap-6 mt-10">
            {[
              { n: "14K+", label: "Complaints resolved" },
              { n: "4.2h", label: "Avg response time" },
              { n: "96%", label: "Citizen satisfaction" },
            ].map((stat) => (
              <div key={stat.label}>
                <p className="text-2xl font-bold text-white">{stat.n}</p>
                <p className="text-xs text-white/40 mt-1">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-white/30 text-xs">
          © 2026 Shikayat Civic Platform • Government of India
        </p>
      </div>

      {/* Right panel — login form + quick officer chooser */}
      <div className="flex-1 flex items-center justify-center px-8 py-10 overflow-y-auto">
        <motion.div
          className="w-full max-w-2xl"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#FF6B2B] to-[#FBBF24] flex items-center justify-center">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
            </div>
            <span className="text-[var(--navy-400)] text-sm font-semibold tracking-[0.15em] uppercase">Shikayat</span>
          </div>

          <h2 className="text-2xl font-bold text-[var(--text-primary)] mb-1" style={{ fontFamily: "'Source Serif 4', serif" }}>
            Sign in to your account
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mb-6">
            Enter your official credentials to access the complaint management system
          </p>

          {/* Compact email/password form */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[var(--navy-500)] uppercase tracking-wider block mb-2">
                Official Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(""); }}
                placeholder="officer@shikayat.dev"
                className="w-full px-4 py-3 rounded-xl bg-white border border-[var(--navy-200)] text-sm placeholder:text-[var(--navy-400)] focus:outline-none focus:border-[var(--navy-900)] focus:ring-1 focus:ring-[var(--navy-900)] transition-all"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[var(--navy-500)] uppercase tracking-wider block mb-2">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError(""); }}
                placeholder="••••••••••"
                onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                className="w-full px-4 py-3 rounded-xl bg-white border border-[var(--navy-200)] text-sm placeholder:text-[var(--navy-400)] focus:outline-none focus:border-[var(--navy-900)] focus:ring-1 focus:ring-[var(--navy-900)] transition-all"
              />
            </div>
          </div>

          {error && (
            <motion.p
              className="mt-3 text-sm text-red-500 bg-red-50 px-4 py-2 rounded-lg"
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
            >
              {error}
            </motion.p>
          )}

          <button
            onClick={handleLogin}
            disabled={loading || quickLoadingEmail !== null}
            className="w-full mt-4 py-3.5 rounded-xl bg-[var(--navy-900)] text-white font-semibold text-sm hover:bg-[var(--navy-800)] disabled:opacity-50 transition-colors"
          >
            {loading ? (
              <span className="inline-block w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              "Sign In"
            )}
          </button>

          {/* Divider */}
          <div className="flex items-center gap-3 mt-8 mb-5">
            <div className="flex-1 h-px bg-[var(--navy-200)]" />
            <span className="text-xs font-semibold text-[var(--navy-400)] uppercase tracking-[0.15em]">
              Or sign in as a test officer
            </span>
            <div className="flex-1 h-px bg-[var(--navy-200)]" />
          </div>

          <p className="text-xs text-[var(--navy-400)] mb-4 leading-relaxed">
            Each card represents a real officer in the seeded database, scoped to a specific category.
            Pick the one whose role matches the complaint you want to manage.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {TEST_OFFICERS.map((officer) => {
              const isLoadingThis = quickLoadingEmail === officer.email;
              const isAnyLoading = loading || quickLoadingEmail !== null;
              return (
                <button
                  key={officer.email}
                  onClick={() => handleQuickLogin(officer)}
                  disabled={isAnyLoading}
                  className="group text-left p-3 rounded-xl bg-white border border-[var(--navy-200)] hover:border-[var(--navy-900)] hover:shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition-all relative overflow-hidden"
                >
                  <div
                    className="absolute left-0 top-0 bottom-0 w-1 transition-all group-hover:w-1.5"
                    style={{ backgroundColor: officer.accent }}
                  />
                  <div className="pl-2">
                    <div className="flex items-baseline justify-between gap-2 mb-0.5">
                      <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {officer.name}
                      </p>
                      {isLoadingThis && (
                        <span className="inline-block w-3 h-3 border-2 border-[var(--navy-300)] border-t-[var(--navy-900)] rounded-full animate-spin shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-[var(--navy-500)] truncate">
                      {officer.designation}
                    </p>
                    <p className="text-[11px] font-mono text-[var(--navy-400)] truncate mt-1">
                      {officer.email}
                    </p>
                    <p
                      className="text-[10px] uppercase tracking-wider mt-1.5 font-semibold"
                      style={{ color: officer.accent }}
                    >
                      {officer.role}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <p className="text-center text-[11px] text-[var(--navy-400)] mt-5">
            All test accounts use password{" "}
            <span className="font-mono text-[var(--navy-600)]">shikayat123</span>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
