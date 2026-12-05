'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminLayout } from '@/components/admin/admin-layout';
import { ExpressShortcutCard } from '@/components/admin/express-shortcut-card';
import { WheelReward, ScratchGift } from '@/types';
import { QrCode, Sparkles, Gift, ArrowRight, KeyRound } from 'lucide-react';

export default function AdminOwnerHubPage() {
  const [rewards, setRewards] = useState<WheelReward[]>([]);
  const [gifts, setGifts] = useState<ScratchGift[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadSummary() {
      try {
        const [wheelRes, giftsRes] = await Promise.all([
          fetch('/api/admin/wheel'),
          fetch('/api/admin/wheel/scratch-gifts'),
        ]);
        const wheelJson = await wheelRes.json();
        const giftsJson = await giftsRes.json();
        if (wheelJson.success) setRewards(wheelJson.data.rewards || []);
        if (giftsJson.success) setGifts(giftsJson.data || []);
      } catch (err) {
        console.error('Failed to load hub summary:', err);
      } finally {
        setLoading(false);
      }
    }
    loadSummary();
  }, []);

  const activeOffersCount = rewards.filter((r) => r.is_active).length;

  return (
    <AdminLayout>
      <div className="space-y-6 max-w-5xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Store Owner Control Hub
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Manage your Shop QR code, Spin Wheel offers, and per-offer Scratch QR rewards.
            </p>
          </div>
          <Link
            href="/admin/account"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-amber-400 text-slate-700 hover:text-slate-900 text-xs font-bold shadow-2xs transition-all self-start"
          >
            <KeyRound className="w-3.5 h-3.5 text-amber-600" />
            <span>Change ID &amp; Password</span>
          </Link>
        </div>

        {/* Fast Express 2nd QR Shortcut Card */}
        <ExpressShortcutCard />

        {/* 3 Core Owner Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* 1. 2nd QR & Scratch Station */}
          <Link
            href="/admin/scratch"
            className="group bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-3xl p-6 shadow-xl border border-slate-700/80 hover:border-amber-400 transition-all flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center text-white shadow-lg shadow-orange-500/30 mb-4">
                <Gift className="w-6 h-6" />
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest text-amber-400">
                STEP 2 • AT COUNTER
              </span>
              <h2 className="text-lg font-black mt-1 tracking-tight">
                Show 2nd QR / Scratch
              </h2>
              <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                Select the offer the customer won on the wheel to show them a dedicated Scratch QR code (or scratch on mobile).
              </p>
            </div>
            <div className="mt-6 flex items-center gap-1.5 text-xs font-black text-amber-400 group-hover:translate-x-1 transition-transform">
              <span>Open Scratch QR Station</span>
              <ArrowRight className="w-4 h-4" />
            </div>
          </Link>

          {/* 2. Wheel & Scratch Gifts Config */}
          <Link
            href="/admin/wheel"
            className="group bg-white rounded-3xl p-6 shadow-xs border border-slate-200/90 hover:border-amber-400 hover:shadow-md transition-all flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mb-4">
                <Sparkles className="w-6 h-6" />
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest text-amber-600">
                WHEEL &amp; GIFT POOLS
              </span>
              <h2 className="text-lg font-black text-slate-900 mt-1 tracking-tight">
                Wheel &amp; Scratch Config
              </h2>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                {loading
                  ? 'Loading offers...'
                  : `${activeOffersCount} active wheel offers and ${gifts.length} surprise scratch gifts configured.`}
              </p>
            </div>
            <div className="mt-6 flex items-center gap-1.5 text-xs font-black text-slate-900 group-hover:text-amber-600 group-hover:translate-x-1 transition-all">
              <span>Edit Offers &amp; Gifts</span>
              <ArrowRight className="w-4 h-4" />
            </div>
          </Link>

          {/* 3. Store QR (1st QR) */}
          <Link
            href="/admin/qr"
            className="group bg-white rounded-3xl p-6 shadow-xs border border-slate-200/90 hover:border-amber-400 hover:shadow-md transition-all flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-800 border border-slate-200 flex items-center justify-center mb-4">
                <QrCode className="w-6 h-6" />
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                STEP 1 • IN SHOP
              </span>
              <h2 className="text-lg font-black text-slate-900 mt-1 tracking-tight">
                Store QR Standee (1st QR)
              </h2>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                Download or print the shop QR poster. Customers scan this to spin your offers wheel with zero signup.
              </p>
            </div>
            <div className="mt-6 flex items-center gap-1.5 text-xs font-black text-slate-900 group-hover:text-amber-600 group-hover:translate-x-1 transition-all">
              <span>View &amp; Print Store QR</span>
              <ArrowRight className="w-4 h-4" />
            </div>
          </Link>
        </div>
      </div>
    </AdminLayout>
  );
}
