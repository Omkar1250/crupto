"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, TrendingUp, TrendingDown, Search, MessageCircle } from "lucide-react";
import clsx from "clsx";

const NAV_LINKS = [
  { href: "/buy",         label: "Buy Crypto",  icon: <TrendingUp size={15} />,    sell: false },
  { href: "/sell",        label: "Sell Crypto", icon: <TrendingDown size={15} />,  sell: true  },
  { href: "/track-order", label: "Track Order", icon: <Search size={15} />,        sell: false },
  { href: "/contact",     label: "Support",     icon: <MessageCircle size={15} />, sell: false },
];

export default function Navbar() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  if (pathname?.startsWith("/admin")) return null;

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-[#0b0b0f]/80 backdrop-blur-xl border-b border-[#1c1c28]">
      <nav className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">

        {/* Logo */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-lg bg-brand/10 border border-brand/30 flex items-center justify-center group-hover:border-brand/60 transition-colors">
            <span className="text-brand font-mono font-bold text-lg leading-none">◈</span>
          </div>
          <span className="font-display font-bold text-lg tracking-tight">
            Crypto<span className="text-brand">Ex</span>
          </span>
        </Link>

        {/* Desktop Nav */}
        <div className="hidden md:flex items-center gap-1">
          {NAV_LINKS.map((link) => {
            const isActive = pathname === link.href;
            if (link.sell) {
              return (
                <Link key={link.href} href={link.href}
                  className={clsx(
                    "flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium transition-all duration-200",
                    isActive
                      ? "bg-red-500/15 text-red-400 border border-red-500/30"
                      : "text-red-400 hover:bg-red-500/10 hover:text-red-300"
                  )}>
                  {link.icon}{link.label}
                </Link>
              );
            }
            return (
              <Link key={link.href} href={link.href}
                className={clsx(
                  "flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium transition-all duration-200",
                  isActive
                    ? "bg-brand/10 text-brand border border-brand/20"
                    : "text-zinc-400 hover:text-white hover:bg-[#16161f]"
                )}>
                {link.icon}{link.label}
              </Link>
            );
          })}
        </div>

        {/* Mobile toggle — no admin button */}
        <button className="md:hidden btn-ghost p-2" onClick={() => setMenuOpen(v => !v)} aria-label="Toggle menu">
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </nav>

      {/* Mobile Menu */}
      {menuOpen && (
        <div className="md:hidden bg-[#111118] border-b border-[#1c1c28] animate-fade-in">
          <div className="px-4 py-3 flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <Link key={link.href} href={link.href} onClick={() => setMenuOpen(false)}
                className={clsx(
                  "flex items-center gap-2 px-3 py-3 rounded-lg text-sm font-medium transition-colors",
                  pathname === link.href
                    ? link.sell ? "bg-red-500/10 text-red-400" : "bg-brand/10 text-brand"
                    : link.sell ? "text-red-400 hover:bg-red-500/10" : "text-zinc-300 hover:bg-[#16161f]"
                )}>
                {link.icon} {link.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
