'use client';

import React, { useState } from 'react';
import { SpinWheel, PureSpinResult } from '@/components/customer/spin-wheel';
import { formatINR } from '@/lib/formatters';
import { Store, QrCode, Sparkles } from 'lucide-react';

export default function CustomerSpinHomePage() {
  const [shopName, setShopName] = useState('Apna Supermarket');
  const [wonResult, setWonResult] = useState<PureSpinResult | null>(null);

  return (
    <div className="max-w-md mx-auto min-h-screen bg-slate-50 flex flex-col justify-between py-6 px-4">
      {/* Minimal Shop Brand Header */}
      <header className="text-center space-y-1.5">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900 text-white text-xs font-extrabold shadow-md">
          <Store className="w-3.5 h-3.5 text-amber-400" />
          <span>{shopName}</span>
        </div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight pt-1">
          Spin &amp; Win Offer
        </h1>
        <p className="text-xs text-slate-500">
          Spin the wheel below to unlock your shopping reward
        </p>
      </header>

      {/* Pure Spin Wheel */}
      <main className="flex-1 flex flex-col items-center justify-center my-4 space-y-5">
        <SpinWheel
          onWheelLoaded={(name) => setShopName(name)}
          onSpinComplete={(result) => setWonResult(result)}
        />

        {/* Won Offer Card (Shows after spinning so user can show it to Store Owner) */}
        {wonResult?.reward && (
          <div className="w-full bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100/70 rounded-3xl p-5 border-2 border-amber-300 shadow-lg text-center space-y-2.5 animate-in zoom-in-95">
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 bg-amber-200/90 text-amber-950 rounded-full text-[10px] font-black uppercase tracking-wider">
              <Sparkles className="w-3 h-3 text-amber-700" />
              <span>Your Offer</span>
            </div>

            <h2 className="text-xl font-black text-slate-900 tracking-tight">
              🎉 {wonResult.reward.label}
            </h2>

            {wonResult.reward.min_bill_paise > 0 && (
              <p className="text-xs font-bold text-orange-700">
                Shop for {formatINR(wonResult.reward.min_bill_paise)} or above
              </p>
            )}

            <div className="p-3 bg-white/95 rounded-2xl border border-amber-200 text-xs text-slate-700 flex items-start gap-2.5 text-left">
              <QrCode className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <span>
                Show this offer to the <strong>Store Owner</strong> at billing. The owner will show you a <strong>2nd QR code</strong> to scratch &amp; reveal your gift!
              </span>
            </div>
          </div>
        )}
      </main>

      {/* Minimal Footer */}
      <footer className="text-center text-[11px] text-slate-400">
        No signup • No personal data collected
      </footer>
    </div>
  );
}
