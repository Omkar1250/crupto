"use client";
import { useState, useEffect, useCallback } from "react";
import {
  ShoppingCart, TrendingUp, TrendingDown, CheckCircle,
  Clock, XCircle, RefreshCw, Download, ArrowUpRight
} from "lucide-react";
import { StatusBadge } from "@/components/ui";
import { formatInr, getTimeSince } from "@/lib/orderUtils";
import type { Order } from "@/types";
import Link from "next/link";

const FILTERS = ["Today", "7 Days", "30 Days", "All Time"] as const;
type Filter = typeof FILTERS[number];

function filterOrders(orders: Order[], f: Filter) {
  const now = Date.now();
  const cut = { "Today": 86_400_000, "7 Days": 7*86_400_000, "30 Days": 30*86_400_000, "All Time": Infinity }[f];
  return orders.filter(o => Date.now() - new Date(o.createdAt).getTime() <= cut);
}

function StatCard({ label, value, icon, color, sub }: { label: string; value: number | string; icon: React.ReactNode; color: string; sub?: string }) {
  return (
    <div className="bg-[#0d0d14] border border-[#1a1a28] rounded-xl p-4 hover:border-[#2a2a3a] transition-colors">
      <div className="flex items-start justify-between mb-3">
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${color}`}>
          {icon}
        </div>
      </div>
      <p className="font-display font-bold text-2xl text-white mb-0.5">{value}</p>
      <p className="text-xs text-zinc-500">{label}</p>
      {sub && <p className="text-[10px] text-zinc-600 mt-0.5">{sub}</p>}
    </div>
  );
}

export default function AdminDashboard() {
  const [orders,  setOrders]  = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter,  setFilter]  = useState<Filter>("Today");
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState("all");
  const [exportType,   setExportType]   = useState("all");

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/orders");
      const d   = await res.json();
      if (d.success) setOrders(d.data);
    } catch {}
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);

  const filtered   = filterOrders(orders, filter);
  const completed  = filtered.filter(o => o.status === "completed");
  const pending    = filtered.filter(o => o.status === "pending");

  const stats = {
    total:    filtered.length,
    pending:  pending.length,
    completed:completed.length,
    rejected: filtered.filter(o => o.status === "rejected").length,
    buy:      filtered.filter(o => o.type === "buy").length,
    sell:     filtered.filter(o => o.type === "sell").length,
    btcVol:   completed.filter(o => o.crypto === "BTC").reduce((s,o)  => s+o.cryptoAmount, 0),
    usdtVol:  completed.filter(o => o.crypto === "USDT").reduce((s,o) => s+o.cryptoAmount, 0),
    ethVol:   completed.filter(o => o.crypto === "ETH").reduce((s,o)  => s+o.cryptoAmount, 0),
    inrVol:   completed.reduce((s,o) => s+o.inrAmount, 0),
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const res  = await fetch(`/api/admin/export?status=${exportStatus}&type=${exportType}`);
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement("a");
      a.href = url; a.download = `orders_${exportStatus}_${new Date().toISOString().slice(0,10)}.csv`; a.click();
      URL.revokeObjectURL(url);
    } finally { setExporting(false); }
  };

  const Skel = () => <div className="bg-[#0d0d14] border border-[#1a1a28] rounded-xl p-4 h-28 shimmer" />;

  return (
    <div className="space-y-5">

      {/* Header row */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex gap-1.5 flex-wrap">
          {FILTERS.map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                filter === f
                  ? "bg-[#10c674]/12 border-[#10c674]/30 text-[#10c674]"
                  : "border-[#1a1a28] text-zinc-500 hover:border-[#2a2a3a] hover:text-zinc-300"
              }`}>{f}</button>
          ))}
        </div>
        <button onClick={fetchOrders} disabled={loading}
          className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-[#1a1a28] text-zinc-400 hover:text-white hover:border-[#2a2a3a] transition-all">
          <RefreshCw size={12} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      {/* Stat cards */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {Array(6).fill(null).map((_,i) => <Skel key={i} />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <StatCard label="Total Orders"  value={stats.total}     icon={<ShoppingCart size={17}/>} color="bg-blue-500/15 text-blue-400" />
          <StatCard label="Pending"       value={stats.pending}   icon={<Clock size={17}/>}        color="bg-yellow-500/15 text-yellow-400" />
          <StatCard label="Completed"     value={stats.completed} icon={<CheckCircle size={17}/>}  color="bg-[#10c674]/15 text-[#10c674]" />
          <StatCard label="Rejected"      value={stats.rejected}  icon={<XCircle size={17}/>}      color="bg-red-500/15 text-red-400" />
          <StatCard label="Buy Orders"    value={stats.buy}       icon={<TrendingUp size={17}/>}   color="bg-[#10c674]/15 text-[#10c674]" />
          <StatCard label="Sell Orders"   value={stats.sell}      icon={<TrendingDown size={17}/>} color="bg-red-500/15 text-red-400" />
        </div>
      )}

      {/* Volume row (completed only) */}
      <div>
        <p className="text-[11px] text-zinc-600 font-medium uppercase tracking-wider mb-2">Volume · completed orders only</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { l: "BTC", v: `${stats.btcVol.toFixed(6)}`, c: "text-orange-400" },
            { l: "USDT", v: `${stats.usdtVol.toFixed(2)}`, c: "text-[#10c674]" },
            { l: "ETH",  v: `${stats.ethVol.toFixed(6)}`, c: "text-purple-400" },
            { l: "INR",  v: formatInr(stats.inrVol),       c: "text-white" },
          ].map(({ l, v, c }) => (
            <div key={l} className="bg-[#0d0d14] border border-[#1a1a28] rounded-xl px-4 py-3">
              <p className={`font-mono font-bold text-sm ${c}`}>{v}</p>
              <p className="text-[10px] text-zinc-600 mt-0.5">{l} Volume</p>
            </div>
          ))}
        </div>
      </div>

      {/* Export + Recent in 2-col layout on larger screens */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Export */}
        <div className="bg-[#0d0d14] border border-[#1a1a28] rounded-xl p-4 space-y-3">
          <p className="font-semibold text-white text-sm">Export Orders</p>
          <div className="space-y-2">
            <div>
              <label className="label text-[10px]">Status</label>
              <select className="input text-xs py-2" value={exportStatus} onChange={e => setExportStatus(e.target.value)}>
                <option value="all">All</option>
                <option value="completed">Completed</option>
                <option value="pending">Pending</option>
                <option value="processing">Processing</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div>
              <label className="label text-[10px]">Type</label>
              <select className="input text-xs py-2" value={exportType} onChange={e => setExportType(e.target.value)}>
                <option value="all">Buy & Sell</option>
                <option value="buy">Buy Only</option>
                <option value="sell">Sell Only</option>
              </select>
            </div>
          </div>
          <button onClick={handleExport} disabled={exporting}
            className="btn-primary w-full py-2 text-xs">
            {exporting ? <RefreshCw size={12} className="animate-spin" /> : <Download size={12} />}
            {exporting ? "Exporting..." : "Download CSV"}
          </button>
        </div>

        {/* Recent orders */}
        <div className="lg:col-span-2 bg-[#0d0d14] border border-[#1a1a28] rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#1a1a28]">
            <p className="font-semibold text-white text-sm">Recent Orders</p>
            <Link href="/admin/orders" className="flex items-center gap-1 text-xs text-[#10c674] hover:opacity-80">
              View all <ArrowUpRight size={12} />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#1a1a28]">
                  {["Order ID","Name","Email","Type","TX / Hash","Status","Time"].map(h => (
                    <th key={h} className="text-left px-3 py-2.5 text-[10px] font-semibold text-zinc-600 uppercase tracking-wider whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1a1a28]">
                {loading ? Array(5).fill(null).map((_,i) => (
                  <tr key={i}>{Array(7).fill(null).map((_,j) => (
                    <td key={j} className="px-3 py-2.5"><div className="h-3 bg-[#1a1a28] rounded shimmer" /></td>
                  ))}</tr>
                )) : filtered.slice(0,8).map(o => (
                  <tr key={o.orderId} className="hover:bg-white/2 transition-colors">
                    <td className="px-3 py-2.5"><span className="font-mono text-[11px] text-[#10c674] font-bold">{o.orderId}</span></td>
                    <td className="px-3 py-2.5 text-xs text-white max-w-[90px] truncate">{o.name}</td>
                    <td className="px-3 py-2.5 text-xs text-zinc-500 max-w-[110px] truncate">{o.email}</td>
                    <td className="px-3 py-2.5">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${o.type === "buy" ? "bg-[#10c674]/12 text-[#10c674]" : "bg-red-500/12 text-red-400"}`}>{o.type}</span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[10px] text-zinc-500 max-w-[100px] truncate" title={o.txId}>{o.txId}</td>
                    <td className="px-3 py-2.5"><StatusBadge status={o.status} /></td>
                    <td className="px-3 py-2.5 text-[10px] text-zinc-600 whitespace-nowrap">{getTimeSince(o.createdAt)}</td>
                  </tr>
                ))}
                {!loading && filtered.length === 0 && (
                  <tr><td colSpan={7} className="py-8 text-center text-zinc-600 text-xs">No orders in this period</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
