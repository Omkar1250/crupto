"use client";
import { useState, useEffect, useRef } from "react";
import { useRates, useWalletAddress } from "@/hooks";
import { StepIndicator, CopyButton, Spinner, CryptoIcon } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { CRYPTO_NETWORKS, formatInr, sanitizeString, validateEmail, validateMobile } from "@/lib/orderUtils";
import type { CryptoSymbol, NetworkType, Order, PaymentDisplay } from "@/types";
import { ArrowRight, ArrowLeft, CheckCircle, Clock, AlertCircle } from "lucide-react";

const STEPS = ["Select Crypto", "Send Crypto", "Details", "Confirm"];
const CRYPTOS: CryptoSymbol[] = ["BTC", "USDT", "ETH"];

export default function SellPage() {
  const { getRate, loading: ratesLoading } = useRates();
  const [sellEnabled, setSellEnabled] = useState(true);
  const [coinSellActive, setCoinSellActive] = useState<Record<string, boolean>>({ BTC: true, USDT: true, ETH: true });

  useEffect(() => {
    fetch("/api/rates").then(r => r.json()).then(d => {
      if (d.success) {
        setSellEnabled(d.data.sellEnabled);
        const active: Record<string, boolean> = {};
        d.data.rates.forEach((r: any) => { active[r.crypto] = r.sellActive !== false; });
        setCoinSellActive(active);
      }
    }).catch(() => {});
  }, []);

  const isCoinDisabled = (c: string) => !sellEnabled || coinSellActive[c] === false;
  const { success, error: toastError } = useToast();

  const [step, setStep]             = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  const [crypto,  setCrypto]  = useState<CryptoSymbol>("USDT");
  const [network, setNetwork] = useState<NetworkType>("TRC20");
  const [cryptoAmount, setCryptoAmount] = useState("");

  // Admin-controlled payout method for sellers
  const [sellerPayment, setSellerPayment] = useState<PaymentDisplay>("both");
  // Which tab the user picked (only relevant when sellerPayment === "both")
  const [paymentMethod, setPaymentMethod] = useState<"upi" | "bank">("upi");

  const [name,    setName]    = useState("");
  const [email,   setEmail]   = useState("");
  const [mobile,  setMobile]  = useState("");
  const [txId,    setTxId]    = useState("");
  const [txIdError, setTxIdError]     = useState("");
  const [txIdChecking, setTxIdChecking] = useState(false);
  const [bankName,       setBankName]       = useState("");
  const [accountNumber,  setAccountNumber]  = useState("");
  const [ifsc,           setIfsc]           = useState("");
  const [upiId,          setUpiId]          = useState("");

  const txIdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const networks  = CRYPTO_NETWORKS[crypto];
  const rate      = getRate(crypto, "sell");
  const inrAmount = cryptoAmount ? parseFloat(cryptoAmount) * rate : 0;

  const { address, loading: walletLoading, error: walletError } = useWalletAddress(
    step >= 2 ? crypto : null,
    step >= 2 ? network : null
  );

  useEffect(() => {
    if (!networks.includes(network)) setNetwork(networks[0]);
  }, [crypto]);

  // Fetch seller payout method from admin settings
  useEffect(() => {
    fetch("/api/rates")
      .then(r => r.json())
      .then(d => {
        if (d.success) {
          const pd: PaymentDisplay = d.data.paymentDisplay ?? "both";
          setSellerPayment(pd);
          // Auto-lock if admin restricts to one option
          if (pd === "bank_only") setPaymentMethod("bank");
          if (pd === "upi_only")  setPaymentMethod("upi");
        }
      })
      .catch(() => {});
  }, []);

  // Real-time hash duplicate check
  const handleTxIdChange = (val: string) => {
    setTxId(val);
    setTxIdError("");
    if (txIdTimer.current) clearTimeout(txIdTimer.current);
    if (!val.trim() || val.trim().length < 3) return;
    txIdTimer.current = setTimeout(async () => {
      setTxIdChecking(true);
      try {
        const res  = await fetch(`/api/check-txid?txId=${encodeURIComponent(val.trim())}`);
        const data = await res.json();
        if (data.exists) setTxIdError("This transaction hash has already been submitted.");
      } catch {}
      finally { setTxIdChecking(false); }
    }, 600);
  };

  // Derive active method (locked if admin restricted)
  const activeMethod: "upi" | "bank" =
    sellerPayment === "bank_only" ? "bank" :
    sellerPayment === "upi_only"  ? "upi"  :
    paymentMethod;

  const validateStep3 = () => {
    if (!name.trim())             { toastError("Name is required");                        return false; }
    if (!validateEmail(email))    { toastError("Invalid email");                           return false; }
    if (!validateMobile(mobile))  { toastError("Invalid mobile number");                  return false; }
    if (!txId.trim())             { toastError("Transaction hash is required");            return false; }
    if (txIdError)                { toastError("Please use a different transaction hash"); return false; }
    if (activeMethod === "bank") {
      if (!bankName.trim() || !accountNumber.trim() || !ifsc.trim()) {
        toastError("All bank details are required"); return false;
      }
    } else {
      if (!upiId.trim()) { toastError("UPI ID is required"); return false; }
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!validateStep3()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "sell", crypto, cryptoAmount: parseFloat(cryptoAmount), network,
          name: sanitizeString(name), email: sanitizeString(email),
          mobile: sanitizeString(mobile), txId: sanitizeString(txId),
          ...(activeMethod === "bank"
            ? { bankName: sanitizeString(bankName), accountNumber: sanitizeString(accountNumber), ifsc: sanitizeString(ifsc) }
            : { upiId: sanitizeString(upiId) }),
        }),
      });
      const data = await res.json();
      if (!data.success) {
        if (data.error?.includes("transaction ID")) setTxIdError("This transaction hash has already been submitted.");
        else toastError(data.error || "Submission failed");
        return;
      }
      setCompletedOrder(data.data.order);
      setStep(4);
      success("Withdrawal submitted!", "Processing within 30 minutes.");
    } catch { toastError("Network error. Please try again."); }
    finally { setSubmitting(false); }
  };

  // ── Step 4: Success ──────────────────────────────────────────────────────
  if (step === 4 && completedOrder) {
    return (
      <div className="page-container max-w-lg mx-auto">
        <div className="card p-8 text-center animate-slide-up">
          <div className="w-16 h-16 rounded-full bg-[#10c674]/10 border-2 border-[#10c674]/30 flex items-center justify-center mx-auto mb-5">
            <Clock size={32} className="text-[#10c674]" />
          </div>
          <h1 className="font-display text-2xl font-bold text-white mb-2">Withdrawal Submitted!</h1>
          <p className="text-zinc-400 mb-2">
            Your withdrawal will be processed within <span className="text-[#10c674] font-semibold">30 minutes</span>.
          </p>
          <p className="text-zinc-500 text-sm mb-6">
            INR will be sent to your {activeMethod === "bank" ? "bank account" : "UPI ID"} once we verify your transaction.
          </p>
          <div className="bg-[#13131c] rounded-xl p-5 text-left space-y-3 mb-6 border border-[#1c1c28]">
            <div className="flex justify-between text-sm">
              <span className="text-zinc-500">Order ID</span>
              <span className="font-mono font-bold text-[#10c674]">{completedOrder.orderId}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-zinc-500">Sold</span>
              <span className="text-white font-semibold">{completedOrder.cryptoAmount} {completedOrder.crypto}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-zinc-500">You receive</span>
              <span className="text-[#10c674] font-mono font-bold">{formatInr(completedOrder.inrAmount)}</span>
            </div>
          </div>
          <div className="bg-[#10c674]/5 border border-[#10c674]/20 rounded-xl p-3 mb-5">
            <p className="text-xs text-zinc-400">Save your Order ID</p>
            <p className="font-mono font-bold text-[#10c674] text-lg mt-1">{completedOrder.orderId}</p>
          </div>
          <a href={`/track-order?id=${completedOrder.orderId}`} className="btn-primary w-full text-center block">
            Track Order
          </a>
          <a href={`/contact?orderId=${completedOrder.orderId}`} className="btn-secondary w-full text-center block mt-2">
            Contact Support
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="section-title mb-1">Sell Crypto</h1>
        <p className="text-zinc-500 text-sm">Sell your crypto and receive INR directly</p>
      </div>
      <div className="mb-8 flex justify-center">
        <StepIndicator steps={STEPS} current={step} />
      </div>

      {/* ── Step 1: Select crypto ─────────────────────────────────────────── */}
      {step === 1 && (
        <div className="card p-6 animate-slide-up space-y-6">
          <div>
            <p className="label">Select Cryptocurrency</p>
            <div className="grid grid-cols-3 gap-3">
              {CRYPTOS.map(c => (
                <button key={c} onClick={() => !isCoinDisabled(c) && setCrypto(c)}
                  className={`card p-4 flex flex-col items-center gap-2 transition-all duration-200 relative ${
                    isCoinDisabled(c) ? "opacity-40 cursor-not-allowed border-zinc-800" :
                    crypto === c ? "border-red-500/40 bg-red-500/5" : "hover:border-zinc-700"
                  }`}>
                  <CryptoIcon crypto={c} />
                  <span className="font-display font-bold text-sm text-white">{c}</span>
                  {isCoinDisabled(c) && (
                    <span className="absolute top-1.5 right-1.5 text-[9px] font-bold bg-red-500/20 text-red-400 border border-red-500/30 px-1.5 py-0.5 rounded-full">OFF</span>
                  )}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="label">Select Network</p>
            <div className="flex flex-wrap gap-2">
              {networks.map(n => (
                <button key={n} onClick={() => setNetwork(n)}
                  className={`px-4 py-2 rounded-lg text-sm font-semibold border transition-all ${
                    network === n ? "bg-red-500/10 border-red-500/30 text-red-400" : "bg-[#13131c] border-[#1c1c28] text-zinc-400 hover:border-red-500/20"
                  }`}>{n}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="label">Amount to Sell ({crypto})</p>
            <div className="relative">
              <input className="input pr-20 font-mono" type="number" placeholder="0.00"
                value={cryptoAmount} onChange={e => setCryptoAmount(e.target.value)} min="0" step="any" />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-500">{crypto}</span>
            </div>
            {inrAmount > 0 && (
              <p className="text-xs text-[#10c674] mt-1.5 font-mono">
                ≈ {formatInr(inrAmount)} <span className="text-zinc-500">@ ₹{rate.toLocaleString("en-IN")}/{crypto}</span>
              </p>
            )}
          </div>
          {isCoinDisabled(crypto) ? (
            <div className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm font-semibold">
              <AlertCircle size={16} /> Selling {crypto} is currently disabled
            </div>
          ) : (
            <button
              className="btn-primary w-full"
              style={{ background: "#ef4444" }}
              disabled={!cryptoAmount || parseFloat(cryptoAmount) <= 0 || ratesLoading}
              onClick={() => setStep(2)}>
              View Wallet Address <ArrowRight size={16} />
            </button>
          )}
        </div>
      )}

      {/* ── Step 2: Send crypto ───────────────────────────────────────────── */}
      {step === 2 && (
        <div className="card p-6 animate-slide-up space-y-5">
          <div className="bg-red-500/5 border border-red-500/20 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-zinc-500">You are selling</p>
              <p className="font-display font-bold text-white text-lg">{cryptoAmount} {crypto}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-zinc-500">You receive</p>
              <p className="font-mono font-bold text-[#10c674] text-lg">{formatInr(inrAmount)}</p>
            </div>
          </div>
          <div>
            <p className="label">Send {crypto} to this address ({network})</p>
            {walletLoading ? (
              <div className="flex justify-center py-6"><Spinner /></div>
            ) : walletError ? (
              <div className="card p-4 border-red-500/30 text-red-400 text-sm text-center">{walletError}</div>
            ) : address ? (
              <div className="bg-[#13131c] rounded-xl p-4 space-y-3">
                <div className="font-mono text-sm text-[#10c674] break-all leading-relaxed bg-[#111118] rounded-lg p-3 border border-[#1c1c28]">
                  {address}
                </div>
                <div className="flex justify-end">
                  <CopyButton text={address} label="Copy Address" />
                </div>
                <div className="flex items-start gap-2 text-xs text-yellow-400/80 bg-yellow-400/5 border border-yellow-400/20 rounded-lg p-3">
                  <span>⚠</span>
                  <span>Only send <strong>{crypto}</strong> on the <strong>{network}</strong> network. Wrong assets will be permanently lost.</span>
                </div>
              </div>
            ) : (
              <p className="text-zinc-500 text-sm text-center py-4">No wallet available. Contact support.</p>
            )}
          </div>
          <div className="flex gap-3">
            <button className="btn-secondary flex-1" onClick={() => setStep(1)}><ArrowLeft size={16} /> Back</button>
            <button className="btn-primary flex-1" onClick={() => setStep(3)} disabled={!address}>
              I've Sent It <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* ── Step 3: Details ───────────────────────────────────────────────── */}
      {step === 3 && (
        <div className="card p-6 animate-slide-up space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Full Name *</label>
              <input className="input" placeholder="John Doe" value={name} onChange={e => setName(e.target.value)} />
            </div>
            <div>
              <label className="label">Email *</label>
              <input className="input" type="email" placeholder="john@example.com" value={email} onChange={e => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="label">Mobile *</label>
              <input className="input" placeholder="10-digit mobile" value={mobile} onChange={e => setMobile(e.target.value)} maxLength={10} />
            </div>
            <div>
              <label className="label">Crypto Transaction Hash *</label>
              <div className="relative">
                <input
                  className={`input font-mono text-xs pr-8 ${txIdError ? "border-red-500/50" : txId && !txIdError && !txIdChecking ? "border-[#10c674]/40" : ""}`}
                  placeholder="0x... or blockchain TXID"
                  value={txId}
                  onChange={e => handleTxIdChange(e.target.value)}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2">
                  {txIdChecking && <Spinner size={14} />}
                  {!txIdChecking && txIdError && <AlertCircle size={14} className="text-red-400" />}
                  {!txIdChecking && txId && !txIdError && <CheckCircle size={14} className="text-[#10c674]" />}
                </span>
              </div>
              {txIdError && <p className="text-red-400 text-xs mt-1 flex items-center gap-1"><AlertCircle size={11} />{txIdError}</p>}
            </div>
          </div>

          {/* Payment section — controlled by admin's seller payout setting */}
          <div>
            <p className="label">
              Receive Payment Via
              {sellerPayment !== "both" && (
                <span className="ml-2 text-[#10c674] normal-case font-semibold text-xs">
                  ({sellerPayment === "bank_only" ? "Bank Transfer only" : "UPI only"})
                </span>
              )}
            </p>

            {/* Show tab switcher only if admin allows both */}
            {sellerPayment === "both" && (
              <div className="flex gap-3 mb-4">
                {(["upi", "bank"] as const).map(m => (
                  <button key={m} type="button"
                    onClick={() => setPaymentMethod(m)}
                    className={`px-5 py-2 rounded-lg text-sm font-semibold border transition-all ${
                      paymentMethod === m
                        ? "bg-[#10c674]/10 border-[#10c674]/40 text-[#10c674]"
                        : "bg-[#13131c] border-[#1c1c28] text-zinc-400 hover:border-[#10c674]/20"
                    }`}>
                    {m === "upi" ? "UPI" : "Bank Transfer"}
                  </button>
                ))}
              </div>
            )}

            {/* UPI form */}
            {activeMethod === "upi" && (
              <div>
                <label className="label">UPI ID *</label>
                <input className="input font-mono" placeholder="name@upi"
                  value={upiId} onChange={e => setUpiId(e.target.value)} />
              </div>
            )}

            {/* Bank form */}
            {activeMethod === "bank" && (
              <div className="space-y-3">
                <div>
                  <label className="label">Bank Name *</label>
                  <input className="input" placeholder="HDFC Bank"
                    value={bankName} onChange={e => setBankName(e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">Account Number *</label>
                    <input className="input font-mono" placeholder="Account number"
                      value={accountNumber} onChange={e => setAccountNumber(e.target.value)} />
                  </div>
                  <div>
                    <label className="label">IFSC Code *</label>
                    <input className="input font-mono uppercase" placeholder="HDFC0001234"
                      value={ifsc} onChange={e => setIfsc(e.target.value.toUpperCase())} />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex gap-3">
            <button className="btn-secondary flex-1" onClick={() => setStep(2)}><ArrowLeft size={16} /> Back</button>
            <button className="btn-primary flex-1" onClick={handleSubmit} disabled={submitting || !!txIdError || txIdChecking}>
              {submitting ? <><Spinner size={16} /> Submitting...</> : <>Submit Withdrawal <ArrowRight size={16} /></>}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}





// "use client";
// import { useState, useEffect, useRef } from "react";
// import { useRates, useWalletAddress } from "@/hooks";
// import { StepIndicator, CopyButton, Spinner, CryptoIcon } from "@/components/ui";
// import { useToast } from "@/components/ui/Toast";
// import { CRYPTO_NETWORKS, formatInr, sanitizeString, validateEmail, validateMobile } from "@/lib/orderUtils";
// import type { CryptoSymbol, NetworkType, Order, PaymentDisplay } from "@/types";
// import { ArrowRight, ArrowLeft, CheckCircle, Clock, AlertCircle } from "lucide-react";

// const STEPS = ["Select Crypto", "Send Crypto", "Details", "Confirm"];
// const CRYPTOS: CryptoSymbol[] = ["BTC", "USDT", "ETH"];

// export default function SellPage() {
//   const { getRate, loading: ratesLoading } = useRates();
//   const { success, error: toastError } = useToast();

//   const [step, setStep]             = useState(1);
//   const [submitting, setSubmitting] = useState(false);
//   const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

//   const [crypto,  setCrypto]  = useState<CryptoSymbol>("USDT");
//   const [network, setNetwork] = useState<NetworkType>("TRC20");
//   const [cryptoAmount, setCryptoAmount] = useState("");

//   // Admin-controlled payout method for sellers
//   const [sellerPayment, setSellerPayment] = useState<PaymentDisplay>("both");
//   // Which tab the user picked (only relevant when sellerPayment === "both")
//   const [paymentMethod, setPaymentMethod] = useState<"upi" | "bank">("upi");

//   const [name,    setName]    = useState("");
//   const [email,   setEmail]   = useState("");
//   const [mobile,  setMobile]  = useState("");
//   const [txId,    setTxId]    = useState("");
//   const [txIdError, setTxIdError]     = useState("");
//   const [txIdChecking, setTxIdChecking] = useState(false);
//   const [bankName,       setBankName]       = useState("");
//   const [accountNumber,  setAccountNumber]  = useState("");
//   const [ifsc,           setIfsc]           = useState("");
//   const [upiId,          setUpiId]          = useState("");

//   const txIdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
//   const networks  = CRYPTO_NETWORKS[crypto];
//   const rate      = getRate(crypto, "sell");
//   const inrAmount = cryptoAmount ? parseFloat(cryptoAmount) * rate : 0;

//   const { address, loading: walletLoading, error: walletError } = useWalletAddress(
//     step >= 2 ? crypto : null,
//     step >= 2 ? network : null
//   );

//   useEffect(() => {
//     if (!networks.includes(network)) setNetwork(networks[0]);
//   }, [crypto]);

//   // Fetch seller payout method from admin settings
//   useEffect(() => {
//     fetch("/api/rates")
//       .then(r => r.json())
//       .then(d => {
//         if (d.success) {
//           const pd: PaymentDisplay = d.data.paymentDisplay ?? "both";
//           setSellerPayment(pd);
//           // Auto-lock if admin restricts to one option
//           if (pd === "bank_only") setPaymentMethod("bank");
//           if (pd === "upi_only")  setPaymentMethod("upi");
//         }
//       })
//       .catch(() => {});
//   }, []);

//   // Real-time hash duplicate check
//   const handleTxIdChange = (val: string) => {
//     setTxId(val);
//     setTxIdError("");
//     if (txIdTimer.current) clearTimeout(txIdTimer.current);
//     if (!val.trim() || val.trim().length < 3) return;
//     txIdTimer.current = setTimeout(async () => {
//       setTxIdChecking(true);
//       try {
//         const res  = await fetch(`/api/check-txid?txId=${encodeURIComponent(val.trim())}`);
//         const data = await res.json();
//         if (data.exists) setTxIdError("This transaction hash has already been submitted.");
//       } catch {}
//       finally { setTxIdChecking(false); }
//     }, 600);
//   };

//   // Derive active method (locked if admin restricted)
//   const activeMethod: "upi" | "bank" =
//     sellerPayment === "bank_only" ? "bank" :
//     sellerPayment === "upi_only"  ? "upi"  :
//     paymentMethod;

//   const validateStep3 = () => {
//     if (!name.trim())             { toastError("Name is required");                        return false; }
//     if (!validateEmail(email))    { toastError("Invalid email");                           return false; }
//     if (!validateMobile(mobile))  { toastError("Invalid mobile number");                  return false; }
//     if (!txId.trim())             { toastError("Transaction hash is required");            return false; }
//     if (txIdError)                { toastError("Please use a different transaction hash"); return false; }
//     if (activeMethod === "bank") {
//       if (!bankName.trim() || !accountNumber.trim() || !ifsc.trim()) {
//         toastError("All bank details are required"); return false;
//       }
//     } else {
//       if (!upiId.trim()) { toastError("UPI ID is required"); return false; }
//     }
//     return true;
//   };

//   const handleSubmit = async () => {
//     if (!validateStep3()) return;
//     setSubmitting(true);
//     try {
//       const res = await fetch("/api/orders", {
//         method: "POST",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify({
//           type: "sell", crypto, cryptoAmount: parseFloat(cryptoAmount), network,
//           name: sanitizeString(name), email: sanitizeString(email),
//           mobile: sanitizeString(mobile), txId: sanitizeString(txId),
//           ...(activeMethod === "bank"
//             ? { bankName: sanitizeString(bankName), accountNumber: sanitizeString(accountNumber), ifsc: sanitizeString(ifsc) }
//             : { upiId: sanitizeString(upiId) }),
//         }),
//       });
//       const data = await res.json();
//       if (!data.success) {
//         if (data.error?.includes("transaction ID")) setTxIdError("This transaction hash has already been submitted.");
//         else toastError(data.error || "Submission failed");
//         return;
//       }
//       setCompletedOrder(data.data.order);
//       setStep(4);
//       success("Withdrawal submitted!", "Processing within 30 minutes.");
//     } catch { toastError("Network error. Please try again."); }
//     finally { setSubmitting(false); }
//   };

//   // ── Step 4: Success ──────────────────────────────────────────────────────
//   if (step === 4 && completedOrder) {
//     return (
//       <div className="page-container max-w-lg mx-auto">
//         <div className="card p-8 text-center animate-slide-up">
//           <div className="w-16 h-16 rounded-full bg-[#10c674]/10 border-2 border-[#10c674]/30 flex items-center justify-center mx-auto mb-5">
//             <Clock size={32} className="text-[#10c674]" />
//           </div>
//           <h1 className="font-display text-2xl font-bold text-white mb-2">Withdrawal Submitted!</h1>
//           <p className="text-zinc-400 mb-2">
//             Your withdrawal will be processed within <span className="text-[#10c674] font-semibold">30 minutes</span>.
//           </p>
//           <p className="text-zinc-500 text-sm mb-6">
//             INR will be sent to your {activeMethod === "bank" ? "bank account" : "UPI ID"} once we verify your transaction.
//           </p>
//           <div className="bg-[#13131c] rounded-xl p-5 text-left space-y-3 mb-6 border border-[#1c1c28]">
//             <div className="flex justify-between text-sm">
//               <span className="text-zinc-500">Order ID</span>
//               <span className="font-mono font-bold text-[#10c674]">{completedOrder.orderId}</span>
//             </div>
//             <div className="flex justify-between text-sm">
//               <span className="text-zinc-500">Sold</span>
//               <span className="text-white font-semibold">{completedOrder.cryptoAmount} {completedOrder.crypto}</span>
//             </div>
//             <div className="flex justify-between text-sm">
//               <span className="text-zinc-500">You receive</span>
//               <span className="text-[#10c674] font-mono font-bold">{formatInr(completedOrder.inrAmount)}</span>
//             </div>
//           </div>
//           <div className="bg-[#10c674]/5 border border-[#10c674]/20 rounded-xl p-3 mb-5">
//             <p className="text-xs text-zinc-400">Save your Order ID</p>
//             <p className="font-mono font-bold text-[#10c674] text-lg mt-1">{completedOrder.orderId}</p>
//           </div>
//           <a href={`/track-order?id=${completedOrder.orderId}`} className="btn-primary w-full text-center block">
//             Track Order
//           </a>
//           <a href={`/contact?orderId=${completedOrder.orderId}`} className="btn-secondary w-full text-center block mt-2">
//             Contact Support
//           </a>
//         </div>
//       </div>
//     );
//   }

//   return (
//     <div className="page-container max-w-2xl mx-auto">
//       <div className="mb-8">
//         <h1 className="section-title mb-1">Sell Crypto</h1>
//         <p className="text-zinc-500 text-sm">Sell your crypto and receive INR directly</p>
//       </div>
//       <div className="mb-8 flex justify-center">
//         <StepIndicator steps={STEPS} current={step} />
//       </div>

//       {/* ── Step 1: Select crypto ─────────────────────────────────────────── */}
//       {step === 1 && (
//         <div className="card p-6 animate-slide-up space-y-6">
//           <div>
//             <p className="label">Select Cryptocurrency</p>
//             <div className="grid grid-cols-3 gap-3">
//               {CRYPTOS.map(c => (
//                 <button key={c} onClick={() => setCrypto(c)}
//                   className={`card p-4 flex flex-col items-center gap-2 transition-all duration-200 ${
//                     crypto === c ? "border-red-500/40 bg-red-500/5" : "hover:border-zinc-700"
//                   }`}>
//                   <CryptoIcon crypto={c} />
//                   <span className="font-display font-bold text-sm text-white">{c}</span>
//                 </button>
//               ))}
//             </div>
//           </div>
//           <div>
//             <p className="label">Select Network</p>
//             <div className="flex flex-wrap gap-2">
//               {networks.map(n => (
//                 <button key={n} onClick={() => setNetwork(n)}
//                   className={`px-4 py-2 rounded-lg text-sm font-semibold border transition-all ${
//                     network === n ? "bg-red-500/10 border-red-500/30 text-red-400" : "bg-[#13131c] border-[#1c1c28] text-zinc-400 hover:border-red-500/20"
//                   }`}>{n}</button>
//               ))}
//             </div>
//           </div>
//           <div>
//             <p className="label">Amount to Sell ({crypto})</p>
//             <div className="relative">
//               <input className="input pr-20 font-mono" type="number" placeholder="0.00"
//                 value={cryptoAmount} onChange={e => setCryptoAmount(e.target.value)} min="0" step="any" />
//               <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-500">{crypto}</span>
//             </div>
//             {inrAmount > 0 && (
//               <p className="text-xs text-[#10c674] mt-1.5 font-mono">
//                 ≈ {formatInr(inrAmount)} <span className="text-zinc-500">@ ₹{rate.toLocaleString("en-IN")}/{crypto}</span>
//               </p>
//             )}
//           </div>
//           <button
//             className="btn-primary w-full"
//             style={{ background: "#ef4444" }}
//             disabled={!cryptoAmount || parseFloat(cryptoAmount) <= 0 || ratesLoading}
//             onClick={() => setStep(2)}>
//             View Wallet Address <ArrowRight size={16} />
//           </button>
//         </div>
//       )}

//       {/* ── Step 2: Send crypto ───────────────────────────────────────────── */}
//       {step === 2 && (
//         <div className="card p-6 animate-slide-up space-y-5">
//           <div className="bg-red-500/5 border border-red-500/20 rounded-xl p-4 flex items-center justify-between">
//             <div>
//               <p className="text-xs text-zinc-500">You are selling</p>
//               <p className="font-display font-bold text-white text-lg">{cryptoAmount} {crypto}</p>
//             </div>
//             <div className="text-right">
//               <p className="text-xs text-zinc-500">You receive</p>
//               <p className="font-mono font-bold text-[#10c674] text-lg">{formatInr(inrAmount)}</p>
//             </div>
//           </div>
//           <div>
//             <p className="label">Send {crypto} to this address ({network})</p>
//             {walletLoading ? (
//               <div className="flex justify-center py-6"><Spinner /></div>
//             ) : walletError ? (
//               <div className="card p-4 border-red-500/30 text-red-400 text-sm text-center">{walletError}</div>
//             ) : address ? (
//               <div className="bg-[#13131c] rounded-xl p-4 space-y-3">
//                 <div className="font-mono text-sm text-[#10c674] break-all leading-relaxed bg-[#111118] rounded-lg p-3 border border-[#1c1c28]">
//                   {address}
//                 </div>
//                 <div className="flex justify-end">
//                   <CopyButton text={address} label="Copy Address" />
//                 </div>
//                 <div className="flex items-start gap-2 text-xs text-yellow-400/80 bg-yellow-400/5 border border-yellow-400/20 rounded-lg p-3">
//                   <span>⚠</span>
//                   <span>Only send <strong>{crypto}</strong> on the <strong>{network}</strong> network. Wrong assets will be permanently lost.</span>
//                 </div>
//               </div>
//             ) : (
//               <p className="text-zinc-500 text-sm text-center py-4">No wallet available. Contact support.</p>
//             )}
//           </div>
//           <div className="flex gap-3">
//             <button className="btn-secondary flex-1" onClick={() => setStep(1)}><ArrowLeft size={16} /> Back</button>
//             <button className="btn-primary flex-1" onClick={() => setStep(3)} disabled={!address}>
//               I've Sent It <ArrowRight size={16} />
//             </button>
//           </div>
//         </div>
//       )}

//       {/* ── Step 3: Details ───────────────────────────────────────────────── */}
//       {step === 3 && (
//         <div className="card p-6 animate-slide-up space-y-4">
//           <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
//             <div>
//               <label className="label">Full Name *</label>
//               <input className="input" placeholder="John Doe" value={name} onChange={e => setName(e.target.value)} />
//             </div>
//             <div>
//               <label className="label">Email *</label>
//               <input className="input" type="email" placeholder="john@example.com" value={email} onChange={e => setEmail(e.target.value)} />
//             </div>
//             <div>
//               <label className="label">Mobile *</label>
//               <input className="input" placeholder="10-digit mobile" value={mobile} onChange={e => setMobile(e.target.value)} maxLength={10} />
//             </div>
//             <div>
//               <label className="label">Crypto Transaction Hash *</label>
//               <div className="relative">
//                 <input
//                   className={`input font-mono text-xs pr-8 ${txIdError ? "border-red-500/50" : txId && !txIdError && !txIdChecking ? "border-[#10c674]/40" : ""}`}
//                   placeholder="0x... or blockchain TXID"
//                   value={txId}
//                   onChange={e => handleTxIdChange(e.target.value)}
//                 />
//                 <span className="absolute right-3 top-1/2 -translate-y-1/2">
//                   {txIdChecking && <Spinner size={14} />}
//                   {!txIdChecking && txIdError && <AlertCircle size={14} className="text-red-400" />}
//                   {!txIdChecking && txId && !txIdError && <CheckCircle size={14} className="text-[#10c674]" />}
//                 </span>
//               </div>
//               {txIdError && <p className="text-red-400 text-xs mt-1 flex items-center gap-1"><AlertCircle size={11} />{txIdError}</p>}
//             </div>
//           </div>

//           {/* Payment section — controlled by admin's seller payout setting */}
//           <div>
//             <p className="label">
//               Receive Payment Via
//               {sellerPayment !== "both" && (
//                 <span className="ml-2 text-[#10c674] normal-case font-semibold text-xs">
//                   ({sellerPayment === "bank_only" ? "Bank Transfer only" : "UPI only"})
//                 </span>
//               )}
//             </p>

//             {/* Show tab switcher only if admin allows both */}
//             {sellerPayment === "both" && (
//               <div className="flex gap-3 mb-4">
//                 {(["upi", "bank"] as const).map(m => (
//                   <button key={m} type="button"
//                     onClick={() => setPaymentMethod(m)}
//                     className={`px-5 py-2 rounded-lg text-sm font-semibold border transition-all ${
//                       paymentMethod === m
//                         ? "bg-[#10c674]/10 border-[#10c674]/40 text-[#10c674]"
//                         : "bg-[#13131c] border-[#1c1c28] text-zinc-400 hover:border-[#10c674]/20"
//                     }`}>
//                     {m === "upi" ? "UPI" : "Bank Transfer"}
//                   </button>
//                 ))}
//               </div>
//             )}

//             {/* UPI form */}
//             {activeMethod === "upi" && (
//               <div>
//                 <label className="label">UPI ID *</label>
//                 <input className="input font-mono" placeholder="name@upi"
//                   value={upiId} onChange={e => setUpiId(e.target.value)} />
//               </div>
//             )}

//             {/* Bank form */}
//             {activeMethod === "bank" && (
//               <div className="space-y-3">
//                 <div>
//                   <label className="label">Bank Name *</label>
//                   <input className="input" placeholder="HDFC Bank"
//                     value={bankName} onChange={e => setBankName(e.target.value)} />
//                 </div>
//                 <div className="grid grid-cols-2 gap-3">
//                   <div>
//                     <label className="label">Account Number *</label>
//                     <input className="input font-mono" placeholder="Account number"
//                       value={accountNumber} onChange={e => setAccountNumber(e.target.value)} />
//                   </div>
//                   <div>
//                     <label className="label">IFSC Code *</label>
//                     <input className="input font-mono uppercase" placeholder="HDFC0001234"
//                       value={ifsc} onChange={e => setIfsc(e.target.value.toUpperCase())} />
//                   </div>
//                 </div>
//               </div>
//             )}
//           </div>

//           <div className="flex gap-3">
//             <button className="btn-secondary flex-1" onClick={() => setStep(2)}><ArrowLeft size={16} /> Back</button>
//             <button className="btn-primary flex-1" onClick={handleSubmit} disabled={submitting || !!txIdError || txIdChecking}>
//               {submitting ? <><Spinner size={16} /> Submitting...</> : <>Submit Withdrawal <ArrowRight size={16} /></>}
//             </button>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }
