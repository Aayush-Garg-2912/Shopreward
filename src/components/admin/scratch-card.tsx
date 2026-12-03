'use client';

import React, { useRef, useEffect, useState, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { Sparkles, CheckCircle2, Gift } from 'lucide-react';

interface ScratchCardProps {
  giftTitle: string;
  giftDescription?: string | null;
  offerLabel: string;
  onRevealed?: () => void;
}

export function ScratchCard({
  giftTitle,
  giftDescription,
  offerLabel,
  onRevealed,
}: ScratchCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isRevealed, setIsRevealed] = useState(false);
  const [isScratching, setIsScratching] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Play scratch friction sound procedurally using Web Audio
  const playScratchSound = useCallback(() => {
    try {
      if (!audioCtxRef.current) {
        const AudioContextClass =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioContextClass) {
          audioCtxRef.current = new AudioContextClass();
        }
      }

      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }

      if (!audioCtxRef.current) return;

      const bufferSize = audioCtxRef.current.sampleRate * 0.04;
      const buffer = audioCtxRef.current.createBuffer(1, bufferSize, audioCtxRef.current.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1; // white noise
      }

      const noise = audioCtxRef.current.createBufferSource();
      noise.buffer = buffer;

      const filter = audioCtxRef.current.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1200;

      const gain = audioCtxRef.current.createGain();
      gain.gain.setValueAtTime(0.08, audioCtxRef.current.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtxRef.current.currentTime + 0.04);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtxRef.current.destination);

      noise.start();
    } catch {
      // Audio context might be restricted
    }
  }, []);

  // Play win chime on full reveal
  const playWinChime = () => {
    try {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        const startTime = ctx.currentTime + idx * 0.08;
        osc.frequency.setValueAtTime(freq, startTime);
        gain.gain.setValueAtTime(0.3, startTime);
        gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.3);
        osc.start(startTime);
        osc.stop(startTime + 0.35);
      });
    } catch {
      // Ignore audio error
    }
  };

  // Initialize canvas with golden/silver glitter pattern
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio;
    canvas.height = rect.height * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

    const w = rect.width;
    const h = rect.height;

    // Metallic Gold Gradient Foil
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#F59E0B');
    grad.addColorStop(0.25, '#FDE68A');
    grad.addColorStop(0.5, '#D97706');
    grad.addColorStop(0.75, '#FBBF24');
    grad.addColorStop(1, '#B45309');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle Glitter Noise Dots
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    for (let i = 0; i < 400; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const r = Math.random() * 2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Border line inside foil
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    // Foil text instruction
    ctx.fillStyle = '#78350F';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✨ SCRATCH WITH FINGER ✨', w / 2, h / 2 - 8);

    ctx.fillStyle = '#92400E';
    ctx.font = '11px sans-serif';
    ctx.fillText('Rub to reveal your mystery gift!', w / 2, h / 2 + 14);
  }, []);

  // Check how much of canvas has been scratched off
  const checkScratchPercentage = useCallback(() => {
    if (isRevealed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = imgData.data;
    let transparentCount = 0;
    const totalSampled = pixels.length / 4;

    // Check transparency in alpha channel (every 4th byte)
    for (let i = 3; i < pixels.length; i += 16) {
      if (pixels[i] === 0) {
        transparentCount++;
      }
    }

    const ratio = transparentCount / (totalSampled / 4);
    if (ratio > 0.4) {
      // 40% scratched -> auto reveal!
      setIsRevealed(true);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      playWinChime();
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
      });
      if (onRevealed) onRevealed();
    }
  }, [isRevealed, onRevealed]);

  const scratch = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas || isRevealed) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left) * window.devicePixelRatio;
    const y = (clientY - rect.top) * window.devicePixelRatio;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 28 * window.devicePixelRatio, 0, Math.PI * 2);
    ctx.fill();

    playScratchSound();
    checkScratchPercentage();
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    setIsScratching(true);
    scratch(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isScratching) return;
    scratch(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    setIsScratching(false);
  };

  return (
    <div className="relative w-full max-w-[340px] aspect-[4/3] rounded-3xl overflow-hidden shadow-2xl border-2 border-amber-400/60 bg-gradient-to-br from-slate-900 via-slate-850 to-slate-950 select-none">
      {/* Underlying Revealed Gift Card */}
      <div className="absolute inset-0 p-5 flex flex-col items-center justify-center text-center text-white z-0">
        <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 bg-amber-500/15 px-2.5 py-0.5 rounded-full border border-amber-500/30 mb-2">
          {offerLabel}
        </span>

        <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-400 to-orange-500 flex items-center justify-center text-3xl shadow-lg shadow-orange-500/30 mb-2 animate-bounce">
          🎁
        </div>

        <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">
          You Won Surprise Gift:
        </span>
        <h3 className="text-xl md:text-2xl font-black text-amber-300 tracking-tight leading-tight mt-0.5">
          {giftTitle}
        </h3>

        {giftDescription && (
          <p className="text-xs text-slate-300 mt-1 max-w-[240px]">
            {giftDescription}
          </p>
        )}

        <div className="mt-3 flex items-center gap-1.5 text-emerald-400 font-bold text-xs bg-emerald-950/60 px-3 py-1 rounded-xl border border-emerald-500/30">
          <CheckCircle2 className="w-4 h-4" />
          <span>Prize Verified • Counter Claim</span>
        </div>
      </div>

      {/* Scratchable Metallic Foil Canvas Overlay */}
      {!isRevealed && (
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="absolute inset-0 w-full h-full z-10 cursor-pointer touch-none"
        />
      )}
    </div>
  );
}
