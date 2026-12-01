"use client";

import React from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight } from "lucide-react";

interface StoreUnavailableViewProps {
  storeName?: string;
  logoUrl?: string;
}

export default function StoreUnavailableView({
  storeName,
  logoUrl,
}: StoreUnavailableViewProps) {
  return (
    <div className="min-h-screen bg-[#FBFBFA] flex flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-stone-200/90 shadow-sm space-y-5">
        {logoUrl ? (
          <img
            src={logoUrl}
            alt={storeName || "Store"}
            className="w-16 h-16 rounded-full mx-auto object-cover border border-stone-200"
          />
        ) : (
          <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center font-bold text-xl mx-auto border border-rose-200">
            <AlertCircle className="w-7 h-7" />
          </div>
        )}

        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
            Site Temporarily Unavailable
          </span>
          <h1 className="text-2xl font-bold text-zinc-900 tracking-tight pt-1">
            {storeName ? `${storeName} is temporarily unavailable` : "Site temporarily unavailable"}
          </h1>
          <p className="text-sm text-zinc-500 leading-relaxed">
            This website is currently unavailable to visitors. Please check back again soon.
          </p>
        </div>

        <div className="pt-4 border-t border-zinc-100 flex items-center justify-between text-[11px] text-zinc-400">
          <Link
            href="/dashboard/billing"
            className="text-purple-700 font-semibold hover:underline inline-flex items-center gap-1"
          >
            <span>Store owner? Renew or manage plan</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
          <Link href="/" className="hover:text-zinc-600">
            SellNest
          </Link>
        </div>
      </div>
    </div>
  );
}

