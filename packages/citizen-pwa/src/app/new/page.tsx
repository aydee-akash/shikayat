"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import ChatBubble from "@/components/ChatBubble";
import { getStoredLang, t } from "@/lib/i18n";
import type { LangCode } from "@/lib/i18n";

interface Message {
  id: string;
  role: "user" | "agent";
  text: string;
  timestamp?: string;
  toolCall?: string;
  imageUrl?: string;
  location?: { lat: number; lng: number };
  showLocationButton?: boolean;
  showPhotoButton?: boolean;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface ToolCall {
  tool: string;
  args?: Record<string, unknown>;
  result?: Record<string, unknown>;
}

function ts() {
  return new Date().toLocaleTimeString("hi-IN", { hour: "2-digit", minute: "2-digit" });
}

function detectToolActions(toolCalls?: ToolCall[] | null): { location: boolean; photo: boolean } {
  if (!toolCalls) return { location: false, photo: false };
  return {
    location: toolCalls.some((tc) => tc.tool === "request_location"),
    photo: toolCalls.some((tc) => tc.tool === "request_photo"),
  };
}

export default function NewComplaintPage() {
  const router = useRouter();
  const [lang] = useState<LangCode>(getStoredLang());
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [registered, setRegistered] = useState<{
    trackingNumber: string;
    complaintId: string | null;
  } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const getHeaders = useCallback(() => {
    const token = localStorage.getItem("shikayat_token") || "";
    return {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }, []);

  // ── Add agent message with tool-driven action buttons ──
  const addAgentMessage = useCallback((text: string, toolCalls?: ToolCall[] | null) => {
    const actions = detectToolActions(toolCalls);
    // Display the first non-UI tool call as a badge (skip request_location/request_photo)
    const displayTool = toolCalls?.find((tc) => tc.tool !== "request_location" && tc.tool !== "request_photo")?.tool;
    setMessages((prev) => [
      ...prev,
      {
        id: `agent-${Date.now()}-${Math.random()}`,
        role: "agent",
        text,
        timestamp: ts(),
        toolCall: displayTool,
        showLocationButton: actions.location,
        showPhotoButton: actions.photo,
      },
    ]);
  }, []);

  // ── Greeting on mount (guard against React strict mode double-fire) ──
  const greetedRef = useRef(false);
  useEffect(() => {
    if (greetedRef.current) return;
    greetedRef.current = true;

    const greet = async () => {
      setSending(true);
      try {
        const resp = await fetch(`${API_URL}/api/v1/chat/message`, {
          method: "POST",
          headers: getHeaders(),
          body: JSON.stringify({ message: t(lang, "hello"), session_id: null, language: lang }),
        });
        const data = await resp.json();
        setSessionId(data.session_id);
        if (data.response) addAgentMessage(data.response, data.tool_calls);
      } catch {
        addAgentMessage(t(lang, "hello") + "!");
      }
      setSending(false);
    };
    greet();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Send text message ──
  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || sending) return;

    setMessages((prev) => [...prev, { id: `user-${Date.now()}`, role: "user", text, timestamp: ts() }]);
    setInput("");
    setSending(true);

    try {
      const resp = await fetch(`${API_URL}/api/v1/chat/message`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ message: text, session_id: sessionId, language: lang }),
      });
      const data = await resp.json();
      if (!sessionId) setSessionId(data.session_id);
      if (data.response) addAgentMessage(data.response, data.tool_calls);
      if (data.registered?.success) {
        setRegistered({ trackingNumber: data.registered.tracking_number, complaintId: data.registered.complaint_id || null });
      }
    } catch {
      addAgentMessage(t(lang, "connectionError"));
    }
    setSending(false);
    inputRef.current?.focus();
  }, [input, sending, sessionId, lang, getHeaders, addAgentMessage]);

  // ── Share GPS location (triggered from agent message button) ──
  const shareLocation = useCallback(() => {
    if (!sessionId || !navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        setMessages((prev) => [
          ...prev,
          { id: `loc-${Date.now()}`, role: "user", text: t(lang, "locationShared"), location: { lat, lng }, timestamp: ts() },
        ]);
        setSending(true);
        try {
          const resp = await fetch(`${API_URL}/api/v1/chat/message`, {
            method: "POST",
            headers: getHeaders(),
            body: JSON.stringify({ message: t(lang, "locationShared"), session_id: sessionId, language: lang, location: { lat, lng } }),
          });
          const data = await resp.json();
          if (data.response) addAgentMessage(data.response, data.tool_calls);
        } catch {
          addAgentMessage(t(lang, "connectionError"));
        }
        setSending(false);
      },
      () => {
        addAgentMessage("GPS permission denied. Please describe the location manually.");
      },
    );
  }, [sessionId, lang, getHeaders, addAgentMessage]);

  // ── Share photo (triggered from agent message button) ──
  const triggerPhotoUpload = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileSelect = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !sessionId) return;
      e.target.value = "";

      const localUrl = URL.createObjectURL(file);
      setMessages((prev) => [...prev, { id: `photo-${Date.now()}`, role: "user", text: "", imageUrl: localUrl, timestamp: ts() }]);

      try {
        const token = localStorage.getItem("shikayat_token") || "";
        const formData = new FormData();
        formData.append("file", file);
        const uploadUrl = registered?.complaintId
          ? `${API_URL}/api/v1/complaints/${registered.complaintId}/media`
          : `${API_URL}/api/v1/chat/${sessionId}/media`;
        const resp = await fetch(uploadUrl, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: formData });
        if (resp.ok) {
          // Notify the agent that a photo was uploaded so conversation continues
          setSending(true);
          try {
            const chatResp = await fetch(`${API_URL}/api/v1/chat/message`, {
              method: "POST",
              headers: getHeaders(),
              body: JSON.stringify({ message: t(lang, "photoReceived"), session_id: sessionId, language: lang }),
            });
            const chatData = await chatResp.json();
            if (chatData.response) addAgentMessage(chatData.response, chatData.tool_calls);
          } catch {
            addAgentMessage(t(lang, "photoReceived"));
          }
          setSending(false);
        } else {
          addAgentMessage(t(lang, "connectionError"));
        }
      } catch {
        addAgentMessage(t(lang, "connectionError"));
      }
    },
    [sessionId, registered, lang, addAgentMessage, getHeaders],
  );

  return (
    <div className="relative min-h-dvh flex flex-col bg-[var(--bg-primary)]">
      {/* Header */}
      <div className="sticky top-0 z-20 px-4 pt-4 pb-3 bg-[var(--bg-primary)]/90 backdrop-blur-xl border-b border-[var(--bg-tertiary)]/50">
        <div className="flex items-center justify-between">
          <button onClick={() => router.back()} className="w-9 h-9 rounded-xl bg-[var(--bg-secondary)] flex items-center justify-center active:scale-95 transition-transform">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </button>
          <div className="text-center">
            <p className="text-sm font-semibold text-[var(--text-primary)]">{t(lang, "newComplaint")}</p>
            {lang !== "en" && <p className="text-[10px] text-[var(--text-muted)]">New Complaint</p>}
          </div>
          <div className="w-9 h-9" />
        </div>
      </div>

      {/* Chat messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 pt-4 pb-2">
        {messages.map((msg, i) => {
          // Only show action buttons on the LAST agent message
          const isLastAgent = msg.role === "agent" && !messages.slice(i + 1).some((m) => m.role === "agent");
          const showMsg = isLastAgent ? msg : { ...msg, showLocationButton: false, showPhotoButton: false };
          return (
            <ChatBubble
              key={msg.id}
              message={showMsg}
              index={i}
              lang={lang}
              onShareLocation={shareLocation}
              onSharePhoto={triggerPhotoUpload}
            />
          );
        })}
        {sending && (
          <motion.div className="flex justify-start mb-3" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}>
            <div className="px-4 py-3 bg-[var(--bg-secondary)] rounded-2xl rounded-tl-md border border-[var(--bg-tertiary)]">
              <div className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <motion.div key={i} className="w-2 h-2 rounded-full bg-[var(--text-muted)]" animate={{ y: [0, -6, 0] }} transition={{ duration: 0.6, delay: i * 0.15, repeat: Infinity }} />
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* Hidden file input for photo uploads */}
      <input ref={fileInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileSelect} />

      {/* Input bar — text only */}
      <div className="sticky bottom-0 z-20 px-4 pb-4 pt-2 bg-[var(--bg-primary)]/90 backdrop-blur-xl border-t border-[var(--bg-tertiary)]/50">
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
            placeholder={t(lang, "describeProblem")}
            disabled={sending}
            className="flex-1 px-4 py-3 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--bg-tertiary)] text-[var(--text-primary)] text-sm placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#FF6B2B]/50 transition-colors disabled:opacity-50"
          />
          <button
            onClick={sendMessage}
            disabled={sending || !input.trim()}
            className="w-11 h-11 rounded-2xl bg-gradient-to-r from-[#FF6B2B] to-[#D97706] flex items-center justify-center active:scale-95 transition-transform disabled:opacity-40"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 2L11 13" />
              <path d="M22 2L15 22L11 13L2 9L22 2Z" />
            </svg>
          </button>
        </div>
      </div>

      {/* Registration success overlay */}
      <AnimatePresence>
        {registered && (
          <motion.div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm px-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="w-full bg-[var(--bg-secondary)] rounded-3xl p-6 border border-[var(--bg-tertiary)] text-center" initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} transition={{ type: "spring", stiffness: 300, damping: 25 }}>
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#34D399] to-[#059669] flex items-center justify-center mx-auto mb-4">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <h3 className="text-xl font-bold mb-1" style={{ fontFamily: "'Playfair Display', serif" }}>{t(lang, "registered")}</h3>
              <p className="text-[var(--text-secondary)] text-sm mb-4">{t(lang, "registeredSub")}</p>
              <div className="bg-[var(--bg-primary)] rounded-2xl px-4 py-3 mb-4">
                <p className="text-[var(--text-muted)] text-xs mb-1">{t(lang, "trackingNumber")}</p>
                <p className="text-2xl font-bold text-[var(--amber-400)] tracking-wider">{registered.trackingNumber}</p>
              </div>
              <button
                onClick={() => router.replace(registered.complaintId ? `/complaints/${registered.complaintId}` : "/complaints")}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#FF6B2B] to-[#D97706] text-white font-semibold active:scale-[0.98] transition-transform"
              >
                {t(lang, "viewStatus")} — View Status
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
