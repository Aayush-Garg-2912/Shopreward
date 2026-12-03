'use client';

import React, { useEffect, useState, use } from 'react';
import { ScratchCard } from '@/components/admin/scratch-card';
import { ScratchGift, ScratchSession } from '@/types';
import { Store, AlertCircle, Sparkles, CheckCircle2 } from 'lucide-react';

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
  const [isRevealed, setIsRevealed] = useState(false);

  useEffect(() => {
    async function initScratch() {
      try {
        // 1. Fetch shop name & validate session
        const metaRes = await fetch(`/api/scratch/${encodeURIComponent(token)}`);
        const metaJson = await metaRes.json();
        if (!metaRes.ok || !metaJson.success) {
          setError(metaJson.error || 'Invalid or expired Scratch QR code.');
          setLoading(false);
          return;
        }
        setShopName(metaJson.data.shopName || 'Apna Supermarket');

        // 2. Draw or retrieve the gift for this offer's scratch card
        const drawRes = await fetch(`/api/scratch/${encodeURIComponent(token)}`, {
          method: 'POST',
        });
        const drawJson = await drawRes.json();
        if (!drawRes.ok || !drawJson.success) {
          setError(drawJson.error || 'Unable to load scratch card.');
        } else {
          setSession(drawJson.data.session);
          setGift(drawJson.data.gift);
        }
      } catch {
        setError('Network error. Please scan the QR code again.');
      } finally {
        setLoading(false);
      }
    }

    initScratch();
  }, [token]);

  if (loading) {
    return (
      <div className="max-w-md mx-auto min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-white">
        <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <p className="mt-4 text-xs font-bold tracking-widest text-amber-400 uppercase">
          Preparing Your Scratch Card...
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
        {session && (
          <p className="text-xs font-bold text-amber-700 bg-amber-100 inline-block px-3 py-1 rounded-full">
            Offer: {session.wheel_reward_label}
          </p>
        )}
      </header>

      <main className="flex-1 flex flex-col items-center justify-center my-6">
        {error ? (
          <div className="w-full p-5 bg-red-50 border border-red-200 rounded-3xl text-center space-y-2">
            <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
            <h2 className="text-base font-black text-red-900">QR Code Unavailable</h2>
            <p className="text-xs text-red-700">{error}</p>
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
              <p className="text-xs font-bold text-slate-500 flex items-center gap-1.5 animate-pulse">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>Rub your finger over the gold card to reveal your gift!</span>
              </p>
            ) : (
              <div className="w-full p-4 bg-emerald-50 border-2 border-emerald-200 rounded-2xl text-center space-y-1 animate-in zoom-in-95">
                <div className="flex items-center justify-center gap-1.5 font-black text-emerald-900 text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <span>Show This Screen to the Store Owner!</span>
                </div>
                <p className="text-xs text-emerald-700">
                  Collect your gift: <strong>{gift.title}</strong>
                </p>
              </div>
            )}
          </div>
        ) : null}
      </main>

      <footer className="text-center text-[11px] text-slate-400">
        Single-use Scratch Pass • No personal data stored
      </footer>
    </div>
  );
}
