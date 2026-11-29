import React, { useEffect, useRef } from 'react';
import { soundEngine } from '../utils/sound';

interface CoinDropLayerProps {
  triggerKey: number;
  amount: number;
  soundEnabled: boolean;
  startY?: number;
  endY?: number;
  centerPct?: number;
  spreadPct?: number;
  onImpact?: () => void;
}

export const CoinDropLayer: React.FC<CoinDropLayerProps> = ({
  triggerKey,
  amount,
  soundEnabled,
  startY = -36,
  endY = 140,
  centerPct = 48,
  spreadPct = 8,
  onImpact
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || triggerKey <= 0 || amount <= 0) return;

    const count = Math.min(12, Math.max(3, Math.round(amount * 2.5)));
    const timers: ReturnType<typeof setTimeout>[] = [];

    for (let i = 0; i < count; i++) {
      const delay = i * 0.095;
      const dur = 0.85 + (i % 3) * 0.1;
      const leftPct = centerPct + ((i % 5) - 2) * spreadPct + (Math.random() * 4 - 2);
      const driftX = Math.round((i % 2 === 0 ? 1 : -1) * (4 + (i % 3) * 5));
      const spinDeg = `${360 + (i % 3) * 180}deg`;

      const el = document.createElement('div');
      el.className = 'drop-coin';
      el.textContent = '₹';
      el.style.left = `${leftPct.toFixed(1)}%`;
      el.style.animationDelay = `${delay.toFixed(2)}s`;
      el.style.setProperty('--drop-dur', `${dur.toFixed(2)}s`);
      el.style.setProperty('--drop-start-y', `${startY}px`);
      el.style.setProperty('--drop-end-y', `${endY}px`);
      el.style.setProperty('--drift-x', `${driftX}px`);
      el.style.setProperty('--coin-spin', spinDeg);
      container.appendChild(el);

      const impactMs = Math.round((delay + dur * 0.65) * 1000);
      timers.push(
        setTimeout(() => {
          if (!container.isConnected) return;
          const sp = document.createElement('div');
          sp.className = 'coin-sparkle';
          sp.style.left = `calc(${leftPct.toFixed(1)}% + ${driftX + 14}px)`;
          sp.style.top = `${endY + 18}px`;
          container.appendChild(sp);
          timers.push(setTimeout(() => sp.remove(), 600));
          if (i % 2 === 0 && onImpact) onImpact();
        }, impactMs)
      );

      if (i < 6) soundEngine.playCoinClink(soundEnabled, delay + dur * 0.62);
      timers.push(setTimeout(() => el.remove(), Math.round((delay + dur + 0.25) * 1000)));
    }

    const badge = document.createElement('div');
    badge.className = 'float-badge tabular';
    badge.textContent = `+₹${amount.toFixed(2)}!`;
    container.appendChild(badge);
    timers.push(setTimeout(() => badge.remove(), 1900));

    return () => {
      timers.forEach((t) => clearTimeout(t));
      container.innerHTML = '';
    };
  }, [triggerKey]);

  return <div ref={containerRef} className="pointer-events-none absolute inset-0 overflow-visible" />;
};
