'use client';

import React, { useState, useEffect, useCallback } from 'react';
import QRCode from 'qrcode';
import { WheelReward, ScratchGift, ScratchSession } from '@/types';
import { ScratchCard } from '@/components/admin/scratch-card';
import { Button } from '@/components/ui/button';
import { formatINR } from '@/lib/formatters';
import {
  Zap,
  RotateCcw,
  CheckCircle2,
  Clock,
  AlertCircle,
  Smartphone,
  ShieldCheck,
  Sparkles,
  Store,
} from 'lucide-react';

interface ExpressCounterClientProps {
  expressKey: string;
  shopName: string;
  initialRewards: WheelReward[];
}

const AUTO_CLEAR_SECONDS = 15;

export function ExpressCounterClient({
  expressKey,
  shopName,
  initialRewards,
}: ExpressCounterClientProps) {
  const [selectedReward, setSelectedReward] = useState<WheelReward | null>(null);
  const [session, setSession] = useState<ScratchSession | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [loadingQr, setLoadingQr] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [pendingSecondsLeft, setPendingSecondsLeft] = useState<number>(300);
  const [autoResetSeconds, setAutoResetSeconds] = useState<number | null>(null);

  // Direct scratch fallback
  const [mode, setMode] = useState<'qr' | 'direct'>('qr');
  const [directGift, setDirectGift] = useState<ScratchGift | null>(null);
  const [directLoading, setDirectLoading] = useState(false);
  const [directRevealed, setDirectRevealed] = useState(false);

  const handleReset = useCallback(() => {
    setSelectedReward(null);
    setSession(null);
    setQrDataUrl('');
    setErrorMsg(null);
    setMode('qr');
    setDirectGift(null);
    setDirectRevealed(false);
    setAutoResetSeconds(null);
  }, []);

  const handlePickOffer = useCallback(
    async (reward: WheelReward) => {
      setSelectedReward(reward);
      setLoadingQr(true);
      setErrorMsg(null);
      setSession(null);
      setQrDataUrl('');
      setMode('qr');
      setDirectGift(null);
      setDirectRevealed(false);
      setAutoResetSeconds(null);

      try {
        const res = await fetch(`/api/express/${encodeURIComponent(expressKey)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ wheelRewardId: reward.id }),
        });

        const json = await res.json();
        if (!res.ok || !json.success) {
          setErrorMsg(json.error || 'Failed to generate 2nd QR');
        } else {
          const created: ScratchSession = json.data.session;
          const fullUrl =
            typeof window !== 'undefined'
              ? `${window.location.origin}${json.data.scratchPath}`
              : json.data.scratchPath;

          setSession(created);
          const url = await QRCode.toDataURL(fullUrl, {
            width: 340,
            margin: 1,
            color: { dark: '#0f172a', light: '#ffffff' },
          });
          setQrDataUrl(url);
        }
      } catch {
        setErrorMsg('Network error generating 2nd QR');
      } finally {
        setLoadingQr(false);
      }
    },
    [expressKey]
  );

  // Poll live status while pending
  useEffect(() => {
    if (!session || session.status === 'scratched' || mode !== 'qr') return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/express/${encodeURIComponent(expressKey)}/status?token=${encodeURIComponent(session.token)}`
        );
        const json = await res.json();
        if (json.success && json.data) {
          setSession(json.data);
          if (json.data.status === 'scratched') {
            setQrDataUrl('');
            setAutoResetSeconds(AUTO_CLEAR_SECONDS);
          }
        }
      } catch {
        // ignore poll error
      }
    }, 1500);

    return () => clearInterval(interval);
  }, [session, mode, expressKey]);

  // Pending 5m countdown
  useEffect(() => {
    if (!session || session.status !== 'pending' || mode !== 'qr') return;
    const updateRemaining = () => {
      const diff = Math.max(0, Math.floor((new Date(session.expires_at).getTime() - Date.now()) / 1000));
      setPendingSecondsLeft(diff);
      if (diff === 0 && selectedReward) {
        handlePickOffer(selectedReward);
      }
    };
    updateRemaining();
    const t = setInterval(updateRemaining, 1000);
    return () => clearInterval(t);
  }, [session, mode, selectedReward, handlePickOffer]);

  // Auto-reset after scan/reveal
  useEffect(() => {
    if (autoResetSeconds === null) return;
    const t = setInterval(() => {
      setAutoResetSeconds((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          clearInterval(t);
          handleReset();
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [autoResetSeconds, handleReset]);

  const handleDirectScratch = async () => {
    if (!session) return;
    setMode('direct');
    setDirectLoading(true);
    setQrDataUrl('');
    try {
      const res = await fetch(`/api/scratch/${encodeURIComponent(session.token)}`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.error || 'Failed to open scratch card');
      } else {
        setSession(json.data.session);
        setDirectGift(json.data.gift);
      }
    } catch {
      setErrorMsg('Network error');
    } finally {
      setDirectLoading(false);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col max-w-md mx-auto">
      {/* Compact Instant Top Bar */}
      <header className="px-4 py-3.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between sticky top-0 z-20 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center shadow-md shadow-orange-500/20">
            <Zap className="w-4 h-4 text-white fill-white" />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 block leading-none">
              EXPRESS 2ND QR
            </span>
            <h1 className="text-sm font-black text-white flex items-center gap-1 mt-0.5 leading-none">
              <Store className="w-3 h-3 text-slate-400" />
              <span>{shopName}</span>
            </h1>
          </div>
        </div>

        {selectedReward && (
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 border border-slate-700 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 p-4 flex flex-col">
        {selectedReward ? (
          <div className="flex-1 flex flex-col items-center justify-center bg-white text-slate-900 rounded-3xl p-5 shadow-2xl space-y-4 animate-in zoom-in-95">
            <span className="text-[11px] font-black uppercase tracking-wider text-amber-700 bg-amber-100 px-3 py-1 rounded-full">
              {selectedReward.label}
            </span>

            {loadingQr ? (
              <div className="py-16 flex flex-col items-center gap-3">
                <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
                <span className="text-xs font-bold text-slate-500">Creating QR...</span>
              </div>
            ) : errorMsg ? (
              <div className="py-6 space-y-3 text-center">
                <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
                <p className="text-xs text-red-700 font-semibold">{errorMsg}</p>
                <Button size="sm" onClick={handleReset}>
                  Back to Offers
                </Button>
              </div>
            ) : mode === 'qr' && session ? (
              session.status === 'scratched' ? (
                <div className="w-full space-y-4 text-center animate-in zoom-in-95">
                  <div className="p-5 bg-emerald-50 border-2 border-emerald-300 rounded-3xl space-y-2">
                    <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-200 text-emerald-950 text-[10px] font-black uppercase">
                      <ShieldCheck className="w-3 h-3" /> QR Scanned &amp; Locked
                    </span>
                    <h2 className="text-lg font-black text-slate-900">Customer Won:</h2>
                    <p className="text-xl font-black text-emerald-700 bg-white py-2.5 px-3 rounded-2xl border border-emerald-200">
                      🎁 {session.gift_title}
                    </p>
                  </div>

                  {autoResetSeconds !== null && (
                    <p className="text-xs font-bold text-slate-500 flex items-center justify-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                      <span>Next customer ready in {autoResetSeconds}s...</span>
                    </p>
                  )}

                  <Button
                    size="lg"
                    onClick={handleReset}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black"
                  >
                    Done • Next Customer
                  </Button>
                </div>
              ) : (
                <div className="w-full flex flex-col items-center space-y-3 text-center">
                  <div>
                    <h2 className="text-lg font-black text-slate-900">Scan to Scratch Gift</h2>
                    <p className="text-xs text-slate-500">
                      1-time QR • Expires in{' '}
                      <strong className="font-mono text-amber-700">
                        {formatTimer(pendingSecondsLeft)}
                      </strong>
                    </p>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-3xl border-2 border-amber-400 shadow-inner">
                    {qrDataUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={qrDataUrl} alt="2nd QR" className="w-56 h-56 rounded-2xl" />
                    )}
                  </div>

                  <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-full text-[11px] font-bold text-amber-800">
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                    <span>Waiting for customer scan...</span>
                  </div>

                  <Button
                    type="button"
                    size="md"
                    onClick={handleDirectScratch}
                    className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 mt-1"
                  >
                    <Smartphone className="w-4 h-4 text-amber-400" />
                    <span>Scratch on Owner&apos;s Phone Instead</span>
                  </Button>
                </div>
              )
            ) : mode === 'direct' ? (
              <div className="w-full flex flex-col items-center space-y-3">
                {directLoading ? (
                  <div className="py-12 text-xs font-bold text-slate-500">Loading Card...</div>
                ) : directGift ? (
                  <>
                    <ScratchCard
                      key={directGift.id}
                      giftTitle={directGift.title}
                      giftDescription={directGift.description}
                      offerLabel={selectedReward.label}
                      onRevealed={() => {
                        setDirectRevealed(true);
                        setAutoResetSeconds(AUTO_CLEAR_SECONDS);
                      }}
                    />
                    {directRevealed && autoResetSeconds !== null ? (
                      <p className="text-xs font-bold text-emerald-700">
                        Auto-clearing in {autoResetSeconds}s...
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500 flex items-center gap-1 font-bold">
                        <Sparkles className="w-4 h-4 text-amber-500" />
                        <span>Rub card to reveal gift!</span>
                      </p>
                    )}
                    <Button
                      size="lg"
                      onClick={handleReset}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black"
                    >
                      Done • Next Customer
                    </Button>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : (
          /* Instant 1-Tap Offer Grid */
          <div className="space-y-3">
            <div className="px-1">
              <p className="text-xs font-bold text-slate-300">
                Tap customer&apos;s won offer for instant 2nd QR:
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {initialRewards.map((reward) => (
                <button
                  key={reward.id}
                  type="button"
                  onClick={() => handlePickOffer(reward)}
                  className="p-4 rounded-2xl bg-slate-900 border border-slate-800 hover:border-amber-400 active:scale-95 transition-all text-left flex flex-col justify-between min-h-[104px] shadow-md cursor-pointer"
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className="w-3.5 h-3.5 rounded-full shadow-xs"
                      style={{ backgroundColor: reward.color }}
                    />
                    {reward.min_bill_paise > 0 && (
                      <span className="text-[11px] font-black text-amber-400 font-mono">
                        {formatINR(reward.min_bill_paise)}+
                      </span>
                    )}
                  </div>

                  <span className="font-extrabold text-sm text-white leading-snug mt-2">
                    {reward.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
