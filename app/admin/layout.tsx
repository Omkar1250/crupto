"use client";
import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard, ShoppingCart, Settings, Wallet,
  Building2, MessageSquare, LogOut, Menu, X, ChevronRight,
  Shield, Bell, TrendingUp
} from "lucide-react";
import clsx from "clsx";
import { ToastProvider } from "@/components/ui/Toast";

const NAV = [
  { href: "/admin/dashboard", label: "Dashboard",  icon: LayoutDashboard,  badge: null },
  { href: "/admin/orders",    label: "Orders",      icon: ShoppingCart,     badge: null },
  { href: "/admin/settings",  label: "Settings",    icon: Settings,         badge: null },
  { href: "/admin/wallets",   label: "Wallets",     icon: Wallet,           badge: null },
  { href: "/admin/bank",      label: "Bank / UPI",  icon: Building2,        badge: null },
  { href: "/admin/tickets",   label: "Support",     icon: MessageSquare,    badge: null },
];

function Sidebar({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const router   = useRouter();

  const logout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    router.push("/admin/login");
  };

  return (
    <aside className="flex flex-col h-full bg-[#0d0d14] border-r border-[#1a1a28]" style={{ width: 230 }}>
      {/* Logo */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-[#1a1a28]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#10c674]/15 border border-[#10c674]/30 flex items-center justify-center">
            <Shield size={16} className="text-[#10c674]" />
          </div>
          <div>
            <p className="font-display font-bold text-white text-sm leading-tight">CryptoEx</p>
            <p className="text-[10px] text-zinc-500 font-medium">Admin Console</p>
          </div>
        </div>
        {onClose && (
          <button onClick={onClose} className="text-zinc-500 hover:text-white p-1">
            <X size={16} />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              onClick={onClose}
              className={clsx(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150",
                active
                  ? "bg-[#10c674]/12 text-[#10c674]"
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              )}
            >
              <Icon size={16} className={active ? "text-[#10c674]" : "text-zinc-500"} />
              <span className="flex-1">{label}</span>
              {active && <ChevronRight size={13} className="text-[#10c674]/60" />}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="px-3 py-3 border-t border-[#1a1a28]">
        <a
          href="/"
          target="_blank"
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-xs text-zinc-500 hover:text-zinc-300 hover:bg-white/5 transition-all mb-1"
        >
          <TrendingUp size={14} />
          View Exchange
        </a>
        <button
          onClick={logout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs text-zinc-500 hover:text-red-400 hover:bg-red-400/8 transition-all"
        >
          <LogOut size={14} />
          Sign Out
        </button>
      </div>
    </aside>
  );
}

const PAGE_TITLES: Record<string, string> = {
  "/admin/dashboard": "Dashboard",
  "/admin/orders":    "Orders",
  "/admin/settings":  "Settings",
  "/admin/wallets":   "Wallets",
  "/admin/bank":      "Bank & UPI",
  "/admin/tickets":   "Support",
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname    = usePathname();
  const [open, setOpen] = useState(false);

  if (pathname === "/admin/login") {
    return (
      <ToastProvider>
        <div className="min-h-screen bg-[#080810] flex items-center justify-center">
          {children}
        </div>
      </ToastProvider>
    );
  }

  const title = Object.entries(PAGE_TITLES).find(([k]) => pathname.startsWith(k))?.[1] ?? "Admin";

  return (
    <ToastProvider>
      <div className="flex h-screen bg-[#080810] overflow-hidden">

        {/* Desktop sidebar */}
        <div className="hidden md:flex flex-shrink-0">
          <Sidebar />
        </div>

        {/* Mobile overlay */}
        {open && (
          <div className="fixed inset-0 z-50 md:hidden">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
            <div className="relative h-full" style={{ width: 230 }}>
              <Sidebar onClose={() => setOpen(false)} />
            </div>
          </div>
        )}

        {/* Main */}
        <div className="flex-1 flex flex-col overflow-hidden min-w-0">

          {/* Topbar */}
          <header className="flex-shrink-0 h-14 bg-[#0d0d14] border-b border-[#1a1a28] flex items-center gap-4 px-5">
            <button className="md:hidden text-zinc-400 hover:text-white" onClick={() => setOpen(true)}>
              <Menu size={20} />
            </button>
            <div className="flex-1 min-w-0">
              <h1 className="font-display font-bold text-white text-base">{title}</h1>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#10c674]/10 border border-[#10c674]/20">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10c674] animate-pulse" />
                <span className="text-[10px] font-semibold text-[#10c674]">LIVE</span>
              </div>
            </div>
          </header>

          {/* Page content */}
          <main className="flex-1 overflow-y-auto p-5 sm:p-6">
            {children}
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}
