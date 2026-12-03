'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { WheelReward } from '@/types';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { Sparkles, Trophy, AlertCircle, QrCode, ArrowRight } from 'lucide-react';
import { formatINR } from '@/lib/formatters';

export interface PureSpinResult {
  reward: WheelReward;
  segmentIndex: number;
}

interface SpinWheelProps {
  onWheelLoaded?: (shopName: string, segments: WheelReward[]) => void;
  onSpinComplete?: (result: PureSpinResult) => void;
}

function playTickSound(pitch = 600) {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, ctx.currentTime);
    gain.gain.setValueAtTime(0.09, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.04);
  } catch {
    // Ignore audio permission restrictions
  }
}

function playWinSound() {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const chords = [
      { freq: 523.25, time: 0 },
      { freq: 659.25, time: 0.1 },
      { freq: 783.99, time: 0.2 },
      { freq: 1046.5, time: 0.35 },
      { freq: 1318.5, time: 0.5 },
    ];
    chords.forEach(({ freq, time }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, ctx.currentTime + time);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + time + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + time);
      osc.stop(ctx.currentTime + time + 0.4);
    });
  } catch {
    // Ignore audio errors
  }
}

function splitSliceLabel(label: string): [string, string | null] {
  if (label.includes('→')) {
    const [top, bottom] = label.split('→').map((p) => p.trim());
    return [top.slice(0, 14), bottom.slice(0, 14)];
  }
  if (label.length > 13) {
    const mid = Math.ceil(label.length / 2);
    const spaceIdx = label.lastIndexOf(' ', mid);
    if (spaceIdx > 2) {
      return [label.slice(0, spaceIdx), label.slice(spaceIdx + 1, spaceIdx + 15)];
    }
    return [label.slice(0, 13), label.slice(13, 26)];
  }
  return [label, null];
}

