import { useState, useEffect, useCallback, useRef } from "react";
import type { CryptoSymbol, NetworkType, Order, ExchangeRate } from "@/types";

// ─── useRates ─────────────────────────────────────────────────────────────────

export function useRates() {
  const [rates, setRates] = useState<ExchangeRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchRates = async () => {
      try {
        const res = await fetch("/api/rates");
        const data = await res.json();
        if (data.success) setRates(data.data.rates);
        else setError(data.error);
      } catch {
        setError("Failed to fetch rates");
      } finally {
        setLoading(false);
      }
    };
    fetchRates();
    const interval = setInterval(fetchRates, 30_000); // refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const getRate = useCallback(
    (crypto: CryptoSymbol, type: "buy" | "sell") => {
      const r = rates.find((r) => r.crypto === crypto);
      return type === "buy" ? r?.buyRate ?? 0 : r?.sellRate ?? 0;
    },
    [rates]
  );

  return { rates, loading, error, getRate };
}

// ─── useWalletAddress ─────────────────────────────────────────────────────────

export function useWalletAddress(crypto: CryptoSymbol | null, network: NetworkType | null) {
  const [address, setAddress] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!crypto || !network) return;
    setLoading(true);
    setError(null);
    fetch(`/api/wallets?crypto=${crypto}&network=${network}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.success) setAddress(data.data.address);
        else setError(data.error);
      })
      .catch(() => setError("Failed to fetch wallet"))
      .finally(() => setLoading(false));
  }, [crypto, network]);

  return { address, loading, error };
}

// ─── useOrder ─────────────────────────────────────────────────────────────────

export function useOrder(orderId: string | null) {
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetch_ = useCallback(async () => {
    if (!orderId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${orderId}`);
      const data = await res.json();
      if (data.success) setOrder(data.data);
      else setError(data.error);
    } catch {
      setError("Failed to fetch order");
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => { fetch_(); }, [fetch_]);

  return { order, loading, error, refetch: fetch_ };
}

// ─── useDebounce ──────────────────────────────────────────────────────────────

export function useDebounce<T>(value: T, delay = 400): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

// ─── useClipboard ─────────────────────────────────────────────────────────────

export function useClipboard(timeout = 2000) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const copy = useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), timeout);
    } catch {
      // fallback
      const el = document.createElement("textarea");
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopied(true);
      timerRef.current = setTimeout(() => setCopied(false), timeout);
    }
  }, [timeout]);

  return { copied, copy };
}

// ─── useLocalStorage ─────────────────────────────────────────────────────────

export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    if (typeof window === "undefined") return initial;
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initial;
    } catch {
      return initial;
    }
  });

  const setStored = useCallback((v: T | ((prev: T) => T)) => {
    setValue((prev) => {
      const next = typeof v === "function" ? (v as (p: T) => T)(prev) : v;
      localStorage.setItem(key, JSON.stringify(next));
      return next;
    });
  }, [key]);

  return [value, setStored] as const;
}

// ─── useAdminOrders ───────────────────────────────────────────────────────────

export function useAdminOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/orders");
      const data = await res.json();
      if (data.success) setOrders(data.data);
      else setError(data.error);
    } catch {
      setError("Failed to fetch orders");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);

  return { orders, loading, error, refetch: fetchOrders };
}
