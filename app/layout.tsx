import type { Metadata, Viewport } from "next";
import { Syne, DM_Sans, JetBrains_Mono } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { ToastProvider } from "@/components/ui/Toast";
import Navbar from "@/components/ui/Navbar";

const syne = Syne({ subsets: ["latin"], variable: "--font-syne", display: "swap" });
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans", display: "swap" });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains-mono", display: "swap" });

export const metadata: Metadata = {
  title: "CryptoEx — Buy & Sell Crypto Instantly",
  description: "Fast, secure manual crypto exchange. Buy and sell BTC, ETH, USDT in India.",
  keywords: ["crypto exchange", "buy bitcoin", "sell USDT", "crypto India"],
};

export const viewport: Viewport = {
  themeColor: "#0b0b0f",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className={`${syne.variable} ${dmSans.variable} ${jetbrainsMono.variable} font-body bg-[#0b0b0f] text-white antialiased min-h-screen`}>
        <ToastProvider>
          <Suspense fallback={<div className="h-16 bg-[#0b0b0f] border-b border-[#1c1c28]" />}>
            <Navbar />
          </Suspense>
          <main className="pt-16">{children}</main>
        </ToastProvider>
      </body>
    </html>
  );
}
