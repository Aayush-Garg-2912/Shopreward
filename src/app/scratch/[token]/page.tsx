'use client';

import React, { useEffect, useState, useRef, use } from 'react';
import { ScratchCard } from '@/components/admin/scratch-card';
import { ScratchGift, ScratchSession } from '@/types';
import { Store, Sparkles, CheckCircle2, ShieldAlert, Clock, Lock } from 'lucide-react';

const POST_SCRATCH_SECONDS = 45;

export default function CustomerScratchPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [shopName, setShopName] = useState('Apna Supermarket');
  const [session, setSession] = useState<ScratchSession | null>(null);
  const [gift, setGift] = useState<ScratchGift | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [alreadyUsed, setAlreadyUsed] = useState(false);
  const [isRevealed, setIsRevealed] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(POST_SCRATCH_SECONDS);
  const [isLockedExpired, setIsLockedExpired] = useState(false);

  const hasClaimedRef = useRef(false);

  useEffect(() => {
    if (hasClaimedRef.current) return;
    hasClaimedRef.current = true;

    async function claimAndLoadScratch() {
      try {
        const res = await fetch(`/api/scratch/${encodeURIComponent(token)}`, {
          method: 'POST',
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setAlreadyUsed(Boolean(json.alreadyUsed) || res.status === 410);
          setError(json.error || 'This Scratch QR code is invalid or already used.');
        } else {
          setShopName(json.data.shopName || 'Apna Supermarket');
          setSession(json.data.session);
          setGift(json.data.gift);
        }
      } catch {
        setError('Network error. Please ask the Store Owner for a fresh QR code.');
      } finally {
        setLoading(false);
      }
    }

    claimAndLoadScratch();
  }, [token]);

  // Auto-lock & clear prize screen shortly after scratching to prevent fraud
  useEffect(() => {
    if (!isRevealed || isLockedExpired) return;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setIsLockedExpired(true);
          setGift(null);
          setSession(null);
          if (typeof window !== 'undefined') {
            try {
              window.history.replaceState(null, '', '/?expired=1');
            } catch {
              // ignore history errors
            }
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isRevealed, isLockedExpired]);

  if (loading) {
    return (
      <div className="max-w-md mx-auto min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-white">
        <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <p className="mt-4 text-xs font-bold tracking-widest text-amber-400 uppercase">
          Unlocking One-Time Scratch Card...
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto min-h-screen bg-slate-50 flex flex-col justify-between py-6 px-4">
      <header className="text-center space-y-1.5">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900 text-white text-xs font-extrabold shadow-md">
          <Store className="w-3.5 h-3.5 text-amber-400" />
          <span>{shopName}</span>
        </div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight pt-1">
          Lucky Scratch Card
        </h1>
        {session && !isLockedExpired && (
          <p className="text-xs font-bold text-amber-700 bg-amber-100 inline-block px-3 py-1 rounded-full">
            Offer: {session.wheel_reward_label}
          </p>
        )}
      </header>

      <main className="flex-1 flex flex-col items-center justify-center my-6">
        {isLockedExpired ? (
          <div className="w-full p-6 bg-slate-900 text-white border border-slate-800 rounded-3xl text-center space-y-3 shadow-xl animate-in zoom-in-95">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto border border-amber-500/30">
              <Lock className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-black tracking-tight">
              Scratch Pass Completed &amp; Expired
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              For security, this one-time scratch screen has automatically closed after reveal. This link cannot be reopened.
            </p>
          </div>
        ) : error ? (
          <div className="w-full p-6 bg-red-50 border-2 border-red-200 rounded-3xl text-center space-y-3 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-black text-red-900">
              {alreadyUsed ? 'QR Code Already Scanned!' : 'QR Code Unavailable'}
            </h2>
            <p className="text-xs text-red-700 leading-relaxed">{error}</p>
          </div>
        ) : gift && session ? (
          <div className="w-full flex flex-col items-center space-y-5">
            <ScratchCard
              key={gift.id}
              giftTitle={gift.title}
              giftDescription={gift.description}
              offerLabel={session.wheel_reward_label}
              onRevealed={() => setIsRevealed(true)}
            />

            {!isRevealed ? (
              <div className="text-center space-y-1">
                <p className="text-xs font-bold text-slate-600 flex items-center justify-center gap-1.5 animate-pulse">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>Rub your finger over the gold card to reveal your gift!</span>
                </p>
                <p className="text-[10px] text-slate-400">
                  One-time card • Do not refresh or close this tab
                </p>
              </div>
            ) : (
              <div className="w-full p-4 bg-emerald-50 border-2 border-emerald-200 rounded-2xl text-center space-y-2.5 animate-in zoom-in-95">
                <div className="flex items-center justify-center gap-1.5 font-black text-emerald-900 text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <span>Show This Screen to the Store Owner!</span>
                </div>
                <p className="text-xs text-emerald-700">
                  Collect your gift: <strong>{gift.title}</strong>
                </p>

                {/* Live Auto-Expiry Security Countdown */}
                <div className="pt-2 border-t border-emerald-200/80 space-y-1.5">
                  <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-emerald-800">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span>Screen auto-locks in {secondsLeft}s</span>
                  </div>
                  <div className="w-full h-1.5 bg-emerald-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 transition-all duration-1000 ease-linear"
                      style={{ width: `${(secondsLeft / POST_SCRATCH_SECONDS) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </main>

      <footer className="text-center text-[11px] text-slate-400">
        Single-use Scratch Pass • Auto-expires after reveal
      </footer>
    </div>
  );
}
