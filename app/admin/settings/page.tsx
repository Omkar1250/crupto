"use client";
import { useState, useEffect } from "react";
import { Save, RefreshCw, ToggleLeft, ToggleRight } from "lucide-react";
import { Spinner } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import type { CryptoSymbol, PaymentDisplay } from "@/types";

const CRYPTOS: CryptoSymbol[] = ["BTC", "USDT", "ETH"];
const CRYPTO_STYLES: Record<CryptoSymbol, { border: string; icon: string }> = {
  BTC:  { border: "border-orange-400/30 bg-orange-400/5", icon: "₿" },
  ETH:  { border: "border-purple-400/30 bg-purple-400/5", icon: "Ξ" },
  USDT: { border: "border-[#10c674]/30 bg-[#10c674]/5",   icon: "₮" },
};
const CRYPTO_LABEL: Record<CryptoSymbol, string> = {
  BTC: "text-orange-400", ETH: "text-purple-400", USDT: "text-[#10c674]",
};

const SELLER_PAYMENT_OPTIONS: { value: PaymentDisplay; label: string; desc: string }[] = [
  { value: "both",      label: "Bank & UPI",  desc: "Seller can choose to receive via bank or UPI" },
  { value: "bank_only", label: "Bank Only",   desc: "Seller must provide bank account details" },
  { value: "upi_only",  label: "UPI Only",    desc: "Seller must provide UPI ID" },
];

function Toggle({ on, onToggle, label }: { on: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={e => { e.preventDefault(); e.stopPropagation(); onToggle(); }}
      className="flex items-center gap-1.5 group"
    >
      <span className={on ? "text-[#10c674]" : "text-zinc-600"}>
        {on ? <ToggleRight size={32} /> : <ToggleLeft size={32} />}
      </span>
      <span className={`text-xs font-semibold min-w-[28px] ${on ? "text-[#10c674]" : "text-zinc-500"}`}>
        {label}
      </span>
    </button>
  );
}

type RateEntry = { buy: string; sell: string; buyActive: boolean; sellActive: boolean };

