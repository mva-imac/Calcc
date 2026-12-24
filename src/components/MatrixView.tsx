import React, { useState } from 'react';
import {
  Matrix,
  matrixAdd,
  matrixSub,
  matrixMul,
  matrixTranspose,
  matrixTrace,
  matrixDet,
  matrixInverse,
  matrixRREF,
} from '../utils/advancedMath';

function makeMatrix(size: number, fill: 'id' | 'zero' | 'sampleA' | 'sampleB'): Matrix {
  return Array.from({ length: size }, (_, i) =>
    Array.from({ length: size }, (__, j) => {
      if (fill === 'zero') return 0;
      if (fill === 'id') return i === j ? 1 : 0;
      if (fill === 'sampleA') return i === j ? i + 2 : (i + j) % 2 === 0 ? 1 : 2;
      return (i * size + j + 1) * (i === j ? 1 : -1);
    })
  );
}

export const MatrixView: React.FC = () => {
  const [size, setSize] = useState<2 | 3 | 4>(3);
  const [matA, setMatA] = useState<Matrix>(() => makeMatrix(3, 'sampleA'));
  const [matB, setMatB] = useState<Matrix>(() => makeMatrix(3, 'sampleB'));
  const [resultLabel, setResultLabel] = useState<string>('');
  const [resultMatrix, setResultMatrix] = useState<Matrix | null>(null);
  const [resultScalar, setResultScalar] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const changeSize = (next: 2 | 3 | 4) => {
    setSize(next);
    setMatA(makeMatrix(next, 'sampleA'));
    setMatB(makeMatrix(next, 'sampleB'));
    setResultMatrix(null);
    setResultScalar(null);
    setError(null);
  };

  const updateCell = (which: 'A' | 'B', r: number, c: number, raw: string) => {
    const val = Number(raw);
    const setter = which === 'A' ? setMatA : setMatB;
    setter((prev) => prev.map((row, ri) => (ri === r ? row.map((v, ci) => (ci === c ? (Number.isFinite(val) ? val : 0) : v)) : row)));
  };

  const runOp = (op: string) => {
    setError(null);
    setResultMatrix(null);
    setResultScalar(null);
    setResultLabel(op);
    try {
      switch (op) {
        case 'A + B': setResultMatrix(matrixAdd(matA, matB)); break;
        case 'A − B': setResultMatrix(matrixSub(matA, matB)); break;
        case 'A × B': setResultMatrix(matrixMul(matA, matB)); break;
        case 'Aᵀ': setResultMatrix(matrixTranspose(matA)); break;
        case 'A⁻¹': setResultMatrix(matrixInverse(matA)); break;
        case 'det(A)': setResultScalar(Number(matrixDet(matA).toPrecision(10)).toString()); break;
        case 'tr(A)': setResultScalar(Number(matrixTrace(matA).toPrecision(10)).toString()); break;
        case 'RREF(A)': {
          const { rref, rank } = matrixRREF(matA);
          setResultMatrix(rref);
          setResultScalar(`Rank = ${rank}`);
          break;
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Matrix error');
    }
  };

  const renderGrid = (label: string, which: 'A' | 'B', mat: Matrix) => (
    <div className="bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Matrix {label}</h2>
        <div className="flex items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => (which === 'A' ? setMatA(makeMatrix(size, 'id')) : setMatB(makeMatrix(size, 'id')))}
            className="px-2 py-1 rounded border border-slate-200 dark:border-[#232C3F] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#192133]"
          >
            I
          </button>
          <button
            type="button"
            onClick={() => (which === 'A' ? setMatA(makeMatrix(size, 'zero')) : setMatB(makeMatrix(size, 'zero')))}
            className="px-2 py-1 rounded border border-slate-200 dark:border-[#232C3F] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#192133]"
          >
            0
          </button>
        </div>
      </div>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}>
        {mat.map((row, r) =>
          row.map((val, c) => (
            <input
              key={`${which}-${r}-${c}`}
              type="number"
              step="any"
              aria-label={`Matrix ${label} row ${r + 1} column ${c + 1}`}
              value={val}
              onChange={(e) => updateCell(which, r, c, e.target.value)}
              className="h-10 px-2 rounded-lg bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] text-center font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            />
          ))
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F]">
          {([2, 3, 4] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => changeSize(s)}
              className={`px-3 py-1.5 text-xs font-mono rounded-md transition-colors ${
                size === s
                  ? 'bg-white dark:bg-[#1C2538] text-sky-700 dark:text-sky-300 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {s}×{s}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {['A + B', 'A − B', 'A × B', 'det(A)', 'tr(A)', 'Aᵀ', 'A⁻¹', 'RREF(A)'].map((op) => (
            <button
              key={op}
              type="button"
              onClick={() => runOp(op)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#151B29] hover:bg-sky-50 hover:border-sky-300 dark:hover:bg-sky-950/40 dark:hover:border-sky-700 font-mono text-xs font-medium text-slate-800 dark:text-slate-100 transition-colors"
            >
              {op}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {renderGrid('A', 'A', matA)}
        {renderGrid('B', 'B', matB)}
      </div>

      <div className="bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-5 min-h-[120px]">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Result {resultLabel ? `— ${resultLabel}` : ''}
          </h3>
          {resultScalar && (
            <span className="font-mono text-sm font-semibold text-sky-700 dark:text-sky-300 tabular-nums">
              {resultScalar}
            </span>
          )}
        </div>
        {error ? (
          <p className="font-mono text-sm text-rose-500">{error}</p>
        ) : resultMatrix ? (
          <div
            className="grid gap-2 max-w-md"
            style={{ gridTemplateColumns: `repeat(${resultMatrix[0].length}, minmax(0, 1fr))` }}
          >
            {resultMatrix.map((row, ri) =>
              row.map((v, ci) => (
                <div
                  key={`res-${ri}-${ci}`}
                  className="py-2 px-2 rounded-md bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#1E2638] text-center font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums"
                >
                  {Number(v.toFixed(4))}
                </div>
              ))
            )}
          </div>
        ) : !resultScalar ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Edit Matrix A or B above, then select an operation.
          </p>
        ) : null}
      </div>
    </div>
  );
};
