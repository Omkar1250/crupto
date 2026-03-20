"use client";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Search, Clock, CheckCircle, XCircle, RefreshCw, Hash, FileText } from "lucide-react";
import { StatusBadge, Spinner } from "@/components/ui";
import { formatInr, formatDate, getCryptoIcon } from "@/lib/orderUtils";
import type { Order } from "@/types";

type TabType = "orderId" | "txHash";

export default function TrackOrderClient() {
  const params = useSearchParams();
  const [activeTab, setActiveTab] = useState<TabType>("orderId");

  // Order ID tab
  const [orderId, setOrderId]   = useState(params.get("id") || "");
  const [order, setOrder]       = useState<Order | null>(null);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  // TX Hash tab
  const [txHash, setTxHash]         = useState("");
  const [txLoading, setTxLoading]   = useState(false);
  const [txError, setTxError]       = useState<string | null>(null);
  const [txSearched, setTxSearched] = useState(false);
  const [foundOrderId, setFoundOrderId] = useState<string | null>(null);
  const [foundType, setFoundType]       = useState<string | null>(null);

  const fetchOrder = async (id: string) => {
    const cleanId = id.trim().toUpperCase();
    if (!cleanId) return;
    setLoading(true); setError(null); setSearched(true);
    try {
      const res = await fetch(`/api/orders/${cleanId}`);
      const data = await res.json();
      if (data.success) setOrder(data.data);
      else { setOrder(null); setError(data.error || "Order not found"); }
    } catch { setError("Network error. Please try again."); }
    finally { setLoading(false); }
  };

  const findByTxHash = async () => {
    const clean = txHash.trim();
    if (!clean) return;
    setTxLoading(true); setTxError(null); setTxSearched(true); setFoundOrderId(null);
    try {
      const res = await fetch(`/api/find-order?txId=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (data.success) {
        setFoundOrderId(data.data.orderId);
        setFoundType(data.data.type);
      } else {
        setTxError(data.error || "No order found for this transaction ID");
      }
    } catch { setTxError("Network error. Please try again."); }
    finally { setTxLoading(false); }
  };

  useEffect(() => {
    const id = params.get("id");
    if (id) fetchOrder(id);
  }, []);

  return (
    <div className="page-container max-w-2xl mx-auto">
      <div className="mb-8 text-center">
        <h1 className="section-title mb-2">Track Your Order</h1>
        <p className="text-zinc-500">Look up your order by Order ID or transaction hash</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-5 bg-[#111118] p-1 rounded-xl border border-[#1c1c28]">
        <button onClick={() => setActiveTab("orderId")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${
            activeTab === "orderId" ? "bg-[#10c674]/10 text-[#10c674] border border-[#10c674]/20" : "text-zinc-400 hover:text-white"
          }`}>
          <FileText size={15} /> Order ID
        </button>
        <button onClick={() => setActiveTab("txHash")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${
            activeTab === "txHash" ? "bg-[#10c674]/10 text-[#10c674] border border-[#10c674]/20" : "text-zinc-400 hover:text-white"
          }`}>
          <Hash size={15} /> Transaction Hash / ID
        </button>
      </div>

      {/* Tab: Order ID */}
      {activeTab === "orderId" && (
        <>
          <div className="card p-5 mb-6">
            <div className="flex gap-3">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input className="input pl-9 font-mono uppercase" placeholder="ORD-XXXXXXXX"
                  value={orderId} onChange={e => setOrderId(e.target.value.toUpperCase())}
                  onKeyDown={e => e.key === "Enter" && fetchOrder(orderId)} maxLength={12} />
              </div>
              <button className="btn-primary px-6" onClick={() => fetchOrder(orderId)} disabled={loading || !orderId}>
                {loading ? <Spinner size={16} /> : <Search size={16} />}
              </button>
            </div>
          </div>

          {!loading && searched && error && (
            <div className="card p-6 border border-red-500/20 text-center animate-fade-in">
              <XCircle size={40} className="text-red-400 mx-auto mb-3" />
              <h3 className="font-display font-bold text-white mb-1">Order Not Found</h3>
              <p className="text-zinc-500 text-sm">{error}</p>
            </div>
          )}

          {order && !loading && <OrderDetails order={order} onRefresh={() => fetchOrder(order.orderId)} />}
        </>
      )}

      {/* Tab: TX Hash / ID */}
      {activeTab === "txHash" && (
        <>
          <div className="card p-5 mb-5">
            <div className="mb-3">
              <p className="text-xs text-zinc-500 mb-1">
                <span className="text-[#10c674] font-semibold">Seller:</span> enter your blockchain transaction hash &nbsp;·&nbsp;
                <span className="text-blue-400 font-semibold">Buyer:</span> enter your payment UTR / transaction ID
              </p>
            </div>
            <div className="flex gap-3">
              <div className="relative flex-1">
                <Hash size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input className="input pl-9 font-mono text-xs" placeholder="e.g. 0x1a2b3c... or UTR1234567890"
                  value={txHash} onChange={e => setTxHash(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && findByTxHash()} />
              </div>
              <button className="btn-primary px-6" onClick={findByTxHash} disabled={txLoading || !txHash.trim()}>
                {txLoading ? <Spinner size={16} /> : <Search size={16} />}
              </button>
            </div>
          </div>

          {!txLoading && txSearched && txError && (
            <div className="card p-6 border border-red-500/20 text-center animate-fade-in">
              <XCircle size={40} className="text-red-400 mx-auto mb-3" />
              <h3 className="font-display font-bold text-white mb-1">Not Found</h3>
              <p className="text-zinc-500 text-sm">{txError}</p>
              <p className="text-zinc-600 text-xs mt-2">Make sure you entered the exact transaction hash or UTR used during your order.</p>
            </div>
          )}

          {foundOrderId && !txLoading && (
            <div className="card p-5 border border-[#10c674]/20 animate-slide-up">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-[#10c674]/10 border border-[#10c674]/20 flex items-center justify-center">
                  <CheckCircle size={20} className="text-[#10c674]" />
                </div>
                <div>
                  <p className="font-semibold text-white">Order found!</p>
                  <p className="text-xs text-zinc-500 capitalize">{foundType} order</p>
                </div>
              </div>
              <div className="bg-[#13131c] rounded-xl p-4 mb-4 border border-[#1c1c28]">
                <p className="text-xs text-zinc-500 mb-1">Your Order ID</p>
                <p className="font-mono font-bold text-[#10c674] text-xl">{foundOrderId}</p>
              </div>
              <div className="flex gap-2">
                <button className="btn-primary flex-1" onClick={() => {
                  setOrderId(foundOrderId);
                  setActiveTab("orderId");
                  fetchOrder(foundOrderId);
                }}>
                  View Order Details
                </button>
                <Link href={`/contact?orderId=${foundOrderId}`} className="btn-secondary flex-1 text-center">
                  Contact Support
                </Link>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── Order Details Component ───────────────────────────────────────────────────

function OrderDetails({ order, onRefresh }: { order: Order; onRefresh: () => void }) {
  return (
    <div className="space-y-4 animate-slide-up">
      <div className={`card p-6 ${
        order.status === "completed" ? "border-[#10c674]/30" :
        order.status === "rejected"  ? "border-red-500/30"  : "border-yellow-500/20"
      }`}>
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="text-xs text-zinc-500 mb-1">Order ID</p>
            <p className="font-mono font-bold text-[#10c674] text-lg">{order.orderId}</p>
          </div>
          <StatusBadge status={order.status} />
        </div>
        {order.status === "completed" && (
          <div className="bg-[#10c674]/5 border border-[#10c674]/20 rounded-lg p-3 flex items-center gap-2 text-[#10c674] text-sm">
            <CheckCircle size={16} /> Your order has been completed successfully!
          </div>
        )}
        {order.status === "rejected" && (
          <div className="bg-red-400/5 border border-red-400/20 rounded-lg p-3 flex items-center gap-2 text-red-400 text-sm">
            <XCircle size={16} /> Your order was rejected.{order.adminMessage ? ` Reason: ${order.adminMessage}` : ""}
          </div>
        )}
        {(order.status === "pending" || order.status === "processing") && (
          <div className="bg-yellow-400/5 border border-yellow-400/20 rounded-lg p-3 flex items-center gap-2 text-yellow-400 text-sm">
            <Clock size={16} /> Your order is being reviewed. Processing within 30 minutes.
          </div>
        )}
      </div>

      <div className="card p-5">
        <h3 className="font-display font-semibold text-white mb-4 text-sm uppercase tracking-wider">Order Details</h3>
        <div className="space-y-3">
          {[
            { label: "Type",          value: order.type === "buy" ? "🟢 Buy" : "🔴 Sell" },
            { label: "Cryptocurrency", value: `${getCryptoIcon(order.crypto)} ${order.crypto}` },
            { label: "Amount",         value: `${order.cryptoAmount} ${order.crypto}` },
            { label: "INR Amount",     value: formatInr(order.inrAmount) },
            { label: "Network",        value: order.network },
            { label: "Created",        value: formatDate(order.createdAt) },
            { label: "Updated",        value: formatDate(order.updatedAt) },
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between text-sm border-b border-[#1c1c28] pb-2 last:border-0 last:pb-0">
              <span className="text-zinc-500">{label}</span>
              <span className="text-white font-medium">{value}</span>
            </div>
          ))}
        </div>
      </div>

      {(order.adminMessage || order.adminTxId) && (
        <div className="card p-5 border-[#10c674]/20">
          <h3 className="font-display font-semibold text-[#10c674] mb-4 text-sm uppercase tracking-wider">Admin Response</h3>
          <div className="space-y-3">
            {order.adminTxId && (
              <div className="flex justify-between text-sm">
                <span className="text-zinc-500">Transaction ID</span>
                <span className="font-mono text-[#10c674]">{order.adminTxId}</span>
              </div>
            )}
            {order.adminMessage && (
              <div>
                <span className="text-xs text-zinc-500 block mb-1">Message</span>
                <p className="text-sm text-white bg-[#13131c] rounded-lg p-3">{order.adminMessage}</p>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex gap-3">
        <button onClick={onRefresh} className="btn-secondary flex-1">
          <RefreshCw size={14} /> Refresh
        </button>
        <Link href={`/contact?orderId=${order.orderId}`} className="btn-primary flex-1 text-center">
          Contact Support
        </Link>
      </div>
    </div>
  );
}
