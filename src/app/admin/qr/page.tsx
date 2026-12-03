'use client';

import React, { useEffect, useState } from 'react';
import { AdminLayout } from '@/components/admin/admin-layout';
import QRCode from 'qrcode';
import { Button } from '@/components/ui/button';
import { QrCode, Printer, Download, Copy, Check, Sparkles, Store } from 'lucide-react';

export default function AdminShopQrPage() {
  const [shopName, setShopName] = useState('Apna Supermarket');
  const [tagline, setTagline] = useState('Scan, Spin & Win Gifts!');
  const [appUrl, setAppUrl] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function init() {
      try {
        const res = await fetch('/api/admin/settings');
        const json = await res.json();
        if (json.success && json.data.settings) {
          setShopName(json.data.settings.shop_name);
        }
      } catch (err) {
        console.error('Failed to load shop settings:', err);
      }

      const currentOrigin =
        typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
      setAppUrl(currentOrigin);

      try {
        const url = await QRCode.toDataURL(currentOrigin, {
          width: 500,
          margin: 2,
          color: {
            dark: '#0f172a',
            light: '#ffffff',
          },
        });
        setQrDataUrl(url);
      } catch (err) {
        console.error('QR creation error:', err);
      }
    }
    init();
  }, []);

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `${shopName.replace(/\s+/g, '_')}_QR_Poster.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(appUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header - Hidden in Print */}
        <div className="print:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              <QrCode className="w-6 h-6 text-amber-500" />
              <span>Shop QR Code & Printable Standee</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Printable poster for shop checkout counter and entrance
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyLink}
              className="flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy URL'}</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownload}
              className="flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PNG</span>
            </Button>
            <Button
              size="sm"
              onClick={handlePrint}
              className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Poster</span>
            </Button>
          </div>
        </div>

        {/* Customization Controls - Hidden in Print */}
        <div className="print:hidden bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs max-w-2xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="font-bold text-slate-700 block mb-1">Shop Name</label>
            <input
              type="text"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Poster Slogan / Headline</label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
        </div>

        {/* Printable Standee Poster Container */}
        <div className="bg-white rounded-3xl p-8 md:p-12 border-2 border-slate-200 shadow-xl max-w-lg mx-auto flex flex-col items-center text-center print:border-none print:shadow-none print:p-4 print:m-0 print:max-w-none">
          {/* Top Shop Banner */}
          <div className="flex items-center gap-2 mb-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center text-white font-black text-sm">
              <Store className="w-5 h-5" />
            </div>
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">
              {shopName}
            </h2>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 border border-amber-200/90 rounded-full text-xs font-bold text-amber-900 mb-6">
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>OFFICIAL REWARDS PROGRAM</span>
          </div>

          {/* Slogan */}
          <h3 className="text-3xl font-black text-slate-900 tracking-tight leading-tight max-w-sm mb-2">
            {tagline}
          </h3>
          <p className="text-sm text-slate-500 max-w-xs mb-6">
            Open your phone camera and scan this QR code to spin our exclusive wheel of offers — no login or app needed!
          </p>

          {/* QR Code */}
          <div className="p-5 bg-slate-50 rounded-3xl border-2 border-slate-200/80 shadow-inner flex items-center justify-center">
            {qrDataUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrDataUrl}
                alt="Store Rewards QR"
                className="w-64 h-64 rounded-2xl shadow-sm"
              />
            )}
          </div>

          {/* Step Instructions */}
          <div className="grid grid-cols-3 gap-3 w-full mt-8 pt-6 border-t border-slate-100 text-xs">
            <div className="flex flex-col items-center">
              <span className="w-6 h-6 rounded-full bg-slate-900 text-white font-bold flex items-center justify-center text-xs mb-1">
                1
              </span>
              <span className="font-bold text-slate-800">Scan QR</span>
              <span className="text-[10px] text-slate-400">Zero Registration</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="w-6 h-6 rounded-full bg-slate-900 text-white font-bold flex items-center justify-center text-xs mb-1">
                2
              </span>
              <span className="font-bold text-slate-800">Spin Wheel</span>
              <span className="text-[10px] text-slate-400">Unlock Offer</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="w-6 h-6 rounded-full bg-slate-900 text-white font-bold flex items-center justify-center text-xs mb-1">
                3
              </span>
              <span className="font-bold text-slate-800">Scratch Gift</span>
              <span className="text-[10px] text-slate-400">Scan 2nd QR</span>
            </div>
          </div>

          <div className="mt-6 text-[10px] text-slate-400 font-mono tracking-wider">
            {appUrl}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
