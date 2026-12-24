import React, { useMemo, useState } from 'react';
import {
  BaseMode,
  complexAdd,
  complexDiv,
  complexMul,
  complexPow,
  complexSub,
  formatBigIntInBase,
  formatComplex,
  parseBigIntInBase,
} from '../utils/advancedMath';

export const ProgrammerView: React.FC = () => {
  // Base-N State
  const [inputBase, setInputBase] = useState<BaseMode>(16);
  const [valA, setValA] = useState('FF');
  const [valB, setValB] = useState('0F');
  const [bitOp, setBitOp] = useState<'NONE' | 'AND' | 'OR' | 'XOR' | 'SHL' | 'SHR'>('AND');

  const baseResult = useMemo(() => {
    try {
      const a = parseBigIntInBase(valA, inputBase);
      const b = parseBigIntInBase(valB, inputBase);
      let out = a;
      if (bitOp === 'AND') out = a & b;
      if (bitOp === 'OR') out = a | b;
      if (bitOp === 'XOR') out = a ^ b;
      if (bitOp === 'SHL') out = a << (b < 0n ? 0n : b > 64n ? 64n : b);
      if (bitOp === 'SHR') out = a >> (b < 0n ? 0n : b > 64n ? 64n : b);
      return { value: out, error: null };
    } catch (e) {
      return { value: 0n, error: e instanceof Error ? e.message : 'Invalid input' };
    }
  }, [valA, valB, inputBase, bitOp]);

  // Complex Number State
  const [aRe, setARe] = useState('3');
  const [aIm, setAIm] = useState('4');
  const [bRe, setBRe] = useState('1');
  const [bIm, setBIm] = useState('-2');
  const [powN, setPowN] = useState('2');

  const complexResults = useMemo(() => {
    const z1 = { re: Number(aRe) || 0, im: Number(aIm) || 0 };
    const z2 = { re: Number(bRe) || 0, im: Number(bIm) || 0 };
    const n = Number(powN) || 2;
    const mod1 = Math.hypot(z1.re, z1.im);
    const argDeg = (Math.atan2(z1.im, z1.re) * 180) / Math.PI;
    let divStr = 'Undefined';
    try {
      divStr = formatComplex(complexDiv(z1, z2), 4);
    } catch {
      divStr = 'Division by zero';
    }
    return {
      sum: formatComplex(complexAdd(z1, z2)),
      diff: formatComplex(complexSub(z1, z2)),
      prod: formatComplex(complexMul(z1, z2)),
      quot: divStr,
      pow: formatComplex(complexPow(z1, n)),
      conj: formatComplex({ re: z1.re, im: -z1.im }),
      polar: `${mod1.toFixed(4)} ∠ ${argDeg.toFixed(2)}°`,
    };
  }, [aRe, aIm, bRe, bIm, powN]);

  const inputCls =
    'h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Base-N / Bitwise */}
      <section className="bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Base-N &amp; Bitwise</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Arbitrary-precision BigInt integer arithmetic</p>
          </div>
          <div className="flex p-0.5 rounded-lg bg-slate-100 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#1E2638]">
            {([16, 10, 8, 2] as BaseMode[]).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => {
                  try {
                    const curA = parseBigIntInBase(valA, inputBase);
                    const curB = parseBigIntInBase(valB, inputBase);
                    setValA(curA.toString(b).toUpperCase());
                    setValB(curB.toString(b).toUpperCase());
                  } catch {
                    // keep current text
                  }
                  setInputBase(b);
                }}
                className={`px-2.5 py-1 text-xs font-mono rounded-md ${
                  inputBase === b
                    ? 'bg-white dark:bg-[#1C2538] text-sky-700 dark:text-sky-300 shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                {b === 16 ? 'HEX' : b === 10 ? 'DEC' : b === 8 ? 'OCT' : 'BIN'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-12 gap-2.5 items-end">
          <div className="col-span-5">
            <label htmlFor="bit-a" className="block text-[11px] font-mono text-slate-500 mb-1">Operand A</label>
            <input id="bit-a" value={valA} onChange={(e) => setValA(e.target.value)} className={`w-full ${inputCls}`} />
          </div>
          <div className="col-span-2">
            <label htmlFor="bit-op" className="sr-only">Bitwise operation</label>
            <select
              id="bit-op"
              value={bitOp}
              onChange={(e) => setBitOp(e.target.value as typeof bitOp)}
              className={`w-full px-1.5 text-center ${inputCls}`}
            >
              <option value="NONE">A</option>
              <option value="AND">AND</option>
              <option value="OR">OR</option>
              <option value="XOR">XOR</option>
              <option value="SHL">&lt;&lt;</option>
              <option value="SHR">&gt;&gt;</option>
            </select>
          </div>
          <div className="col-span-5">
            <label htmlFor="bit-b" className="block text-[11px] font-mono text-slate-500 mb-1">Operand B</label>
            <input id="bit-b" value={valB} onChange={(e) => setValB(e.target.value)} disabled={bitOp === 'NONE'} className={`w-full ${inputCls} disabled:opacity-40`} />
          </div>
        </div>

        {baseResult.error ? (
          <p className="text-xs font-mono text-rose-500">{baseResult.error}</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-[#1E2638] border-t border-slate-100 dark:border-[#1E2638] pt-1">
            {([
              ['HEX', 16],
              ['DEC', 10],
              ['OCT', 8],
              ['BIN', 2],
            ] as [string, BaseMode][]).map(([label, base]) => (
              <div key={label} className="py-2.5 flex items-center justify-between gap-3">
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400 w-10 shrink-0">{label}</span>
                <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums text-right break-all">
                  {formatBigIntInBase(baseResult.value, base)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Complex Numbers */}
      <section className="bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-5 flex flex-col gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Complex Numbers (a + bi)</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Rectangular arithmetic, polar form &amp; powers</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <div>
            <label htmlFor="c-are" className="block text-[11px] font-mono text-slate-500 mb-1">z₁ Re</label>
            <input id="c-are" type="number" step="any" value={aRe} onChange={(e) => setARe(e.target.value)} className={`w-full ${inputCls}`} />
          </div>
          <div>
            <label htmlFor="c-aim" className="block text-[11px] font-mono text-slate-500 mb-1">z₁ Im</label>
            <input id="c-aim" type="number" step="any" value={aIm} onChange={(e) => setAIm(e.target.value)} className={`w-full ${inputCls}`} />
          </div>
          <div>
            <label htmlFor="c-bre" className="block text-[11px] font-mono text-slate-500 mb-1">z₂ Re</label>
            <input id="c-bre" type="number" step="any" value={bRe} onChange={(e) => setBRe(e.target.value)} className={`w-full ${inputCls}`} />
          </div>
          <div>
            <label htmlFor="c-bim" className="block text-[11px] font-mono text-slate-500 mb-1">z₂ Im</label>
            <input id="c-bim" type="number" step="any" value={bIm} onChange={(e) => setBIm(e.target.value)} className={`w-full ${inputCls}`} />
          </div>
          <div>
            <label htmlFor="c-n" className="block text-[11px] font-mono text-slate-500 mb-1">Power n</label>
            <input id="c-n" type="number" step="any" value={powN} onChange={(e) => setPowN(e.target.value)} className={`w-full ${inputCls}`} />
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-[#1E2638] border-t border-slate-100 dark:border-[#1E2638] pt-1">
          {[
            ['z₁ + z₂', complexResults.sum],
            ['z₁ − z₂', complexResults.diff],
            ['z₁ × z₂', complexResults.prod],
            ['z₁ ÷ z₂', complexResults.quot],
            [`z₁^${powN}`, complexResults.pow],
            ['Polar (z₁)', complexResults.polar],
            ['Conj (z̄₁)', complexResults.conj],
          ].map(([label, val]) => (
            <div key={label} className="py-2 flex items-center justify-between gap-3">
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">{label}</span>
              <span className="font-mono text-sm font-semibold text-sky-700 dark:text-sky-300 tabular-nums">{val}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
