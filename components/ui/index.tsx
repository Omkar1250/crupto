"use client";
import { Check, Copy } from "lucide-react";
import { useClipboard } from "@/hooks";
import { getStatusColor } from "@/lib/orderUtils";
import type { OrderStatus, CryptoSymbol } from "@/types";

// ─── StatusBadge ─────────────────────────────────────────────────────────────

export function StatusBadge({ status }: { status: OrderStatus }) {
  const dot = {
    pending:    "bg-yellow-400",
    processing: "bg-blue-400",
    completed:  "bg-brand",
    rejected:   "bg-red-400",
  }[status];

  return (
    <span className={`badge ${getStatusColor(status)}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot} animate-pulse-slow`} />
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

// ─── CopyButton ──────────────────────────────────────────────────────────────

export function CopyButton({ text, label }: { text: string; label?: string }) {
  const { copied, copy } = useClipboard();
  return (
    <button
      onClick={() => copy(text)}
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#16161f] border border-[#1c1c28] text-zinc-400 hover:text-brand hover:border-brand/30 transition-all duration-200 active:scale-95"
      aria-label="Copy to clipboard"
    >
      {copied ? (
        <><Check size={12} className="text-brand" />{label ? "Copied!" : <span className="text-brand">Copied!</span>}</>
      ) : (
        <><Copy size={12} />{label}</>
      )}
    </button>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`shimmer rounded-lg ${className}`} aria-hidden />;
}

export function SkeletonCard() {
  return (
    <div className="card p-5 space-y-3">
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-3 w-1/2" />
    </div>
  );
}

export function SkeletonRow() {
  return (
    <div className="flex items-center gap-4 px-4 py-3 border-b border-[#1c1c28]">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-4 w-16" />
      <Skeleton className="h-4 w-20" />
      <Skeleton className="h-4 w-16" />
      <Skeleton className="h-6 w-20 ml-auto" />
    </div>
  );
}

// ─── CryptoIcon ───────────────────────────────────────────────────────────────

const CRYPTO_COLORS: Record<CryptoSymbol, string> = {
  BTC:  "text-orange-400 bg-orange-400/10 border-orange-400/20",
  ETH:  "text-purple-400 bg-purple-400/10 border-purple-400/20",
  USDT: "text-brand bg-brand/10 border-brand/20",
};

const CRYPTO_SYMBOLS: Record<CryptoSymbol, string> = {
  BTC: "₿", ETH: "Ξ", USDT: "₮",
};

export function CryptoIcon({ crypto, size = "md" }: { crypto: CryptoSymbol; size?: "sm" | "md" | "lg" }) {
  const sizeClass = { sm: "w-7 h-7 text-sm", md: "w-10 h-10 text-base", lg: "w-14 h-14 text-xl" }[size];
  return (
    <div className={`${sizeClass} rounded-xl border flex items-center justify-center font-mono font-bold ${CRYPTO_COLORS[crypto]}`}>
      {CRYPTO_SYMBOLS[crypto]}
    </div>
  );
}

// ─── EmptyState ───────────────────────────────────────────────────────────────

export function EmptyState({ icon, title, message }: { icon: React.ReactNode; title: string; message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-16 h-16 rounded-2xl bg-[#16161f] border border-[#1c1c28] flex items-center justify-center text-zinc-600 mb-4">
        {icon}
      </div>
      <h3 className="font-display font-semibold text-white text-lg mb-1">{title}</h3>
      {message && <p className="text-zinc-500 text-sm max-w-xs">{message}</p>}
    </div>
  );
}

// ─── Spinner ─────────────────────────────────────────────────────────────────

export function Spinner({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className="animate-spin text-brand">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity="0.2" />
      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

// ─── StepIndicator ───────────────────────────────────────────────────────────

export function StepIndicator({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div className="flex items-center gap-0">
      {steps.map((label, i) => {
        const num = i + 1;
        const done = num < current;
        const active = num === current;
        return (
          <div key={label} className="flex items-center">
            <div className="flex flex-col items-center gap-1">
              <div className={`step-indicator transition-all duration-300 ${
                done   ? "bg-brand text-[#0b0b0f]" :
                active ? "bg-brand/20 text-brand border-2 border-brand" :
                         "bg-[#111118] text-zinc-600 border-2 border-[#1c1c28]"
              }`}>
                {done ? "✓" : num}
              </div>
              <span className={`hidden sm:block text-[10px] font-medium transition-colors ${
                active ? "text-brand" : done ? "text-zinc-400" : "text-zinc-600"
              }`}>{label}</span>
            </div>
            {i < steps.length - 1 && (
              <div className={`h-0.5 w-12 sm:w-20 mx-1 transition-colors duration-300 ${
                done ? "bg-brand" : "bg-[#0b0b0f]-border"
              }`} />
            )}
          </div>
        );
      })}
    </div>
  );
}
