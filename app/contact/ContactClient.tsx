"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { Send, MessageCircle, Shield, Hash, FileText, XCircle, ChevronLeft, Check, CheckCheck } from "lucide-react";
import { Spinner } from "@/components/ui";
import { formatDate } from "@/lib/orderUtils";
import type { ChatMessage } from "@/types";
import { useToast } from "@/components/ui/Toast";

type FindMethod = "orderId" | "txHash";

export default function ContactClient() {
  const params = useSearchParams();
  const { error: toastError } = useToast();

  const [findMethod, setFindMethod]         = useState<FindMethod>("orderId");
  const [orderIdInput, setOrderIdInput]     = useState(params.get("orderId") || "");
  const [txHashInput, setTxHashInput]       = useState("");
  const [verifiedOrderId, setVerifiedOrderId] = useState<string | null>(null);
  const [verifying, setVerifying]           = useState(false);
  const [verifyError, setVerifyError]       = useState<string | null>(null);
  const [messages, setMessages]             = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage]         = useState("");
  const [sending, setSending]               = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [isTyping, setIsTyping]             = useState(false);
  const bottomRef   = useRef<HTMLDivElement>(null);
  const inputRef    = useRef<HTMLInputElement>(null);
  const prevCountRef = useRef(0);

  const loadMessages = useCallback(async (orderId: string) => {
    try {
      const res  = await fetch(`/api/chat?orderId=${orderId}`);
      const data = await res.json();
      if (data.success) {
        const msgs: ChatMessage[] = data.data;
        // Show typing indicator briefly if new admin message arrived
        if (msgs.length > prevCountRef.current) {
          const newest = msgs[msgs.length - 1];
          if (newest?.sender === "admin" && msgs.length > prevCountRef.current) {
            setIsTyping(false);
          }
        }
        prevCountRef.current = msgs.length;
        setMessages(msgs);
      }
    } catch {}
  }, []);

  useEffect(() => {
    const id = params.get("orderId");
    if (id) verifyByOrderId(id);
  }, []);

  useEffect(() => {
    if (!verifiedOrderId) return;
    const interval = setInterval(() => loadMessages(verifiedOrderId), 5000);
    return () => clearInterval(interval);
  }, [verifiedOrderId, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const verifyByOrderId = async (id: string) => {
    const cleanId = id.trim().toUpperCase();
    if (!cleanId) return;
    setVerifying(true); setVerifyError(null);
    try {
      const res  = await fetch(`/api/orders/${cleanId}`);
      const data = await res.json();
      if (data.success) {
        setVerifiedOrderId(cleanId);
        setLoadingMessages(true);
        await loadMessages(cleanId);
        setLoadingMessages(false);
        setTimeout(() => inputRef.current?.focus(), 100);
      } else {
        setVerifyError("Order not found. Check your Order ID and try again.");
      }
    } catch { setVerifyError("Network error. Please try again."); }
    finally { setVerifying(false); }
  };

  const verifyByTxHash = async () => {
    const clean = txHashInput.trim();
    if (!clean) return;
    setVerifying(true); setVerifyError(null);
    try {
      const res  = await fetch(`/api/find-order?txId=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (data.success) {
        const orderId = data.data.orderId;
        setVerifiedOrderId(orderId);
        setLoadingMessages(true);
        await loadMessages(orderId);
        setLoadingMessages(false);
      } else {
        setVerifyError("No order found for this transaction hash / ID.");
      }
    } catch { setVerifyError("Network error. Please try again."); }
    finally { setVerifying(false); }
  };

  const sendMessage = async () => {
    if (!newMessage.trim() || !verifiedOrderId || sending) return;
    const text = newMessage.trim();
    setNewMessage("");
    setSending(true);
    // Optimistic update
    const temp: ChatMessage = { id: `tmp-${Date.now()}`, orderId: verifiedOrderId, sender: "user", message: text, timestamp: new Date().toISOString(), read: false };
    setMessages(prev => [...prev, temp]);
    try {
      const res  = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: verifiedOrderId, message: text }),
      });
      const data = await res.json();
      if (data.success) {
        setMessages(prev => prev.map(m => m.id === temp.id ? data.data : m));
      } else {
        setMessages(prev => prev.filter(m => m.id !== temp.id));
        toastError("Failed to send message");
      }
    } catch {
      setMessages(prev => prev.filter(m => m.id !== temp.id));
      toastError("Network error");
    }
    finally { setSending(false); inputRef.current?.focus(); }
  };

  // Group messages: consecutive same-sender = group
  const grouped = messages.reduce<{ sender: string; msgs: ChatMessage[] }[]>((acc, msg) => {
    const last = acc[acc.length - 1];
    if (last && last.sender === msg.sender) { last.msgs.push(msg); }
    else acc.push({ sender: msg.sender, msgs: [msg] });
    return acc;
  }, []);

  return (
    <div className="page-container max-w-lg mx-auto px-4">

      {!verifiedOrderId ? (
        /* ── Find Order Screen ── */
        <div className="animate-fade-in">
          <div className="mb-8 text-center">
            <div className="w-16 h-16 rounded-2xl bg-[#10c674]/10 border border-[#10c674]/20 flex items-center justify-center mx-auto mb-4">
              <MessageCircle size={28} className="text-[#10c674]" />
            </div>
            <h1 className="font-display font-bold text-white text-2xl mb-1">Contact Support</h1>
            <p className="text-zinc-500 text-sm">Enter your order details to start chatting</p>
          </div>

          <div className="card p-6">
            <div className="flex gap-1 mb-5 bg-[#0b0b0f] p-1 rounded-xl border border-[#1c1c28]">
              {(["orderId", "txHash"] as FindMethod[]).map(m => (
                <button key={m} onClick={() => { setFindMethod(m); setVerifyError(null); }}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                    findMethod === m ? "bg-[#10c674]/10 text-[#10c674] border border-[#10c674]/20" : "text-zinc-400 hover:text-white"
                  }`}>
                  {m === "orderId" ? <><FileText size={13} /> Order ID</> : <><Hash size={13} /> TX Hash / UTR</>}
                </button>
              ))}
            </div>

            {findMethod === "orderId" ? (
              <div className="space-y-3">
                <div className="relative">
                  <FileText size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                  <input className="input pl-9 font-mono uppercase tracking-wider" placeholder="ORD-XXXXXXXX"
                    value={orderIdInput} onChange={e => setOrderIdInput(e.target.value.toUpperCase())}
                    onKeyDown={e => e.key === "Enter" && verifyByOrderId(orderIdInput)} />
                </div>
                <button className="btn-primary w-full" onClick={() => verifyByOrderId(orderIdInput)} disabled={verifying || !orderIdInput}>
                  {verifying ? <><Spinner size={16} /> Verifying...</> : "Open Chat →"}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-[11px] text-zinc-500">
                  <span className="text-[#10c674]">Buyer</span>: payment UTR &nbsp;|&nbsp; <span className="text-blue-400">Seller</span>: blockchain TX hash
                </p>
                <div className="relative">
                  <Hash size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                  <input className="input pl-9 font-mono text-xs" placeholder="0x... or UTR1234567890"
                    value={txHashInput} onChange={e => setTxHashInput(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && verifyByTxHash()} />
                </div>
                <button className="btn-primary w-full" onClick={verifyByTxHash} disabled={verifying || !txHashInput.trim()}>
                  {verifying ? <><Spinner size={16} /> Finding...</> : "Find & Open Chat →"}
                </button>
              </div>
            )}

            {verifyError && (
              <div className="flex items-start gap-2 mt-4 p-3 rounded-xl bg-red-500/5 border border-red-500/20 text-red-400 text-xs">
                <XCircle size={14} className="shrink-0 mt-0.5" />{verifyError}
              </div>
            )}

            <p className="text-xs text-zinc-600 mt-5 text-center">
              No order yet? <a href="/buy" className="text-[#10c674] hover:underline">Buy or sell crypto first</a>.
            </p>
          </div>
        </div>
      ) : (
        /* ── WhatsApp-style Chat ── */
        <div className="animate-slide-up flex flex-col rounded-2xl overflow-hidden border border-[#1c1c28]" style={{ height: "calc(100vh - 10rem)" }}>

          {/* Header */}
          <div className="flex items-center gap-3 px-4 py-3 bg-[#13131c] border-b border-[#1c1c28]">
            <button onClick={() => { setVerifiedOrderId(null); setMessages([]); }}
              className="text-zinc-400 hover:text-white transition-colors mr-1">
              <ChevronLeft size={20} />
            </button>
            <div className="w-9 h-9 rounded-full bg-[#10c674]/15 border border-[#10c674]/25 flex items-center justify-center shrink-0">
              <Shield size={16} className="text-[#10c674]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-white text-sm leading-tight">Support Team</p>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10c674]" />
                <span className="text-[11px] text-[#10c674]">Online</span>
                <span className="text-[11px] text-zinc-600">· {verifiedOrderId}</span>
              </div>
            </div>
          </div>

          {/* Chat background */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1 bg-[#0e0e16]"
            style={{ backgroundImage: "radial-gradient(circle at 1px 1px, #1c1c28 1px, transparent 0)", backgroundSize: "24px 24px" }}>
            {loadingMessages ? (
              <div className="flex justify-center pt-12"><Spinner /></div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center gap-3 py-12">
                <div className="w-14 h-14 rounded-full bg-[#10c674]/10 border border-[#10c674]/20 flex items-center justify-center">
                  <MessageCircle size={24} className="text-[#10c674]" />
                </div>
                <div>
                  <p className="text-white font-medium text-sm">Start the conversation</p>
                  <p className="text-zinc-500 text-xs mt-1">Our support team will reply shortly</p>
                </div>
              </div>
            ) : grouped.map((group, gi) => {
              // User page: user = RIGHT (green), admin = LEFT (dark)
              const onRight = group.sender === "user";
              return (
                <div key={gi} className={`flex flex-col gap-0.5 mb-3 ${onRight ? "items-end" : "items-start"}`}>
                  <span className={`text-[10px] font-semibold uppercase tracking-wider px-1 mb-0.5 ${onRight ? "text-[#10c674]/70" : "text-zinc-500"}`}>
                    {onRight ? "You" : "Support Team"}
                  </span>
                  {group.msgs.map((msg, mi) => {
                    const single  = group.msgs.length === 1;
                    const isFirst = mi === 0;
                    const isLast  = mi === group.msgs.length - 1;
                    const shape = onRight
                      ? single   ? "rounded-2xl rounded-br-sm"
                        : isFirst ? "rounded-t-2xl rounded-l-2xl rounded-br-md rounded-bl-2xl"
                        : isLast  ? "rounded-b-2xl rounded-l-2xl rounded-tr-2xl rounded-br-sm"
                        : "rounded-l-2xl rounded-r-md"
                      : single   ? "rounded-2xl rounded-bl-sm"
                        : isFirst ? "rounded-t-2xl rounded-r-2xl rounded-bl-md rounded-br-2xl"
                        : isLast  ? "rounded-b-2xl rounded-r-2xl rounded-tl-2xl rounded-bl-sm"
                        : "rounded-r-2xl rounded-l-md";
                    return (
                      <div key={msg.id} className={`flex items-end ${onRight ? "flex-row-reverse" : "flex-row"}`}>
                        <div className={`max-w-[78%] px-3.5 py-2 text-sm leading-relaxed break-words ${shape} ${
                          onRight
                            ? "bg-[#10c674] text-[#0b0b0f] font-medium"
                            : "bg-[#1e1e2e] border border-[#2a2a3a] text-white"
                        }`}>
                          {msg.message}
                          <span className={`flex items-center gap-1 float-right ml-3 mt-1 -mb-0.5 text-[10px] leading-none ${onRight ? "text-[#0b0b0f]/55" : "text-zinc-600"}`}>
                            {new Date(msg.timestamp).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })}
                            {onRight && (
                              msg.read
                                ? <CheckCheck size={12} className="text-[#0b0b0f]/70" />
                                : <Check size={12} className="text-[#0b0b0f]/50" />
                            )}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {/* Typing indicator */}
            {isTyping && (
              <div className="flex items-end gap-1.5">
                <div className="bg-[#1e1e2e] border border-[#2a2a3a] rounded-2xl rounded-bl-sm px-4 py-3">
                  <div className="flex gap-1 items-center h-4">
                    {[0, 1, 2].map(i => (
                      <span key={i} className="w-1.5 h-1.5 rounded-full bg-zinc-500 animate-bounce"
                        style={{ animationDelay: `${i * 0.15}s` }} />
                    ))}
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input bar */}
          <div className="flex items-center gap-2 px-3 py-3 bg-[#13131c] border-t border-[#1c1c28]">
            <input ref={inputRef}
              className="flex-1 bg-[#1e1e2e] border border-[#2a2a3a] rounded-full px-4 py-2.5 text-sm text-white placeholder-zinc-600 outline-none focus:border-[#10c674]/40 transition-colors"
              placeholder="Type a message..."
              value={newMessage} onChange={e => setNewMessage(e.target.value)}
              onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendMessage()}
              maxLength={500} />
            <button
              onClick={sendMessage}
              disabled={sending || !newMessage.trim()}
              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all ${
                newMessage.trim() && !sending
                  ? "bg-[#10c674] text-[#0b0b0f] hover:bg-[#0db866] scale-100"
                  : "bg-[#1e1e2e] text-zinc-600 cursor-not-allowed scale-95"
              }`}>
              {sending ? <Spinner size={16} /> : <Send size={16} />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}











// "use client";
// import { useState, useEffect, useRef, useCallback } from "react";
// import { useSearchParams } from "next/navigation";
// import { Send, MessageCircle, Shield, Hash, FileText, XCircle, ChevronLeft, Check, CheckCheck } from "lucide-react";
// import { Spinner } from "@/components/ui";
// import { formatDate } from "@/lib/orderUtils";
// import type { ChatMessage } from "@/types";
// import { useToast } from "@/components/ui/Toast";

// type FindMethod = "orderId" | "txHash";

// export default function ContactClient() {
//   const params = useSearchParams();
//   const { error: toastError } = useToast();

//   const [findMethod, setFindMethod]         = useState<FindMethod>("orderId");
//   const [orderIdInput, setOrderIdInput]     = useState(params.get("orderId") || "");
//   const [txHashInput, setTxHashInput]       = useState("");
//   const [verifiedOrderId, setVerifiedOrderId] = useState<string | null>(null);
//   const [verifying, setVerifying]           = useState(false);
//   const [verifyError, setVerifyError]       = useState<string | null>(null);
//   const [messages, setMessages]             = useState<ChatMessage[]>([]);
//   const [newMessage, setNewMessage]         = useState("");
//   const [sending, setSending]               = useState(false);
//   const [loadingMessages, setLoadingMessages] = useState(false);
//   const [isTyping, setIsTyping]             = useState(false);
//   const bottomRef   = useRef<HTMLDivElement>(null);
//   const inputRef    = useRef<HTMLInputElement>(null);
//   const prevCountRef = useRef(0);

//   const loadMessages = useCallback(async (orderId: string) => {
//     try {
//       const res  = await fetch(`/api/chat?orderId=${orderId}`);
//       const data = await res.json();
//       if (data.success) {
//         const msgs: ChatMessage[] = data.data;
//         // Show typing indicator briefly if new admin message arrived
//         if (msgs.length > prevCountRef.current) {
//           const newest = msgs[msgs.length - 1];
//           if (newest?.sender === "admin" && msgs.length > prevCountRef.current) {
//             setIsTyping(false);
//           }
//         }
//         prevCountRef.current = msgs.length;
//         setMessages(msgs);
//       }
//     } catch {}
//   }, []);

//   useEffect(() => {
//     const id = params.get("orderId");
//     if (id) verifyByOrderId(id);
//   }, []);

//   useEffect(() => {
//     if (!verifiedOrderId) return;
//     const interval = setInterval(() => loadMessages(verifiedOrderId), 5000);
//     return () => clearInterval(interval);
//   }, [verifiedOrderId, loadMessages]);

//   useEffect(() => {
//     bottomRef.current?.scrollIntoView({ behavior: "smooth" });
//   }, [messages, isTyping]);

//   const verifyByOrderId = async (id: string) => {
//     const cleanId = id.trim().toUpperCase();
//     if (!cleanId) return;
//     setVerifying(true); setVerifyError(null);
//     try {
//       const res  = await fetch(`/api/orders/${cleanId}`);
//       const data = await res.json();
//       if (data.success) {
//         setVerifiedOrderId(cleanId);
//         setLoadingMessages(true);
//         await loadMessages(cleanId);
//         setLoadingMessages(false);
//         setTimeout(() => inputRef.current?.focus(), 100);
//       } else {
//         setVerifyError("Order not found. Check your Order ID and try again.");
//       }
//     } catch { setVerifyError("Network error. Please try again."); }
//     finally { setVerifying(false); }
//   };

//   const verifyByTxHash = async () => {
//     const clean = txHashInput.trim();
//     if (!clean) return;
//     setVerifying(true); setVerifyError(null);
//     try {
//       const res  = await fetch(`/api/find-order?txId=${encodeURIComponent(clean)}`);
//       const data = await res.json();
//       if (data.success) {
//         const orderId = data.data.orderId;
//         setVerifiedOrderId(orderId);
//         setLoadingMessages(true);
//         await loadMessages(orderId);
//         setLoadingMessages(false);
//       } else {
//         setVerifyError("No order found for this transaction hash / ID.");
//       }
//     } catch { setVerifyError("Network error. Please try again."); }
//     finally { setVerifying(false); }
//   };

//   const sendMessage = async () => {
//     if (!newMessage.trim() || !verifiedOrderId || sending) return;
//     const text = newMessage.trim();
//     setNewMessage("");
//     setSending(true);
//     // Optimistic update
//     const temp: ChatMessage = { id: `tmp-${Date.now()}`, orderId: verifiedOrderId, sender: "user", message: text, timestamp: new Date().toISOString(), read: false };
//     setMessages(prev => [...prev, temp]);
//     try {
//       const res  = await fetch("/api/chat", {
//         method: "POST",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify({ orderId: verifiedOrderId, message: text }),
//       });
//       const data = await res.json();
//       if (data.success) {
//         setMessages(prev => prev.map(m => m.id === temp.id ? data.data : m));
//       } else {
//         setMessages(prev => prev.filter(m => m.id !== temp.id));
//         toastError("Failed to send message");
//       }
//     } catch {
//       setMessages(prev => prev.filter(m => m.id !== temp.id));
//       toastError("Network error");
//     }
//     finally { setSending(false); inputRef.current?.focus(); }
//   };

//   // Group messages: consecutive same-sender = group
//   const grouped = messages.reduce<{ sender: string; msgs: ChatMessage[] }[]>((acc, msg) => {
//     const last = acc[acc.length - 1];
//     if (last && last.sender === msg.sender) { last.msgs.push(msg); }
//     else acc.push({ sender: msg.sender, msgs: [msg] });
//     return acc;
//   }, []);

//   return (
//     <div className="page-container max-w-lg mx-auto px-4">

//       {!verifiedOrderId ? (
//         /* ── Find Order Screen ── */
//         <div className="animate-fade-in">
//           <div className="mb-8 text-center">
//             <div className="w-16 h-16 rounded-2xl bg-[#10c674]/10 border border-[#10c674]/20 flex items-center justify-center mx-auto mb-4">
//               <MessageCircle size={28} className="text-[#10c674]" />
//             </div>
//             <h1 className="font-display font-bold text-white text-2xl mb-1">Contact Support</h1>
//             <p className="text-zinc-500 text-sm">Enter your order details to start chatting</p>
//           </div>

//           <div className="card p-6">
//             <div className="flex gap-1 mb-5 bg-[#0b0b0f] p-1 rounded-xl border border-[#1c1c28]">
//               {(["orderId", "txHash"] as FindMethod[]).map(m => (
//                 <button key={m} onClick={() => { setFindMethod(m); setVerifyError(null); }}
//                   className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all ${
//                     findMethod === m ? "bg-[#10c674]/10 text-[#10c674] border border-[#10c674]/20" : "text-zinc-400 hover:text-white"
//                   }`}>
//                   {m === "orderId" ? <><FileText size={13} /> Order ID</> : <><Hash size={13} /> TX Hash / UTR</>}
//                 </button>
//               ))}
//             </div>

//             {findMethod === "orderId" ? (
//               <div className="space-y-3">
//                 <div className="relative">
//                   <FileText size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
//                   <input className="input pl-9 font-mono uppercase tracking-wider" placeholder="ORD-XXXXXXXX"
//                     value={orderIdInput} onChange={e => setOrderIdInput(e.target.value.toUpperCase())}
//                     onKeyDown={e => e.key === "Enter" && verifyByOrderId(orderIdInput)} />
//                 </div>
//                 <button className="btn-primary w-full" onClick={() => verifyByOrderId(orderIdInput)} disabled={verifying || !orderIdInput}>
//                   {verifying ? <><Spinner size={16} /> Verifying...</> : "Open Chat →"}
//                 </button>
//               </div>
//             ) : (
//               <div className="space-y-3">
//                 <p className="text-[11px] text-zinc-500">
//                   <span className="text-[#10c674]">Buyer</span>: payment UTR &nbsp;|&nbsp; <span className="text-blue-400">Seller</span>: blockchain TX hash
//                 </p>
//                 <div className="relative">
//                   <Hash size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
//                   <input className="input pl-9 font-mono text-xs" placeholder="0x... or UTR1234567890"
//                     value={txHashInput} onChange={e => setTxHashInput(e.target.value)}
//                     onKeyDown={e => e.key === "Enter" && verifyByTxHash()} />
//                 </div>
//                 <button className="btn-primary w-full" onClick={verifyByTxHash} disabled={verifying || !txHashInput.trim()}>
//                   {verifying ? <><Spinner size={16} /> Finding...</> : "Find & Open Chat →"}
//                 </button>
//               </div>
//             )}

//             {verifyError && (
//               <div className="flex items-start gap-2 mt-4 p-3 rounded-xl bg-red-500/5 border border-red-500/20 text-red-400 text-xs">
//                 <XCircle size={14} className="shrink-0 mt-0.5" />{verifyError}
//               </div>
//             )}

//             <p className="text-xs text-zinc-600 mt-5 text-center">
//               No order yet? <a href="/buy" className="text-[#10c674] hover:underline">Buy or sell crypto first</a>.
//             </p>
//           </div>
//         </div>
//       ) : (
//         /* ── WhatsApp-style Chat ── */
//         <div className="animate-slide-up flex flex-col rounded-2xl overflow-hidden border border-[#1c1c28]" style={{ height: "calc(100vh - 10rem)" }}>

//           {/* Header */}
//           <div className="flex items-center gap-3 px-4 py-3 bg-[#13131c] border-b border-[#1c1c28]">
//             <button onClick={() => { setVerifiedOrderId(null); setMessages([]); }}
//               className="text-zinc-400 hover:text-white transition-colors mr-1">
//               <ChevronLeft size={20} />
//             </button>
//             <div className="w-9 h-9 rounded-full bg-[#10c674]/15 border border-[#10c674]/25 flex items-center justify-center shrink-0">
//               <Shield size={16} className="text-[#10c674]" />
//             </div>
//             <div className="flex-1 min-w-0">
//               <p className="font-semibold text-white text-sm leading-tight">Support Team</p>
//               <div className="flex items-center gap-1.5">
//                 <span className="w-1.5 h-1.5 rounded-full bg-[#10c674]" />
//                 <span className="text-[11px] text-[#10c674]">Online</span>
//                 <span className="text-[11px] text-zinc-600">· {verifiedOrderId}</span>
//               </div>
//             </div>
//           </div>

//           {/* Chat background */}
//           <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1 bg-[#0e0e16]"
//             style={{ backgroundImage: "radial-gradient(circle at 1px 1px, #1c1c28 1px, transparent 0)", backgroundSize: "24px 24px" }}>
//             {loadingMessages ? (
//               <div className="flex justify-center pt-12"><Spinner /></div>
//             ) : messages.length === 0 ? (
//               <div className="flex flex-col items-center justify-center h-full text-center gap-3 py-12">
//                 <div className="w-14 h-14 rounded-full bg-[#10c674]/10 border border-[#10c674]/20 flex items-center justify-center">
//                   <MessageCircle size={24} className="text-[#10c674]" />
//                 </div>
//                 <div>
//                   <p className="text-white font-medium text-sm">Start the conversation</p>
//                   <p className="text-zinc-500 text-xs mt-1">Our support team will reply shortly</p>
//                 </div>
//               </div>
//             ) : grouped.map((group, gi) => {
//               const isUser  = group.sender === "user";
//               return (
//                 <div key={gi} className={`flex flex-col gap-0.5 mb-2 ${isUser ? "items-end" : "items-start"}`}>
//                   {group.msgs.map((msg, mi) => {
//                     const isFirst = mi === 0;
//                     const isLast  = mi === group.msgs.length - 1;
//                     return (
//                       <div key={msg.id} className={`flex items-end gap-1.5 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
//                         <div className={`relative max-w-[78%] px-3.5 py-2 text-sm leading-relaxed break-words ${
//                           isUser
//                             ? `bg-[#10c674] text-[#0b0b0f] font-medium ${
//                                 isFirst && group.msgs.length > 1 ? "rounded-t-2xl rounded-bl-2xl rounded-br-md" :
//                                 isLast  && group.msgs.length > 1 ? "rounded-b-2xl rounded-tl-2xl rounded-br-sm" :
//                                 group.msgs.length === 1          ? "rounded-2xl rounded-br-sm" :
//                                 "rounded-l-2xl rounded-r-md"
//                               }`
//                             : `bg-[#1e1e2e] border border-[#2a2a3a] text-white ${
//                                 isFirst && group.msgs.length > 1 ? "rounded-t-2xl rounded-br-2xl rounded-bl-md" :
//                                 isLast  && group.msgs.length > 1 ? "rounded-b-2xl rounded-tr-2xl rounded-bl-sm" :
//                                 group.msgs.length === 1          ? "rounded-2xl rounded-bl-sm" :
//                                 "rounded-r-2xl rounded-l-md"
//                               }`
//                         }`}>
//                           {msg.message}
//                           {/* Timestamp + ticks inline at bottom right */}
//                           <span className={`flex items-center gap-1 float-right ml-3 mt-1 -mb-0.5 text-[10px] leading-none ${isUser ? "text-[#0b0b0f]/60" : "text-zinc-600"}`}>
//                             {new Date(msg.timestamp).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })}
//                             {isUser && (
//                               msg.read
//                                 ? <CheckCheck size={12} className="text-[#0b0b0f]/70" />
//                                 : <Check size={12} className="text-[#0b0b0f]/50" />
//                             )}
//                           </span>
//                         </div>
//                       </div>
//                     );
//                   })}
//                 </div>
//               );
//             })}

//             {/* Typing indicator */}
//             {isTyping && (
//               <div className="flex items-end gap-1.5">
//                 <div className="bg-[#1e1e2e] border border-[#2a2a3a] rounded-2xl rounded-bl-sm px-4 py-3">
//                   <div className="flex gap-1 items-center h-4">
//                     {[0, 1, 2].map(i => (
//                       <span key={i} className="w-1.5 h-1.5 rounded-full bg-zinc-500 animate-bounce"
//                         style={{ animationDelay: `${i * 0.15}s` }} />
//                     ))}
//                   </div>
//                 </div>
//               </div>
//             )}
//             <div ref={bottomRef} />
//           </div>

//           {/* Input bar */}
//           <div className="flex items-center gap-2 px-3 py-3 bg-[#13131c] border-t border-[#1c1c28]">
//             <input ref={inputRef}
//               className="flex-1 bg-[#1e1e2e] border border-[#2a2a3a] rounded-full px-4 py-2.5 text-sm text-white placeholder-zinc-600 outline-none focus:border-[#10c674]/40 transition-colors"
//               placeholder="Type a message..."
//               value={newMessage} onChange={e => setNewMessage(e.target.value)}
//               onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendMessage()}
//               maxLength={500} />
//             <button
//               onClick={sendMessage}
//               disabled={sending || !newMessage.trim()}
//               className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all ${
//                 newMessage.trim() && !sending
//                   ? "bg-[#10c674] text-[#0b0b0f] hover:bg-[#0db866] scale-100"
//                   : "bg-[#1e1e2e] text-zinc-600 cursor-not-allowed scale-95"
//               }`}>
//               {sending ? <Spinner size={16} /> : <Send size={16} />}
//             </button>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }




// "use client";
// import { useState, useEffect, useRef, useCallback } from "react";
// import { useSearchParams } from "next/navigation";
// import { Search, Send, MessageCircle, User, Shield, Hash, FileText, XCircle } from "lucide-react";
// import { Spinner } from "@/components/ui";
// import { formatDate } from "@/lib/orderUtils";
// import type { ChatMessage } from "@/types";
// import { useToast } from "@/components/ui/Toast";

// type FindMethod = "orderId" | "txHash";

// export default function ContactClient() {
//   const params = useSearchParams();
//   const { success, error: toastError } = useToast();

//   const [findMethod, setFindMethod] = useState<FindMethod>("orderId");
//   const [orderIdInput, setOrderIdInput] = useState(params.get("orderId") || "");
//   const [txHashInput, setTxHashInput]   = useState("");
//   const [verifiedOrderId, setVerifiedOrderId] = useState<string | null>(null);
//   const [verifying, setVerifying] = useState(false);
//   const [verifyError, setVerifyError] = useState<string | null>(null);

//   const [messages, setMessages]         = useState<ChatMessage[]>([]);
//   const [newMessage, setNewMessage]     = useState("");
//   const [sending, setSending]           = useState(false);
//   const [loadingMessages, setLoadingMessages] = useState(false);
//   const bottomRef = useRef<HTMLDivElement>(null);

//   const loadMessages = useCallback(async (orderId: string) => {
//     try {
//       const res = await fetch(`/api/chat?orderId=${orderId}`);
//       const data = await res.json();
//       if (data.success) setMessages(data.data);
//     } catch {}
//   }, []);

//   // Auto-open if orderId in URL
//   useEffect(() => {
//     const id = params.get("orderId");
//     if (id) verifyByOrderId(id);
//   }, []);

//   useEffect(() => {
//     if (!verifiedOrderId) return;
//     const interval = setInterval(() => loadMessages(verifiedOrderId), 10_000);
//     return () => clearInterval(interval);
//   }, [verifiedOrderId, loadMessages]);

//   useEffect(() => {
//     bottomRef.current?.scrollIntoView({ behavior: "smooth" });
//   }, [messages]);

//   const verifyByOrderId = async (id: string) => {
//     const cleanId = id.trim().toUpperCase();
//     if (!cleanId) return;
//     setVerifying(true); setVerifyError(null);
//     try {
//       const res = await fetch(`/api/orders/${cleanId}`);
//       const data = await res.json();
//       if (data.success) {
//         setVerifiedOrderId(cleanId);
//         setLoadingMessages(true);
//         await loadMessages(cleanId);
//         setLoadingMessages(false);
//       } else {
//         setVerifyError("Order not found. Check your Order ID and try again.");
//       }
//     } catch { setVerifyError("Network error. Please try again."); }
//     finally { setVerifying(false); }
//   };

//   const verifyByTxHash = async () => {
//     const clean = txHashInput.trim();
//     if (!clean) return;
//     setVerifying(true); setVerifyError(null);
//     try {
//       const res = await fetch(`/api/find-order?txId=${encodeURIComponent(clean)}`);
//       const data = await res.json();
//       if (data.success) {
//         const orderId = data.data.orderId;
//         setVerifiedOrderId(orderId);
//         setLoadingMessages(true);
//         await loadMessages(orderId);
//         setLoadingMessages(false);
//       } else {
//         setVerifyError("No order found for this transaction hash / ID. Make sure you entered the exact value used during your order.");
//       }
//     } catch { setVerifyError("Network error. Please try again."); }
//     finally { setVerifying(false); }
//   };

//   const sendMessage = async () => {
//     if (!newMessage.trim() || !verifiedOrderId || sending) return;
//     const text = newMessage.trim();
//     setNewMessage("");
//     setSending(true);
//     try {
//       const res = await fetch("/api/chat", {
//         method: "POST",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify({ orderId: verifiedOrderId, message: text }),
//       });
//       const data = await res.json();
//       if (data.success) setMessages(prev => [...prev, data.data]);
//       else toastError("Failed to send message");
//     } catch { toastError("Network error"); }
//     finally { setSending(false); }
//   };

//   return (
//     <div className="page-container max-w-2xl mx-auto">
//       <div className="mb-8">
//         <h1 className="section-title mb-2">Contact Support</h1>
//         <p className="text-zinc-500 text-sm">Chat with our team about your order</p>
//       </div>

//       {!verifiedOrderId ? (
//         <div className="card p-8 max-w-md mx-auto animate-fade-in">
//           <div className="w-16 h-16 rounded-2xl bg-[#10c674]/10 border border-[#10c674]/20 flex items-center justify-center mx-auto mb-5">
//             <MessageCircle size={28} className="text-[#10c674]" />
//           </div>
//           <h2 className="font-display font-bold text-white text-xl mb-1 text-center">Find Your Order</h2>
//           <p className="text-zinc-500 text-sm mb-5 text-center">Enter your Order ID or transaction details to open a support chat.</p>

//           {/* Method tabs */}
//           <div className="flex gap-2 mb-5 bg-[#0b0b0f] p-1 rounded-xl border border-[#1c1c28]">
//             <button onClick={() => { setFindMethod("orderId"); setVerifyError(null); }}
//               className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all ${
//                 findMethod === "orderId" ? "bg-[#10c674]/10 text-[#10c674] border border-[#10c674]/20" : "text-zinc-400 hover:text-white"
//               }`}>
//               <FileText size={13} /> Order ID
//             </button>
//             <button onClick={() => { setFindMethod("txHash"); setVerifyError(null); }}
//               className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all ${
//                 findMethod === "txHash" ? "bg-[#10c674]/10 text-[#10c674] border border-[#10c674]/20" : "text-zinc-400 hover:text-white"
//               }`}>
//               <Hash size={13} /> TX Hash / UTR
//             </button>
//           </div>

//           {findMethod === "orderId" ? (
//             <div className="space-y-3">
//               <div className="relative">
//                 <FileText size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
//                 <input className="input pl-9 font-mono uppercase" placeholder="ORD-XXXXXXXX"
//                   value={orderIdInput} onChange={e => setOrderIdInput(e.target.value.toUpperCase())}
//                   onKeyDown={e => e.key === "Enter" && verifyByOrderId(orderIdInput)} />
//               </div>
//               <button className="btn-primary w-full" onClick={() => verifyByOrderId(orderIdInput)} disabled={verifying || !orderIdInput}>
//                 {verifying ? <><Spinner size={16} /> Verifying...</> : "Open Support Chat"}
//               </button>
//             </div>
//           ) : (
//             <div className="space-y-3">
//               <div>
//                 <p className="text-[10px] text-zinc-500 mb-1.5">
//                   <span className="text-[#10c674]">Seller</span> → blockchain transaction hash &nbsp;|&nbsp;
//                   <span className="text-blue-400">Buyer</span> → payment UTR / transaction ID
//                 </p>
//                 <div className="relative">
//                   <Hash size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
//                   <input className="input pl-9 font-mono text-xs" placeholder="0x... or UTR1234567890"
//                     value={txHashInput} onChange={e => setTxHashInput(e.target.value)}
//                     onKeyDown={e => e.key === "Enter" && verifyByTxHash()} />
//                 </div>
//               </div>
//               <button className="btn-primary w-full" onClick={verifyByTxHash} disabled={verifying || !txHashInput.trim()}>
//                 {verifying ? <><Spinner size={16} /> Finding Order...</> : "Find & Open Chat"}
//               </button>
//             </div>
//           )}

//           {verifyError && (
//             <div className="flex items-start gap-2 mt-4 p-3 rounded-xl bg-red-500/5 border border-red-500/20 text-red-400 text-xs">
//               <XCircle size={14} className="shrink-0 mt-0.5" />{verifyError}
//             </div>
//           )}

//           <p className="text-xs text-zinc-600 mt-5 text-center">
//             Don&apos;t have an order?{" "}
//             <a href="/buy" className="text-[#10c674] hover:underline">Place an order first</a>.
//           </p>
//         </div>
//       ) : (
//         <div className="card flex flex-col h-[600px] animate-slide-up overflow-hidden">
//           {/* Chat Header */}
//           <div className="flex items-center justify-between p-4 border-b border-[#1c1c28]">
//             <div className="flex items-center gap-3">
//               <div className="w-9 h-9 rounded-full bg-[#10c674]/10 border border-[#10c674]/20 flex items-center justify-center">
//                 <Shield size={16} className="text-[#10c674]" />
//               </div>
//               <div>
//                 <p className="font-semibold text-white text-sm">Support Team</p>
//                 <p className="text-xs text-zinc-500">Order: <span className="font-mono text-[#10c674]">{verifiedOrderId}</span></p>
//               </div>
//             </div>
//             <div className="flex items-center gap-3">
//               <div className="flex items-center gap-1.5">
//                 <span className="w-2 h-2 rounded-full bg-[#10c674] animate-pulse" />
//                 <span className="text-xs text-[#10c674] font-medium">Online</span>
//               </div>
//               <button onClick={() => { setVerifiedOrderId(null); setMessages([]); }}
//                 className="text-xs text-zinc-600 hover:text-zinc-400 transition-colors">
//                 Change order
//               </button>
//             </div>
//           </div>

//           {/* Messages */}
//           <div className="flex-1 overflow-y-auto p-4 space-y-3">
//             {loadingMessages ? (
//               <div className="flex justify-center pt-8"><Spinner /></div>
//             ) : messages.length === 0 ? (
//               <div className="flex flex-col items-center justify-center h-full text-center">
//                 <MessageCircle size={36} className="text-zinc-600 mb-3" />
//                 <p className="text-zinc-500 text-sm">No messages yet. Start the conversation!</p>
//               </div>
//             ) : messages.map(msg => (
//               <div key={msg.id} className={`flex gap-2 ${msg.sender === "user" ? "justify-end" : "justify-start"}`}>
//                 {msg.sender === "admin" && (
//                   <div className="w-7 h-7 rounded-full bg-[#10c674]/10 border border-[#10c674]/20 flex items-center justify-center shrink-0 mt-1">
//                     <Shield size={12} className="text-[#10c674]" />
//                   </div>
//                 )}
//                 <div className={`max-w-[75%] flex flex-col gap-1 ${msg.sender === "user" ? "items-end" : "items-start"}`}>
//                   <div className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${
//                     msg.sender === "user"
//                       ? "bg-[#10c674] text-[#0b0b0f] font-medium rounded-br-sm"
//                       : "bg-[#16161f] border border-[#1c1c28] text-white rounded-bl-sm"
//                   }`}>
//                     {msg.message}
//                   </div>
//                   <span className="text-[10px] text-zinc-600 px-1">{formatDate(msg.timestamp)}</span>
//                 </div>
//                 {msg.sender === "user" && (
//                   <div className="w-7 h-7 rounded-full bg-[#16161f] border border-[#1c1c28] flex items-center justify-center shrink-0 mt-1">
//                     <User size={12} className="text-zinc-400" />
//                   </div>
//                 )}
//               </div>
//             ))}
//             <div ref={bottomRef} />
//           </div>

//           {/* Input */}
//           <div className="p-4 border-t border-[#1c1c28]">
//             <div className="flex gap-2">
//               <input className="input flex-1" placeholder="Type your message..."
//                 value={newMessage} onChange={e => setNewMessage(e.target.value)}
//                 onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendMessage()} maxLength={500} />
//               <button className="btn-primary px-4" onClick={sendMessage} disabled={sending || !newMessage.trim()}>
//                 {sending ? <Spinner size={16} /> : <Send size={16} />}
//               </button>
//             </div>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }
