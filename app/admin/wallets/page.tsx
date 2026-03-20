"use client";
import { useState, useEffect } from "react";
import { Plus, RefreshCw, Copy, Trash2, ToggleLeft, ToggleRight } from "lucide-react";
import { Spinner, CryptoIcon } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useClipboard } from "@/hooks";
import type { Wallet as WalletType, CryptoSymbol, NetworkType } from "@/types";
import { CRYPTO_NETWORKS } from "@/lib/orderUtils";

const CRYPTOS: CryptoSymbol[] = ["BTC", "USDT", "ETH"];

const NETWORK_STYLES: Record<NetworkType, string> = {
  TRC20: "text-yellow-400 bg-yellow-400/10 border-yellow-400/20",
  ERC20: "text-blue-400 bg-blue-400/10 border-blue-400/20",
  BEP20: "text-orange-400 bg-orange-400/10 border-orange-400/20",
  BTC:   "text-zinc-400 bg-zinc-400/10 border-zinc-400/20",
};

const CRYPTO_COLORS: Record<CryptoSymbol, string> = {
  BTC:  "text-orange-400", ETH: "text-purple-400", USDT: "text-[#10c674]",
};

export default function AdminWalletsPage() {
  const { success, error: toastError } = useToast();
  const { copy } = useClipboard();
  const [wallets, setWallets] = useState<WalletType[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [crypto,  setCrypto]  = useState<CryptoSymbol>("USDT");
  const [network, setNetwork] = useState<NetworkType>("TRC20");
  const [address, setAddress] = useState("");
  const [label,   setLabel]   = useState("");

  const networks = CRYPTO_NETWORKS[crypto];

  const fetchWallets = async () => {
    setLoading(true);
    try {
      const res  = await fetch("/api/wallets?all=true");
      const data = await res.json();
      if (data.success) setWallets(data.data);
    } catch { toastError("Failed to fetch wallets"); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchWallets(); }, []);
  useEffect(() => {
    if (!CRYPTO_NETWORKS[crypto].includes(network)) setNetwork(CRYPTO_NETWORKS[crypto][0]);
  }, [crypto]);

  const handleAdd = async () => {
    if (!address.trim()) { toastError("Address is required"); return; }
    setSaving(true);
    try {
      const res  = await fetch("/api/wallets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ crypto, network, address: address.trim(), label: label.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        success("Wallet added");
        setAddress(""); setLabel(""); setShowForm(false);
        fetchWallets();
      } else toastError(data.error || "Failed to add wallet");
    } catch { toastError("Network error"); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this wallet?")) return;
    setDeletingId(id);
    try {
      const res  = await fetch(`/api/wallets/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) { success("Wallet deleted"); fetchWallets(); }
      else toastError(data.error || "Failed to delete");
    } catch { toastError("Network error"); }
    finally { setDeletingId(null); }
  };

  const handleToggle = async (id: string, current: boolean) => {
    try {
      const res  = await fetch(`/api/wallets/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !current }),
      });
      const data = await res.json();
      if (data.success) { success(`Wallet ${!current ? "enabled" : "disabled"}`); fetchWallets(); }
      else toastError(data.error || "Failed");
    } catch { toastError("Network error"); }
  };

  const grouped = CRYPTOS.map(c => ({ crypto: c, wallets: wallets.filter(w => w.crypto === c) }));

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Wallets</h1>
          <p className="text-zinc-500 text-sm">Manage deposit wallet addresses</p>
        </div>
        <div className="flex gap-2">
          <button onClick={fetchWallets} className="btn-ghost" disabled={loading}>
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          </button>
          <button onClick={() => setShowForm(v => !v)} className="btn-primary">
            <Plus size={16} /> Add Wallet
          </button>
        </div>
      </div>

      {/* Add Form */}
      {showForm && (
        <div className="card p-5 border-[#10c674]/20 space-y-4 animate-slide-up">
          <h3 className="font-display font-semibold text-white">Add New Wallet</h3>
          <div>
            <p className="label">Cryptocurrency</p>
            <div className="flex gap-3">
              {CRYPTOS.map(c => (
                <button key={c} onClick={() => setCrypto(c)}
                  className={`flex-1 py-2.5 rounded-lg text-sm font-bold border transition-all ${
                    crypto === c ? "bg-[#10c674]/10 border-[#10c674]/30 text-[#10c674]" : "border-[#1c1c28] text-zinc-400 hover:border-zinc-600"
                  }`}>{c}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="label">Network</p>
            <div className="flex gap-2 flex-wrap">
              {networks.map(n => (
                <button key={n} onClick={() => setNetwork(n)}
                  className={`px-4 py-2 rounded-lg text-sm font-semibold border transition-all ${
                    network === n ? "bg-[#10c674]/10 border-[#10c674]/40 text-[#10c674]" : "border-[#1c1c28] text-zinc-400 hover:border-[#10c674]/20"
                  }`}>{n}</button>
              ))}
            </div>
          </div>
          <div>
            <label className="label">Wallet Address *</label>
            <input className="input font-mono text-xs" placeholder="Paste wallet address..." value={address} onChange={e => setAddress(e.target.value)} />
          </div>
          <div>
            <label className="label">Label (optional)</label>
            <input className="input" placeholder="e.g. Primary Wallet" value={label} onChange={e => setLabel(e.target.value)} />
          </div>
          <div className="flex gap-3">
            <button className="btn-secondary flex-1" onClick={() => setShowForm(false)}>Cancel</button>
            <button className="btn-primary flex-1" onClick={handleAdd} disabled={saving}>
              {saving ? <><Spinner size={16} /> Adding...</> : <><Plus size={16} /> Add Wallet</>}
            </button>
          </div>
        </div>
      )}

      {/* Wallet List */}
      {loading ? (
        <div className="space-y-4">{[1,2,3].map(i => <div key={i} className="card p-5 h-32 shimmer" />)}</div>
      ) : (
        <div className="space-y-5">
          {grouped.map(({ crypto: c, wallets: ws }) => (
            <div key={c} className="card overflow-hidden">
              <div className="flex items-center gap-3 p-4 border-b border-[#1c1c28] bg-[#16161f]/30">
                <CryptoIcon crypto={c} size="sm" />
                <span className={`font-display font-bold ${CRYPTO_COLORS[c]}`}>{c}</span>
                <span className="text-xs text-zinc-500">{ws.length} wallet{ws.length !== 1 ? "s" : ""}</span>
              </div>
              {ws.length === 0 ? (
                <div className="p-6 text-center text-zinc-600 text-sm">No wallets configured for {c}</div>
              ) : (
                <div className="divide-y divide-[#1c1c28]">
                  {ws.map(w => (
                    <div key={w.id} className={`flex items-center gap-3 p-4 transition-colors ${w.isActive ? "" : "opacity-50"}`}>
                      <span className={`badge text-xs ${NETWORK_STYLES[w.network]}`}>{w.network}</span>
                      <div className="flex-1 min-w-0">
                        <p className="font-mono text-xs text-white truncate">{w.address}</p>
                        {w.label && <p className="text-[10px] text-zinc-500">{w.label}</p>}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button onClick={() => copy(w.address)} title="Copy address"
                          className="btn-ghost p-1.5 text-zinc-500 hover:text-[#10c674]">
                          <Copy size={13} />
                        </button>
                        <button onClick={() => handleToggle(w.id, w.isActive)} title="Toggle active"
                          className={`btn-ghost p-1.5 ${w.isActive ? "text-[#10c674]" : "text-zinc-600"}`}>
                          {w.isActive ? <ToggleRight size={18} /> : <ToggleLeft size={18} />}
                        </button>
                        <button onClick={() => handleDelete(w.id)} disabled={deletingId === w.id}
                          title="Delete wallet" className="btn-ghost p-1.5 text-zinc-500 hover:text-red-400">
                          {deletingId === w.id ? <Spinner size={13} /> : <Trash2 size={13} />}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
