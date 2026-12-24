import React, { useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { UNIT_CATEGORIES, convertUnit } from '../utils/units';
import { formatResult } from '../utils/mathEngine';

export const UnitsView: React.FC = () => {
  const [categoryId, setCategoryId] = useState(UNIT_CATEGORIES[0].id);
  const category = useMemo(
    () => UNIT_CATEGORIES.find((c) => c.id === categoryId) ?? UNIT_CATEGORIES[0],
    [categoryId]
  );

  const [fromUnit, setFromUnit] = useState(category.units[0].id);
  const [toUnit, setToUnit] = useState(category.units[1].id);
  const [inputVal, setInputVal] = useState('1');

  const handleCategoryChange = (id: string) => {
    setCategoryId(id);
    const cat = UNIT_CATEGORIES.find((c) => c.id === id) ?? UNIT_CATEGORIES[0];
    setFromUnit(cat.units[0].id);
    setToUnit(cat.units[1]?.id ?? cat.units[0].id);
  };

  const numVal = Number(inputVal);
  const converted = useMemo(() => {
    if (!Number.isFinite(numVal)) return '—';
    try {
      return formatResult(convertUnit(categoryId, numVal, fromUnit, toUnit), 'STD', 8);
    } catch {
      return '—';
    }
  }, [categoryId, numVal, fromUnit, toUnit]);

  const allRows = useMemo(() => {
    if (!Number.isFinite(numVal)) return [];
    return category.units.map((u) => ({
      ...u,
      value: formatResult(convertUnit(categoryId, numVal, fromUnit, u.id), 'STD', 6),
    }));
  }, [category, categoryId, numVal, fromUnit]);

  const inputCls =
    'h-11 px-3 rounded-lg bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] font-mono text-base text-slate-900 dark:text-slate-100 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500';

  return (
    <div className="space-y-5">
      {/* Category Selector */}
      <div className="flex flex-wrap gap-1.5">
        {UNIT_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => handleCategoryChange(c.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
              categoryId === c.id
                ? 'bg-sky-600 border-sky-600 text-white'
                : 'bg-white dark:bg-[#111622] border-slate-200 dark:border-[#232C3F] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#192133]'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {/* Converter Panel */}
      <div className="bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-5">
        <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-end">
          <div className="md:col-span-5 space-y-2">
            <label htmlFor="unit-input" className="text-xs font-medium text-slate-500 dark:text-slate-400">From</label>
            <div className="grid grid-cols-12 gap-2">
              <input
                id="unit-input"
                type="number"
                step="any"
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                className={`col-span-7 ${inputCls}`}
              />
              <select
                aria-label="From unit"
                value={fromUnit}
                onChange={(e) => setFromUnit(e.target.value)}
                className={`col-span-5 text-sm ${inputCls}`}
              >
                {category.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.symbol} · {u.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="md:col-span-1 flex justify-center">
            <button
              type="button"
              aria-label="Swap units"
              onClick={() => {
                setFromUnit(toUnit);
                setToUnit(fromUnit);
              }}
              className="w-11 h-11 rounded-lg border border-slate-200 dark:border-[#232C3F] bg-slate-50 dark:bg-[#151B29] text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#1F293D] flex items-center justify-center"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>
          </div>

          <div className="md:col-span-5 space-y-2">
            <label htmlFor="unit-output" className="text-xs font-medium text-slate-500 dark:text-slate-400">To</label>
            <div className="grid grid-cols-12 gap-2">
              <div
                id="unit-output"
                className="col-span-7 h-11 px-3 rounded-lg bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60 font-mono text-base font-semibold text-sky-700 dark:text-sky-300 tabular-nums flex items-center overflow-x-auto whitespace-nowrap"
              >
                {converted}
              </div>
              <select
                aria-label="To unit"
                value={toUnit}
                onChange={(e) => setToUnit(e.target.value)}
                className={`col-span-5 text-sm ${inputCls}`}
              >
                {category.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.symbol} · {u.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Reference Table */}
      <div className="bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 dark:border-[#1E2638] text-xs font-medium text-slate-500 dark:text-slate-400">
          All {category.name.toLowerCase()} equivalents for {inputVal || '0'} {category.units.find((u) => u.id === fromUnit)?.symbol}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 divide-slate-100 dark:divide-[#1A2131]">
          {allRows.map((row) => (
            <div
              key={row.id}
              className="px-5 py-3 flex items-center justify-between gap-3 border-b border-slate-100 dark:border-[#1A2131]"
            >
              <span className="text-sm text-slate-600 dark:text-slate-300 truncate">{row.label}</span>
              <span className="font-mono text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                {row.value} {row.symbol}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
