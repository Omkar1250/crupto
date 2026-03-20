"use client";
import { useState, useCallback, useEffect } from "react";
import { RefreshCw, Search, Eye, X, CheckCircle } from "lucide-react";
import { StatusBadge, Spinner, CopyButton } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { formatInr, formatDate, getTimeSince } from "@/lib/orderUtils";
import { useDebounce } from "@/hooks";
import type { Order, OrderStatus } from "@/types";

// ─── Order Detail Modal ───────────────────────────────────────────────────────

function OrderModal({ order, onClose, onUpdate }: {
  order: Order; onClose: () => void; onUpdate: () => void;
}) {
  const { success, error: toastError } = useToast();
  const [status,       setStatus]       = useState<OrderStatus>(order.status);
  const [adminMessage, setAdminMessage] = useState(order.adminMessage || "");
  const [adminTxId,    setAdminTxId]    = useState(order.adminTxId    || "");
  const [saving,       setSaving]       = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const res  = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.orderId, status, adminMessage, adminTxId }),
      });
      const data = await res.json();
      if (data.success) { success("Order updated"); onUpdate(); onClose(); }
      else toastError(data.error || "Update failed");
    } catch { toastError("Network error"); }
    finally { setSaving(false); }
  };

  const STATUS_STYLES: Record<OrderStatus, string> = {
    pending:    "bg-yellow-400/10 border-yellow-400/30 text-yellow-400",
    processing: "bg-blue-400/10 border-blue-400/30 text-blue-400",
    completed:  "bg-[#10c674]/10 border-[#10c674]/30 text-[#10c674]",
    rejected:   "bg-red-400/10 border-red-400/30 text-red-400",
  };

  const details = [
    ["Customer",   order.name],
    ["Email",      order.email],
    ["Mobile",     order.mobile],
    ["Tx Hash",    order.txId],
    ["Crypto",     `${order.cryptoAmount} ${order.crypto}`],
    ["INR Amount", formatInr(order.inrAmount)],
    ["Network",    order.network],
    ["Created",    formatDate(order.createdAt)],
    ...(order.type === "buy"
      ? [["Wallet", order.walletAddress || "—"]]
      : [
          ["Bank",    order.bankName      || "—"],
          ["Account", order.accountNumber || "—"],
          ["IFSC",    order.ifsc          || "—"],
          ["UPI ID",  order.upiId         || "—"],
        ]),
  ] as [string, string][];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative card w-full max-w-xl max-h-[90vh] overflow-y-auto animate-slide-up">
        {/* Header */}
        <div className="sticky top-0 bg-[#111118] z-10 flex items-center justify-between p-5 border-b border-[#1c1c28]">
          <div>
            <p className="font-mono font-bold text-[#10c674] text-lg">{order.orderId}</p>
            <p className="text-xs text-zinc-500 capitalize">{order.type} · {order.crypto} · {order.network}</p>
          </div>
          <button onClick={onClose} className="btn-ghost p-2"><X size={18} /></button>
        </div>

        <div className="p-5 space-y-5">
          {/* Info grid */}
          <div className="grid grid-cols-2 gap-2">
            {details.map(([lbl, val]) => (
              <div key={lbl} className="bg-[#13131c] rounded-lg p-3">
                <p className="text-[10px] text-zinc-500 uppercase tracking-wider mb-0.5">{lbl}</p>
                <p className="text-white text-xs font-mono break-all">{val}</p>
              </div>
            ))}
          </div>

          {/* Screenshot */}
          {order.screenshotUrl && (
            <div>
              <p className="label mb-2">Payment Screenshot</p>
              <img src={order.screenshotUrl} alt="Screenshot"
                className="w-full rounded-lg border border-[#1c1c28] max-h-56 object-contain bg-[#13131c]" />
            </div>
          )}

          {/* Admin update */}
          <div className="space-y-3 pt-3 border-t border-[#1c1c28]">
            <p className="label">Update Order</p>
            <div className="grid grid-cols-2 gap-2">
              {(["pending","processing","completed","rejected"] as OrderStatus[]).map(s => (
                <button key={s} onClick={() => setStatus(s)}
                  className={`py-2 rounded-lg text-xs font-semibold border capitalize transition-all ${
                    status === s ? STATUS_STYLES[s] : "border-[#1c1c28] text-zinc-500 hover:border-zinc-600"
                  }`}>
                  {s}
                </button>
              ))}
            </div>
            <div>
              <label className="label">Admin Tx ID</label>
              <input className="input text-xs font-mono" placeholder="Your transaction ID"
                value={adminTxId} onChange={e => setAdminTxId(e.target.value)} />
            </div>
            <div>
              <label className="label">Message to User</label>
              <textarea className="input resize-none" rows={3} placeholder="Optional message..."
                value={adminMessage} onChange={e => setAdminMessage(e.target.value)} />
            </div>
            <button className="btn-primary w-full" onClick={save} disabled={saving}>
              {saving ? <><Spinner size={16} /> Saving...</> : <><CheckCircle size={16} /> Update Order</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function AdminOrdersPage() {
  const [orders,        setOrders]        = useState<Order[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [search,        setSearch]        = useState("");
  const [statusFilter,  setStatusFilter]  = useState("all");
  const [typeFilter,    setTypeFilter]    = useState("all");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const debouncedSearch = useDebounce(search, 350);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (typeFilter   !== "all") params.set("type",   typeFilter);
      if (debouncedSearch)        params.set("search", debouncedSearch);

      const res  = await fetch(`/api/admin/orders?${params}`);
      const data = await res.json();
      if (data.success) setOrders(data.data);
    } catch {}
    finally { setLoading(false); }
  }, [statusFilter, typeFilter, debouncedSearch]);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Orders</h1>
          <p className="text-zinc-500 text-sm">{orders.length} orders shown</p>
        </div>
        <button onClick={fetchOrders} className="btn-secondary" disabled={loading}>
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input className="input pl-9 text-sm" placeholder="Search ID, name, email, tx hash..."
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="input w-auto text-sm cursor-pointer" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="all">All Status</option>
          <option value="pending">Pending</option>
          <option value="processing">Processing</option>
          <option value="completed">Completed</option>
          <option value="rejected">Rejected</option>
        </select>
        <select className="input w-auto text-sm cursor-pointer" value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
          <option value="all">All Types</option>
          <option value="buy">Buy</option>
          <option value="sell">Sell</option>
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#1c1c28] bg-[#16161f]/50">
                {["Order ID","Customer","Type","Amount","INR","Status","Time",""].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1c1c28]">
              {loading ? (
                Array(8).fill(null).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    {Array(8).fill(null).map((_, j) => (
                      <td key={j} className="px-4 py-3"><div className="h-4 bg-[#16161f] rounded w-full" /></td>
                    ))}
                  </tr>
                ))
              ) : orders.length === 0 ? (
                <tr><td colSpan={8} className="py-16 text-center text-zinc-500">No orders found</td></tr>
              ) : orders.map(order => (
                <tr key={order.orderId}
                  className="hover:bg-[#16161f]/30 transition-colors cursor-pointer"
                  onClick={() => setSelectedOrder(order)}>
                  <td className="px-4 py-3">
                    <span className="font-mono text-[#10c674] text-xs font-bold">{order.orderId}</span>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-white font-medium truncate max-w-[110px]">{order.name}</p>
                    <p className="text-zinc-500 text-xs truncate max-w-[110px]">{order.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`badge text-xs ${order.type === "buy"
                      ? "text-[#10c674] bg-[#10c674]/10 border-[#10c674]/20"
                      : "text-red-400 bg-red-400/10 border-red-400/20"}`}>
                      {order.type}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-mono text-white font-medium">{order.cryptoAmount} {order.crypto}</p>
                    <p className="text-xs text-zinc-500">{order.network}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-zinc-300 text-xs">{formatInr(order.inrAmount)}</td>
                  <td className="px-4 py-3"><StatusBadge status={order.status} /></td>
                  <td className="px-4 py-3 text-zinc-500 text-xs whitespace-nowrap">{getTimeSince(order.createdAt)}</td>
                  <td className="px-4 py-3">
                    <button className="btn-ghost p-1.5 text-zinc-500 hover:text-[#10c674]"
                      onClick={e => { e.stopPropagation(); setSelectedOrder(order); }}>
                      <Eye size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedOrder && (
        <OrderModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onUpdate={fetchOrders}
        />
      )}
    </div>
  );
}
