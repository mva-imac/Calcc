import React, { useState } from 'react';
import { AngleMode, formatResult } from '../utils/mathEngine';
import {
  numericalDerivative,
  numericalIntegral,
  evaluateSeries,
  solveQuadratic,
  solveCubic,
  findRootNewton,
  formatComplex,
} from '../utils/advancedMath';

interface CalculusViewProps {
  angleMode: AngleMode;
}

export const CalculusView: React.FC<CalculusViewProps> = ({ angleMode }) => {
  // Integral
  const [intExpr, setIntExpr] = useState('x^2 * sin(x)');
  const [intA, setIntA] = useState('0');
  const [intB, setIntB] = useState('3.14159265');
  const [intOut, setIntOut] = useState<string>('');

  // Derivative
  const [derExpr, setDerExpr] = useState('x^3 + 2*x');
  const [derX, setDerX] = useState('2');
  const [derOut, setDerOut] = useState<{ d1: string; d2: string } | null>(null);
  const [derErr, setDerErr] = useState('');

  // Series
  const [serExpr, setSerExpr] = useState('1 / k^2');
  const [serStart, setSerStart] = useState('1');
  const [serEnd, setSerEnd] = useState('500');
  const [serMode, setSerMode] = useState<'sum' | 'prod'>('sum');
  const [serOut, setSerOut] = useState('');

  // Polynomial Solver
  const [polyDeg, setPolyDeg] = useState<2 | 3>(2);
  const [pa, setPa] = useState('1');
  const [pb, setPb] = useState('-5');
  const [pc, setPc] = useState('6');
  const [pd, setPd] = useState('0');
  const [polyRoots, setPolyRoots] = useState<string[]>([]);
  const [polyErr, setPolyErr] = useState('');

  // Newton Root Solver
  const [rootExpr, setRootExpr] = useState('cos(x) - x');
  const [rootGuess, setRootGuess] = useState('0.7');
  const [rootOut, setRootOut] = useState('');

  const runIntegral = () => {
    try {
      const res = numericalIntegral(intExpr, Number(intA), Number(intB), angleMode, 400);
      setIntOut(formatResult(res, 'STD', 8));
    } catch (e) {
      setIntOut(e instanceof Error ? e.message : 'Error');
    }
  };

  const runDerivative = () => {
    setDerErr('');
    try {
      const d1 = numericalDerivative(derExpr, Number(derX), angleMode, 1);
      const d2 = numericalDerivative(derExpr, Number(derX), angleMode, 2);
      setDerOut({ d1: formatResult(d1, 'STD', 8), d2: formatResult(d2, 'STD', 8) });
    } catch (e) {
      setDerOut(null);
      setDerErr(e instanceof Error ? e.message : 'Error');
    }
  };

  const runSeries = () => {
    try {
      const res = evaluateSeries(serExpr, Number(serStart), Number(serEnd), serMode, angleMode);
      setSerOut(formatResult(res, 'STD', 8));
    } catch (e) {
      setSerOut(e instanceof Error ? e.message : 'Error');
    }
  };

  const runPoly = () => {
    setPolyErr('');
    try {
      const roots =
        polyDeg === 2
          ? solveQuadratic(Number(pa), Number(pb), Number(pc))
          : solveCubic(Number(pa), Number(pb), Number(pc), Number(pd));
      setPolyRoots(roots.map((r, i) => `x${i + 1} = ${formatComplex(r, 6)}`));
    } catch (e) {
      setPolyRoots([]);
      setPolyErr(e instanceof Error ? e.message : 'Error');
    }
  };

  const runNewton = () => {
    try {
      const r = findRootNewton(rootExpr, Number(rootGuess), angleMode);
      setRootOut(`x ≈ ${formatResult(r, 'STD', 10)}`);
    } catch (e) {
      setRootOut(e instanceof Error ? e.message : 'Error');
    }
  };

  const inputCls =
    'h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500';
  const cardCls =
    'bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-5 flex flex-col gap-3';
  const btnCls =
    'px-4 h-9 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0';

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      {/* Definite Integral */}
      <section className={cardCls}>
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Definite Integral</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Simpson&apos;s rule quadrature ({angleMode})</p>
        </div>
        <div className="space-y-2.5">
          <label className="block text-xs font-mono text-slate-500">f(x)</label>
          <input value={intExpr} onChange={(e) => setIntExpr(e.target.value)} className={`w-full ${inputCls}`} />
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-mono text-slate-500 mb-1">Lower (a)</label>
              <input value={intA} onChange={(e) => setIntA(e.target.value)} className={`w-full ${inputCls}`} />
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-500 mb-1">Upper (b)</label>
              <input value={intB} onChange={(e) => setIntB(e.target.value)} className={`w-full ${inputCls}`} />
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-[#1E2638] mt-auto">
          <div className="font-mono text-base font-semibold text-sky-700 dark:text-sky-300 tabular-nums truncate">
            {intOut || '—'}
          </div>
          <button type="button" onClick={runIntegral} className={btnCls}>Integrate</button>
        </div>
      </section>

      {/* Derivatives */}
      <section className={cardCls}>
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Numerical Derivatives</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Central difference f&apos;(x) and f&apos;&apos;(x) ({angleMode})</p>
        </div>
        <div className="space-y-2.5">
          <label className="block text-xs font-mono text-slate-500">f(x)</label>
          <input value={derExpr} onChange={(e) => setDerExpr(e.target.value)} className={`w-full ${inputCls}`} />
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1">Point x₀</label>
            <input value={derX} onChange={(e) => setDerX(e.target.value)} className={`w-full ${inputCls}`} />
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-[#1E2638] mt-auto">
          <div className="font-mono text-xs sm:text-sm tabular-nums text-slate-700 dark:text-slate-200">
            {derErr ? (
              <span className="text-rose-500">{derErr}</span>
            ) : derOut ? (
              <>f&apos;(x₀) = <span className="font-semibold text-sky-700 dark:text-sky-300">{derOut.d1}</span> · f&apos;&apos;(x₀) = {derOut.d2}</>
            ) : '—'}
          </div>
          <button type="button" onClick={runDerivative} className={btnCls}>Differentiate</button>
        </div>
      </section>

      {/* Polynomial Solver */}
      <section className={cardCls}>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Polynomial Solver</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Finds real and complex roots</p>
          </div>
          <div className="flex p-0.5 rounded-md bg-slate-100 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#1E2638]">
            {([2, 3] as const).map((deg) => (
              <button
                key={deg}
                type="button"
                onClick={() => setPolyDeg(deg)}
                className={`px-2 py-1 text-xs font-mono rounded ${polyDeg === deg ? 'bg-white dark:bg-[#1B2335] text-slate-900 dark:text-slate-100' : 'text-slate-500'}`}
              >
                deg {deg}
              </button>
            ))}
          </div>
        </div>
        <div className={`grid gap-2 ${polyDeg === 2 ? 'grid-cols-3' : 'grid-cols-4'}`}>
          <div>
            <label className="block text-[11px] font-mono text-slate-500 mb-1">a ({polyDeg === 2 ? 'x²' : 'x³'})</label>
            <input value={pa} onChange={(e) => setPa(e.target.value)} className={`w-full ${inputCls}`} />
          </div>
          <div>
            <label className="block text-[11px] font-mono text-slate-500 mb-1">b ({polyDeg === 2 ? 'x' : 'x²'})</label>
            <input value={pb} onChange={(e) => setPb(e.target.value)} className={`w-full ${inputCls}`} />
          </div>
          <div>
            <label className="block text-[11px] font-mono text-slate-500 mb-1">c ({polyDeg === 2 ? '1' : 'x'})</label>
            <input value={pc} onChange={(e) => setPc(e.target.value)} className={`w-full ${inputCls}`} />
          </div>
          {polyDeg === 3 && (
            <div>
              <label className="block text-[11px] font-mono text-slate-500 mb-1">d (1)</label>
              <input value={pd} onChange={(e) => setPd(e.target.value)} className={`w-full ${inputCls}`} />
            </div>
          )}
        </div>
        <div className="flex items-start justify-between gap-3 pt-2 border-t border-slate-100 dark:border-[#1E2638] mt-auto">
          <div className="font-mono text-xs sm:text-sm space-y-0.5 text-sky-700 dark:text-sky-300 tabular-nums">
            {polyErr ? <span className="text-rose-500">{polyErr}</span> : polyRoots.length ? polyRoots.map((r) => <div key={r}>{r}</div>) : '—'}
          </div>
          <button type="button" onClick={runPoly} className={btnCls}>Solve</button>
        </div>
      </section>

      {/* Series & General Root Finder */}
      <section className={cardCls}>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Series &amp; Root Finder</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Σ / Π evaluation &amp; Newton–Raphson</p>
          </div>
          <div className="flex p-0.5 rounded-md bg-slate-100 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#1E2638]">
            {(['sum', 'prod'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setSerMode(m)}
                className={`px-2 py-1 text-xs font-mono rounded ${serMode === m ? 'bg-white dark:bg-[#1B2335] text-slate-900 dark:text-slate-100' : 'text-slate-500'}`}
              >
                {m === 'sum' ? 'Σ' : 'Π'}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-12 gap-2">
          <input value={serExpr} onChange={(e) => setSerExpr(e.target.value)} aria-label="Series term expression" className={`col-span-6 ${inputCls}`} />
          <input value={serStart} onChange={(e) => setSerStart(e.target.value)} aria-label="Start index" placeholder="start" className={`col-span-3 ${inputCls}`} />
          <input value={serEnd} onChange={(e) => setSerEnd(e.target.value)} aria-label="End index" placeholder="end" className={`col-span-3 ${inputCls}`} />
        </div>
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-[#1E2638]">
          <span className="font-mono text-sm font-semibold text-sky-700 dark:text-sky-300 tabular-nums">{serOut || '—'}</span>
          <button type="button" onClick={runSeries} className={btnCls}>Evaluate {serMode === 'sum' ? 'Σ' : 'Π'}</button>
        </div>
        <div className="grid grid-cols-12 gap-2 items-center">
          <input value={rootExpr} onChange={(e) => setRootExpr(e.target.value)} aria-label="Equation f(x) = 0" className={`col-span-7 ${inputCls}`} />
          <input value={rootGuess} onChange={(e) => setRootGuess(e.target.value)} aria-label="Initial guess" className={`col-span-2 ${inputCls}`} />
          <button type="button" onClick={runNewton} className={`col-span-3 ${btnCls}`}>Find x</button>
        </div>
        {rootOut && <div className="font-mono text-xs text-sky-700 dark:text-sky-300 tabular-nums">{rootOut}</div>}
      </section>
    </div>
  );
};
