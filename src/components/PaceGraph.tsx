import React from 'react';
import type { PacePoint } from '../types';

interface PaceGraphProps {
  paceHistory: PacePoint[];
  fallbackPoint: PacePoint;
  targetWpmLine?: number | null;
}

export const PaceGraph: React.FC<PaceGraphProps> = ({
  paceHistory,
  fallbackPoint,
  targetWpmLine
}) => {
  const raw = paceHistory.length ? paceHistory : [fallbackPoint];
  const pts = raw.length === 1 ? [{ sec: 0, net: 0, gross: 0 }, ...raw] : raw;

  const W = 680;
  const H = 240;
  const pL = 44;
  const pR = 22;
  const pT = 20;
  const pB = 32;
  const pw = W - pL - pR;
  const ph = H - pT - pB;

  const maxW =
    Math.max(
      45,
      targetWpmLine ? targetWpmLine + 10 : 45,
      ...pts.map((pt) => Math.max(pt.net, pt.gross))
    ) + 5;
  const minT = pts[0].sec;
  const maxT = Math.max(minT + 1, pts[pts.length - 1].sec);

  const gx = (s: number) => pL + ((s - minT) / (maxT - minT)) * pw;
  const gy = (w: number) => pT + ph - (Math.min(w, maxW) / maxW) * ph;

  const yTicks = [0, Math.round(maxW * 0.35), Math.round(maxW * 0.7), Math.round(maxW)];
  const netD = pts.map((pt, i) => `${i ? 'L' : 'M'} ${gx(pt.sec).toFixed(1)} ${gy(pt.net).toFixed(1)}`).join(' ');
  const grossD = pts.map((pt, i) => `${i ? 'L' : 'M'} ${gx(pt.sec).toFixed(1)} ${gy(pt.gross).toFixed(1)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" aria-label="WPM pace over time">
      {yTicks.map((t) => {
        const y = gy(t);
        return (
          <g key={t}>
            <line x1={pL} y1={y} x2={W - pR} y2={y} stroke="var(--border)" strokeWidth="1" />
            <text x={pL - 8} y={y + 4} textAnchor="end" fontSize="11" fill="var(--muted)">
              {t}
            </text>
          </g>
        );
      })}
      {targetWpmLine ? (
        <g>
          <line
            x1={pL}
            y1={gy(targetWpmLine)}
            x2={W - pR}
            y2={gy(targetWpmLine)}
            stroke="#10b981"
            strokeWidth="1.5"
            strokeDasharray="5 4"
          />
          <text
            x={W - pR}
            y={gy(targetWpmLine) - 5}
            textAnchor="end"
            fontSize="10"
            fill="#10b981"
            fontWeight="600"
          >
            {targetWpmLine} WPM
          </text>
        </g>
      ) : null}
      <path d={grossD} fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="4 4" />
      <path d={netD} fill="none" stroke="#2563eb" strokeWidth="2.8" strokeLinecap="round" />
      {pts.map((pt, i) => {
        const cx = gx(pt.sec);
        const cy = gy(pt.net);
        const showLabel =
          pts.length <= 8 || i === 0 || i === pts.length - 1 || i % Math.ceil(pts.length / 6) === 0;
        return (
          <g key={`${pt.sec}-${i}`}>
            {showLabel ? (
              <text x={cx} y={H - 10} textAnchor="middle" fontSize="11" fill="var(--muted)">
                {pt.sec}s
              </text>
            ) : null}
            <circle cx={cx} cy={cy} r="4" fill="#2563eb" stroke="#fff" strokeWidth="2">
              <title>{`${pt.sec}s: Net ${pt.net} WPM, Gross ${pt.gross} WPM`}</title>
            </circle>
          </g>
        );
      })}
    </svg>
  );
};