export default function AdminSettingsPage() {
  const { success, error: toastError } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving,  setSaving]  = useState(false);

  const [rates, setRates] = useState<Record<CryptoSymbol, RateEntry>>({
    BTC:  { buy: "", sell: "", buyActive: true, sellActive: true },
    USDT: { buy: "", sell: "", buyActive: true, sellActive: true },
    ETH:  { buy: "", sell: "", buyActive: true, sellActive: true },
  });
  const [sellerPayment, setSellerPayment] = useState<PaymentDisplay>("both");
  const [minAmount, setMinAmount] = useState("0.001");
  const [maxAmount, setMaxAmount] = useState("10");

  const load = async () => {
    setLoading(true);
    try {
      const res  = await fetch("/api/settings");
      const data = await res.json();
      if (!data.success) return;
      const s = data.data;
      setMinAmount(String(s.minAmount ?? "0.001"));
      setMaxAmount(String(s.maxAmount ?? "10"));
      setSellerPayment(s.paymentDisplay ?? "both");

      const next = { ...rates };
      for (const r of (s.rates ?? [])) {
        const c = r.crypto as CryptoSymbol;
        if (next[c]) {
          next[c] = {
            buy:        String(r.buyRate  ?? ""),
            sell:       String(r.sellRate ?? ""),
            buyActive:  r.buyActive  !== false,
            sellActive: r.sellActive !== false,
          };
        }
      }
      setRates({ ...next });
    } catch { toastError("Failed to load settings"); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const toggleBuy  = (c: CryptoSymbol) => setRates(p => ({ ...p, [c]: { ...p[c], buyActive:  !p[c].buyActive  } }));
  const toggleSell = (c: CryptoSymbol) => setRates(p => ({ ...p, [c]: { ...p[c], sellActive: !p[c].sellActive } }));
  const setVal     = (c: CryptoSymbol, field: "buy" | "sell", v: string) =>
    setRates(p => ({ ...p, [c]: { ...p[c], [field]: v } }));

  const save = async () => {
    setSaving(true);
    const updates: { key: string; value: string }[] = [];
    for (const c of CRYPTOS) {
      updates.push({ key: `${c}_buy`,         value: rates[c].buy });
      updates.push({ key: `${c}_sell`,        value: rates[c].sell });
      updates.push({ key: `${c}_buy_active`,  value: String(rates[c].buyActive) });
      updates.push({ key: `${c}_sell_active`, value: String(rates[c].sellActive) });
    }
    updates.push({ key: "payment_display", value: sellerPayment });
    updates.push({ key: "min_amount",      value: minAmount });
    updates.push({ key: "max_amount",      value: maxAmount });

    try {
      const res  = await fetch("/api/settings", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates }),
      });
      const data = await res.json();
      if (data.success) success("Settings saved");
      else toastError(data.error || "Save failed");
    } catch { toastError("Network error"); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-2xl">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Settings</h1>
          <p className="text-zinc-500 text-sm">Exchange rates and trading controls</p>
        </div>
        <button onClick={load} className="btn-ghost" disabled={loading}>
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {/* ── Exchange Rates & Per-Crypto On/Off ─────────────────────────────── */}
      <div className="card p-5 space-y-4">
        <div>
          <h2 className="font-display font-semibold text-white mb-0.5">Exchange Rates</h2>
          <p className="text-xs text-zinc-500">
            Toggle <span className="text-[#10c674] font-medium">Buy</span> or{" "}
            <span className="text-red-400 font-medium">Sell</span> per coin.
            Disabled = that coin cannot be traded.
          </p>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => <div key={i} className="h-28 bg-[#16161f] rounded-xl shimmer" />)}
          </div>
        ) : (
          <div className="space-y-3">
            {CRYPTOS.map(c => (
              <div key={c} className={`rounded-xl border p-4 ${CRYPTO_STYLES[c].border}`}>
                {/* Row: crypto name + toggles */}
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className={`font-mono font-bold text-xl leading-none ${CRYPTO_LABEL[c]}`}>
                      {CRYPTO_STYLES[c].icon}
                    </span>
                    <span className="font-display font-bold text-white">{c}</span>
                    {/* Status pills */}
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ml-1 ${
                      rates[c].buyActive ? "bg-[#10c674]/15 text-[#10c674]" : "bg-zinc-800 text-zinc-500 line-through"
                    }`}>Buy</span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                      rates[c].sellActive ? "bg-[#10c674]/15 text-[#10c674]" : "bg-zinc-800 text-zinc-500 line-through"
                    }`}>Sell</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <Toggle on={rates[c].buyActive}  onToggle={() => toggleBuy(c)}  label="Buy"  />
                    <Toggle on={rates[c].sellActive} onToggle={() => toggleSell(c)} label="Sell" />
                  </div>
                </div>

                {/* Rate inputs */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label text-[10px]">Buy Rate (₹)</label>
                    <input
                      className={`input font-mono text-sm transition-opacity ${!rates[c].buyActive ? "opacity-35 pointer-events-none" : ""}`}
                      type="number" placeholder="0" value={rates[c].buy}
                      onChange={e => setVal(c, "buy", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label text-[10px]">Sell Rate (₹)</label>
                    <input
                      className={`input font-mono text-sm transition-opacity ${!rates[c].sellActive ? "opacity-35 pointer-events-none" : ""}`}
                      type="number" placeholder="0" value={rates[c].sell}
                      onChange={e => setVal(c, "sell", e.target.value)}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Seller Payment Option ─────────────────────────────────────────── */}
      <div className="card p-5 space-y-3">
        <div>
          <h2 className="font-display font-semibold text-white mb-0.5">Seller Payout Method</h2>
          <p className="text-xs text-zinc-500">
            Choose how sellers receive their INR payment.
            Buyers always see both Bank and UPI options.
          </p>
        </div>
        <div className="space-y-2">
          {SELLER_PAYMENT_OPTIONS.map(opt => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setSellerPayment(opt.value)}
              className={`w-full flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all ${
                sellerPayment === opt.value
                  ? "bg-[#10c674]/8 border-[#10c674]/40"
                  : "bg-[#13131c] border-[#1c1c28] hover:border-[#10c674]/20"
              }`}
            >
              <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                sellerPayment === opt.value ? "border-[#10c674]" : "border-zinc-600"
              }`}>
                {sellerPayment === opt.value && <div className="w-2 h-2 rounded-full bg-[#10c674]" />}
              </div>
              <div>
                <p className={`text-sm font-semibold ${sellerPayment === opt.value ? "text-[#10c674]" : "text-white"}`}>
                  {opt.label}
                </p>
                <p className="text-xs text-zinc-500">{opt.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* ── Order Limits ─────────────────────────────────────────────────── */}
      <div className="card p-5 space-y-4">
        <h2 className="font-display font-semibold text-white">Order Limits</h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Min Amount (crypto units)</label>
            <input className="input font-mono" type="number" step="any"
              value={minAmount} onChange={e => setMinAmount(e.target.value)} />
          </div>
          <div>
            <label className="label">Max Amount (crypto units)</label>
            <input className="input font-mono" type="number" step="any"
              value={maxAmount} onChange={e => setMaxAmount(e.target.value)} />
          </div>
        </div>
      </div>

      <button className="btn-primary w-full py-3" onClick={save} disabled={saving || loading}>
        {saving ? <><Spinner size={16} /> Saving...</> : <><Save size={16} /> Save Settings</>}
      </button>
    </div>
  );
}
