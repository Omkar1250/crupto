"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { MessageCircle, Send, RefreshCw, Shield, Search, Info, X, Check, CheckCheck } from "lucide-react";
import { Spinner, EmptyState, StatusBadge } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { formatDate, getTimeSince, formatInr } from "@/lib/orderUtils";
import type { ChatMessage, Order } from "@/types";

interface TicketGroup { orderId: string; messages: ChatMessage[]; }

// ── Order Info Panel ──────────────────────────────────────────────────────────
function OrderInfoPanel({ orderId, onClose }: { orderId: string; onClose: () => void }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/orders/${orderId}`)
      .then(r => r.json())
      .then(d => { if (d.success) setOrder(d.data); })
      .finally(() => setLoading(false));
  }, [orderId]);

  return (
    <div className="w-72 flex-shrink-0 card flex flex-col overflow-hidden border-l border-[#1c1c28] rounded-none rounded-r-xl">
      <div className="flex items-center justify-between p-4 border-b border-[#1c1c28]">
        <p className="font-semibold text-white text-sm">Order Info</p>
        <button onClick={onClose} className="text-zinc-500 hover:text-white"><X size={16} /></button>
      </div>
      {loading ? (
        <div className="flex justify-center pt-8"><Spinner /></div>
      ) : !order ? (
        <div className="p-4 text-zinc-500 text-sm text-center">Order not found</div>
      ) : (
        <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
          <div className="bg-[#13131c] rounded-xl p-3 border border-[#1c1c28] space-y-2">
            <p className="font-mono font-bold text-[#10c674]">{order.orderId}</p>
            <div className="flex items-center justify-between">
              <span className={`badge text-[10px] ${order.type === "buy" ? "text-[#10c674] bg-[#10c674]/10 border-[#10c674]/20" : "text-red-400 bg-red-400/10 border-red-400/20"}`}>{order.type}</span>
              <StatusBadge status={order.status} />
            </div>
          </div>

          {[
            ["Customer",  order.name],
            ["Email",     order.email],
            ["Mobile",    order.mobile],
            ["Crypto",    `${order.cryptoAmount} ${order.crypto}`],
            ["Network",   order.network],
            ["INR",       formatInr(order.inrAmount)],
            ["Rate",      `₹${order.rate?.toLocaleString("en-IN")}`],
            ["TX / Hash", order.txId],
            ...(order.type === "buy"
              ? [["Wallet", order.walletAddress || "—"]]
              : [
                  ["Bank",    order.bankName      || "—"],
                  ["Account", order.accountNumber || "—"],
                  ["IFSC",    order.ifsc          || "—"],
                  ["UPI",     order.upiId         || "—"],
                ]),
            ["Created",   formatDate(order.createdAt)],
          ].map(([label, value]) => (
            <div key={label} className="border-b border-[#1c1c28] pb-2 last:border-0">
              <p className="text-zinc-500 text-[10px] uppercase tracking-wider">{label}</p>
              <p className="text-white mt-0.5 break-all">{value}</p>
            </div>
          ))}

          {order.adminMessage && (
            <div className="bg-[#10c674]/5 border border-[#10c674]/20 rounded-lg p-2">
              <p className="text-[10px] text-zinc-500 uppercase mb-0.5">Admin note</p>
              <p className="text-white">{order.adminMessage}</p>
            </div>
          )}

          <a href={`/admin/orders?search=${order.orderId}`}
            className="btn-secondary w-full text-center text-xs py-2 block">
            Open in Orders →
          </a>
        </div>
      )}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function AdminTicketsPage() {
  const { error: toastError } = useToast();
  const [tickets,  setTickets]  = useState<TicketGroup[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [selected, setSelected] = useState<TicketGroup | null>(null);
  const [reply,    setReply]    = useState("");
  const [sending,  setSending]  = useState(false);
  const [search,   setSearch]   = useState("");
  const [showInfo, setShowInfo] = useState(false);
  const [orderNames, setOrderNames] = useState<Record<string, string>>({});
  const bottomRef = useRef<HTMLDivElement>(null);

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    try {
      const res  = await fetch("/api/chat?all=true");
      const data = await res.json();
      if (data.success) {
        const sorted = (data.data as TicketGroup[]).sort((a, b) => {
          const aLast = a.messages[a.messages.length - 1]?.timestamp || "";
          const bLast = b.messages[b.messages.length - 1]?.timestamp || "";
          return bLast.localeCompare(aLast);
        });
        setTickets(sorted);
        if (selected) {
          const updated = sorted.find(t => t.orderId === selected.orderId);
          if (updated) setSelected(updated);
        }
        // Fetch names for all order IDs
        const ids = sorted.map(t => t.orderId).filter(id => !orderNames[id]);
        for (const id of ids.slice(0, 20)) {
          fetch(`/api/orders/${id}`).then(r => r.json()).then(d => {
            if (d.success) setOrderNames(prev => ({ ...prev, [id]: d.data.name }));
          }).catch(() => {});
        }
      }
    } catch { toastError("Failed to load tickets"); }
    finally { setLoading(false); }
  }, [selected]);

  useEffect(() => { fetchTickets(); }, []);

  useEffect(() => {
    if (!selected) return;
    const interval = setInterval(fetchTickets, 8000);
    return () => clearInterval(interval);
  }, [selected, fetchTickets]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [selected?.messages]);

  const sendReply = async () => {
    if (!reply.trim() || !selected || sending) return;
    const text = reply.trim();
    setReply("");
    setSending(true);
    try {
      const res  = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: selected.orderId, message: text, sender: "admin" }),
      });
      const data = await res.json();
      if (data.success) setSelected(prev => prev ? { ...prev, messages: [...prev.messages, data.data] } : prev);
      else toastError("Failed to send message");
    } catch { toastError("Network error"); }
    finally { setSending(false); }
  };

  const filteredTickets = tickets.filter(t =>
    !search || t.orderId.toLowerCase().includes(search.toLowerCase()) ||
    (orderNames[t.orderId] || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="animate-fade-in" style={{ height: "calc(100vh - 8rem)" }}>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Support Tickets</h1>
          <p className="text-zinc-500 text-sm">{tickets.length} conversations</p>
        </div>
        <button onClick={fetchTickets} className="btn-ghost" disabled={loading}>
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      <div className="flex h-[calc(100%-4rem)] gap-0 card overflow-hidden">
        {/* Ticket List */}
        <div className="w-72 flex-shrink-0 flex flex-col border-r border-[#1c1c28]">
          <div className="p-3 border-b border-[#1c1c28]">
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input className="input pl-8 text-xs py-2" placeholder="Search order / name..."
                value={search} onChange={e => setSearch(e.target.value)} />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-[#1c1c28]">
            {loading && tickets.length === 0 ? (
              <div className="flex justify-center pt-8"><Spinner /></div>
            ) : filteredTickets.length === 0 ? (
              <div className="p-6 text-center text-zinc-600 text-sm">No tickets yet</div>
            ) : filteredTickets.map(ticket => {
              const lastMsg  = ticket.messages[ticket.messages.length - 1];
              const unread   = ticket.messages.filter(m => m.sender === "user" && !m.read).length;
              const custName = orderNames[ticket.orderId];
              const isActive = selected?.orderId === ticket.orderId;
              return (
                <button key={ticket.orderId} onClick={() => { setSelected(ticket); setShowInfo(false); }}
                  className={`w-full text-left px-3 py-3.5 hover:bg-[#16161f] transition-colors relative ${
                    isActive ? "bg-[#10c674]/8 border-r-2 border-[#10c674]" : ""
                  }`}>
                  {/* Unread indicator dot on left edge */}
                  {unread > 0 && !isActive && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-[#10c674] rounded-r-full" />
                  )}
                  <div className="flex items-start justify-between mb-1">
                    <div className="min-w-0 flex-1">
                      <p className={`font-mono text-[11px] font-bold truncate ${unread > 0 ? "text-[#10c674]" : "text-[#10c674]/70"}`}>
                        {ticket.orderId}
                      </p>
                      {custName && <p className={`text-xs truncate mt-0.5 ${unread > 0 ? "text-white font-semibold" : "text-zinc-300 font-medium"}`}>{custName}</p>}
                    </div>
                    <div className="flex flex-col items-end gap-1 ml-2 shrink-0">
                      {unread > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#10c674] text-[#0b0b0f] text-[10px] font-bold flex items-center justify-center animate-pulse">
                          {unread}
                        </span>
                      )}
                      <span className="text-[10px] text-zinc-600">{lastMsg ? getTimeSince(lastMsg.timestamp) : ""}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {lastMsg?.sender === "admin" && (
                      <span className="text-[10px] text-[#10c674]/60 font-medium shrink-0">You:</span>
                    )}
                    <p className={`text-[11px] truncate ${unread > 0 && lastMsg?.sender === "user" ? "text-zinc-200 font-medium" : "text-zinc-500"}`}>
                      {lastMsg?.message || "No messages"}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Chat Window */}
        <div className="flex-1 flex flex-col overflow-hidden min-w-0">
          {!selected ? (
            <div className="flex-1 flex items-center justify-center">
              <EmptyState icon={<MessageCircle size={28} />} title="Select a Ticket" message="Choose a support ticket to start replying" />
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="flex items-center gap-3 p-4 border-b border-[#1c1c28]">
                <div className="w-9 h-9 rounded-full bg-[#10c674]/10 border border-[#10c674]/20 flex items-center justify-center">
                  <MessageCircle size={16} className="text-[#10c674]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-mono font-semibold text-[#10c674] text-sm">{selected.orderId}</p>
                  {orderNames[selected.orderId] && (
                    <p className="text-xs text-zinc-400 truncate">{orderNames[selected.orderId]}</p>
                  )}
                </div>
                <button
                  onClick={() => setShowInfo(v => !v)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                    showInfo ? "bg-[#10c674]/10 border-[#10c674]/30 text-[#10c674]" : "border-[#1c1c28] text-zinc-400 hover:border-[#10c674]/30 hover:text-[#10c674]"
                  }`}
                  title="View order details">
                  <Info size={14} /> Order Info
                </button>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1 bg-[#0e0e16]"
                style={{ backgroundImage: "radial-gradient(circle at 1px 1px, #1c1c28 1px, transparent 0)", backgroundSize: "24px 24px" }}>
                {selected.messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-[#10c674]/10 border border-[#10c674]/20 flex items-center justify-center">
                      <MessageCircle size={20} className="text-[#10c674]" />
                    </div>
                    <p className="text-zinc-500 text-sm">No messages yet</p>
                  </div>
                ) : (() => {
                  const grouped = selected.messages.reduce<{ sender: string; msgs: ChatMessage[] }[]>((acc, msg) => {
                    const last = acc[acc.length - 1];
                    if (last && last.sender === msg.sender) { last.msgs.push(msg); }
                    else acc.push({ sender: msg.sender, msgs: [msg] });
                    return acc;
                  }, []);
                  return grouped.map((group, gi) => {
                    // Admin panel: admin = RIGHT (green), user = LEFT (dark)
                    const onRight = group.sender === "admin";
                    return (
                      <div key={gi} className={`flex flex-col gap-0.5 mb-3 ${onRight ? "items-end" : "items-start"}`}>
                        <span className={`text-[10px] font-semibold uppercase tracking-wider px-1 mb-0.5 ${onRight ? "text-[#10c674]/70" : "text-zinc-500"}`}>
                          {onRight ? "You (Admin)" : (orderNames[selected.orderId] || "Customer")}
                        </span>
                        {group.msgs.map((msg, mi) => {
                          const single = group.msgs.length === 1;
                          const isFirst = mi === 0;
                          const isLast  = mi === group.msgs.length - 1;
                          // Tail only on last bubble of group, on the correct side
                          const shape = onRight
                            ? single ? "rounded-2xl rounded-br-sm"
                              : isFirst ? "rounded-t-2xl rounded-l-2xl rounded-br-md rounded-bl-2xl"
                              : isLast  ? "rounded-b-2xl rounded-l-2xl rounded-tr-2xl rounded-br-sm"
                              : "rounded-l-2xl rounded-r-md"
                            : single ? "rounded-2xl rounded-bl-sm"
                              : isFirst ? "rounded-t-2xl rounded-r-2xl rounded-bl-md rounded-br-2xl"
                              : isLast  ? "rounded-b-2xl rounded-r-2xl rounded-tl-2xl rounded-bl-sm"
                              : "rounded-r-2xl rounded-l-md";
                          return (
                            <div key={msg.id} className={`flex items-end ${onRight ? "flex-row-reverse" : "flex-row"}`}>
                              <div className={`max-w-[72%] px-3.5 py-2 text-sm leading-relaxed break-words ${shape} ${
                                onRight
                                  ? "bg-[#10c674] text-[#0b0b0f] font-medium"
                                  : "bg-[#1e1e2e] border border-[#2a2a3a] text-white"
                              }`}>
                                {msg.message}
                                <span className={`flex items-center gap-1 float-right ml-3 mt-1 -mb-0.5 text-[10px] leading-none ${onRight ? "text-[#0b0b0f]/55" : "text-zinc-600"}`}>
                                  {new Date(msg.timestamp).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })}
                                  {onRight && (msg.read
                                    ? <CheckCheck size={11} className="text-[#0b0b0f]/70" />
                                    : <Check size={11} className="text-[#0b0b0f]/50" />
                                  )}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  });
                })()}
                <div ref={bottomRef} />
              </div>

              {/* Reply Input */}
              <div className="flex items-center gap-2 px-3 py-3 bg-[#13131c] border-t border-[#1c1c28]">
                <div className="w-7 h-7 rounded-full bg-[#10c674]/10 border border-[#10c674]/20 flex items-center justify-center shrink-0">
                  <Shield size={12} className="text-[#10c674]" />
                </div>
                <input
                  className="flex-1 bg-[#1e1e2e] border border-[#2a2a3a] rounded-full px-4 py-2.5 text-sm text-white placeholder-zinc-600 outline-none focus:border-[#10c674]/40 transition-colors"
                  placeholder="Reply as admin..."
                  value={reply} onChange={e => setReply(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendReply()} />
                <button
                  onClick={sendReply}
                  disabled={sending || !reply.trim()}
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all ${
                    reply.trim() && !sending
                      ? "bg-[#10c674] text-[#0b0b0f] hover:bg-[#0db866]"
                      : "bg-[#1e1e2e] text-zinc-600 cursor-not-allowed"
                  }`}>
                  {sending ? <Spinner size={14} /> : <Send size={15} />}
                </button>
              </div>
            </>
          )}
        </div>

        {/* Order Info Side Panel */}
        {showInfo && selected && (
          <OrderInfoPanel orderId={selected.orderId} onClose={() => setShowInfo(false)} />
        )}
      </div>
    </div>
  );
}




// "use client";
// import { useState, useEffect, useRef, useCallback } from "react";
// import { MessageCircle, Send, RefreshCw, Shield, Search, Info, X, Check, CheckCheck } from "lucide-react";
// import { Spinner, EmptyState, StatusBadge } from "@/components/ui";
// import { useToast } from "@/components/ui/Toast";
// import { formatDate, getTimeSince, formatInr } from "@/lib/orderUtils";
// import type { ChatMessage, Order } from "@/types";

// interface TicketGroup { orderId: string; messages: ChatMessage[]; }

// // ── Order Info Panel ──────────────────────────────────────────────────────────
// function OrderInfoPanel({ orderId, onClose }: { orderId: string; onClose: () => void }) {
//   const [order, setOrder] = useState<Order | null>(null);
//   const [loading, setLoading] = useState(true);

//   useEffect(() => {
//     fetch(`/api/orders/${orderId}`)
//       .then(r => r.json())
//       .then(d => { if (d.success) setOrder(d.data); })
//       .finally(() => setLoading(false));
//   }, [orderId]);

//   return (
//     <div className="w-72 flex-shrink-0 card flex flex-col overflow-hidden border-l border-[#1c1c28] rounded-none rounded-r-xl">
//       <div className="flex items-center justify-between p-4 border-b border-[#1c1c28]">
//         <p className="font-semibold text-white text-sm">Order Info</p>
//         <button onClick={onClose} className="text-zinc-500 hover:text-white"><X size={16} /></button>
//       </div>
//       {loading ? (
//         <div className="flex justify-center pt-8"><Spinner /></div>
//       ) : !order ? (
//         <div className="p-4 text-zinc-500 text-sm text-center">Order not found</div>
//       ) : (
//         <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
//           <div className="bg-[#13131c] rounded-xl p-3 border border-[#1c1c28] space-y-2">
//             <p className="font-mono font-bold text-[#10c674]">{order.orderId}</p>
//             <div className="flex items-center justify-between">
//               <span className={`badge text-[10px] ${order.type === "buy" ? "text-[#10c674] bg-[#10c674]/10 border-[#10c674]/20" : "text-red-400 bg-red-400/10 border-red-400/20"}`}>{order.type}</span>
//               <StatusBadge status={order.status} />
//             </div>
//           </div>

//           {[
//             ["Customer",  order.name],
//             ["Email",     order.email],
//             ["Mobile",    order.mobile],
//             ["Crypto",    `${order.cryptoAmount} ${order.crypto}`],
//             ["Network",   order.network],
//             ["INR",       formatInr(order.inrAmount)],
//             ["Rate",      `₹${order.rate?.toLocaleString("en-IN")}`],
//             ["TX / Hash", order.txId],
//             ...(order.type === "buy"
//               ? [["Wallet", order.walletAddress || "—"]]
//               : [
//                   ["Bank",    order.bankName      || "—"],
//                   ["Account", order.accountNumber || "—"],
//                   ["IFSC",    order.ifsc          || "—"],
//                   ["UPI",     order.upiId         || "—"],
//                 ]),
//             ["Created",   formatDate(order.createdAt)],
//           ].map(([label, value]) => (
//             <div key={label} className="border-b border-[#1c1c28] pb-2 last:border-0">
//               <p className="text-zinc-500 text-[10px] uppercase tracking-wider">{label}</p>
//               <p className="text-white mt-0.5 break-all">{value}</p>
//             </div>
//           ))}

//           {order.adminMessage && (
//             <div className="bg-[#10c674]/5 border border-[#10c674]/20 rounded-lg p-2">
//               <p className="text-[10px] text-zinc-500 uppercase mb-0.5">Admin note</p>
//               <p className="text-white">{order.adminMessage}</p>
//             </div>
//           )}

//           <a href={`/admin/orders?search=${order.orderId}`}
//             className="btn-secondary w-full text-center text-xs py-2 block">
//             Open in Orders →
//           </a>
//         </div>
//       )}
//     </div>
//   );
// }

// // ── Main Page ─────────────────────────────────────────────────────────────────
// export default function AdminTicketsPage() {
//   const { error: toastError } = useToast();
//   const [tickets,  setTickets]  = useState<TicketGroup[]>([]);
//   const [loading,  setLoading]  = useState(true);
//   const [selected, setSelected] = useState<TicketGroup | null>(null);
//   const [reply,    setReply]    = useState("");
//   const [sending,  setSending]  = useState(false);
//   const [search,   setSearch]   = useState("");
//   const [showInfo, setShowInfo] = useState(false);
//   const [orderNames, setOrderNames] = useState<Record<string, string>>({});
//   const bottomRef = useRef<HTMLDivElement>(null);

//   const fetchTickets = useCallback(async () => {
//     setLoading(true);
//     try {
//       const res  = await fetch("/api/chat?all=true");
//       const data = await res.json();
//       if (data.success) {
//         const sorted = (data.data as TicketGroup[]).sort((a, b) => {
//           const aLast = a.messages[a.messages.length - 1]?.timestamp || "";
//           const bLast = b.messages[b.messages.length - 1]?.timestamp || "";
//           return bLast.localeCompare(aLast);
//         });
//         setTickets(sorted);
//         if (selected) {
//           const updated = sorted.find(t => t.orderId === selected.orderId);
//           if (updated) setSelected(updated);
//         }
//         // Fetch names for all order IDs
//         const ids = sorted.map(t => t.orderId).filter(id => !orderNames[id]);
//         for (const id of ids.slice(0, 20)) {
//           fetch(`/api/orders/${id}`).then(r => r.json()).then(d => {
//             if (d.success) setOrderNames(prev => ({ ...prev, [id]: d.data.name }));
//           }).catch(() => {});
//         }
//       }
//     } catch { toastError("Failed to load tickets"); }
//     finally { setLoading(false); }
//   }, [selected]);

//   useEffect(() => { fetchTickets(); }, []);

//   useEffect(() => {
//     if (!selected) return;
//     const interval = setInterval(fetchTickets, 8000);
//     return () => clearInterval(interval);
//   }, [selected, fetchTickets]);

//   useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [selected?.messages]);

//   const sendReply = async () => {
//     if (!reply.trim() || !selected || sending) return;
//     const text = reply.trim();
//     setReply("");
//     setSending(true);
//     try {
//       const res  = await fetch("/api/chat", {
//         method: "POST",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify({ orderId: selected.orderId, message: text, sender: "admin" }),
//       });
//       const data = await res.json();
//       if (data.success) setSelected(prev => prev ? { ...prev, messages: [...prev.messages, data.data] } : prev);
//       else toastError("Failed to send message");
//     } catch { toastError("Network error"); }
//     finally { setSending(false); }
//   };

//   const filteredTickets = tickets.filter(t =>
//     !search || t.orderId.toLowerCase().includes(search.toLowerCase()) ||
//     (orderNames[t.orderId] || "").toLowerCase().includes(search.toLowerCase())
//   );

//   return (
//     <div className="animate-fade-in" style={{ height: "calc(100vh - 8rem)" }}>
//       <div className="flex items-center justify-between mb-4">
//         <div>
//           <h1 className="font-display text-2xl font-bold text-white">Support Tickets</h1>
//           <p className="text-zinc-500 text-sm">{tickets.length} conversations</p>
//         </div>
//         <button onClick={fetchTickets} className="btn-ghost" disabled={loading}>
//           <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
//         </button>
//       </div>

//       <div className="flex h-[calc(100%-4rem)] gap-0 card overflow-hidden">
//         {/* Ticket List */}
//         <div className="w-72 flex-shrink-0 flex flex-col border-r border-[#1c1c28]">
//           <div className="p-3 border-b border-[#1c1c28]">
//             <div className="relative">
//               <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
//               <input className="input pl-8 text-xs py-2" placeholder="Search order / name..."
//                 value={search} onChange={e => setSearch(e.target.value)} />
//             </div>
//           </div>
//           <div className="flex-1 overflow-y-auto divide-y divide-[#1c1c28]">
//             {loading && tickets.length === 0 ? (
//               <div className="flex justify-center pt-8"><Spinner /></div>
//             ) : filteredTickets.length === 0 ? (
//               <div className="p-6 text-center text-zinc-600 text-sm">No tickets yet</div>
//             ) : filteredTickets.map(ticket => {
//               const lastMsg  = ticket.messages[ticket.messages.length - 1];
//               const unread   = ticket.messages.filter(m => m.sender === "user" && !m.read).length;
//               const custName = orderNames[ticket.orderId];
//               const isActive = selected?.orderId === ticket.orderId;
//               return (
//                 <button key={ticket.orderId} onClick={() => { setSelected(ticket); setShowInfo(false); }}
//                   className={`w-full text-left px-3 py-3.5 hover:bg-[#16161f] transition-colors relative ${
//                     isActive ? "bg-[#10c674]/8 border-r-2 border-[#10c674]" : ""
//                   }`}>
//                   {/* Unread indicator dot on left edge */}
//                   {unread > 0 && !isActive && (
//                     <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-[#10c674] rounded-r-full" />
//                   )}
//                   <div className="flex items-start justify-between mb-1">
//                     <div className="min-w-0 flex-1">
//                       <p className={`font-mono text-[11px] font-bold truncate ${unread > 0 ? "text-[#10c674]" : "text-[#10c674]/70"}`}>
//                         {ticket.orderId}
//                       </p>
//                       {custName && <p className={`text-xs truncate mt-0.5 ${unread > 0 ? "text-white font-semibold" : "text-zinc-300 font-medium"}`}>{custName}</p>}
//                     </div>
//                     <div className="flex flex-col items-end gap-1 ml-2 shrink-0">
//                       {unread > 0 && (
//                         <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#10c674] text-[#0b0b0f] text-[10px] font-bold flex items-center justify-center animate-pulse">
//                           {unread}
//                         </span>
//                       )}
//                       <span className="text-[10px] text-zinc-600">{lastMsg ? getTimeSince(lastMsg.timestamp) : ""}</span>
//                     </div>
//                   </div>
//                   <div className="flex items-center gap-1">
//                     {lastMsg?.sender === "admin" && (
//                       <span className="text-[10px] text-[#10c674]/60 font-medium shrink-0">You:</span>
//                     )}
//                     <p className={`text-[11px] truncate ${unread > 0 && lastMsg?.sender === "user" ? "text-zinc-200 font-medium" : "text-zinc-500"}`}>
//                       {lastMsg?.message || "No messages"}
//                     </p>
//                   </div>
//                 </button>
//               );
//             })}
//           </div>
//         </div>

//         {/* Chat Window */}
//         <div className="flex-1 flex flex-col overflow-hidden min-w-0">
//           {!selected ? (
//             <div className="flex-1 flex items-center justify-center">
//               <EmptyState icon={<MessageCircle size={28} />} title="Select a Ticket" message="Choose a support ticket to start replying" />
//             </div>
//           ) : (
//             <>
//               {/* Chat Header */}
//               <div className="flex items-center gap-3 p-4 border-b border-[#1c1c28]">
//                 <div className="w-9 h-9 rounded-full bg-[#10c674]/10 border border-[#10c674]/20 flex items-center justify-center">
//                   <MessageCircle size={16} className="text-[#10c674]" />
//                 </div>
//                 <div className="flex-1 min-w-0">
//                   <p className="font-mono font-semibold text-[#10c674] text-sm">{selected.orderId}</p>
//                   {orderNames[selected.orderId] && (
//                     <p className="text-xs text-zinc-400 truncate">{orderNames[selected.orderId]}</p>
//                   )}
//                 </div>
//                 <button
//                   onClick={() => setShowInfo(v => !v)}
//                   className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
//                     showInfo ? "bg-[#10c674]/10 border-[#10c674]/30 text-[#10c674]" : "border-[#1c1c28] text-zinc-400 hover:border-[#10c674]/30 hover:text-[#10c674]"
//                   }`}
//                   title="View order details">
//                   <Info size={14} /> Order Info
//                 </button>
//               </div>

//               {/* Messages */}
//               <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1 bg-[#0e0e16]"
//                 style={{ backgroundImage: "radial-gradient(circle at 1px 1px, #1c1c28 1px, transparent 0)", backgroundSize: "24px 24px" }}>
//                 {selected.messages.length === 0 ? (
//                   <div className="flex flex-col items-center justify-center h-full text-center gap-3">
//                     <div className="w-12 h-12 rounded-full bg-[#10c674]/10 border border-[#10c674]/20 flex items-center justify-center">
//                       <MessageCircle size={20} className="text-[#10c674]" />
//                     </div>
//                     <p className="text-zinc-500 text-sm">No messages yet</p>
//                   </div>
//                 ) : (() => {
//                   const grouped = selected.messages.reduce<{ sender: string; msgs: ChatMessage[] }[]>((acc, msg) => {
//                     const last = acc[acc.length - 1];
//                     if (last && last.sender === msg.sender) { last.msgs.push(msg); }
//                     else acc.push({ sender: msg.sender, msgs: [msg] });
//                     return acc;
//                   }, []);
//                   return grouped.map((group, gi) => {
//                     const isAdmin = group.sender === "admin";
//                     return (
//                       <div key={gi} className={`flex flex-col gap-0.5 mb-2 ${isAdmin ? "items-end" : "items-start"}`}>
//                         {group.msgs.map((msg, mi) => {
//                           const isFirst = mi === 0;
//                           const isLast  = mi === group.msgs.length - 1;
//                           return (
//                             <div key={msg.id} className={`flex items-end gap-1.5 ${isAdmin ? "flex-row-reverse" : "flex-row"}`}>
//                               <div className={`relative max-w-[72%] px-3.5 py-2 text-sm leading-relaxed break-words ${
//                                 isAdmin
//                                   ? `bg-[#10c674] text-[#0b0b0f] font-medium ${
//                                       isFirst && group.msgs.length > 1 ? "rounded-t-2xl rounded-bl-2xl rounded-br-md" :
//                                       isLast  && group.msgs.length > 1 ? "rounded-b-2xl rounded-tl-2xl rounded-br-sm" :
//                                       group.msgs.length === 1          ? "rounded-2xl rounded-br-sm" : "rounded-l-2xl rounded-r-md"
//                                     }`
//                                   : `bg-[#1e1e2e] border border-[#2a2a3a] text-white ${
//                                       isFirst && group.msgs.length > 1 ? "rounded-t-2xl rounded-br-2xl rounded-bl-md" :
//                                       isLast  && group.msgs.length > 1 ? "rounded-b-2xl rounded-tr-2xl rounded-bl-sm" :
//                                       group.msgs.length === 1          ? "rounded-2xl rounded-bl-sm" : "rounded-r-2xl rounded-l-md"
//                                     }`
//                               }`}>
//                                 {msg.message}
//                                 <span className={`flex items-center gap-1 float-right ml-3 mt-1 -mb-0.5 text-[10px] leading-none ${isAdmin ? "text-[#0b0b0f]/60" : "text-zinc-600"}`}>
//                                   {new Date(msg.timestamp).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })}
//                                   {isAdmin && (
//                                     msg.read
//                                       ? <CheckCheck size={11} className="text-[#0b0b0f]/70" />
//                                       : <Check size={11} className="text-[#0b0b0f]/50" />
//                                   )}
//                                 </span>
//                               </div>
//                             </div>
//                           );
//                         })}
//                       </div>
//                     );
//                   });
//                 })()}
//                 <div ref={bottomRef} />
//               </div>

//               {/* Reply Input */}
//               <div className="flex items-center gap-2 px-3 py-3 bg-[#13131c] border-t border-[#1c1c28]">
//                 <div className="w-7 h-7 rounded-full bg-[#10c674]/10 border border-[#10c674]/20 flex items-center justify-center shrink-0">
//                   <Shield size={12} className="text-[#10c674]" />
//                 </div>
//                 <input
//                   className="flex-1 bg-[#1e1e2e] border border-[#2a2a3a] rounded-full px-4 py-2.5 text-sm text-white placeholder-zinc-600 outline-none focus:border-[#10c674]/40 transition-colors"
//                   placeholder="Reply as admin..."
//                   value={reply} onChange={e => setReply(e.target.value)}
//                   onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendReply()} />
//                 <button
//                   onClick={sendReply}
//                   disabled={sending || !reply.trim()}
//                   className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all ${
//                     reply.trim() && !sending
//                       ? "bg-[#10c674] text-[#0b0b0f] hover:bg-[#0db866]"
//                       : "bg-[#1e1e2e] text-zinc-600 cursor-not-allowed"
//                   }`}>
//                   {sending ? <Spinner size={14} /> : <Send size={15} />}
//                 </button>
//               </div>
//             </>
//           )}
//         </div>

//         {/* Order Info Side Panel */}
//         {showInfo && selected && (
//           <OrderInfoPanel orderId={selected.orderId} onClose={() => setShowInfo(false)} />
//         )}
//       </div>
//     </div>
//   );
// }




// "use client";
// import { useState, useEffect, useRef, useCallback } from "react";
// import { MessageCircle, Send, RefreshCw, Shield, User, Search, Info, X, Clock } from "lucide-react";
// import { Spinner, EmptyState, StatusBadge } from "@/components/ui";
// import { useToast } from "@/components/ui/Toast";
// import { formatDate, getTimeSince, formatInr } from "@/lib/orderUtils";
// import type { ChatMessage, Order } from "@/types";

// interface TicketGroup { orderId: string; messages: ChatMessage[]; }

// // ── Order Info Panel ──────────────────────────────────────────────────────────
// function OrderInfoPanel({ orderId, onClose }: { orderId: string; onClose: () => void }) {
//   const [order, setOrder] = useState<Order | null>(null);
//   const [loading, setLoading] = useState(true);

//   useEffect(() => {
//     fetch(`/api/orders/${orderId}`)
//       .then(r => r.json())
//       .then(d => { if (d.success) setOrder(d.data); })
//       .finally(() => setLoading(false));
//   }, [orderId]);

//   return (
//     <div className="w-72 flex-shrink-0 card flex flex-col overflow-hidden border-l border-[#1c1c28] rounded-none rounded-r-xl">
//       <div className="flex items-center justify-between p-4 border-b border-[#1c1c28]">
//         <p className="font-semibold text-white text-sm">Order Info</p>
//         <button onClick={onClose} className="text-zinc-500 hover:text-white"><X size={16} /></button>
//       </div>
//       {loading ? (
//         <div className="flex justify-center pt-8"><Spinner /></div>
//       ) : !order ? (
//         <div className="p-4 text-zinc-500 text-sm text-center">Order not found</div>
//       ) : (
//         <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
//           <div className="bg-[#13131c] rounded-xl p-3 border border-[#1c1c28] space-y-2">
//             <p className="font-mono font-bold text-[#10c674]">{order.orderId}</p>
//             <div className="flex items-center justify-between">
//               <span className={`badge text-[10px] ${order.type === "buy" ? "text-[#10c674] bg-[#10c674]/10 border-[#10c674]/20" : "text-red-400 bg-red-400/10 border-red-400/20"}`}>{order.type}</span>
//               <StatusBadge status={order.status} />
//             </div>
//           </div>

//           {[
//             ["Customer",  order.name],
//             ["Email",     order.email],
//             ["Mobile",    order.mobile],
//             ["Crypto",    `${order.cryptoAmount} ${order.crypto}`],
//             ["Network",   order.network],
//             ["INR",       formatInr(order.inrAmount)],
//             ["Rate",      `₹${order.rate?.toLocaleString("en-IN")}`],
//             ["TX / Hash", order.txId],
//             ...(order.type === "buy"
//               ? [["Wallet", order.walletAddress || "—"]]
//               : [
//                   ["Bank",    order.bankName      || "—"],
//                   ["Account", order.accountNumber || "—"],
//                   ["IFSC",    order.ifsc          || "—"],
//                   ["UPI",     order.upiId         || "—"],
//                 ]),
//             ["Created",   formatDate(order.createdAt)],
//           ].map(([label, value]) => (
//             <div key={label} className="border-b border-[#1c1c28] pb-2 last:border-0">
//               <p className="text-zinc-500 text-[10px] uppercase tracking-wider">{label}</p>
//               <p className="text-white mt-0.5 break-all">{value}</p>
//             </div>
//           ))}

//           {order.adminMessage && (
//             <div className="bg-[#10c674]/5 border border-[#10c674]/20 rounded-lg p-2">
//               <p className="text-[10px] text-zinc-500 uppercase mb-0.5">Admin note</p>
//               <p className="text-white">{order.adminMessage}</p>
//             </div>
//           )}

//           <a href={`/admin/orders?search=${order.orderId}`}
//             className="btn-secondary w-full text-center text-xs py-2 block">
//             Open in Orders →
//           </a>
//         </div>
//       )}
//     </div>
//   );
// }

// // ── Main Page ─────────────────────────────────────────────────────────────────
// export default function AdminTicketsPage() {
//   const { error: toastError } = useToast();
//   const [tickets,  setTickets]  = useState<TicketGroup[]>([]);
//   const [loading,  setLoading]  = useState(true);
//   const [selected, setSelected] = useState<TicketGroup | null>(null);
//   const [reply,    setReply]    = useState("");
//   const [sending,  setSending]  = useState(false);
//   const [search,   setSearch]   = useState("");
//   const [showInfo, setShowInfo] = useState(false);
//   const [orderNames, setOrderNames] = useState<Record<string, string>>({});
//   const bottomRef = useRef<HTMLDivElement>(null);

//   const fetchTickets = useCallback(async () => {
//     setLoading(true);
//     try {
//       const res  = await fetch("/api/chat?all=true");
//       const data = await res.json();
//       if (data.success) {
//         const sorted = (data.data as TicketGroup[]).sort((a, b) => {
//           const aLast = a.messages[a.messages.length - 1]?.timestamp || "";
//           const bLast = b.messages[b.messages.length - 1]?.timestamp || "";
//           return bLast.localeCompare(aLast);
//         });
//         setTickets(sorted);
//         if (selected) {
//           const updated = sorted.find(t => t.orderId === selected.orderId);
//           if (updated) setSelected(updated);
//         }
//         // Fetch names for all order IDs
//         const ids = sorted.map(t => t.orderId).filter(id => !orderNames[id]);
//         for (const id of ids.slice(0, 20)) {
//           fetch(`/api/orders/${id}`).then(r => r.json()).then(d => {
//             if (d.success) setOrderNames(prev => ({ ...prev, [id]: d.data.name }));
//           }).catch(() => {});
//         }
//       }
//     } catch { toastError("Failed to load tickets"); }
//     finally { setLoading(false); }
//   }, [selected]);

//   useEffect(() => { fetchTickets(); }, []);

//   useEffect(() => {
//     if (!selected) return;
//     const interval = setInterval(fetchTickets, 8000);
//     return () => clearInterval(interval);
//   }, [selected, fetchTickets]);

//   useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [selected?.messages]);

//   const sendReply = async () => {
//     if (!reply.trim() || !selected || sending) return;
//     const text = reply.trim();
//     setReply("");
//     setSending(true);
//     try {
//       const res  = await fetch("/api/chat", {
//         method: "POST",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify({ orderId: selected.orderId, message: text, sender: "admin" }),
//       });
//       const data = await res.json();
//       if (data.success) setSelected(prev => prev ? { ...prev, messages: [...prev.messages, data.data] } : prev);
//       else toastError("Failed to send message");
//     } catch { toastError("Network error"); }
//     finally { setSending(false); }
//   };

//   const filteredTickets = tickets.filter(t =>
//     !search || t.orderId.toLowerCase().includes(search.toLowerCase()) ||
//     (orderNames[t.orderId] || "").toLowerCase().includes(search.toLowerCase())
//   );

//   return (
//     <div className="animate-fade-in" style={{ height: "calc(100vh - 8rem)" }}>
//       <div className="flex items-center justify-between mb-4">
//         <div>
//           <h1 className="font-display text-2xl font-bold text-white">Support Tickets</h1>
//           <p className="text-zinc-500 text-sm">{tickets.length} conversations</p>
//         </div>
//         <button onClick={fetchTickets} className="btn-ghost" disabled={loading}>
//           <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
//         </button>
//       </div>

//       <div className="flex h-[calc(100%-4rem)] gap-0 card overflow-hidden">
//         {/* Ticket List */}
//         <div className="w-72 flex-shrink-0 flex flex-col border-r border-[#1c1c28]">
//           <div className="p-3 border-b border-[#1c1c28]">
//             <div className="relative">
//               <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
//               <input className="input pl-8 text-xs py-2" placeholder="Search order / name..."
//                 value={search} onChange={e => setSearch(e.target.value)} />
//             </div>
//           </div>
//           <div className="flex-1 overflow-y-auto divide-y divide-[#1c1c28]">
//             {loading && tickets.length === 0 ? (
//               <div className="flex justify-center pt-8"><Spinner /></div>
//             ) : filteredTickets.length === 0 ? (
//               <div className="p-6 text-center text-zinc-600 text-sm">No tickets yet</div>
//             ) : filteredTickets.map(ticket => {
//               const lastMsg  = ticket.messages[ticket.messages.length - 1];
//               const unread   = ticket.messages.filter(m => m.sender === "user" && !m.read).length;
//               const custName = orderNames[ticket.orderId];
//               const isActive = selected?.orderId === ticket.orderId;
//               return (
//                 <button key={ticket.orderId} onClick={() => { setSelected(ticket); setShowInfo(false); }}
//                   className={`w-full text-left px-3 py-3.5 hover:bg-[#16161f] transition-colors relative ${
//                     isActive ? "bg-[#10c674]/8 border-r-2 border-[#10c674]" : ""
//                   }`}>
//                   {/* Unread indicator dot on left edge */}
//                   {unread > 0 && !isActive && (
//                     <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-[#10c674] rounded-r-full" />
//                   )}
//                   <div className="flex items-start justify-between mb-1">
//                     <div className="min-w-0 flex-1">
//                       <p className={`font-mono text-[11px] font-bold truncate ${unread > 0 ? "text-[#10c674]" : "text-[#10c674]/70"}`}>
//                         {ticket.orderId}
//                       </p>
//                       {custName && <p className={`text-xs truncate mt-0.5 ${unread > 0 ? "text-white font-semibold" : "text-zinc-300 font-medium"}`}>{custName}</p>}
//                     </div>
//                     <div className="flex flex-col items-end gap-1 ml-2 shrink-0">
//                       {unread > 0 && (
//                         <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#10c674] text-[#0b0b0f] text-[10px] font-bold flex items-center justify-center animate-pulse">
//                           {unread}
//                         </span>
//                       )}
//                       <span className="text-[10px] text-zinc-600">{lastMsg ? getTimeSince(lastMsg.timestamp) : ""}</span>
//                     </div>
//                   </div>
//                   <div className="flex items-center gap-1">
//                     {lastMsg?.sender === "admin" && (
//                       <span className="text-[10px] text-[#10c674]/60 font-medium shrink-0">You:</span>
//                     )}
//                     <p className={`text-[11px] truncate ${unread > 0 && lastMsg?.sender === "user" ? "text-zinc-200 font-medium" : "text-zinc-500"}`}>
//                       {lastMsg?.message || "No messages"}
//                     </p>
//                   </div>
//                 </button>
//               );
//             })}
//           </div>
//         </div>

//         {/* Chat Window */}
//         <div className="flex-1 flex flex-col overflow-hidden min-w-0">
//           {!selected ? (
//             <div className="flex-1 flex items-center justify-center">
//               <EmptyState icon={<MessageCircle size={28} />} title="Select a Ticket" message="Choose a support ticket to start replying" />
//             </div>
//           ) : (
//             <>
//               {/* Chat Header */}
//               <div className="flex items-center gap-3 p-4 border-b border-[#1c1c28]">
//                 <div className="w-9 h-9 rounded-full bg-[#10c674]/10 border border-[#10c674]/20 flex items-center justify-center">
//                   <MessageCircle size={16} className="text-[#10c674]" />
//                 </div>
//                 <div className="flex-1 min-w-0">
//                   <p className="font-mono font-semibold text-[#10c674] text-sm">{selected.orderId}</p>
//                   {orderNames[selected.orderId] && (
//                     <p className="text-xs text-zinc-400 truncate">{orderNames[selected.orderId]}</p>
//                   )}
//                 </div>
//                 <button
//                   onClick={() => setShowInfo(v => !v)}
//                   className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
//                     showInfo ? "bg-[#10c674]/10 border-[#10c674]/30 text-[#10c674]" : "border-[#1c1c28] text-zinc-400 hover:border-[#10c674]/30 hover:text-[#10c674]"
//                   }`}
//                   title="View order details">
//                   <Info size={14} /> Order Info
//                 </button>
//               </div>

//               {/* Messages */}
//               <div className="flex-1 overflow-y-auto p-4 space-y-4">
//                 {selected.messages.length === 0 ? (
//                   <div className="flex flex-col items-center justify-center h-full text-center">
//                     <MessageCircle size={36} className="text-zinc-600 mb-3" />
//                     <p className="text-zinc-500 text-sm">No messages yet</p>
//                   </div>
//                 ) : selected.messages.map((msg, i) => {
//                   const isAdmin = msg.sender === "admin";
//                   const prevMsg = selected.messages[i - 1];
//                   const showAvatar = !prevMsg || prevMsg.sender !== msg.sender;
//                   return (
//                     <div key={msg.id} className={`flex gap-2.5 ${isAdmin ? "justify-end" : "justify-start"}`}>
//                       {!isAdmin && (
//                         <div className={`w-7 h-7 rounded-full bg-[#16161f] border border-[#1c1c28] flex items-center justify-center shrink-0 mt-1 transition-opacity ${showAvatar ? "opacity-100" : "opacity-0"}`}>
//                           <User size={12} className="text-zinc-400" />
//                         </div>
//                       )}
//                       <div className={`max-w-[68%] flex flex-col gap-1 ${isAdmin ? "items-end" : "items-start"}`}>
//                         {showAvatar && (
//                           <span className={`text-[10px] font-semibold uppercase tracking-wider px-1 ${isAdmin ? "text-[#10c674]" : "text-zinc-500"}`}>
//                             {isAdmin ? "You (Admin)" : (orderNames[selected.orderId] || "Customer")}
//                           </span>
//                         )}
//                         <div className={`px-3.5 py-2.5 text-sm leading-relaxed ${
//                           isAdmin
//                             ? "bg-[#10c674] text-[#0b0b0f] font-medium rounded-2xl rounded-br-md shadow-sm shadow-[#10c674]/20"
//                             : "bg-[#16161f] border border-[#1c1c28] text-white rounded-2xl rounded-bl-md"
//                         }`}>{msg.message}</div>
//                         <div className={`flex items-center gap-1.5 px-1 ${isAdmin ? "flex-row-reverse" : ""}`}>
//                           <span className="text-[10px] text-zinc-600">{formatDate(msg.timestamp)}</span>
//                           {isAdmin && (
//                             <span className={`text-[10px] font-medium ${msg.read ? "text-[#10c674]" : "text-zinc-600"}`}>
//                               {msg.read ? "✓✓ Seen" : "✓ Sent"}
//                             </span>
//                           )}
//                         </div>
//                       </div>
//                       {isAdmin && (
//                         <div className={`w-7 h-7 rounded-full bg-[#10c674]/10 border border-[#10c674]/20 flex items-center justify-center shrink-0 mt-1 transition-opacity ${showAvatar ? "opacity-100" : "opacity-0"}`}>
//                           <Shield size={12} className="text-[#10c674]" />
//                         </div>
//                       )}
//                     </div>
//                   );
//                 })}
//                 <div ref={bottomRef} />
//               </div>

//               {/* Reply Input */}
//               <div className="p-4 border-t border-[#1c1c28] bg-[#0e0e16]">
//                 <div className="flex gap-2 items-center bg-[#16161f] border border-[#1c1c28] rounded-xl px-3 py-2 focus-within:border-[#10c674]/40 transition-colors">
//                   <div className="w-6 h-6 rounded-full bg-[#10c674]/10 border border-[#10c674]/20 flex items-center justify-center shrink-0">
//                     <Shield size={11} className="text-[#10c674]" />
//                   </div>
//                   <input className="flex-1 bg-transparent text-sm text-white placeholder-zinc-600 outline-none py-1"
//                     placeholder="Type your reply as admin..."
//                     value={reply} onChange={e => setReply(e.target.value)}
//                     onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendReply()} />
//                   <button
//                     className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
//                       reply.trim() && !sending
//                         ? "bg-[#10c674] text-[#0b0b0f] hover:bg-[#0db866]"
//                         : "bg-[#1c1c28] text-zinc-600 cursor-not-allowed"
//                     }`}
//                     onClick={sendReply} disabled={sending || !reply.trim()}>
//                     {sending ? <Spinner size={13} /> : <><Send size={13} /> Send</>}
//                   </button>
//                 </div>
//                 <p className="text-[10px] text-zinc-700 mt-1.5 ml-1">Press Enter to send</p>
//               </div>
//             </>
//           )}
//         </div>

//         {/* Order Info Side Panel */}
//         {showInfo && selected && (
//           <OrderInfoPanel orderId={selected.orderId} onClose={() => setShowInfo(false)} />
//         )}
//       </div>
//     </div>
//   );
// }






// "use client";
// import { useState, useEffect, useRef, useCallback } from "react";
// import { MessageCircle, Send, RefreshCw, Shield, User, Search, Info, X, Clock } from "lucide-react";
// import { Spinner, EmptyState, StatusBadge } from "@/components/ui";
// import { useToast } from "@/components/ui/Toast";
// import { formatDate, getTimeSince, formatInr } from "@/lib/orderUtils";
// import type { ChatMessage, Order } from "@/types";

// interface TicketGroup { orderId: string; messages: ChatMessage[]; }

// // ── Order Info Panel ──────────────────────────────────────────────────────────
// function OrderInfoPanel({ orderId, onClose }: { orderId: string; onClose: () => void }) {
//   const [order, setOrder] = useState<Order | null>(null);
//   const [loading, setLoading] = useState(true);

//   useEffect(() => {
//     fetch(`/api/orders/${orderId}`)
//       .then(r => r.json())
//       .then(d => { if (d.success) setOrder(d.data); })
//       .finally(() => setLoading(false));
//   }, [orderId]);

//   return (
//     <div className="w-72 flex-shrink-0 card flex flex-col overflow-hidden border-l border-[#1c1c28] rounded-none rounded-r-xl">
//       <div className="flex items-center justify-between p-4 border-b border-[#1c1c28]">
//         <p className="font-semibold text-white text-sm">Order Info</p>
//         <button onClick={onClose} className="text-zinc-500 hover:text-white"><X size={16} /></button>
//       </div>
//       {loading ? (
//         <div className="flex justify-center pt-8"><Spinner /></div>
//       ) : !order ? (
//         <div className="p-4 text-zinc-500 text-sm text-center">Order not found</div>
//       ) : (
//         <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
//           <div className="bg-[#13131c] rounded-xl p-3 border border-[#1c1c28] space-y-2">
//             <p className="font-mono font-bold text-[#10c674]">{order.orderId}</p>
//             <div className="flex items-center justify-between">
//               <span className={`badge text-[10px] ${order.type === "buy" ? "text-[#10c674] bg-[#10c674]/10 border-[#10c674]/20" : "text-red-400 bg-red-400/10 border-red-400/20"}`}>{order.type}</span>
//               <StatusBadge status={order.status} />
//             </div>
//           </div>

//           {[
//             ["Customer",  order.name],
//             ["Email",     order.email],
//             ["Mobile",    order.mobile],
//             ["Crypto",    `${order.cryptoAmount} ${order.crypto}`],
//             ["Network",   order.network],
//             ["INR",       formatInr(order.inrAmount)],
//             ["Rate",      `₹${order.rate?.toLocaleString("en-IN")}`],
//             ["TX / Hash", order.txId],
//             ...(order.type === "buy"
//               ? [["Wallet", order.walletAddress || "—"]]
//               : [
//                   ["Bank",    order.bankName      || "—"],
//                   ["Account", order.accountNumber || "—"],
//                   ["IFSC",    order.ifsc          || "—"],
//                   ["UPI",     order.upiId         || "—"],
//                 ]),
//             ["Created",   formatDate(order.createdAt)],
//           ].map(([label, value]) => (
//             <div key={label} className="border-b border-[#1c1c28] pb-2 last:border-0">
//               <p className="text-zinc-500 text-[10px] uppercase tracking-wider">{label}</p>
//               <p className="text-white mt-0.5 break-all">{value}</p>
//             </div>
//           ))}

//           {order.adminMessage && (
//             <div className="bg-[#10c674]/5 border border-[#10c674]/20 rounded-lg p-2">
//               <p className="text-[10px] text-zinc-500 uppercase mb-0.5">Admin note</p>
//               <p className="text-white">{order.adminMessage}</p>
//             </div>
//           )}

//           <a href={`/admin/orders?search=${order.orderId}`}
//             className="btn-secondary w-full text-center text-xs py-2 block">
//             Open in Orders →
//           </a>
//         </div>
//       )}
//     </div>
//   );
// }

// // ── Main Page ─────────────────────────────────────────────────────────────────
// export default function AdminTicketsPage() {
//   const { error: toastError } = useToast();
//   const [tickets,  setTickets]  = useState<TicketGroup[]>([]);
//   const [loading,  setLoading]  = useState(true);
//   const [selected, setSelected] = useState<TicketGroup | null>(null);
//   const [reply,    setReply]    = useState("");
//   const [sending,  setSending]  = useState(false);
//   const [search,   setSearch]   = useState("");
//   const [showInfo, setShowInfo] = useState(false);
//   const [orderNames, setOrderNames] = useState<Record<string, string>>({});
//   const bottomRef = useRef<HTMLDivElement>(null);

//   const fetchTickets = useCallback(async () => {
//     setLoading(true);
//     try {
//       const res  = await fetch("/api/chat?all=true");
//       const data = await res.json();
//       if (data.success) {
//         const sorted = (data.data as TicketGroup[]).sort((a, b) => {
//           const aLast = a.messages[a.messages.length - 1]?.timestamp || "";
//           const bLast = b.messages[b.messages.length - 1]?.timestamp || "";
//           return bLast.localeCompare(aLast);
//         });
//         setTickets(sorted);
//         if (selected) {
//           const updated = sorted.find(t => t.orderId === selected.orderId);
//           if (updated) setSelected(updated);
//         }
//         // Fetch names for all order IDs
//         const ids = sorted.map(t => t.orderId).filter(id => !orderNames[id]);
//         for (const id of ids.slice(0, 20)) {
//           fetch(`/api/orders/${id}`).then(r => r.json()).then(d => {
//             if (d.success) setOrderNames(prev => ({ ...prev, [id]: d.data.name }));
//           }).catch(() => {});
//         }
//       }
//     } catch { toastError("Failed to load tickets"); }
//     finally { setLoading(false); }
//   }, [selected]);

//   useEffect(() => { fetchTickets(); }, []);

//   useEffect(() => {
//     if (!selected) return;
//     const interval = setInterval(fetchTickets, 8000);
//     return () => clearInterval(interval);
//   }, [selected, fetchTickets]);

//   useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [selected?.messages]);

//   const sendReply = async () => {
//     if (!reply.trim() || !selected || sending) return;
//     const text = reply.trim();
//     setReply("");
//     setSending(true);
//     try {
//       const res  = await fetch("/api/chat", {
//         method: "POST",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify({ orderId: selected.orderId, message: text, sender: "admin" }),
//       });
//       const data = await res.json();
//       if (data.success) setSelected(prev => prev ? { ...prev, messages: [...prev.messages, data.data] } : prev);
//       else toastError("Failed to send message");
//     } catch { toastError("Network error"); }
//     finally { setSending(false); }
//   };

//   const filteredTickets = tickets.filter(t =>
//     !search || t.orderId.toLowerCase().includes(search.toLowerCase()) ||
//     (orderNames[t.orderId] || "").toLowerCase().includes(search.toLowerCase())
//   );

//   return (
//     <div className="animate-fade-in" style={{ height: "calc(100vh - 8rem)" }}>
//       <div className="flex items-center justify-between mb-4">
//         <div>
//           <h1 className="font-display text-2xl font-bold text-white">Support Tickets</h1>
//           <p className="text-zinc-500 text-sm">{tickets.length} conversations</p>
//         </div>
//         <button onClick={fetchTickets} className="btn-ghost" disabled={loading}>
//           <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
//         </button>
//       </div>

//       <div className="flex h-[calc(100%-4rem)] gap-0 card overflow-hidden">
//         {/* Ticket List */}
//         <div className="w-72 flex-shrink-0 flex flex-col border-r border-[#1c1c28]">
//           <div className="p-3 border-b border-[#1c1c28]">
//             <div className="relative">
//               <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
//               <input className="input pl-8 text-xs py-2" placeholder="Search order / name..."
//                 value={search} onChange={e => setSearch(e.target.value)} />
//             </div>
//           </div>
//           <div className="flex-1 overflow-y-auto divide-y divide-[#1c1c28]">
//             {loading && tickets.length === 0 ? (
//               <div className="flex justify-center pt-8"><Spinner /></div>
//             ) : filteredTickets.length === 0 ? (
//               <div className="p-6 text-center text-zinc-600 text-sm">No tickets yet</div>
//             ) : filteredTickets.map(ticket => {
//               const lastMsg  = ticket.messages[ticket.messages.length - 1];
//               const unread   = ticket.messages.filter(m => m.sender === "user" && !m.read).length;
//               const custName = orderNames[ticket.orderId];
//               return (
//                 <button key={ticket.orderId} onClick={() => { setSelected(ticket); setShowInfo(false); }}
//                   className={`w-full text-left p-3 hover:bg-[#16161f] transition-colors ${
//                     selected?.orderId === ticket.orderId ? "bg-[#10c674]/5 border-r-2 border-[#10c674]" : ""
//                   }`}>
//                   <div className="flex items-start justify-between mb-0.5">
//                     <div className="min-w-0 flex-1">
//                       <p className="font-mono text-xs font-bold text-[#10c674] truncate">{ticket.orderId}</p>
//                       {custName && <p className="text-xs text-white truncate font-medium">{custName}</p>}
//                     </div>
//                     {unread > 0 && (
//                       <span className="w-5 h-5 rounded-full bg-[#10c674] text-[#0b0b0f] text-[10px] font-bold flex items-center justify-center shrink-0 ml-1">
//                         {unread}
//                       </span>
//                     )}
//                   </div>
//                   <p className="text-[11px] text-zinc-400 truncate">{lastMsg?.message || "No messages"}</p>
//                   <p className="text-[10px] text-zinc-600 mt-0.5">{lastMsg ? getTimeSince(lastMsg.timestamp) : ""}</p>
//                 </button>
//               );
//             })}
//           </div>
//         </div>

//         {/* Chat Window */}
//         <div className="flex-1 flex flex-col overflow-hidden min-w-0">
//           {!selected ? (
//             <div className="flex-1 flex items-center justify-center">
//               <EmptyState icon={<MessageCircle size={28} />} title="Select a Ticket" message="Choose a support ticket to start replying" />
//             </div>
//           ) : (
//             <>
//               {/* Chat Header */}
//               <div className="flex items-center gap-3 p-4 border-b border-[#1c1c28]">
//                 <div className="w-9 h-9 rounded-full bg-[#10c674]/10 border border-[#10c674]/20 flex items-center justify-center">
//                   <MessageCircle size={16} className="text-[#10c674]" />
//                 </div>
//                 <div className="flex-1 min-w-0">
//                   <p className="font-mono font-semibold text-[#10c674] text-sm">{selected.orderId}</p>
//                   {orderNames[selected.orderId] && (
//                     <p className="text-xs text-zinc-400 truncate">{orderNames[selected.orderId]}</p>
//                   )}
//                 </div>
//                 <button
//                   onClick={() => setShowInfo(v => !v)}
//                   className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
//                     showInfo ? "bg-[#10c674]/10 border-[#10c674]/30 text-[#10c674]" : "border-[#1c1c28] text-zinc-400 hover:border-[#10c674]/30 hover:text-[#10c674]"
//                   }`}
//                   title="View order details">
//                   <Info size={14} /> Order Info
//                 </button>
//               </div>

//               {/* Messages */}
//               <div className="flex-1 overflow-y-auto p-4 space-y-3">
//                 {selected.messages.length === 0 ? (
//                   <div className="flex flex-col items-center justify-center h-full text-center">
//                     <MessageCircle size={36} className="text-zinc-600 mb-3" />
//                     <p className="text-zinc-500 text-sm">No messages yet</p>
//                   </div>
//                 ) : selected.messages.map(msg => (
//                   <div key={msg.id} className={`flex gap-2 ${msg.sender === "admin" ? "justify-end" : "justify-start"}`}>
//                     {msg.sender === "user" && (
//                       <div className="w-7 h-7 rounded-full bg-[#16161f] border border-[#1c1c28] flex items-center justify-center shrink-0 mt-1">
//                         <User size={12} className="text-zinc-400" />
//                       </div>
//                     )}
//                     <div className={`max-w-[70%] flex flex-col gap-1 ${msg.sender === "admin" ? "items-end" : "items-start"}`}>
//                       <div className={`px-3.5 py-2.5 rounded-2xl text-sm ${
//                         msg.sender === "admin"
//                           ? "bg-[#10c674] text-[#0b0b0f] font-medium rounded-br-sm"
//                           : "bg-[#16161f] border border-[#1c1c28] text-white rounded-bl-sm"
//                       }`}>{msg.message}</div>
//                       <span className="text-[10px] text-zinc-600">{formatDate(msg.timestamp)}</span>
//                     </div>
//                     {msg.sender === "admin" && (
//                       <div className="w-7 h-7 rounded-full bg-[#10c674]/10 border border-[#10c674]/20 flex items-center justify-center shrink-0 mt-1">
//                         <Shield size={12} className="text-[#10c674]" />
//                       </div>
//                     )}
//                   </div>
//                 ))}
//                 <div ref={bottomRef} />
//               </div>

//               {/* Reply Input */}
//               <div className="p-4 border-t border-[#1c1c28]">
//                 <div className="flex gap-2">
//                   <input className="input flex-1 text-sm" placeholder="Type your reply..."
//                     value={reply} onChange={e => setReply(e.target.value)}
//                     onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendReply()} />
//                   <button className="btn-primary px-4" onClick={sendReply} disabled={sending || !reply.trim()}>
//                     {sending ? <Spinner size={16} /> : <Send size={16} />}
//                   </button>
//                 </div>
//               </div>
//             </>
//           )}
//         </div>

//         {/* Order Info Side Panel */}
//         {showInfo && selected && (
//           <OrderInfoPanel orderId={selected.orderId} onClose={() => setShowInfo(false)} />
//         )}
//       </div>
//     </div>
//   );
// }
