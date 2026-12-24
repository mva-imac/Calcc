import React, { useMemo, useState } from 'react';
import {
  computeExponentialRegression,
  computeLinearRegression,
  computeQuadraticRegression,
  computeStats,
} from '../utils/advancedMath';

const DEFAULT_DATA = `1, 2.4
2, 4.9
3, 6.8
4, 9.2
5, 11.1
6, 13.5`;

export const StatsView: React.FC = () => {
  const [raw, setRaw] = useState(DEFAULT_DATA);
  const [regType, setRegType] = useState<'linear' | 'quadratic' | 'exponential'>('linear');

  const parsed = useMemo(() => {
    const lines = raw
      .split(/\n|;/)
      .map((l) => l.trim())
      .filter(Boolean);
    const points: { x: number; y: number }[] = [];
    const singles: number[] = [];
    for (const line of lines) {
      const parts = line.split(/[,\s]+/).map(Number).filter(Number.isFinite);
      if (parts.length >= 2) {
        points.push({ x: parts[0], y: parts[1] });
        singles.push(parts[1]);
      } else if (parts.length === 1) {
        singles.push(parts[0]);
      }
    }
    return { points, singles };
  }, [raw]);

  const stats = useMemo(() => {
    try {
      return { data: computeStats(parsed.singles), err: null };
    } catch (e) {
      return { data: null, err: e instanceof Error ? e.message : 'Invalid data' };
    }
  }, [parsed.singles]);

  const regression = useMemo(() => {
    if (parsed.points.length < 2) return { data: null, err: 'Enter x, y pairs on each line for regression' };
    try {
      if (regType === 'linear') return { data: computeLinearRegression(parsed.points), err: null };
      if (regType === 'quadratic') return { data: computeQuadraticRegression(parsed.points), err: null };
      return { data: computeExponentialRegression(parsed.points), err: null };
    } catch (e) {
      return { data: null, err: e instanceof Error ? e.message : 'Regression error' };
    }
  }, [parsed.points, regType]);

  // SVG scatter plot geometry
  const W = 520;
  const H = 260;
  const PAD = 32;

  const plot = useMemo(() => {
    if (parsed.points.length === 0) return null;
    const xs = parsed.points.map((p) => p.x);
    const ys = parsed.points.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const dx = Math.max(1, maxX - minX);
    const dy = Math.max(1, maxY - minY);
    const x0 = minX - dx * 0.1;
    const x1 = maxX + dx * 0.1;
    const y0 = minY - dy * 0.15;
    const y1 = maxY + dy * 0.15;

    const px = (x: number) => PAD + ((x - x0) / (x1 - x0)) * (W - PAD * 2);
    const py = (y: number) => H - PAD - ((y - y0) / (y1 - y0)) * (H - PAD * 2);

    let curvePath = '';
    if (regression.data) {
      const steps = 60;
      for (let i = 0; i <= steps; i++) {
        const x = x0 + (i / steps) * (x1 - x0);
        const y = regression.data.predict(x);
        if (Number.isFinite(y)) {
          curvePath += curvePath ? ` L ${px(x).toFixed(1)} ${py(y).toFixed(1)}` : `M ${px(x).toFixed(1)} ${py(y).toFixed(1)}`;
        }
      }
    }
    return { pts: parsed.points.map((p) => ({ x: px(p.x), y: py(p.y) })), curvePath, x0, x1, y0, y1 };
  }, [parsed.points, regression.data]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Data Input */}
      <div className="lg:col-span-4 bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Dataset (x, y or values)</h2>
          <button
            type="button"
            onClick={() => setRaw(DEFAULT_DATA)}
            className="text-xs text-sky-600 dark:text-sky-400 hover:underline"
          >
            Sample
          </button>
        </div>
        <textarea
          aria-label="Statistical dataset values"
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          rows={11}
          placeholder="One value or x, y pair per line"
          className="flex-1 w-full p-3 rounded-lg bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 resize-none"
        />
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Parsed {parsed.singles.length} values · {parsed.points.length} (x, y) pairs
        </p>
      </div>

      {/* Results & Scatter Plot */}
      <div className="lg:col-span-8 flex flex-col gap-5">
        <div className="bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">Descriptive Statistics</h3>
          {stats.data ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3">
              {[
                ['Count (n)', String(stats.data.n)],
                ['Sum (Σ)', stats.data.sum.toFixed(4)],
                ['Mean (x̄)', stats.data.mean.toFixed(4)],
                ['Median', stats.data.median.toFixed(4)],
                ['Std Dev (s)', stats.data.sampleStd.toFixed(4)],
                ['Pop Std (σ)', stats.data.popStd.toFixed(4)],
                ['Min / Max', `${stats.data.min} / ${stats.data.max}`],
                ['IQR (Q3−Q1)', stats.data.iqr.toFixed(4)],
              ].map(([label, val]) => (
                <div key={label} className="border-t border-slate-100 dark:border-[#1E2638] pt-2">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{label}</div>
                  <div className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                    {val}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-rose-500">{stats.err}</p>
          )}
        </div>

        <div className="bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-5 flex-1 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Regression Analysis</h3>
              {regression.data && (
                <p className="font-mono text-xs text-sky-700 dark:text-sky-300 mt-0.5 tabular-nums">
                  {regression.data.equation} · R² = {regression.data.r2.toFixed(5)}
                </p>
              )}
            </div>
            <div className="flex p-0.5 rounded-lg bg-slate-100 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#1E2638]">
              {(['linear', 'quadratic', 'exponential'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setRegType(t)}
                  className={`px-2.5 py-1 text-xs capitalize rounded-md transition-colors ${
                    regType === t
                      ? 'bg-white dark:bg-[#1C2538] text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {regression.err && (
            <p className="text-xs font-mono text-amber-600 dark:text-amber-400">{regression.err}</p>
          )}

          {plot && (
            <svg
              viewBox={`0 0 ${W} ${H}`}
              role="img"
              aria-label="Scatter plot with regression curve"
              className="w-full h-auto rounded-lg bg-slate-50 dark:bg-[#080B12] border border-slate-200 dark:border-[#1E2638]"
            >
              <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} stroke="currentColor" className="text-slate-300 dark:text-slate-700" strokeWidth={1} />
              <line x1={PAD} y1={PAD} x2={PAD} y2={H - PAD} stroke="currentColor" className="text-slate-300 dark:text-slate-700" strokeWidth={1} />
              {plot.curvePath && (
                <path d={plot.curvePath} fill="none" stroke="#0EA5E9" strokeWidth={2.2} />
              )}
              {plot.pts.map((pt, idx) => (
                <circle key={idx} cx={pt.x} cy={pt.y} r={4.5} fill="#F59E0B" stroke="#0B0E17" strokeWidth={1.5} />
              ))}
            </svg>
          )}
        </div>
      </div>
    </div>
  );
};
