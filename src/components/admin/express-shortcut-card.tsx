'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Button } from '@/components/ui/button';
import { Zap, Copy, Check, ExternalLink, QrCode } from 'lucide-react';

export function ExpressShortcutCard() {
  const [expressUrl, setExpressUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [qrImg, setQrImg] = useState<string>('');

  useEffect(() => {
    async function loadExpressLink() {
      try {
        const res = await fetch('/api/admin/express-key');
        const json = await res.json();
        if (json.success && json.data?.expressPath) {
          const url =
            typeof window !== 'undefined'
              ? `${window.location.origin}${json.data.expressPath}`
              : json.data.expressPath;
          setExpressUrl(url);
        }
      } catch {
        // ignore if not ready
      }
    }
    loadExpressLink();
  }, []);

  const handleToggleQr = async () => {
    if (!showQr && expressUrl && !qrImg) {
      const dataUrl = await QRCode.toDataURL(expressUrl, { width: 220, margin: 1 });
      setQrImg(dataUrl);
    }
    setShowQr((prev) => !prev);
  };

  const handleCopy = () => {
    if (!expressUrl) return;
    navigator.clipboard.writeText(expressUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!expressUrl) return null;

  return (
    <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-slate-800 text-white rounded-3xl p-5 border border-slate-700/80 shadow-lg space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center flex-shrink-0 shadow-md shadow-orange-500/20">
            <Zap className="w-5 h-5 text-white fill-white" />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 block">
              FAST COUNTER SHORTCUT • NO LOGIN NEEDED
            </span>
            <h3 className="text-sm font-black text-white mt-0.5">
              1-Tap Express 2nd QR App Link
            </h3>
            <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
              Bookmark this secret link or tap <strong>Add to Home Screen</strong> on your phone to generate 2nd QR codes in 1 second without opening Admin every time!
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
          <a
            href={expressUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open Express</span>
          </a>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopy}
            className="bg-slate-800 border-slate-700 text-white hover:bg-slate-700 text-xs flex items-center gap-1.5"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied!' : 'Copy Link'}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleToggleQr}
            className="bg-slate-800 border-slate-700 text-amber-300 hover:bg-slate-700 text-xs flex items-center gap-1.5"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>{showQr ? 'Hide QR' : 'Phone QR'}</span>
          </Button>
        </div>
      </div>

      {showQr && qrImg && (
        <div className="pt-3 border-t border-slate-800 flex flex-col sm:flex-row items-center gap-4">
          <div className="p-2 bg-white rounded-2xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrImg} alt="Express Link QR" className="w-32 h-32 rounded-xl" />
          </div>
          <div className="text-xs text-slate-300 space-y-1 text-center sm:text-left">
            <p className="font-bold text-white">Scan once on Owner&apos;s phone:</p>
            <p className="text-[11px] text-slate-400">
              Open camera on your counter phone, scan this QR, and select <strong>Add to Home Screen</strong> in your browser menu. Keep this secret link private!
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
