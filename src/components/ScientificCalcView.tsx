import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Check, Delete, RotateCcw, Trash2 } from 'lucide-react';
import {
  AngleMode,
  NumberFormatMode,
  PHYSICAL_CONSTANTS,
  evaluateExpression,
  extractTrailingOperation,
  formatResult,
  toFraction,
} from '../utils/mathEngine';
import { CalcHistoryEntry } from '../utils/lockerDb';

interface ScientificCalcViewProps {
  angleMode: AngleMode;
  onAngleModeChange: (mode: AngleMode) => void;
  formatMode: NumberFormatMode;
  onFormatModeChange: (mode: NumberFormatMode) => void;
  history: CalcHistoryEntry[];
  onAddHistory: (entry: CalcHistoryEntry) => void;
  onDeleteHistory: (id: string) => void;
  onClearHistory: () => void;
  onEqualsTrigger: () => boolean;
  onOtherKeyTrigger: () => void;
}

export const ScientificCalcView: React.FC<ScientificCalcViewProps> = ({
  angleMode,
  onAngleModeChange,
  formatMode,
  onFormatModeChange,
  history,
  onAddHistory,
  onDeleteHistory,
  onClearHistory,
  onEqualsTrigger,
  onOtherKeyTrigger,
}) => {
  const [expression, setExpression] = useState('');
  const [displayValue, setDisplayValue] = useState('0');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [justEvaluated, setJustEvaluated] = useState(false);
  const [shift, setShift] = useState(false);
  const [hyp, setHyp] = useState(false);
  const [precision, setPrecision] = useState(6);
  const [ans, setAns] = useState(0);
  const [memory, setMemory] = useState(0);
  const [variables, setVariables] = useState<Record<string, number>>({
    a: 0,
    b: 0,
    c: 0,
    x: 0,
    y: 0,
  });
  const [lastRepeatOp, setLastRepeatOp] = useState<{ op: string; rhs: string } | null>(null);
  const [railTab, setRailTab] = useState<'history' | 'constants' | 'variables'>('history');
  const [copied, setCopied] = useState(false);
  const [showFraction, setShowFraction] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const livePreview = useMemo(() => {
    const trimmed = expression.trim();
    if (!trimmed || justEvaluated) return null;
    try {
      const val = evaluateExpression(trimmed, { angleMode, ans, variables });
      return formatResult(val, formatMode, precision);
    } catch {
      return null;
    }
  }, [expression, justEvaluated, angleMode, ans, variables, formatMode, precision]);

  const numericCurrent = useMemo(() => {
    const n = Number(displayValue);
    return Number.isFinite(n) ? n : ans;
  }, [displayValue, ans]);

  const fracPreview = useMemo(() => {
    if (!justEvaluated || errorMsg) return null;
    return toFraction(ans);
  }, [justEvaluated, errorMsg, ans]);

  const insertToken = (token: string, replaceAfterEval = false) => {
    onOtherKeyTrigger();
    setErrorMsg(null);
    setLastRepeatOp(null);
    setShowFraction(false);

    setExpression((prev) => {
      if (justEvaluated) {
        if (replaceAfterEval) {
          return token;
        }
        return `${displayValue}${token}`;
      }
      return prev + token;
    });
    setJustEvaluated(false);
    if (shift && !token.startsWith('(')) {
      // Keep shift active only if user wants multiple inverse ops? Hardware calculators auto-clear shift on function insert.
      setShift(false);
    }
  };

  const handleBackspace = () => {
    onOtherKeyTrigger();
    setErrorMsg(null);
    if (justEvaluated) {
      setExpression('');
      setDisplayValue('0');
      setJustEvaluated(false);
      return;
    }
    setExpression((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    onOtherKeyTrigger();
    setExpression('');
    setDisplayValue('0');
    setErrorMsg(null);
    setJustEvaluated(false);
    setLastRepeatOp(null);
    setShowFraction(false);
  };

  const handleEvaluate = () => {
    // Advance the hidden sequence first; if unlocked, switch immediately without altering history.
    const unlockedNow = onEqualsTrigger();
    if (unlockedNow) return;

    setErrorMsg(null);
    setShowFraction(false);

    // If user keeps pressing '=' after a calculation, repeat trailing operation naturally like a hardware calculator
    if (justEvaluated) {
      if (lastRepeatOp) {
        try {
          const repeatExpr = `${ans}${lastRepeatOp.op}(${lastRepeatOp.rhs})`;
          const val = evaluateExpression(repeatExpr, { angleMode, ans, variables });
          const formatted = formatResult(val, formatMode, precision);
          setAns(val);
          setDisplayValue(formatted);
          setExpression(`${formatResult(ans, 'STD', precision)}${lastRepeatOp.op}${lastRepeatOp.rhs}`);
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : 'Math error');
        }
      }
      return;
    }

    const raw = expression.trim();
    if (!raw) {
      return;
    }

    try {
      const val = evaluateExpression(raw, { angleMode, ans, variables });
      const formatted = formatResult(val, formatMode, precision);
      setAns(val);
      setDisplayValue(formatted);
      setJustEvaluated(true);
      setLastRepeatOp(extractTrailingOperation(raw));
      onAddHistory({
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        expression: raw,
        result: formatted,
        numericValue: val,
        angleMode,
        timestamp: Date.now(),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid expression');
    }
  };

  const handleNegate = () => {
    onOtherKeyTrigger();
    setErrorMsg(null);
    if (justEvaluated) {
      const neg = -ans;
      setAns(neg);
      setDisplayValue(formatResult(neg, formatMode, precision));
      setExpression(String(neg));
      return;
    }
    setExpression((prev) => (prev.startsWith('-') ? prev.slice(1) : `-${prev}`));
  };

  const handleMemory = (action: 'MC' | 'MR' | 'M+' | 'M-' | 'MS') => {
    onOtherKeyTrigger();
    if (action === 'MC') setMemory(0);
    if (action === 'MR') insertToken(String(memory), justEvaluated);
    if (action === 'MS') setMemory(numericCurrent);
    if (action === 'M+') setMemory((m) => m + numericCurrent);
    if (action === 'M-') setMemory((m) => m - numericCurrent);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(showFraction && fracPreview ? `${fracPreview.n}/${fracPreview.d}` : displayValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  };

  useEffect(() => {
    if (!justEvaluated) return;
    setDisplayValue(formatResult(ans, formatMode, precision));
  }, [formatMode, precision, ans, justEvaluated]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingOtherInput =
        target &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          (target.tagName === 'INPUT' && target !== inputRef.current));
      if (isEditingOtherInput) return;

      if (e.key === 'Enter' || (e.key === '=' && target !== inputRef.current)) {
        e.preventDefault();
        handleEvaluate();
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClear();
        return;
      }
      if (target === inputRef.current) {
        if (e.key.length === 1 && e.key !== '=') onOtherKeyTrigger();
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
        return;
      }
      if (/^[0-9.+\-*/^()%!]$/.test(e.key)) {
        e.preventDefault();
        const isDigitOrDot = /[0-9.]/.test(e.key);
        const symbol = e.key === '*' ? '×' : e.key === '/' ? '÷' : e.key;
        insertToken(symbol, isDigitOrDot);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const trigLabel = (base: 'sin' | 'cos' | 'tan') => {
    if (hyp && shift) return `a${base}h`;
    if (hyp) return `${base}h`;
    if (shift) return `a${base}`;
    return base;
  };

  const trigDisplay = (base: 'sin' | 'cos' | 'tan') => {
    if (hyp && shift) return `${base}h⁻¹`;
    if (hyp) return `${base}h`;
    if (shift) return `${base}⁻¹`;
    return base;
  };

  const btnBase =
    'flex items-center justify-center rounded-lg border text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:translate-y-px select-none min-h-[44px]';
  const btnSci = `${btnBase} bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200/80 dark:bg-[#151B29] dark:border-[#232D42] dark:text-slate-200 dark:hover:bg-[#1C2436] font-mono text-[13px]`;
  const btnNum = `${btnBase} bg-white border-slate-200 text-slate-900 hover:bg-slate-50 dark:bg-[#1A2133] dark:border-[#2A354D] dark:text-slate-50 dark:hover:bg-[#222B42] font-mono text-base font-semibold tabular-nums`;
  const btnOp = `${btnBase} bg-sky-50 border-sky-200 text-sky-700 hover:bg-sky-100 dark:bg-sky-950/50 dark:border-sky-800/70 dark:text-sky-300 dark:hover:bg-sky-900/60 font-mono text-lg font-medium`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Main Scientific Instrument Deck */}
      <div className="lg:col-span-8 flex flex-col bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-4 sm:p-5">
        {/* Instrument Control Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-200 dark:border-[#1E2638]">
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-[#0B0E17] border border-slate-200/80 dark:border-[#1E2638]">
            {(['DEG', 'RAD', 'GRAD'] as AngleMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  onOtherKeyTrigger();
                  onAngleModeChange(m);
                }}
                className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  angleMode === m
                    ? 'bg-white dark:bg-[#1C2436] text-sky-700 dark:text-sky-300 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="format-mode-select" className="sr-only">
              Number format
            </label>
            <select
              id="format-mode-select"
              value={formatMode}
              onChange={(e) => {
                onOtherKeyTrigger();
                onFormatModeChange(e.target.value as NumberFormatMode);
              }}
              className="h-7 px-2 rounded-md text-xs font-mono bg-slate-100 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] text-slate-700 dark:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            >
              <option value="STD">STD</option>
              <option value="SCI">SCI</option>
              <option value="ENG">ENG</option>
              <option value="FIX">FIX</option>
              <option value="FRAC">FRAC</option>
            </select>

            {(formatMode === 'SCI' || formatMode === 'FIX' || formatMode === 'ENG') && (
              <div className="flex items-center gap-1 text-xs font-mono text-slate-500 dark:text-slate-400">
                <label htmlFor="precision-select">Dec</label>
                <select
                  id="precision-select"
                  value={precision}
                  onChange={(e) => setPrecision(Number(e.target.value))}
                  className="h-7 px-1.5 rounded-md bg-slate-100 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] text-slate-700 dark:text-slate-200"
                >
                  {[2, 3, 4, 6, 8, 10].map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="hidden sm:flex items-center gap-1 pl-2 border-l border-slate-200 dark:border-[#1E2638] text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              <span>M: {formatResult(memory, 'STD', 4)}</span>
            </div>
          </div>
        </div>

        {/* High-Contrast Readout Display */}
        <div className="rounded-lg bg-slate-50 dark:bg-[#080B12] border border-slate-200 dark:border-[#232E45] px-4 py-3 mb-3.5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 mb-2">
            <div className="flex items-center gap-2.5 min-w-0 truncate">
              <span>{angleMode}</span>
              <span aria-hidden="true">·</span>
              <span>{formatMode}</span>
              {shift && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-600 dark:text-amber-400 font-semibold">2nd</span>
                </>
              )}
              {hyp && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-sky-600 dark:text-sky-400 font-semibold">HYP</span>
                </>
              )}
              {memory !== 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>MEM</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {fracPreview && (
                <button
                  type="button"
                  onClick={() => setShowFraction((s) => !s)}
                  className="px-2 py-0.5 rounded text-[11px] font-mono border border-slate-300 dark:border-[#2A3752] text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#192133] whitespace-nowrap"
                >
                  {showFraction ? 'DEC' : 'S⇔D'}
                </button>
              )}
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy result"
                className="p-1 rounded text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-[#192133] transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <input
            ref={inputRef}
            type="text"
            aria-label="Calculator expression input"
            value={expression}
            onChange={(e) => {
              onOtherKeyTrigger();
              setErrorMsg(null);
              setJustEvaluated(false);
              setLastRepeatOp(null);
              setExpression(e.target.value);
            }}
            placeholder="e.g. sin(30) + 2×5"
            className="w-full bg-transparent text-right font-mono text-base sm:text-lg text-slate-600 dark:text-slate-400 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none tabular-nums"
          />

          <div
            data-testid="calc-display"
            aria-live="polite"
            className={`mt-1 text-right font-mono font-semibold tabular-nums tracking-tight overflow-x-auto whitespace-nowrap ${
              errorMsg
                ? 'text-lg sm:text-xl text-rose-600 dark:text-rose-400'
                : 'text-3xl sm:text-4xl text-slate-900 dark:text-slate-50'
            }`}
          >
            {errorMsg
              ? errorMsg
              : showFraction && fracPreview
                ? `${fracPreview.n}/${fracPreview.d}`
                : displayValue}
          </div>

          <div className="h-4 mt-1 flex items-center justify-end text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {livePreview && !errorMsg && expression.trim() !== livePreview ? `= ${livePreview}` : ''}
          </div>
        </div>

        {/* Memory Register Row */}
        <div className="grid grid-cols-5 gap-2 mb-2.5">
          {(['MC', 'MR', 'M+', 'M-', 'MS'] as const).map((mKey) => (
            <button
              key={mKey}
              type="button"
              onClick={() => handleMemory(mKey)}
              className="py-1.5 rounded-md border border-slate-200 dark:border-[#1F293D] bg-slate-50 dark:bg-[#0E131F] text-xs font-mono font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#192235] transition-colors"
            >
              {mKey}
            </button>
          ))}
        </div>

        {/* Scientific Modifier + Function Matrix */}
        <div className="grid grid-cols-5 gap-2 mb-2">
          <button
            type="button"
            onClick={() => {
              onOtherKeyTrigger();
              setShift((s) => !s);
            }}
            aria-pressed={shift}
            className={`${btnBase} text-xs font-mono font-semibold ${
              shift
                ? 'bg-amber-500 border-amber-500 text-slate-950 hover:bg-amber-400'
                : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/30 dark:border-amber-800/60 dark:text-amber-300 dark:hover:bg-amber-900/40'
            }`}
          >
            2nd
          </button>
          <button
            type="button"
            onClick={() => {
              onOtherKeyTrigger();
              setHyp((h) => !h);
            }}
            aria-pressed={hyp}
            className={`${btnBase} text-xs font-mono font-semibold ${
              hyp
                ? 'bg-sky-600 border-sky-600 text-white'
                : 'bg-slate-100 border-slate-200 text-slate-700 dark:bg-[#151B29] dark:border-[#232D42] dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#1C2436]'
            }`}
          >
            HYP
          </button>
          <button type="button" onClick={() => insertToken(`${trigLabel('sin')}(`, true)} className={btnSci}>
            {trigDisplay('sin')}
          </button>
          <button type="button" onClick={() => insertToken(`${trigLabel('cos')}(`, true)} className={btnSci}>
            {trigDisplay('cos')}
          </button>
          <button type="button" onClick={() => insertToken(`${trigLabel('tan')}(`, true)} className={btnSci}>
            {trigDisplay('tan')}
          </button>

          <button type="button" onClick={() => insertToken(shift ? 'cbrt(' : 'sqrt(', true)} className={btnSci}>
            {shift ? '∛x' : '√x'}
          </button>
          <button type="button" onClick={() => insertToken(shift ? '^3' : '^2', false)} className={btnSci}>
            {shift ? 'x³' : 'x²'}
          </button>
          <button type="button" onClick={() => insertToken(shift ? 'root(' : '^', shift)} className={btnSci}>
            {shift ? 'ⁿ√x' : 'xʸ'}
          </button>
          <button type="button" onClick={() => insertToken(shift ? 'exp(' : 'ln(', true)} className={btnSci}>
            {shift ? 'eˣ' : 'ln'}
          </button>
          <button type="button" onClick={() => insertToken(shift ? '10^(' : 'log(', true)} className={btnSci}>
            {shift ? '10ˣ' : 'log'}
          </button>

          <button type="button" onClick={() => insertToken(shift ? 'log2(' : 'π', true)} className={btnSci}>
            {shift ? 'log₂' : 'π'}
          </button>
          <button type="button" onClick={() => insertToken(shift ? 'gcd(' : 'e', true)} className={btnSci}>
            {shift ? 'gcd' : 'e'}
          </button>
          <button type="button" onClick={() => insertToken(shift ? 'lcm(' : '(', true)} className={btnSci}>
            {shift ? 'lcm' : '('}
          </button>
          <button type="button" onClick={() => insertToken(shift ? 'mod(' : ')', shift)} className={btnSci}>
            {shift ? 'mod' : ')'}
          </button>
          <button type="button" onClick={() => insertToken(shift ? 'abs(' : '!', shift)} className={btnSci}>
            {shift ? '|x|' : 'n!'}
          </button>

          <button type="button" onClick={() => insertToken(shift ? 'nPr(' : 'nCr(', true)} className={btnSci}>
            {shift ? 'nPr' : 'nCr'}
          </button>
          <button type="button" onClick={() => insertToken(shift ? 'floor(' : '^-1', shift)} className={btnSci}>
            {shift ? '⌊x⌋' : 'x⁻¹'}
          </button>
          <button type="button" onClick={() => insertToken(shift ? 'ceil(' : 'e', true)} className={btnSci}>
            {shift ? '⌈x⌉' : 'EE'}
          </button>
          <button type="button" onClick={() => insertToken('%', false)} className={btnSci}>
            %
          </button>
          <button type="button" onClick={() => insertToken('Ans', true)} className={btnSci}>
            Ans
          </button>
        </div>

        {/* Primary Numeric & Operator Matrix */}
        <div className="grid grid-cols-5 gap-2 mt-auto">
          <button type="button" onClick={() => insertToken('7', true)} className={btnNum}>7</button>
          <button type="button" onClick={() => insertToken('8', true)} className={btnNum}>8</button>
          <button type="button" onClick={() => insertToken('9', true)} className={btnNum}>9</button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Backspace"
            className={`${btnBase} bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200 dark:bg-[#192030] dark:border-[#28334A] dark:text-slate-200 dark:hover:bg-[#222B40]`}
          >
            <Delete className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleClear}
            aria-label="All Clear"
            className={`${btnBase} bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:border-rose-900/60 dark:text-rose-300 dark:hover:bg-rose-900/50 font-mono font-semibold`}
          >
            AC
          </button>

          <button type="button" onClick={() => insertToken('4', true)} className={btnNum}>4</button>
          <button type="button" onClick={() => insertToken('5', true)} className={btnNum}>5</button>
          <button type="button" onClick={() => insertToken('6', true)} className={btnNum}>6</button>
          <button type="button" onClick={() => insertToken('×', false)} aria-label="Multiply" className={btnOp}>×</button>
          <button type="button" onClick={() => insertToken('÷', false)} aria-label="Divide" className={btnOp}>÷</button>

          <button type="button" onClick={() => insertToken('1', true)} className={btnNum}>1</button>
          <button type="button" onClick={() => insertToken('2', true)} className={btnNum}>2</button>
          <button type="button" onClick={() => insertToken('3', true)} className={btnNum}>3</button>
          <button type="button" onClick={() => insertToken('+', false)} aria-label="Add" className={btnOp}>+</button>
          <button type="button" onClick={() => insertToken('−', false)} aria-label="Subtract" className={btnOp}>−</button>

          <button type="button" onClick={() => insertToken('0', true)} className={btnNum}>0</button>
          <button type="button" onClick={() => insertToken('.', true)} className={btnNum}>.</button>
          <button type="button" onClick={handleNegate} aria-label="Toggle sign" className={btnSci}>+/−</button>
          <button type="button" onClick={() => insertToken(',', false)} aria-label="Comma separator" className={btnSci}>,</button>
          <button
            type="button"
            data-testid="equals-btn"
            aria-label="Equals"
            onClick={handleEvaluate}
            className={`${btnBase} bg-sky-600 border-sky-600 text-white hover:bg-sky-500 active:bg-sky-700 dark:bg-sky-600 dark:border-sky-500 dark:hover:bg-sky-500 font-mono text-xl font-semibold`}
          >
            =
          </button>
        </div>
      </div>

      {/* Right Context Rail: Tape History, Physical Constants, Variables */}
      <aside className="lg:col-span-4 flex flex-col bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl overflow-hidden min-h-[380px]">
        <div className="flex items-center border-b border-slate-200 dark:border-[#1E2638] p-1.5 gap-1 bg-slate-50/70 dark:bg-[#0D121D]">
          {([
            ['history', 'History'],
            ['constants', 'Constants'],
            ['variables', 'Variables'],
          ] as const).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              onClick={() => setRailTab(tab)}
              className={`flex-1 py-1.5 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                railTab === tab
                  ? 'bg-white dark:bg-[#1A2233] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {railTab === 'history' && (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 dark:border-[#1B2232]">
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {history.length} {history.length === 1 ? 'entry' : 'entries'}
              </span>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="flex items-center gap-1 text-xs text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  Clear
                </button>
              )}
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-[#1A2131] max-h-[520px]">
              {history.length === 0 ? (
                <div className="px-5 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                  Evaluations appear here for quick recall.
                </div>
              ) : (
                history.map((item) => (
                  <div
                    key={item.id}
                    className="group px-4 py-3 hover:bg-slate-50 dark:hover:bg-[#161D2D] transition-colors flex items-start justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onOtherKeyTrigger();
                        setExpression(item.expression);
                        setDisplayValue(item.result);
                        setAns(item.numericValue);
                        setJustEvaluated(false);
                        setErrorMsg(null);
                      }}
                      className="flex-1 text-left min-w-0"
                    >
                      <div className="font-mono text-xs text-slate-500 dark:text-slate-400 truncate">
                        {item.expression} · {item.angleMode}
                      </div>
                      <div className="font-mono text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums truncate mt-0.5">
                        = {item.result}
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete history entry ${item.expression}`}
                      onClick={() => onDeleteHistory(item.id)}
                      className="p-1 text-slate-400 hover:text-rose-500 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {railTab === 'constants' && (
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-[#1A2131] max-h-[560px]">
            {PHYSICAL_CONSTANTS.map((c) => (
              <button
                key={c.insert}
                type="button"
                onClick={() => insertToken(c.insert, true)}
                className="w-full px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-[#161D2D] transition-colors flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-sky-600 dark:text-sky-400 w-7 shrink-0">
                      {c.symbol}
                    </span>
                    <span className="text-sm text-slate-800 dark:text-slate-200 truncate">{c.name}</span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 pl-9 tabular-nums">
                    {c.value.toExponential(4)} {c.unit}
                  </div>
                </div>
                <span className="text-[11px] text-slate-400 shrink-0">{c.category}</span>
              </button>
            ))}
          </div>
        )}

        {railTab === 'variables' && (
          <div className="flex-1 p-4 space-y-3 overflow-y-auto">
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Assign values to use directly in expressions (for example: <span className="font-mono">2a + x^2</span>).
            </p>
            {Object.entries(variables).map(([name, val]) => (
              <div key={name} className="flex items-center gap-2.5">
                <label
                  htmlFor={`var-${name}`}
                  className="font-mono text-sm font-semibold text-sky-600 dark:text-sky-400 w-6"
                >
                  {name}
                </label>
                <input
                  id={`var-${name}`}
                  type="number"
                  step="any"
                  value={val}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    setVariables((prev) => ({ ...prev, [name]: Number.isFinite(num) ? num : 0 }));
                  }}
                  className="flex-1 h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                />
                <button
                  type="button"
                  onClick={() => insertToken(name, true)}
                  className="px-2.5 h-9 rounded-lg border border-slate-200 dark:border-[#232C3F] text-xs font-mono text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#192133]"
                >
                  Use
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setVariables((prev) => ({ ...prev, x: numericCurrent }))
              }
              className="w-full mt-2 py-2 rounded-lg border border-sky-200 dark:border-sky-800/70 bg-sky-50 dark:bg-sky-950/30 text-xs font-medium text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/40 transition-colors"
            >
              Store current result ({formatResult(numericCurrent, 'STD', 4)}) in x
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
