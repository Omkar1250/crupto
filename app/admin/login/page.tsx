"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Shield, AlertCircle } from "lucide-react";
import { Spinner } from "@/components/ui";

export default function AdminLoginPage() {
  const [password, setPassword]     = useState("");
  const [show,     setShow]         = useState(false);
  const [loading,  setLoading]      = useState(false);
  const [error,    setError]        = useState("");
  const [attempts, setAttempts]     = useState(0);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || loading) return;
    setLoading(true);
    setError("");

    try {
      const res  = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();

      if (data.success) {
        router.push("/admin/dashboard");
      } else {
        const n = attempts + 1;
        setAttempts(n);
        setPassword("");
        if (res.status === 429) {
          setError("Too many failed attempts. Please wait 15 minutes.");
        } else {
          setError(n >= 3 ? `Incorrect password (${n} attempts)` : "Incorrect password");
        }
      }
    } catch {
      setError("Connection error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-sm px-4">
      <div className="text-center mb-8">
        <div className="w-16 h-16 rounded-2xl bg-[#10c674]/10 border border-[#10c674]/25 flex items-center justify-center mx-auto mb-4">
          <Shield size={28} className="text-[#10c674]" />
        </div>
        <h1 className="font-display text-2xl font-bold text-white mb-1">Admin Access</h1>
        <p className="text-zinc-500 text-sm">CryptoEx Admin Console</p>
      </div>

      <div className="bg-[#0d0d14] border border-[#1a1a28] rounded-2xl p-6">
        <form onSubmit={handleLogin} className="space-y-4" autoComplete="off">
          <div>
            <label className="label">Password</label>
            <div className="relative">
              <input
                className={`input pr-11 ${error ? "border-red-500/50" : ""}`}
                type={show ? "text" : "password"}
                placeholder="Enter admin password"
                value={password}
                onChange={e => { setPassword(e.target.value); setError(""); }}
                autoFocus
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShow(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition-colors"
              >
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/8 border border-red-500/20 text-red-400 text-sm">
              <AlertCircle size={15} className="shrink-0" />
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn-primary w-full py-3"
            disabled={loading || !password}
          >
            {loading ? <><Spinner size={16} /> Verifying...</> : "Sign In"}
          </button>
        </form>

        <p className="text-center mt-5">
          <a href="/" className="text-xs text-zinc-600 hover:text-zinc-400 transition-colors">
            ← Back to Exchange
          </a>
        </p>
      </div>

      <p className="text-center text-[11px] text-zinc-700 mt-4">
        Protected by HMAC-SHA256 session tokens
      </p>
    </div>
  );
}