export function SpinWheel({ onWheelLoaded, onSpinComplete }: SpinWheelProps) {
  const [segments, setSegments] = useState<WheelReward[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasSpun, setHasSpun] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const [rotationDegrees, setRotationDegrees] = useState(0);
  const [wonResult, setWonResult] = useState<PureSpinResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isWinModalOpen, setIsWinModalOpen] = useState(false);

  const currentRotationRef = useRef(0);

  useEffect(() => {
    async function loadWheel() {
      try {
        const res = await fetch('/api/spin');
        const json = await res.json();
        if (json.success && json.data?.segments) {
          setSegments(json.data.segments);
          if (onWheelLoaded) {
            onWheelLoaded(json.data.shopName || 'ShopReward', json.data.segments);
          }
        }
      } catch (err) {
        console.error('Failed to load wheel segments:', err);
        setErrorMessage('Unable to load wheel offers.');
      } finally {
        setLoading(false);
      }
    }
    loadWheel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const triggerSpin = useCallback(async () => {
    if (isSpinning || hasSpun || segments.length === 0) return;

    setErrorMessage(null);
    setIsSpinning(true);

    try {
      const res = await fetch('/api/spin', { method: 'POST' });
      const json = await res.json();

      if (!res.ok || !json.success) {
        setErrorMessage(json.error || 'Spin failed. Please try again.');
        setIsSpinning(false);
        return;
      }

      const result: PureSpinResult = json.data;
      const targetIndex = result.segmentIndex ?? 0;
      const totalSegments = segments.length;
      const segmentAngle = 360 / totalSegments;

      const targetSliceCenter = (targetIndex + 0.5) * segmentAngle;
      const stopAngle = (270 - targetSliceCenter + 360) % 360;

      const extraSpins = 6 * 360;
      const currentMod = currentRotationRef.current % 360;
      const targetDelta = (stopAngle - currentMod + 360) % 360;
      const finalDegrees = currentRotationRef.current + extraSpins + targetDelta;

      currentRotationRef.current = finalDegrees;
      setRotationDegrees(finalDegrees);

      let tickCount = 0;
      const tickInterval = setInterval(() => {
        tickCount++;
        const pitch = 550 + (tickCount % 4) * 50;
        playTickSound(pitch);
      }, 160);

      setTimeout(() => {
        clearInterval(tickInterval);
        setIsSpinning(false);
        setHasSpun(true);
        setWonResult(result);
        setIsWinModalOpen(true);

        if (result.reward?.reward_type !== 'no_reward') {
          playWinSound();
          confetti({
            particleCount: 110,
            spread: 85,
            origin: { y: 0.6 },
          });
        }

        if (onSpinComplete) {
          onSpinComplete(result);
        }
      }, 5200);
    } catch (err) {
      console.error('Spin error:', err);
      setErrorMessage('Failed to connect to the server. Please try again.');
      setIsSpinning(false);
    }
  }, [isSpinning, hasSpun, segments, onSpinComplete]);

  const renderSegments = () => {
    if (segments.length === 0) return null;
    const total = segments.length;
    const anglePerSlice = 360 / total;
    const radius = 150;
    const center = 160;

    return segments.map((seg, i) => {
      const startAngle = i * anglePerSlice;
      const endAngle = (i + 1) * anglePerSlice;
      const largeArcFlag = anglePerSlice > 180 ? 1 : 0;

      const x1 = center + radius * Math.cos((Math.PI * startAngle) / 180);
      const y1 = center + radius * Math.sin((Math.PI * startAngle) / 180);
      const x2 = center + radius * Math.cos((Math.PI * endAngle) / 180);
      const y2 = center + radius * Math.sin((Math.PI * endAngle) / 180);

      const pathData =
        total === 1
          ? `M ${center} ${center - radius} A ${radius} ${radius} 0 1 1 ${center - 0.01} ${center - radius} Z`
          : `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2} Z`;

      const midAngle = startAngle + anglePerSlice / 2;
      const textRadius = radius * 0.63;
      const tx = center + textRadius * Math.cos((Math.PI * midAngle) / 180);
      const ty = center + textRadius * Math.sin((Math.PI * midAngle) / 180);

      const [line1, line2] = splitSliceLabel(seg.label);
      const fontSize = total >= 10 ? 8.5 : total >= 8 ? 9.5 : 11;

      return (
        <g key={seg.id || i}>
          <path
            d={pathData}
            fill={seg.color || '#F59E0B'}
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <text
            x={tx}
            y={ty}
            fill={seg.text_color || '#FFFFFF'}
            fontSize={fontSize}
            fontWeight="900"
            textAnchor="middle"
            dominantBaseline="central"
            transform={`rotate(${midAngle}, ${tx}, ${ty})`}
            className="select-none font-sans drop-shadow-xs"
          >
            {line2 ? (
              <>
                <tspan x={tx} dy="-0.55em">
                  {line1}
                </tspan>
                <tspan x={tx} dy="1.15em">
                  {line2}
                </tspan>
              </>
            ) : (
              line1
            )}
          </text>
        </g>
      );
    });
  };

  const renderBezelLeds = () => {
    const totalLeds = 24;
    const center = 160;
    const radius = 155;
    const leds = [];
    for (let i = 0; i < totalLeds; i++) {
      const angle = (i * 360) / totalLeds;
      const lx = center + radius * Math.cos((Math.PI * angle) / 180);
      const ly = center + radius * Math.sin((Math.PI * angle) / 180);
      leds.push(
        <circle
          key={i}
          cx={lx}
          cy={ly}
          r={2.5}
          fill={i % 2 === 0 ? '#FEF08A' : '#FFFFFF'}
          stroke="#78350F"
          strokeWidth="0.5"
        />
      );
    }
    return leds;
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <p className="mt-4 text-xs font-bold text-slate-500">Loading Wheel...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center w-full max-w-sm mx-auto">
      {/* Wheel Wrapper */}
      <div className="relative w-80 h-80 sm:w-[340px] sm:h-[340px] flex items-center justify-center my-2 select-none">
        <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-amber-500 via-orange-500 to-amber-300 opacity-30 blur-xl transform scale-110 pointer-events-none" />
        <div className="absolute inset-0 rounded-full border-8 border-amber-600/30 shadow-2xl pointer-events-none" />

        {/* Top Pointer */}
        <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center drop-shadow-lg">
          <div className="w-7 h-9 bg-gradient-to-b from-red-600 to-red-500 rounded-b-md shadow-md flex items-center justify-center border-t-2 border-white">
            <div className="w-2.5 h-2.5 rounded-full bg-white shadow-xs" />
          </div>
          <div className="w-0 h-0 border-l-[9px] border-l-transparent border-r-[9px] border-r-transparent border-t-[12px] border-t-red-500 -mt-1" />
        </div>

        <svg
          viewBox="0 0 320 320"
          className="w-full h-full rounded-full shadow-2xl border-4 border-amber-600/40 transform-gpu"
          style={{
            transform: `rotate(${rotationDegrees}deg)`,
            transition: isSpinning
              ? 'transform 5.2s cubic-bezier(0.12, 0.95, 0.18, 1)'
              : 'none',
          }}
        >
          {renderSegments()}
          {renderBezelLeds()}
          <circle cx="160" cy="160" r="32" fill="#0f172a" stroke="#f59e0b" strokeWidth="3" />
          <circle cx="160" cy="160" r="22" fill="#1e293b" />
          <circle cx="160" cy="160" r="16" fill="#f59e0b" />
        </svg>

        {/* Center Spin Button */}
        <button
          onClick={triggerSpin}
          disabled={isSpinning || hasSpun || segments.length === 0}
          className="absolute z-10 w-20 h-20 rounded-full bg-gradient-to-tr from-amber-500 via-orange-500 to-amber-600 text-white font-black text-xs shadow-2xl hover:scale-105 active:scale-95 transition-all flex flex-col items-center justify-center border-3 border-white disabled:opacity-75 disabled:cursor-not-allowed cursor-pointer"
        >
          {isSpinning ? (
            <span className="text-[10px] animate-pulse tracking-widest font-black">SPINNING</span>
          ) : hasSpun ? (
            <span className="text-[10px] tracking-wider font-black">DONE</span>
          ) : (
            <>
              <span className="text-base tracking-wider leading-none font-black drop-shadow-xs">SPIN</span>
              <span className="text-[10px] text-amber-100 font-extrabold tracking-widest leading-none mt-0.5">NOW</span>
            </>
          )}
        </button>
      </div>

      {/* Big Primary Spin Button below wheel for easy mobile tap */}
      {!hasSpun && (
        <Button
          onClick={triggerSpin}
          disabled={isSpinning || segments.length === 0}
          size="lg"
          className="mt-4 w-full max-w-xs bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:brightness-110 text-white font-black text-base py-4 rounded-2xl shadow-xl shadow-orange-500/25 cursor-pointer"
        >
          <Sparkles className="w-5 h-5 mr-2" />
          <span>{isSpinning ? 'Spinning the Wheel...' : 'Tap to Spin & Win!'}</span>
        </Button>
      )}

      {errorMessage && (
        <div className="mt-4 p-3.5 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 flex items-center gap-2 shadow-xs">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Winning Offer Modal */}
      <Modal
        isOpen={isWinModalOpen}
        onClose={() => setIsWinModalOpen(false)}
        title="Your Spin Offer!"
      >
        <div className="flex flex-col items-center text-center p-2">
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-amber-100 to-orange-100 flex items-center justify-center text-amber-600 mb-3 shadow-inner border border-amber-200">
            <Trophy className="w-9 h-9 animate-bounce text-amber-600" />
          </div>

          <span className="text-[11px] font-black uppercase tracking-wider text-amber-600">
            OFFER UNLOCKED
          </span>
          <h4 className="text-2xl font-black text-slate-900 mt-1 mb-2 leading-tight">
            {wonResult?.reward?.label}
          </h4>

          {wonResult?.reward?.min_bill_paise && wonResult.reward.min_bill_paise > 0 ? (
            <span className="inline-block px-3 py-1 bg-amber-100 text-amber-950 font-bold rounded-full text-xs mb-3">
              Shop for {formatINR(wonResult.reward.min_bill_paise)} or more
            </span>
          ) : null}

          <div className="p-4 bg-gradient-to-br from-amber-50 to-orange-50 border-2 border-amber-200 rounded-2xl w-full text-xs text-slate-700 leading-relaxed space-y-2">
            <div className="flex items-center justify-center gap-1.5 font-black text-amber-900">
              <QrCode className="w-4 h-4 text-amber-600" />
              <span>Next Step: Get Owner&apos;s Scratch QR</span>
            </div>
            <p className="text-[11px] text-slate-600">
              Complete your shopping &amp; show this offer to the Store Owner. The owner will show you a <strong>2nd QR Code</strong> for this offer to scratch &amp; win your surprise gift!
            </p>
          </div>

          <Button
            onClick={() => setIsWinModalOpen(false)}
            className="w-full mt-4 flex items-center justify-center gap-2 bg-slate-900 text-white"
            size="lg"
          >
            <span>Keep Screen Open</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </Modal>
    </div>
  );
}
