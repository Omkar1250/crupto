"use client";
import { useState, useEffect, useRef } from "react";
import { useRates, useWalletAddress } from "@/hooks";
import { StepIndicator, CopyButton, Spinner, CryptoIcon } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { CRYPTO_NETWORKS, formatInr, sanitizeString, validateEmail, validateMobile } from "@/lib/orderUtils";
import type { CryptoSymbol, NetworkType, Order } from "@/types";
import { ArrowRight, ArrowLeft, CheckCircle, Upload, X, AlertCircle } from "lucide-react";

const STEPS = ["Select Crypto", "Payment", "Details", "Confirm"];
const CRYPTOS: CryptoSymbol[] = ["BTC", "USDT", "ETH"];

export default function BuyPage() {
  const { getRate, loading: ratesLoading, rates } = useRates();
  const [buyEnabled, setBuyEnabled] = useState(true);
  const [coinBuyActive, setCoinBuyActive] = useState<Record<string, boolean>>({ BTC: true, USDT: true, ETH: true });

  useEffect(() => {
    fetch("/api/rates").then(r => r.json()).then(d => {
      if (d.success) {
        setBuyEnabled(d.data.buyEnabled);
        const active: Record<string, boolean> = {};
        d.data.rates.forEach((r: any) => { active[r.crypto] = r.buyActive !== false; });
        setCoinBuyActive(active);
      }
    }).catch(() => {});
  }, []);

  const isCoinDisabled = (c: string) => !buyEnabled || coinBuyActive[c] === false;
  const { success, error: toastError } = useToast();

  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  const [crypto, setCrypto] = useState<CryptoSymbol>("USDT");
  const [network, setNetwork] = useState<NetworkType>("TRC20");
  const [cryptoAmount, setCryptoAmount] = useState("");
  const [bankDetails, setBankDetails]       = useState<any[]>([]);
  const [loadingBank, setLoadingBank]       = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [txId, setTxId] = useState("");
  const [txIdError, setTxIdError] = useState("");
  const [txIdChecking, setTxIdChecking] = useState(false);
  const [walletAddress, setWalletAddress] = useState("");
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [screenshotName, setScreenshotName] = useState("");

  const txIdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const networks = CRYPTO_NETWORKS[crypto];
  const rate = getRate(crypto, "buy");
  const inrAmount = cryptoAmount ? parseFloat(cryptoAmount) * rate : 0;

  useEffect(() => {
    if (!networks.includes(network)) setNetwork(networks[0]);
  }, [crypto]);

  useEffect(() => {
    if (step === 2) {
      setLoadingBank(true);
      fetch("/api/bank")
        .then(r => r.json())
        .then(d => { if (d.success) setBankDetails(d.data); })
        .catch(() => toastError("Failed to load payment details"))
        .finally(() => setLoadingBank(false));
    }
  }, [step]);

  // Real-time transaction ID duplicate check (debounced)
  const handleTxIdChange = (val: string) => {
    setTxId(val);
    setTxIdError("");
    if (txIdTimer.current) clearTimeout(txIdTimer.current);
    if (!val.trim() || val.trim().length < 3) return;
    txIdTimer.current = setTimeout(async () => {
      setTxIdChecking(true);
      try {
        const res = await fetch(`/api/check-txid?txId=${encodeURIComponent(val.trim())}`);
        const data = await res.json();
        if (data.exists) setTxIdError("This transaction ID has already been submitted.");
      } catch {}
      finally { setTxIdChecking(false); }
    }, 600);
  };

  const handleScreenshot = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toastError("Screenshot must be under 5MB"); return; }
    setScreenshotName(file.name);
    const reader = new FileReader();
    reader.onload = ev => setScreenshot(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const validateStep3 = () => {
    if (!name.trim()) { toastError("Name is required"); return false; }
    if (!validateEmail(email)) { toastError("Invalid email address"); return false; }
    if (!validateMobile(mobile)) { toastError("Invalid Indian mobile number"); return false; }
    if (!txId.trim()) { toastError("Transaction ID is required"); return false; }
    if (txIdError) { toastError("Please use a different transaction ID"); return false; }
    if (!walletAddress.trim()) { toastError("Wallet address is required"); return false; }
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
          type: "buy", crypto, cryptoAmount: parseFloat(cryptoAmount), network,
          name: sanitizeString(name), email: sanitizeString(email), mobile: sanitizeString(mobile),
          txId: sanitizeString(txId), walletAddress: sanitizeString(walletAddress),
          screenshot: screenshot || "",
        }),
      });
      const data = await res.json();
      if (!data.success) {
        if (data.error?.includes("transaction ID")) setTxIdError("This transaction ID has already been submitted.");
        else toastError(data.error || "Submission failed");
        return;
      }
      setCompletedOrder(data.data.order);
      setStep(4);
      success("Order submitted!", "Your order has been received.");
    } catch { toastError("Network error. Please try again."); }
    finally { setSubmitting(false); }
  };

  // ── Step 4: Success (no download) ───────────────────────────────────────────
  if (step === 4 && completedOrder) {
    return (
      <div className="page-container max-w-lg mx-auto">
        <div className="card p-8 text-center animate-slide-up">
          <div className="w-16 h-16 rounded-full bg-[#10c674]/10 border-2 border-[#10c674]/30 flex items-center justify-center mx-auto mb-5">
            <CheckCircle size={32} className="text-[#10c674]" />
          </div>
          <h1 className="font-display text-2xl font-bold text-white mb-2">Order Submitted!</h1>
          <p className="text-zinc-400 mb-6">
            After confirming your payment, crypto will be deposited to your wallet.
          </p>
          <div className="bg-[#13131c] rounded-xl p-5 text-left space-y-3 mb-6 border border-[#1c1c28]">
            <div className="flex justify-between text-sm">
              <span className="text-zinc-500">Order ID</span>
              <span className="font-mono font-bold text-[#10c674]">{completedOrder.orderId}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-zinc-500">Crypto</span>
              <span className="text-white font-semibold">{completedOrder.cryptoAmount} {completedOrder.crypto}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-zinc-500">Amount Paid</span>
              <span className="text-white">{formatInr(completedOrder.inrAmount)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-zinc-500">Status</span>
              <span className="text-yellow-400 font-semibold">Pending Review</span>
            </div>
          </div>
          <div className="bg-[#10c674]/5 border border-[#10c674]/20 rounded-xl p-3 mb-5">
            <p className="text-xs text-zinc-400">Save your Order ID to track status</p>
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
        <h1 className="section-title mb-1">Buy Crypto</h1>
        <p className="text-zinc-500 text-sm">Complete the steps below to purchase cryptocurrency</p>
      </div>
      <div className="mb-8 flex justify-center">
        <StepIndicator steps={STEPS} current={step} />
      </div>

      {step === 1 && (
        <div className="card p-6 animate-slide-up space-y-6">
          <div>
            <p className="label">Select Cryptocurrency</p>
            <div className="grid grid-cols-3 gap-3">
              {CRYPTOS.map(c => (
                <button key={c} onClick={() => !isCoinDisabled(c) && setCrypto(c)}
                  className={`card p-4 flex flex-col items-center gap-2 transition-all duration-200 relative ${
                    isCoinDisabled(c) ? "opacity-40 cursor-not-allowed border-zinc-800" :
                    crypto === c ? "border-[#10c674]/50 bg-[#10c674]/5" : "hover:border-zinc-700"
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
                    network === n ? "bg-[#10c674]/10 border-[#10c674]/40 text-[#10c674]" : "bg-[#13131c] border-[#1c1c28] text-zinc-400 hover:border-[#10c674]/20"
                  }`}>{n}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="label">Amount ({crypto})</p>
            <div className="relative">
              <input className="input pr-20 font-mono" type="number" placeholder="0.00"
                value={cryptoAmount} onChange={e => setCryptoAmount(e.target.value)} min="0" step="any" />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-500">{crypto}</span>
            </div>
            {inrAmount > 0 && (
              <p className="text-xs text-[#10c674] mt-1.5 font-mono">
                ≈ {formatInr(inrAmount)} <span className="text-zinc-500">@ ₹{rate.toLocaleString()}/{crypto}</span>
              </p>
            )}
          </div>
          {isCoinDisabled(crypto) ? (
            <div className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm font-semibold">
              <AlertCircle size={16} /> Buying {crypto} is currently disabled
            </div>
          ) : (
            <button className="btn-primary w-full" disabled={!cryptoAmount || parseFloat(cryptoAmount) <= 0 || ratesLoading} onClick={() => setStep(2)}>
              Continue <ArrowRight size={16} />
            </button>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="card p-6 animate-slide-up space-y-5">
          <div className="bg-[#10c674]/5 border border-[#10c674]/20 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-zinc-500">You are buying</p>
              <p className="font-display font-bold text-white text-lg">{cryptoAmount} {crypto}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-zinc-500">You pay</p>
              <p className="font-mono font-bold text-[#10c674] text-lg">{formatInr(inrAmount)}</p>
            </div>
          </div>
          <p className="label">Payment Options</p>
          {loadingBank ? <div className="flex justify-center py-8"><Spinner /></div>
            : bankDetails.length === 0
              ? <p className="text-zinc-500 text-sm text-center py-6">No payment methods available. Contact support.</p>
              : <div className="space-y-3">
                {bankDetails.map((b, i) => (
                  <div key={i} className="card p-4 space-y-3">
                    <p className="font-semibold text-white text-sm">{b.bankName}</p>
                    <div className="grid grid-cols-2 gap-y-2 text-sm">
                      <span className="text-zinc-500">Account Holder</span>
                      <div className="flex items-center justify-end gap-2"><span className="text-white font-mono">{b.accountHolder}</span><CopyButton text={b.accountHolder} /></div>
                      <span className="text-zinc-500">Account Number</span>
                      <div className="flex items-center justify-end gap-2"><span className="text-white font-mono">{b.accountNumber}</span><CopyButton text={b.accountNumber} /></div>
                      <span className="text-zinc-500">IFSC Code</span>
                      <div className="flex items-center justify-end gap-2"><span className="text-white font-mono">{b.ifsc}</span><CopyButton text={b.ifsc} /></div>
                      {b.upiId && <>
                        <span className="text-zinc-500">UPI ID</span>
                        <div className="flex items-center justify-end gap-2"><span className="text-white font-mono">{b.upiId}</span><CopyButton text={b.upiId} /></div>
                      </>}
                    </div>
                  </div>
                ))}
              </div>
          }
          <div className="flex gap-3">
            <button className="btn-secondary flex-1" onClick={() => setStep(1)}><ArrowLeft size={16} /> Back</button>
            <button className="btn-primary flex-1" onClick={() => setStep(3)}>I've Paid <ArrowRight size={16} /></button>
          </div>
        </div>
      )}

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
              <label className="label">Payment Transaction ID *</label>
              <div className="relative">
                <input
                  className={`input font-mono pr-8 ${txIdError ? "border-red-500/50 focus:border-red-500/70" : txId && !txIdError && !txIdChecking ? "border-[#10c674]/40" : ""}`}
                  placeholder="UTR / Transaction ID"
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
          <div>
            <label className="label">Your {crypto} Wallet Address *</label>
            <input className="input font-mono text-xs" placeholder={`${crypto} address on ${network}`} value={walletAddress} onChange={e => setWalletAddress(e.target.value)} />
          </div>
          <div>
            <label className="label">Payment Screenshot</label>
            <label className="flex flex-col items-center gap-2 p-6 border-2 border-dashed border-[#1c1c28] rounded-xl cursor-pointer hover:border-[#10c674]/30 transition-colors bg-[#13131c]">
              {screenshot ? (
                <div className="flex items-center gap-2 text-[#10c674] text-sm">
                  <CheckCircle size={16} /><span>{screenshotName}</span>
                  <button onClick={e => { e.preventDefault(); setScreenshot(null); setScreenshotName(""); }} className="text-zinc-500 hover:text-red-400"><X size={14} /></button>
                </div>
              ) : (
                <><Upload size={24} className="text-zinc-600" /><span className="text-sm text-zinc-400">Click to upload screenshot</span><span className="text-xs text-zinc-600">PNG, JPG up to 5MB</span></>
              )}
              <input type="file" className="hidden" accept="image/*" onChange={handleScreenshot} />
            </label>
          </div>
          <div className="flex gap-3">
            <button className="btn-secondary flex-1" onClick={() => setStep(2)}><ArrowLeft size={16} /> Back</button>
            <button className="btn-primary flex-1" onClick={handleSubmit} disabled={submitting || !!txIdError || txIdChecking}>
              {submitting ? <><Spinner size={16} /> Submitting...</> : <>Submit Order <ArrowRight size={16} /></>}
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
// import type { CryptoSymbol, NetworkType, Order } from "@/types";
// import { ArrowRight, ArrowLeft, CheckCircle, Upload, X, AlertCircle } from "lucide-react";

// const STEPS = ["Select Crypto", "Payment", "Details", "Confirm"];
// const CRYPTOS: CryptoSymbol[] = ["BTC", "USDT", "ETH"];

// export default function BuyPage() {
//   const { getRate, loading: ratesLoading } = useRates();
//   const { success, error: toastError } = useToast();

//   const [step, setStep] = useState(1);
//   const [submitting, setSubmitting] = useState(false);
//   const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

//   const [crypto, setCrypto] = useState<CryptoSymbol>("USDT");
//   const [network, setNetwork] = useState<NetworkType>("TRC20");
//   const [cryptoAmount, setCryptoAmount] = useState("");
//   const [bankDetails, setBankDetails]       = useState<any[]>([]);
//   const [loadingBank, setLoadingBank]       = useState(false);

//   const [name, setName] = useState("");
//   const [email, setEmail] = useState("");
//   const [mobile, setMobile] = useState("");
//   const [txId, setTxId] = useState("");
//   const [txIdError, setTxIdError] = useState("");
//   const [txIdChecking, setTxIdChecking] = useState(false);
//   const [walletAddress, setWalletAddress] = useState("");
//   const [screenshot, setScreenshot] = useState<string | null>(null);
//   const [screenshotName, setScreenshotName] = useState("");

//   const txIdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
//   const networks = CRYPTO_NETWORKS[crypto];
//   const rate = getRate(crypto, "buy");
//   const inrAmount = cryptoAmount ? parseFloat(cryptoAmount) * rate : 0;

//   useEffect(() => {
//     if (!networks.includes(network)) setNetwork(networks[0]);
//   }, [crypto]);

//   useEffect(() => {
//     if (step === 2) {
//       setLoadingBank(true);
//       fetch("/api/bank")
//         .then(r => r.json())
//         .then(d => { if (d.success) setBankDetails(d.data); })
//         .catch(() => toastError("Failed to load payment details"))
//         .finally(() => setLoadingBank(false));
//     }
//   }, [step]);

//   // Real-time transaction ID duplicate check (debounced)
//   const handleTxIdChange = (val: string) => {
//     setTxId(val);
//     setTxIdError("");
//     if (txIdTimer.current) clearTimeout(txIdTimer.current);
//     if (!val.trim() || val.trim().length < 3) return;
//     txIdTimer.current = setTimeout(async () => {
//       setTxIdChecking(true);
//       try {
//         const res = await fetch(`/api/check-txid?txId=${encodeURIComponent(val.trim())}`);
//         const data = await res.json();
//         if (data.exists) setTxIdError("This transaction ID has already been submitted.");
//       } catch {}
//       finally { setTxIdChecking(false); }
//     }, 600);
//   };

//   const handleScreenshot = (e: React.ChangeEvent<HTMLInputElement>) => {
//     const file = e.target.files?.[0];
//     if (!file) return;
//     if (file.size > 5 * 1024 * 1024) { toastError("Screenshot must be under 5MB"); return; }
//     setScreenshotName(file.name);
//     const reader = new FileReader();
//     reader.onload = ev => setScreenshot(ev.target?.result as string);
//     reader.readAsDataURL(file);
//   };

//   const validateStep3 = () => {
//     if (!name.trim()) { toastError("Name is required"); return false; }
//     if (!validateEmail(email)) { toastError("Invalid email address"); return false; }
//     if (!validateMobile(mobile)) { toastError("Invalid Indian mobile number"); return false; }
//     if (!txId.trim()) { toastError("Transaction ID is required"); return false; }
//     if (txIdError) { toastError("Please use a different transaction ID"); return false; }
//     if (!walletAddress.trim()) { toastError("Wallet address is required"); return false; }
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
//           type: "buy", crypto, cryptoAmount: parseFloat(cryptoAmount), network,
//           name: sanitizeString(name), email: sanitizeString(email), mobile: sanitizeString(mobile),
//           txId: sanitizeString(txId), walletAddress: sanitizeString(walletAddress),
//           screenshot: screenshot || "",
//         }),
//       });
//       const data = await res.json();
//       if (!data.success) {
//         if (data.error?.includes("transaction ID")) setTxIdError("This transaction ID has already been submitted.");
//         else toastError(data.error || "Submission failed");
//         return;
//       }
//       setCompletedOrder(data.data.order);
//       setStep(4);
//       success("Order submitted!", "Your order has been received.");
//     } catch { toastError("Network error. Please try again."); }
//     finally { setSubmitting(false); }
//   };

//   // ── Step 4: Success (no download) ───────────────────────────────────────────
//   if (step === 4 && completedOrder) {
//     return (
//       <div className="page-container max-w-lg mx-auto">
//         <div className="card p-8 text-center animate-slide-up">
//           <div className="w-16 h-16 rounded-full bg-[#10c674]/10 border-2 border-[#10c674]/30 flex items-center justify-center mx-auto mb-5">
//             <CheckCircle size={32} className="text-[#10c674]" />
//           </div>
//           <h1 className="font-display text-2xl font-bold text-white mb-2">Order Submitted!</h1>
//           <p className="text-zinc-400 mb-6">
//             After confirming your payment, crypto will be deposited to your wallet.
//           </p>
//           <div className="bg-[#13131c] rounded-xl p-5 text-left space-y-3 mb-6 border border-[#1c1c28]">
//             <div className="flex justify-between text-sm">
//               <span className="text-zinc-500">Order ID</span>
//               <span className="font-mono font-bold text-[#10c674]">{completedOrder.orderId}</span>
//             </div>
//             <div className="flex justify-between text-sm">
//               <span className="text-zinc-500">Crypto</span>
//               <span className="text-white font-semibold">{completedOrder.cryptoAmount} {completedOrder.crypto}</span>
//             </div>
//             <div className="flex justify-between text-sm">
//               <span className="text-zinc-500">Amount Paid</span>
//               <span className="text-white">{formatInr(completedOrder.inrAmount)}</span>
//             </div>
//             <div className="flex justify-between text-sm">
//               <span className="text-zinc-500">Status</span>
//               <span className="text-yellow-400 font-semibold">Pending Review</span>
//             </div>
//           </div>
//           <div className="bg-[#10c674]/5 border border-[#10c674]/20 rounded-xl p-3 mb-5">
//             <p className="text-xs text-zinc-400">Save your Order ID to track status</p>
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
//         <h1 className="section-title mb-1">Buy Crypto</h1>
//         <p className="text-zinc-500 text-sm">Complete the steps below to purchase cryptocurrency</p>
//       </div>
//       <div className="mb-8 flex justify-center">
//         <StepIndicator steps={STEPS} current={step} />
//       </div>

//       {step === 1 && (
//         <div className="card p-6 animate-slide-up space-y-6">
//           <div>
//             <p className="label">Select Cryptocurrency</p>
//             <div className="grid grid-cols-3 gap-3">
//               {CRYPTOS.map(c => (
//                 <button key={c} onClick={() => setCrypto(c)}
//                   className={`card p-4 flex flex-col items-center gap-2 transition-all duration-200 ${
//                     crypto === c ? "border-[#10c674]/50 bg-[#10c674]/5" : "hover:border-zinc-700"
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
//                     network === n ? "bg-[#10c674]/10 border-[#10c674]/40 text-[#10c674]" : "bg-[#13131c] border-[#1c1c28] text-zinc-400 hover:border-[#10c674]/20"
//                   }`}>{n}</button>
//               ))}
//             </div>
//           </div>
//           <div>
//             <p className="label">Amount ({crypto})</p>
//             <div className="relative">
//               <input className="input pr-20 font-mono" type="number" placeholder="0.00"
//                 value={cryptoAmount} onChange={e => setCryptoAmount(e.target.value)} min="0" step="any" />
//               <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-500">{crypto}</span>
//             </div>
//             {inrAmount > 0 && (
//               <p className="text-xs text-[#10c674] mt-1.5 font-mono">
//                 ≈ {formatInr(inrAmount)} <span className="text-zinc-500">@ ₹{rate.toLocaleString()}/{crypto}</span>
//               </p>
//             )}
//           </div>
//           <button className="btn-primary w-full" disabled={!cryptoAmount || parseFloat(cryptoAmount) <= 0 || ratesLoading} onClick={() => setStep(2)}>
//             Continue <ArrowRight size={16} />
//           </button>
//         </div>
//       )}

//       {step === 2 && (
//         <div className="card p-6 animate-slide-up space-y-5">
//           <div className="bg-[#10c674]/5 border border-[#10c674]/20 rounded-xl p-4 flex items-center justify-between">
//             <div>
//               <p className="text-xs text-zinc-500">You are buying</p>
//               <p className="font-display font-bold text-white text-lg">{cryptoAmount} {crypto}</p>
//             </div>
//             <div className="text-right">
//               <p className="text-xs text-zinc-500">You pay</p>
//               <p className="font-mono font-bold text-[#10c674] text-lg">{formatInr(inrAmount)}</p>
//             </div>
//           </div>
//           <p className="label">Payment Options</p>
//           {loadingBank ? <div className="flex justify-center py-8"><Spinner /></div>
//             : bankDetails.length === 0
//               ? <p className="text-zinc-500 text-sm text-center py-6">No payment methods available. Contact support.</p>
//               : <div className="space-y-3">
//                 {bankDetails.map((b, i) => (
//                   <div key={i} className="card p-4 space-y-3">
//                     <p className="font-semibold text-white text-sm">{b.bankName}</p>
//                     <div className="grid grid-cols-2 gap-y-2 text-sm">
//                       <span className="text-zinc-500">Account Holder</span>
//                       <div className="flex items-center justify-end gap-2"><span className="text-white font-mono">{b.accountHolder}</span><CopyButton text={b.accountHolder} /></div>
//                       <span className="text-zinc-500">Account Number</span>
//                       <div className="flex items-center justify-end gap-2"><span className="text-white font-mono">{b.accountNumber}</span><CopyButton text={b.accountNumber} /></div>
//                       <span className="text-zinc-500">IFSC Code</span>
//                       <div className="flex items-center justify-end gap-2"><span className="text-white font-mono">{b.ifsc}</span><CopyButton text={b.ifsc} /></div>
//                       {b.upiId && <>
//                         <span className="text-zinc-500">UPI ID</span>
//                         <div className="flex items-center justify-end gap-2"><span className="text-white font-mono">{b.upiId}</span><CopyButton text={b.upiId} /></div>
//                       </>}
//                     </div>
//                   </div>
//                 ))}
//               </div>
//           }
//           <div className="flex gap-3">
//             <button className="btn-secondary flex-1" onClick={() => setStep(1)}><ArrowLeft size={16} /> Back</button>
//             <button className="btn-primary flex-1" onClick={() => setStep(3)}>I've Paid <ArrowRight size={16} /></button>
//           </div>
//         </div>
//       )}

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
//               <label className="label">Payment Transaction ID *</label>
//               <div className="relative">
//                 <input
//                   className={`input font-mono pr-8 ${txIdError ? "border-red-500/50 focus:border-red-500/70" : txId && !txIdError && !txIdChecking ? "border-[#10c674]/40" : ""}`}
//                   placeholder="UTR / Transaction ID"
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
//           <div>
//             <label className="label">Your {crypto} Wallet Address *</label>
//             <input className="input font-mono text-xs" placeholder={`${crypto} address on ${network}`} value={walletAddress} onChange={e => setWalletAddress(e.target.value)} />
//           </div>
//           <div>
//             <label className="label">Payment Screenshot</label>
//             <label className="flex flex-col items-center gap-2 p-6 border-2 border-dashed border-[#1c1c28] rounded-xl cursor-pointer hover:border-[#10c674]/30 transition-colors bg-[#13131c]">
//               {screenshot ? (
//                 <div className="flex items-center gap-2 text-[#10c674] text-sm">
//                   <CheckCircle size={16} /><span>{screenshotName}</span>
//                   <button onClick={e => { e.preventDefault(); setScreenshot(null); setScreenshotName(""); }} className="text-zinc-500 hover:text-red-400"><X size={14} /></button>
//                 </div>
//               ) : (
//                 <><Upload size={24} className="text-zinc-600" /><span className="text-sm text-zinc-400">Click to upload screenshot</span><span className="text-xs text-zinc-600">PNG, JPG up to 5MB</span></>
//               )}
//               <input type="file" className="hidden" accept="image/*" onChange={handleScreenshot} />
//             </label>
//           </div>
//           <div className="flex gap-3">
//             <button className="btn-secondary flex-1" onClick={() => setStep(2)}><ArrowLeft size={16} /> Back</button>
//             <button className="btn-primary flex-1" onClick={handleSubmit} disabled={submitting || !!txIdError || txIdChecking}>
//               {submitting ? <><Spinner size={16} /> Submitting...</> : <>Submit Order <ArrowRight size={16} /></>}
//             </button>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }
