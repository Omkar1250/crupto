"use client";
import { useState, useEffect } from "react";
import { Plus, Building2, RefreshCw, Trash2 } from "lucide-react";
import { Spinner } from "@/components/ui";
import { CopyButton } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import type { BankDetails } from "@/types";

export default function AdminBankPage() {
  const { success, error: toastError } = useToast();
  const [banks, setBanks] = useState<BankDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [bankName, setBankName] = useState("");
  const [accountHolder, setAccountHolder] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [upiId, setUpiId] = useState("");
  const [upiName, setUpiName] = useState("");

  const fetchBanks = async () => {
    setLoading(true);
    try {
      // Admin view returns all including is_active, public route strips it
      // So we use the public route but also need the id for delete — use wallets pattern
      const res  = await fetch("/api/bank");
      const data = await res.json();
      if (data.success) setBanks(data.data);
    } catch { toastError("Failed to load bank details"); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchBanks(); }, []);

  const handleAdd = async () => {
    if (!bankName.trim() || !accountNumber.trim() || !ifsc.trim()) {
      toastError("Bank name, account number and IFSC are required");
      return;
    }
    setSaving(true);
    try {
      const res  = await fetch("/api/bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bankName, accountHolder, accountNumber, ifsc, upiId, upiName }),
      });
      const data = await res.json();
      if (data.success) {
        success("Bank details added");
        setBankName(""); setAccountHolder(""); setAccountNumber("");
        setIfsc(""); setUpiId(""); setUpiName("");
        setShowForm(false);
        fetchBanks();
      } else toastError(data.error || "Failed to add");
    } catch { toastError("Network error"); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: string) => {
    if (!id || !confirm("Delete this bank detail?")) return;
    setDeletingId(id);
    try {
      const res  = await fetch(`/api/bank/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) { success("Deleted"); fetchBanks(); }
      else toastError(data.error || "Failed");
    } catch { toastError("Network error"); }
    finally { setDeletingId(null); }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Bank &amp; UPI</h1>
          <p className="text-zinc-500 text-sm">Payment details shown to buyers</p>
        </div>
        <div className="flex gap-2">
          <button onClick={fetchBanks} className="btn-ghost" disabled={loading}>
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          </button>
          <button onClick={() => setShowForm(v => !v)} className="btn-primary">
            <Plus size={16} /> Add Bank
          </button>
        </div>
      </div>

      {/* Add Form */}
      {showForm && (
        <div className="card p-5 border-[#10c674]/20 space-y-4 animate-slide-up">
          <h3 className="font-display font-semibold text-white">Add Bank Details</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className="label">Bank Name *</label>
              <input className="input" placeholder="HDFC Bank" value={bankName} onChange={e => setBankName(e.target.value)} /></div>
            <div><label className="label">Account Holder *</label>
              <input className="input" placeholder="Full name" value={accountHolder} onChange={e => setAccountHolder(e.target.value)} /></div>
            <div><label className="label">Account Number *</label>
              <input className="input font-mono" placeholder="Account number" value={accountNumber} onChange={e => setAccountNumber(e.target.value)} /></div>
            <div><label className="label">IFSC Code *</label>
              <input className="input font-mono uppercase" placeholder="HDFC0001234" value={ifsc} onChange={e => setIfsc(e.target.value.toUpperCase())} /></div>
            <div><label className="label">UPI ID</label>
              <input className="input font-mono" placeholder="name@upi" value={upiId} onChange={e => setUpiId(e.target.value)} /></div>
            <div><label className="label">UPI Name</label>
              <input className="input" placeholder="Display name" value={upiName} onChange={e => setUpiName(e.target.value)} /></div>
          </div>
          <div className="flex gap-3">
            <button className="btn-secondary flex-1" onClick={() => setShowForm(false)}>Cancel</button>
            <button className="btn-primary flex-1" onClick={handleAdd} disabled={saving}>
              {saving ? <><Spinner size={16} /> Saving...</> : <><Plus size={16} /> Add Bank</>}
            </button>
          </div>
        </div>
      )}

      {/* Bank List */}
      {loading ? (
        <div className="space-y-4">{[1,2].map(i => <div key={i} className="card p-5 h-40 shimmer" />)}</div>
      ) : banks.length === 0 ? (
        <div className="card p-12 text-center">
          <Building2 size={36} className="text-zinc-600 mx-auto mb-3" />
          <p className="text-zinc-500 text-sm">No bank details yet. Add one above.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {banks.map((bank, i) => (
            <div key={(bank as any).id || i} className="card p-5 space-y-4">
              <div className="flex items-center gap-3 pb-3 border-b border-[#1c1c28]">
                <div className="w-10 h-10 rounded-xl bg-blue-400/10 border border-blue-400/20 flex items-center justify-center">
                  <Building2 size={18} className="text-blue-400" />
                </div>
                <div>
                  <p className="font-display font-bold text-white">{bank.bankName}</p>
                  <p className="text-xs text-zinc-500">{bank.accountHolder}</p>
                </div>
                <button onClick={() => handleDelete((bank as any).id)}
                  disabled={deletingId === (bank as any).id}
                  className="ml-auto btn-ghost p-1.5 text-zinc-600 hover:text-red-400">
                  {deletingId === (bank as any).id ? <Spinner size={14} /> : <Trash2 size={14} />}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-6 text-sm">
                <div>
                  <p className="text-[10px] text-zinc-500 uppercase tracking-wider mb-0.5">Account Number</p>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-white">{bank.accountNumber}</span>
                    <CopyButton text={bank.accountNumber} />
                  </div>
                </div>
                <div>
                  <p className="text-[10px] text-zinc-500 uppercase tracking-wider mb-0.5">IFSC</p>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-white">{bank.ifsc}</span>
                    <CopyButton text={bank.ifsc} />
                  </div>
                </div>
                {bank.upiId && (
                  <div>
                    <p className="text-[10px] text-zinc-500 uppercase tracking-wider mb-0.5">UPI ID</p>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-white">{bank.upiId}</span>
                      <CopyButton text={bank.upiId} />
                    </div>
                  </div>
                )}
                {bank.upiName && (
                  <div>
                    <p className="text-[10px] text-zinc-500 uppercase tracking-wider mb-0.5">UPI Name</p>
                    <span className="text-white">{bank.upiName}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
