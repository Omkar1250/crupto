import type { CryptoSymbol, NetworkType, OrderType } from "@/types";

// ─── Order ID ─────────────────────────────────────────────────────────────────

export function generateOrderId(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let result = "ORD-";
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// ─── Amount Calculations ──────────────────────────────────────────────────────

export function calculateInr(cryptoAmount: number, rate: number): number {
  return Math.round(cryptoAmount * rate * 100) / 100;
}

export function calculateCrypto(inrAmount: number, rate: number): number {
  return Math.round((inrAmount / rate) * 1e8) / 1e8;
}

// ─── Validation ───────────────────────────────────────────────────────────────

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validateMobile(mobile: string): boolean {
  return /^[6-9]\d{9}$/.test(mobile);
}

export function validateOrderId(orderId: string): boolean {
  return /^ORD-[A-Z0-9]{8}$/.test(orderId);
}

export function sanitizeString(input: string): string {
  return input
    .trim()
    .replace(/[<>'"]/g, "")
    .slice(0, 500);
}

export function validateCrypto(crypto: string): crypto is CryptoSymbol {
  return ["BTC", "USDT", "ETH"].includes(crypto);
}

export function validateNetwork(network: string): network is NetworkType {
  return ["BTC", "TRC20", "ERC20", "BEP20"].includes(network);
}

// ─── Crypto-Network compatibility ─────────────────────────────────────────────

export const CRYPTO_NETWORKS: Record<CryptoSymbol, NetworkType[]> = {
  BTC: ["BTC"],
  USDT: ["TRC20", "ERC20", "BEP20"],
  ETH: ["ERC20"],
};

// ─── Format helpers ───────────────────────────────────────────────────────────

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(amount);
}

export function formatCrypto(amount: number, crypto: CryptoSymbol): string {
  const decimals = crypto === "BTC" ? 8 : 6;
  return `${amount.toFixed(decimals)} ${crypto}`;
}

export function formatDate(isoString: string): string {
  return new Date(isoString).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function getTimeSince(isoString: string): string {
  const diff = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diff / 60000);
  const hrs = Math.floor(mins / 60);
  const days = Math.floor(hrs / 24);
  if (days > 0) return `${days}d ago`;
  if (hrs > 0) return `${hrs}h ago`;
  if (mins > 0) return `${mins}m ago`;
  return "Just now";
}

// ─── Status colors ────────────────────────────────────────────────────────────

export function getStatusColor(status: string): string {
  switch (status) {
    case "pending":
      return "text-yellow-400 bg-yellow-400/10 border-yellow-400/20";
    case "processing":
      return "text-blue-400 bg-blue-400/10 border-blue-400/20";
    case "completed":
      return "text-emerald-400 bg-emerald-400/10 border-emerald-400/20";
    case "rejected":
      return "text-red-400 bg-red-400/10 border-red-400/20";
    default:
      return "text-zinc-400 bg-zinc-400/10 border-zinc-400/20";
  }
}

export function getCryptoColor(crypto: CryptoSymbol): string {
  switch (crypto) {
    case "BTC":
      return "text-orange-400";
    case "ETH":
      return "text-purple-400";
    case "USDT":
      return "text-emerald-400";
  }
}

export function getCryptoIcon(crypto: CryptoSymbol): string {
  switch (crypto) {
    case "BTC":
      return "₿";
    case "ETH":
      return "Ξ";
    case "USDT":
      return "₮";
  }
}
