'use client';

import React, { useState, useEffect, useCallback } from 'react';
import QRCode from 'qrcode';
import { AdminLayout } from '@/components/admin/admin-layout';
import { ExpressShortcutCard } from '@/components/admin/express-shortcut-card';
import { WheelReward, ScratchGift, ScratchClaim, ScratchSession } from '@/types';
import { ScratchCard } from '@/components/admin/scratch-card';
import { Button } from '@/components/ui/button';
import { formatINR, formatDateIndian } from '@/lib/formatters';
import {
  Sparkles,
  RotateCcw,
  CheckCircle2,
  Clock,
  AlertCircle,
  ChevronRight,
  QrCode,
  Smartphone,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';

const OWNER_AUTO_CLEAR_SECONDS = 20;

export default function AdminScratchPage() {
  const [rewards, setRewards] = useState<WheelReward[]>([]);
  const [loading, setLoading] = useState(true);
  const [recentClaims, setRecentClaims] = useState<ScratchClaim[]>([]);

  // Active 2nd QR / Scratch Session
  const [selectedReward, setSelectedReward] = useState<WheelReward | null>(null);
  const [session, setSession] = useState<ScratchSession | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [scratchUrl, setScratchUrl] = useState<string>('');
  const [creatingLoading, setCreatingLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Security auto-reset countdown after scratch
  const [autoResetSeconds, setAutoResetSeconds] = useState<number | null>(null);
  const [pendingSecondsLeft, setPendingSecondsLeft] = useState<number>(300);

  // Direct scratch on Owner's mobile mode
  const [mode, setMode] = useState<'qr' | 'direct'>('qr');
  const [directGift, setDirectGift] = useState<ScratchGift | null>(null);
  const [directLoading, setDirectLoading] = useState(false);
  const [directRevealed, setDirectRevealed] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [wheelRes, claimsRes] = await Promise.all([
        fetch('/api/admin/wheel'),
        fetch('/api/admin/scratch/claims?limit=15'),
      ]);

      const wheelJson = await wheelRes.json();
      if (wheelJson.success) {
        setRewards(wheelJson.data.rewards || []);
      }

      const claimsJson = await claimsRes.json();
      if (claimsJson.success) {
        setRecentClaims(claimsJson.data || []);
      }
    } catch (err) {
      console.error('Failed to load scratch station data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleReset = useCallback(() => {
    setSelectedReward(null);
    setSession(null);
    setQrDataUrl('');
    setScratchUrl('');
    setDirectGift(null);
    setDirectRevealed(false);
    setErrorMsg(null);
    setMode('qr');
    setAutoResetSeconds(null);
    loadData();
  }, [loadData]);

  // Poll live status of the 2nd QR session while pending
  useEffect(() => {
    if (!session || session.status === 'scratched' || mode !== 'qr') return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/admin/scratch/session/${encodeURIComponent(session.token)}`);
        const json = await res.json();
        if (json.success && json.data) {
          setSession(json.data);
          if (json.data.status === 'scratched') {
            setQrDataUrl(''); // Hide old QR immediately
            setAutoResetSeconds(OWNER_AUTO_CLEAR_SECONDS);
            loadData();
          }
        }
      } catch {
        // ignore polling blip
      }
    }, 1500);

    return () => clearInterval(interval);
  }, [session, mode, loadData]);

  // Countdown for unscanned pending QR expiry (5 min)
  useEffect(() => {
    if (!session || session.status !== 'pending' || mode !== 'qr') return;

    const updateRemaining = () => {
      const diff = Math.max(0, Math.floor((new Date(session.expires_at).getTime() - Date.now()) / 1000));
      setPendingSecondsLeft(diff);
      if (diff === 0 && selectedReward) {
        // Auto-rotate to a fresh QR if expired without scan
        handleSelectReward(selectedReward);
      }
    };

    updateRemaining();
    const t = setInterval(updateRemaining, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, mode, selectedReward]);

  // Auto-change / clear screen shortly after customer scratches (anti-fraud)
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

  const handleSelectReward = async (reward: WheelReward) => {
    setSelectedReward(reward);
    setCreatingLoading(true);
    setErrorMsg(null);
    setSession(null);
    setQrDataUrl('');
    setScratchUrl('');
    setMode('qr');
    setDirectGift(null);
    setDirectRevealed(false);
    setAutoResetSeconds(null);

    try {
      const res = await fetch('/api/admin/scratch/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wheelRewardId: reward.id }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.error || 'Failed to generate Scratch QR');
      } else {
        const createdSession: ScratchSession = json.data.session;
        const fullUrl =
          typeof window !== 'undefined'
            ? `${window.location.origin}${json.data.scratchPath}`
            : json.data.scratchPath;

        setSession(createdSession);
        setScratchUrl(fullUrl);

        const dataUrl = await QRCode.toDataURL(fullUrl, {
          width: 360,
          margin: 2,
          color: { dark: '#0f172a', light: '#ffffff' },
        });
        setQrDataUrl(dataUrl);
      }
    } catch {
      setErrorMsg('Network error generating Scratch QR');
    } finally {
      setCreatingLoading(false);
    }
  };

  const handleSwitchToDirectScratch = async () => {
    if (!session) return;
    setMode('direct');
    setDirectLoading(true);
    setErrorMsg(null);
    setQrDataUrl('');

    try {
      const res = await fetch(`/api/scratch/${encodeURIComponent(session.token)}`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.error || 'Failed to prepare direct scratch card');
      } else {
        setSession(json.data.session);
        setDirectGift(json.data.gift);
        loadData();
      }
    } catch {
      setErrorMsg('Network error loading scratch card');
    } finally {
      setDirectLoading(false);
    }
  };

  const handleCopyUrl = () => {
    if (!scratchUrl) return;
    navigator.clipboard.writeText(scratchUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <AdminLayout>
      <div className="space-y-6 max-w-4xl mx-auto pb-12">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-md shadow-orange-500/20">
                <QrCode className="w-4 h-4" />
              </div>
              <span>2nd QR &amp; Scratch Station</span>
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Each 2nd QR works strictly ONE TIME. Once scanned, it automatically invalidates and rotates.
            </p>
          </div>

          {selectedReward && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleReset}
              className="flex items-center gap-1.5 self-start text-xs font-bold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Next Customer</span>
            </Button>
          )}
        </div>

        {/* Active 2nd QR / Scratch Card View */}
        {selectedReward ? (
          <div className="bg-white rounded-3xl p-6 md:p-8 border border-slate-200/80 shadow-lg text-center flex flex-col items-center animate-in zoom-in-95 space-y-5">
            <span className="text-[11px] font-black uppercase tracking-widest text-amber-700 bg-amber-50 px-3.5 py-1 rounded-full border border-amber-200/80">
              Offer: {selectedReward.label}
            </span>

            {creatingLoading ? (
              <div className="py-16 flex flex-col items-center gap-3">
                <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
                <span className="text-xs font-bold text-slate-500">
                  Generating One-Time Scratch QR...
                </span>
              </div>
            ) : errorMsg ? (
              <div className="py-6 max-w-sm space-y-3">
                <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{errorMsg}</span>
                </div>
                <Button size="sm" onClick={handleReset} className="w-full">
                  Back to Offers
                </Button>
              </div>
            ) : mode === 'qr' && session ? (
              <div className="w-full max-w-md flex flex-col items-center space-y-4">
                {session.status === 'scratched' ? (
                  /* QR Used -> Immediately Hide QR & Show Won Gift + Auto-Clear Countdown */
                  <div className="w-full space-y-4 animate-in zoom-in-95">
                    <div className="p-5 bg-emerald-50 border-2 border-emerald-300 rounded-3xl text-center space-y-2">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-md">
                        <CheckCircle2 className="w-7 h-7" />
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-200 text-emerald-950 text-[10px] font-black uppercase tracking-wider">
                        <ShieldCheck className="w-3 h-3" />
                        QR Scanned &amp; Invalidated
                      </span>
                      <h3 className="text-lg font-black text-slate-900">
                        Customer Scratched!
                      </h3>
                      <p className="text-xl font-black text-emerald-700 bg-white py-2.5 px-4 rounded-2xl border border-emerald-200 shadow-2xs">
                        🎁 {session.gift_title}
                      </p>
                      <p className="text-[11px] text-emerald-800">
                        Old QR has been permanently locked so nobody else can scan it.
                      </p>
                    </div>

                    {autoResetSeconds !== null && (
                      <div className="text-xs font-bold text-slate-500 flex items-center justify-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-600" />
                        <span>Screen automatically resetting in {autoResetSeconds}s...</span>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <Button
                        size="lg"
                        onClick={() => handleSelectReward(selectedReward)}
                        variant="outline"
                        className="flex-1 text-xs font-bold"
                      >
                        New QR (Same Offer)
                      </Button>
                      <Button
                        size="lg"
                        onClick={handleReset}
                        className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs"
                      >
                        Done • Next Customer
                      </Button>
                    </div>
                  </div>
                ) : (
                  /* Pending -> Show Single-Use 2nd QR */
                  <>
                    <div>
                      <h2 className="text-xl font-black text-slate-900">
                        Show This One-Time 2nd QR
                      </h2>
                      <p className="text-xs text-slate-500 mt-1">
                        Valid for 1 scan only • Auto-expires in{' '}
                        <strong className="font-mono text-amber-700">
                          {formatTimer(pendingSecondsLeft)}
                        </strong>
                      </p>
                    </div>

                    <div className="p-4 bg-slate-50 rounded-3xl border-2 border-amber-300 shadow-inner">
                      {qrDataUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={qrDataUrl}
                          alt="2nd Offer Scratch QR"
                          className="w-60 h-60 rounded-2xl shadow-sm"
                        />
                      )}
                    </div>

                    <div className="inline-flex items-center gap-2 px-4 py-2 bg-amber-50 border border-amber-200 rounded-full text-xs font-bold text-amber-800">
                      <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                      <span>Waiting for 1 scan (locks immediately after scan)...</span>
                    </div>

                    <div className="w-full pt-3 border-t border-slate-100 flex flex-col gap-2">
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleCopyUrl}
                          className="flex-1 text-xs flex items-center justify-center gap-1.5"
                        >
                          {copied ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copied ? 'Link Copied' : 'Copy One-Time Link'}</span>
                        </Button>
                        <a
                          href={scratchUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Open</span>
                        </a>
                      </div>

                      <Button
                        type="button"
                        size="md"
                        onClick={handleSwitchToDirectScratch}
                        className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 mt-1"
                      >
                        <Smartphone className="w-4 h-4 text-amber-400" />
                        <span>Or Scratch Directly on Owner&apos;s Mobile</span>
                      </Button>
                    </div>
                  </>
                )}
              </div>
            ) : mode === 'direct' ? (
              <div className="w-full flex flex-col items-center space-y-4">
                {directLoading ? (
                  <div className="py-12 flex flex-col items-center gap-3">
                    <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
                    <span className="text-xs font-bold text-slate-500">
                      Loading Scratch Card...
                    </span>
                  </div>
                ) : directGift ? (
                  <>
                    <ScratchCard
                      key={directGift.id}
                      giftTitle={directGift.title}
                      giftDescription={directGift.description}
                      offerLabel={selectedReward.label}
                      onRevealed={() => {
                        setDirectRevealed(true);
                        setAutoResetSeconds(OWNER_AUTO_CLEAR_SECONDS);
                      }}
                    />
                    {directRevealed && autoResetSeconds !== null ? (
                      <p className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-amber-600" />
                        <span>Clearing card automatically in {autoResetSeconds}s...</span>
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500 flex items-center gap-1.5 font-bold">
                        <Sparkles className="w-4 h-4 text-amber-500" />
                        <span>Customer rubs finger on card to reveal surprise gift!</span>
                      </p>
                    )}
                    <Button
                      size="lg"
                      onClick={handleReset}
                      className="w-full max-w-xs bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm"
                    >
                      <CheckCircle2 className="w-4 h-4 mr-1.5" />
                      <span>Gift Handed Over • Next Customer</span>
                    </Button>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : (
          /* Offer Picker Grid */
          <div className="space-y-4">
            <ExpressShortcutCard />

            <div className="bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-600/10 rounded-2xl p-4 border border-amber-200/80 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center font-black text-lg flex-shrink-0">
                2
              </div>
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                  Select Customer&apos;s Wheel Offer
                </h3>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Tap the offer won on the wheel to generate a strict one-time 2nd Scratch QR.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {loading ? (
                <div className="col-span-2 py-12 text-center text-xs text-slate-400">
                  Loading wheel offers...
                </div>
              ) : (
                rewards
                  .filter((r) => r.is_active)
                  .map((reward) => (
                    <button
                      key={reward.id}
                      type="button"
                      onClick={() => handleSelectReward(reward)}
                      className="p-4 rounded-2xl bg-white border border-slate-200/90 hover:border-amber-400 hover:shadow-md transition-all text-left flex items-center justify-between group active:scale-[0.98] cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="w-4 h-4 rounded-full flex-shrink-0 shadow-xs"
                          style={{ backgroundColor: reward.color }}
                        />
                        <div>
                          <span className="font-extrabold text-slate-900 text-sm block group-hover:text-amber-600 transition-colors">
                            {reward.label}
                          </span>
                          <span className="text-[11px] text-slate-500 block">
                            Min. Shopping:{' '}
                            {reward.min_bill_paise > 0 ? formatINR(reward.min_bill_paise) : 'Any Amount'}
                          </span>
                        </div>
                      </div>

                      <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center font-bold text-xs flex-shrink-0 group-hover:bg-amber-500 group-hover:text-white transition-all">
                        <ChevronRight className="w-4 h-4" />
                      </div>
                    </button>
                  ))
              )}
            </div>

            {recentClaims.length > 0 && (
              <div className="mt-8 bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs space-y-3">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-400" />
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                      Recent Scratch Gifts Revealed
                    </h3>
                  </div>
                  <span className="text-[10px] font-bold text-slate-400">
                    {recentClaims.length} Revealed
                  </span>
                </div>

                <div className="divide-y divide-slate-100">
                  {recentClaims.map((claim) => (
                    <div key={claim.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-extrabold text-slate-900 block">
                          🎁 {claim.gift_title}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          From: {claim.wheel_reward_label}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400">
                        {formatDateIndian(claim.claimed_at)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
