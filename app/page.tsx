"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { TrendingUp, TrendingDown, Clock, Shield, Zap, ArrowRight } from "lucide-react";
import type { ExchangeRate } from "@/types";

const CRYPTO_COLORS: Record<string, string> = {
  BTC:  "bg-orange-400/10 border-orange-400/20 text-orange-400",
  ETH:  "bg-purple-400/10 border-purple-400/20 text-purple-400",
  USDT: "bg-[#10c674]/10 border-[#10c674]/20 text-[#10c674]",
};
const CRYPTO_ICONS: Record<string, string> = { BTC: "₿", ETH: "Ξ", USDT: "₮" };

export default function HomePage() {
  const [rates, setRates] = useState<ExchangeRate[]>([]);
  const [ratesLoading, setRatesLoading] = useState(true);

  useEffect(() => {
    fetch("/api/rates")
      .then((r) => r.json())
      .then((d) => { if (d.success) setRates(d.data.rates); })
      .catch(() => {})
      .finally(() => setRatesLoading(false));
  }, []);

  return (
    <div className="min-h-screen">
      {/* Rate Ticker */}
      {rates.length > 0 && (
        <div className="bg-[#111118] border-b border-[#1c1c28] overflow-hidden py-2">
          <div className="flex animate-ticker whitespace-nowrap w-max">
            {[...rates, ...rates].map((r, i) => (
              <span key={i} className="inline-flex items-center gap-3 px-6 text-xs text-zinc-400 font-mono">
                <span className="text-white font-semibold">{r.crypto}/INR</span>
                <span className="text-[#10c674]">Buy ₹{r.buyRate?.toLocaleString("en-IN")}</span>
                <span className="text-red-400">Sell ₹{r.sellRate?.toLocaleString("en-IN")}</span>
                <span className="opacity-20 px-4">|</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Hero */}
      <section className="relative px-4 sm:px-6 pt-20 pb-16 max-w-6xl mx-auto">
        <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(ellipse 100% 60% at 50% -10%, rgba(16,198,116,0.08), transparent)" }} />
        <div className="relative text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#10c674]/10 border border-[#10c674]/20 text-[#10c674] text-xs font-semibold mb-6 animate-fade-in">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10c674] animate-pulse" />
            Fast &amp; Secure Crypto Exchange in India
          </div>
          <h1 className="font-display text-4xl sm:text-6xl font-bold text-white mb-5 leading-tight animate-slide-up">
            Buy &amp; Sell Crypto
            <span className="block text-brand-gradient glow-text">Instantly</span>
          </h1>
          <p className="text-zinc-400 text-lg sm:text-xl mb-10 leading-relaxed">
            Trade BTC, ETH &amp; USDT with INR. Simple, fast, and secure exchange.
            Your funds processed within 30 minutes.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/buy" className="btn-primary text-base px-8 py-3.5">
              <TrendingUp size={18} /> Buy Crypto
            </Link>
            <Link href="/sell" className="inline-flex items-center justify-center gap-2 text-base px-8 py-3.5 rounded-lg font-display font-semibold bg-red-500/10 text-red-400 border border-red-500/25 hover:bg-red-500/20 hover:border-red-500/40 active:scale-95 transition-all duration-200">
              <TrendingDown size={18} /> Sell Crypto
            </Link>
          </div>
        </div>
      </section>

      {/* Rate Cards */}
      <section className="px-4 sm:px-6 pb-16 max-w-6xl mx-auto">
        <h2 className="font-display text-xl font-bold text-white mb-5 text-center">Live Exchange Rates</h2>
        {!ratesLoading && rates.length === 0 && (
          <div className="mb-6 p-4 rounded-xl border border-zinc-700/30 bg-[#111118] text-center">
            <p className="text-zinc-400 text-sm">Rates are being updated. Please check back shortly.</p>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {ratesLoading ? (
            Array(3).fill(null).map((_, i) => (
              <div key={i} className="bg-[#111118] border border-[#1c1c28] rounded-xl p-5 space-y-3">
                <div className="h-10 w-10 bg-[#16161f] rounded-xl shimmer" />
                <div className="h-4 w-1/2 bg-[#16161f] rounded shimmer" />
                <div className="grid grid-cols-2 gap-2">
                  <div className="h-14 bg-[#16161f] rounded-lg shimmer" />
                  <div className="h-14 bg-[#16161f] rounded-lg shimmer" />
                </div>
              </div>
            ))
          ) : rates.length > 0 ? rates.map((r) => (
            <div key={r.crypto} className="card-glow p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono font-bold text-base border ${CRYPTO_COLORS[r.crypto] || "bg-zinc-400/10 border-zinc-400/20 text-zinc-400"}`}>
                    {CRYPTO_ICONS[r.crypto] || r.crypto[0]}
                  </div>
                  <div>
                    <p className="font-display font-bold text-white">{r.crypto}</p>
                    <p className="text-xs text-zinc-500">Indian Rupee</p>
                  </div>
                </div>
                <span className="badge text-xs text-[#10c674] bg-[#10c674]/10 border-[#10c674]/20">Live</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-[#10c674]/5 rounded-lg p-3 text-center">
                  <p className="text-[10px] text-zinc-500 mb-0.5">BUY</p>
                  <p className="font-mono font-bold text-[#10c674] text-sm">₹{r.buyRate?.toLocaleString("en-IN")}</p>
                </div>
                <div className="bg-red-400/5 rounded-lg p-3 text-center">
                  <p className="text-[10px] text-zinc-500 mb-0.5">SELL</p>
                  <p className="font-mono font-bold text-red-400 text-sm">₹{r.sellRate?.toLocaleString("en-IN")}</p>
                </div>
              </div>
            </div>
          )) : (["BTC", "USDT", "ETH"] as const).map((crypto) => (
            <div key={crypto} className="card p-5 opacity-40">
              <div className="flex items-center gap-2.5 mb-4">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono font-bold text-base border ${CRYPTO_COLORS[crypto]}`}>
                  {CRYPTO_ICONS[crypto]}
                </div>
                <div>
                  <p className="font-display font-bold text-white">{crypto}</p>
                  <p className="text-xs text-zinc-500">Rate unavailable</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-[#16161f] rounded-lg p-3 text-center"><p className="text-[10px] text-zinc-500 mb-0.5">BUY</p><p className="font-mono font-bold text-zinc-600 text-sm">—</p></div>
                <div className="bg-[#16161f] rounded-lg p-3 text-center"><p className="text-[10px] text-zinc-500 mb-0.5">SELL</p><p className="font-mono font-bold text-zinc-600 text-sm">—</p></div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="px-4 sm:px-6 pb-20 max-w-6xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { icon: <Zap size={22} />, title: "Fast Processing", desc: "Orders completed within 30 minutes during business hours." },
            { icon: <Shield size={22} />, title: "Secure & Trusted", desc: "All transactions are verified manually by our team." },
            { icon: <Clock size={22} />, title: "24/7 Support", desc: "Chat with our support team for any order queries." },
          ].map((f) => (
            <div key={f.title} className="card p-6 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-[#10c674]/10 border border-[#10c674]/20 text-[#10c674] flex items-center justify-center shrink-0">{f.icon}</div>
              <div>
                <h3 className="font-display font-semibold text-white mb-1">{f.title}</h3>
                <p className="text-sm text-zinc-400 leading-relaxed">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 sm:px-6 pb-20 max-w-6xl mx-auto">
        <div className="card p-8 sm:p-12 text-center relative overflow-hidden">
          <div className="absolute inset-0 opacity-60 pointer-events-none" style={{ background: "radial-gradient(ellipse 80% 50% at 50% -20%, rgba(16,198,116,0.15), transparent)" }} />
          <h2 className="font-display text-3xl font-bold text-white mb-3 relative">Ready to trade?</h2>
          <p className="text-zinc-400 mb-6 relative">Start buying or selling crypto in under 2 minutes.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center relative">
            <Link href="/buy" className="btn-primary"><TrendingUp size={16} /> Get Started <ArrowRight size={14} /></Link>
            <Link href="/track-order" className="btn-secondary">Track an Order</Link>
          </div>
        </div>
      </section>
    </div>
  );
}



// "use client";
// import Link from "next/link";
// import { useEffect, useState } from "react";
// import { TrendingUp, TrendingDown, Clock, Shield, Zap, ArrowRight } from "lucide-react";
// import type { ExchangeRate } from "@/types";

// const CRYPTO_COLORS: Record<string, string> = {
//   BTC:  "bg-orange-400/10 border-orange-400/20 text-orange-400",
//   ETH:  "bg-purple-400/10 border-purple-400/20 text-purple-400",
//   USDT: "bg-[#10c674]/10 border-[#10c674]/20 text-[#10c674]",
// };
// const CRYPTO_ICONS: Record<string, string> = { BTC: "₿", ETH: "Ξ", USDT: "₮" };

// export default function HomePage() {
//   const [rates, setRates] = useState<ExchangeRate[]>([]);
//   const [ratesLoading, setRatesLoading] = useState(true);

//   useEffect(() => {
//     fetch("/api/rates")
//       .then((r) => r.json())
//       .then((d) => { if (d.success) setRates(d.data.rates); })
//       .catch(() => {})
//       .finally(() => setRatesLoading(false));
//   }, []);

//   return (
//     <div className="min-h-screen">
//       {/* Rate Ticker */}
//       {rates.length > 0 && (
//         <div className="bg-[#111118] border-b border-[#1c1c28] overflow-hidden py-2">
//           <div className="flex animate-ticker whitespace-nowrap w-max">
//             {[...rates, ...rates].map((r, i) => (
//               <span key={i} className="inline-flex items-center gap-3 px-6 text-xs text-zinc-400 font-mono">
//                 <span className="text-white font-semibold">{r.crypto}/INR</span>
//                 <span className="text-[#10c674]">Buy ₹{r.buyRate?.toLocaleString("en-IN")}</span>
//                 <span className="text-red-400">Sell ₹{r.sellRate?.toLocaleString("en-IN")}</span>
//                 <span className="opacity-20 px-4">|</span>
//               </span>
//             ))}
//           </div>
//         </div>
//       )}

//       {/* Hero */}
//       <section className="relative px-4 sm:px-6 pt-20 pb-16 max-w-6xl mx-auto">
//         <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(ellipse 100% 60% at 50% -10%, rgba(16,198,116,0.08), transparent)" }} />
//         <div className="relative text-center max-w-3xl mx-auto">
//           <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#10c674]/10 border border-[#10c674]/20 text-[#10c674] text-xs font-semibold mb-6 animate-fade-in">
//             <span className="w-1.5 h-1.5 rounded-full bg-[#10c674] animate-pulse" />
//             Fast &amp; Secure Crypto Exchange in India
//           </div>
//           <h1 className="font-display text-4xl sm:text-6xl font-bold text-white mb-5 leading-tight animate-slide-up">
//             Buy &amp; Sell Crypto
//             <span className="block text-brand-gradient glow-text">Instantly</span>
//           </h1>
//           <p className="text-zinc-400 text-lg sm:text-xl mb-10 leading-relaxed">
//             Trade BTC, ETH &amp; USDT with INR. Simple, fast, and secure manual exchange.
//             Your funds processed within 30 minutes.
//           </p>
//           <div className="flex flex-col sm:flex-row gap-3 justify-center">
//             <Link href="/buy" className="btn-primary text-base px-8 py-3.5">
//               <TrendingUp size={18} /> Buy Crypto
//             </Link>
//             <Link href="/sell" className="inline-flex items-center justify-center gap-2 text-base px-8 py-3.5 rounded-lg font-display font-semibold bg-red-500/10 text-red-400 border border-red-500/25 hover:bg-red-500/20 hover:border-red-500/40 active:scale-95 transition-all duration-200">
//               <TrendingDown size={18} /> Sell Crypto
//             </Link>
//           </div>
//         </div>
//       </section>

//       {/* Rate Cards */}
//       <section className="px-4 sm:px-6 pb-16 max-w-6xl mx-auto">
//         <h2 className="font-display text-xl font-bold text-white mb-5 text-center">Live Exchange Rates</h2>
//         {!ratesLoading && rates.length === 0 && (
//           <div className="mb-6 p-4 rounded-xl border border-yellow-500/20 bg-yellow-500/5 text-center">
//             <p className="text-yellow-400 text-sm font-medium">⚠ Google Sheets not configured yet</p>
//             <p className="text-zinc-500 text-xs mt-1">
//               Add <code className="text-zinc-300 font-mono bg-[#111118] px-1 rounded">GOOGLE_SPREADSHEET_ID</code> and{" "}
//               <code className="text-zinc-300 font-mono bg-[#111118] px-1 rounded">GOOGLE_SERVICE_ACCOUNT_JSON</code> to your <code className="text-zinc-300 font-mono bg-[#111118] px-1 rounded">.env.local</code>.
//             </p>
//           </div>
//         )}
//         <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
//           {ratesLoading ? (
//             Array(3).fill(null).map((_, i) => (
//               <div key={i} className="bg-[#111118] border border-[#1c1c28] rounded-xl p-5 space-y-3">
//                 <div className="h-10 w-10 bg-[#16161f] rounded-xl shimmer" />
//                 <div className="h-4 w-1/2 bg-[#16161f] rounded shimmer" />
//                 <div className="grid grid-cols-2 gap-2">
//                   <div className="h-14 bg-[#16161f] rounded-lg shimmer" />
//                   <div className="h-14 bg-[#16161f] rounded-lg shimmer" />
//                 </div>
//               </div>
//             ))
//           ) : rates.length > 0 ? rates.map((r) => (
//             <div key={r.crypto} className="card-glow p-5">
//               <div className="flex items-center justify-between mb-4">
//                 <div className="flex items-center gap-2.5">
//                   <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono font-bold text-base border ${CRYPTO_COLORS[r.crypto] || "bg-zinc-400/10 border-zinc-400/20 text-zinc-400"}`}>
//                     {CRYPTO_ICONS[r.crypto] || r.crypto[0]}
//                   </div>
//                   <div>
//                     <p className="font-display font-bold text-white">{r.crypto}</p>
//                     <p className="text-xs text-zinc-500">Indian Rupee</p>
//                   </div>
//                 </div>
//                 <span className="badge text-xs text-[#10c674] bg-[#10c674]/10 border-[#10c674]/20">Live</span>
//               </div>
//               <div className="grid grid-cols-2 gap-2">
//                 <div className="bg-[#10c674]/5 rounded-lg p-3 text-center">
//                   <p className="text-[10px] text-zinc-500 mb-0.5">BUY</p>
//                   <p className="font-mono font-bold text-[#10c674] text-sm">₹{r.buyRate?.toLocaleString("en-IN")}</p>
//                 </div>
//                 <div className="bg-red-400/5 rounded-lg p-3 text-center">
//                   <p className="text-[10px] text-zinc-500 mb-0.5">SELL</p>
//                   <p className="font-mono font-bold text-red-400 text-sm">₹{r.sellRate?.toLocaleString("en-IN")}</p>
//                 </div>
//               </div>
//             </div>
//           )) : (["BTC", "USDT", "ETH"] as const).map((crypto) => (
//             <div key={crypto} className="card p-5 opacity-40">
//               <div className="flex items-center gap-2.5 mb-4">
//                 <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono font-bold text-base border ${CRYPTO_COLORS[crypto]}`}>
//                   {CRYPTO_ICONS[crypto]}
//                 </div>
//                 <div>
//                   <p className="font-display font-bold text-white">{crypto}</p>
//                   <p className="text-xs text-zinc-500">Rate unavailable</p>
//                 </div>
//               </div>
//               <div className="grid grid-cols-2 gap-2">
//                 <div className="bg-[#16161f] rounded-lg p-3 text-center"><p className="text-[10px] text-zinc-500 mb-0.5">BUY</p><p className="font-mono font-bold text-zinc-600 text-sm">—</p></div>
//                 <div className="bg-[#16161f] rounded-lg p-3 text-center"><p className="text-[10px] text-zinc-500 mb-0.5">SELL</p><p className="font-mono font-bold text-zinc-600 text-sm">—</p></div>
//               </div>
//             </div>
//           ))}
//         </div>
//       </section>

//       {/* Features */}
//       <section className="px-4 sm:px-6 pb-20 max-w-6xl mx-auto">
//         <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
//           {[
//             { icon: <Zap size={22} />, title: "Fast Processing", desc: "Orders completed within 30 minutes during business hours." },
//             { icon: <Shield size={22} />, title: "Secure & Trusted", desc: "All transactions are verified manually by our team." },
//             { icon: <Clock size={22} />, title: "24/7 Support", desc: "Chat with our support team for any order queries." },
//           ].map((f) => (
//             <div key={f.title} className="card p-6 flex items-start gap-4">
//               <div className="w-10 h-10 rounded-xl bg-[#10c674]/10 border border-[#10c674]/20 text-[#10c674] flex items-center justify-center shrink-0">{f.icon}</div>
//               <div>
//                 <h3 className="font-display font-semibold text-white mb-1">{f.title}</h3>
//                 <p className="text-sm text-zinc-400 leading-relaxed">{f.desc}</p>
//               </div>
//             </div>
//           ))}
//         </div>
//       </section>

//       {/* CTA */}
//       <section className="px-4 sm:px-6 pb-20 max-w-6xl mx-auto">
//         <div className="card p-8 sm:p-12 text-center relative overflow-hidden">
//           <div className="absolute inset-0 opacity-60 pointer-events-none" style={{ background: "radial-gradient(ellipse 80% 50% at 50% -20%, rgba(16,198,116,0.15), transparent)" }} />
//           <h2 className="font-display text-3xl font-bold text-white mb-3 relative">Ready to trade?</h2>
//           <p className="text-zinc-400 mb-6 relative">Start buying or selling crypto in under 2 minutes.</p>
//           <div className="flex flex-col sm:flex-row gap-3 justify-center relative">
//             <Link href="/buy" className="btn-primary"><TrendingUp size={16} /> Get Started <ArrowRight size={14} /></Link>
//             <Link href="/track-order" className="btn-secondary">Track an Order</Link>
//           </div>
//         </div>
//       </section>
//     </div>
//   );
// }
