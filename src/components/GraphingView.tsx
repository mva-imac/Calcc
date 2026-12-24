import React, { useMemo, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Plus, Trash2 } from 'lucide-react';
import { AngleMode, evaluateExpression } from '../utils/mathEngine';
import { numericalDerivative, numericalIntegral } from '../utils/advancedMath';

interface GraphSeries {
  id: string;
  expr: string;
  color: string;
  visible: boolean;
}

const SERIES_COLORS = ['#0EA5E9', '#F59E0B', '#10B981', '#E11D48'];

interface GraphingViewProps {
  angleMode: AngleMode;
}

export const GraphingView: React.FC<GraphingViewProps> = () => {
  const [graphAngle, setGraphAngle] = useState<AngleMode>('RAD');
  const angleMode = graphAngle;
  const [series, setSeries] = useState<GraphSeries[]>([
    { id: 'f1', expr: 'sin(x) * 2', color: SERIES_COLORS[0], visible: true },
    { id: 'f2', expr: '0.15 * x^2 - 2', color: SERIES_COLORS[1], visible: true },
  ]);
  const [centerX, setCenterX] = useState(0);
  const [centerY, setCenterY] = useState(0);
  const [xSpan, setXSpan] = useState(14);
  const [shadeIntegral, setShadeIntegral] = useState(false);
  const [intA, setIntA] = useState(-2);
  const [intB, setIntB] = useState(2);
  const [probe, setProbe] = useState<{ x: number; y: number; dy: number | null; expr: string } | null>(null);
  const dragRef = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const width = 800;
  const height = 460;
  const ySpan = (xSpan * height) / width;

  const xMin = centerX - xSpan / 2;
  const xMax = centerX + xSpan / 2;
  const yMin = centerY - ySpan / 2;
  const yMax = centerY + ySpan / 2;

  const toPxX = (x: number) => ((x - xMin) / (xMax - xMin)) * width;
  const toPxY = (y: number) => height - ((y - yMin) / (yMax - yMin)) * height;

  const gridStep = useMemo(() => {
    const raw = xSpan / 10;
    const pow = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / pow;
    if (norm < 1.5) return pow;
    if (norm < 3.5) return 2 * pow;
    if (norm < 7.5) return 5 * pow;
    return 10 * pow;
  }, [xSpan]);

  const xTicks = useMemo(() => {
    const start = Math.ceil(xMin / gridStep) * gridStep;
    const out: number[] = [];
    for (let x = start; x <= xMax; x += gridStep) {
      out.push(Number(x.toFixed(6)));
    }
    return out;
  }, [xMin, xMax, gridStep]);

  const yTicks = useMemo(() => {
    const start = Math.ceil(yMin / gridStep) * gridStep;
    const out: number[] = [];
    for (let y = start; y <= yMax; y += gridStep) {
      out.push(Number(y.toFixed(6)));
    }
    return out;
  }, [yMin, yMax, gridStep]);

  const plottedPaths = useMemo(() => {
    const samples = 420;
    return series.map((s) => {
      if (!s.visible || !s.expr.trim()) return { ...s, d: '', error: null as string | null };
      let d = '';
      let penDown = false;
      let validCount = 0;
      let lastError: string | null = null;
      for (let i = 0; i <= samples; i++) {
        const x = xMin + (i / samples) * (xMax - xMin);
        try {
          const y = evaluateExpression(s.expr, { angleMode, variables: { x } });
          if (!Number.isFinite(y) || Math.abs(y) > ySpan * 40) {
            penDown = false;
            continue;
          }
          const px = toPxX(x);
          const py = toPxY(y);
          d += penDown ? ` L ${px.toFixed(2)} ${py.toFixed(2)}` : ` M ${px.toFixed(2)} ${py.toFixed(2)}`;
          penDown = true;
          validCount++;
        } catch (err) {
          penDown = false;
          if (!lastError) lastError = err instanceof Error ? err.message : 'Invalid';
        }
      }
      return { ...s, d, error: validCount === 0 ? lastError || 'Invalid expression' : null };
    });
  }, [series, xMin, xMax, ySpan, angleMode]);

  const integralInfo = useMemo(() => {
    if (!shadeIntegral || !series[0]?.expr.trim()) return null;
    try {
      const a = Math.min(intA, intB);
      const b = Math.max(intA, intB);
      const area = numericalIntegral(series[0].expr, a, b, angleMode, 160);
      const steps = 80;
      let d = `M ${toPxX(a).toFixed(2)} ${toPxY(0).toFixed(2)}`;
      for (let i = 0; i <= steps; i++) {
        const x = a + (i / steps) * (b - a);
        const y = evaluateExpression(series[0].expr, { angleMode, variables: { x } });
        d += ` L ${toPxX(x).toFixed(2)} ${toPxY(y).toFixed(2)}`;
      }
      d += ` L ${toPxX(b).toFixed(2)} ${toPxY(0).toFixed(2)} Z`;
      return { area, d };
    } catch {
      return null;
    }
  }, [shadeIntegral, intA, intB, series, angleMode, xMin, xMax, yMin, yMax]);

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    if (dragRef.current) {
      const dx = ((e.clientX - dragRef.current.x) / rect.width) * xSpan;
      const dy = ((e.clientY - dragRef.current.y) / rect.height) * ySpan;
      setCenterX(dragRef.current.cx - dx);
      setCenterY(dragRef.current.cy + dy);
      return;
    }
    const px = ((e.clientX - rect.left) / rect.width) * width;
    const x = xMin + (px / width) * (xMax - xMin);
    const active = series.find((s) => s.visible && s.expr.trim());
    if (!active) return;
    try {
      const y = evaluateExpression(active.expr, { angleMode, variables: { x } });
      let dy: number | null = null;
      try {
        dy = numericalDerivative(active.expr, x, angleMode, 1);
      } catch {
        dy = null;
      }
      setProbe({ x, y, dy, expr: active.expr });
    } catch {
      setProbe(null);
    }
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.15 : 0.87;
    setXSpan((prev) => Math.max(0.5, Math.min(400, prev * factor)));
  };

  const addSeries = () => {
    if (series.length >= 4) return;
    const idx = series.length;
    setSeries((prev) => [
      ...prev,
      { id: `f${Date.now()}`, expr: 'cos(x)', color: SERIES_COLORS[idx % 4], visible: true },
    ]);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Expression Controls */}
      <div className="lg:col-span-4 bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Functions</h2>
            <div className="flex p-0.5 rounded-md bg-slate-100 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#1E2638]">
              {(['RAD', 'DEG'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setGraphAngle(m)}
                  className={`px-1.5 py-0.5 text-[10px] font-mono rounded ${
                    graphAngle === m
                      ? 'bg-white dark:bg-[#1C2538] text-sky-700 dark:text-sky-300'
                      : 'text-slate-500'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
          {series.length < 4 && (
            <button
              type="button"
              onClick={addSeries}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 dark:bg-[#1A2233] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#232D42]"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Curve
            </button>
          )}
        </div>

        <div className="space-y-2.5">
          {series.map((s, idx) => {
            const plotted = plottedPaths[idx];
            return (
              <div key={s.id} className="space-y-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Toggle visibility for f${idx + 1}`}
                    onClick={() =>
                      setSeries((prev) => prev.map((it) => (it.id === s.id ? { ...it, visible: !it.visible } : it)))
                    }
                    className="w-4 h-4 rounded-sm shrink-0 border border-slate-300 dark:border-slate-600 transition-opacity"
                    style={{ backgroundColor: s.color, opacity: s.visible ? 1 : 0.25 }}
                  />
                  <label htmlFor={`graph-expr-${s.id}`} className="font-mono text-xs text-slate-500 dark:text-slate-400 shrink-0">
                    f{idx + 1}(x)=
                  </label>
                  <input
                    id={`graph-expr-${s.id}`}
                    type="text"
                    value={s.expr}
                    onChange={(e) =>
                      setSeries((prev) => prev.map((it) => (it.id === s.id ? { ...it, expr: e.target.value } : it)))
                    }
                    className="flex-1 h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] font-mono text-sm text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 min-w-0"
                  />
                  {series.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Remove f${idx + 1}`}
                      onClick={() => setSeries((prev) => prev.filter((it) => it.id !== s.id))}
                      className="p-1.5 text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                {plotted?.error && (
                  <p className="text-[11px] font-mono text-rose-500 pl-6">{plotted.error}</p>
                )}
              </div>
            );
          })}
        </div>

        {/* Definite Integral Shading */}
        <div className="pt-3 border-t border-slate-200 dark:border-[#1E2638] space-y-2.5">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={shadeIntegral}
              onChange={(e) => setShadeIntegral(e.target.checked)}
              className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
            />
            Shade definite integral for f₁(x)
          </label>
          {shadeIntegral && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="graph-int-a" className="block text-[11px] font-mono text-slate-500 mb-1">Lower (a)</label>
                <input
                  id="graph-int-a"
                  type="number"
                  step="any"
                  value={intA}
                  onChange={(e) => setIntA(Number(e.target.value))}
                  className="w-full h-8 px-2 rounded-md bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] font-mono text-xs tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="graph-int-b" className="block text-[11px] font-mono text-slate-500 mb-1">Upper (b)</label>
                <input
                  id="graph-int-b"
                  type="number"
                  step="any"
                  value={intB}
                  onChange={(e) => setIntB(Number(e.target.value))}
                  className="w-full h-8 px-2 rounded-md bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] font-mono text-xs tabular-nums"
                />
              </div>
              {integralInfo && (
                <div className="col-span-2 text-xs font-mono text-sky-700 dark:text-sky-300 tabular-nums pt-1">
                  ∫ f₁(x) dx = {integralInfo.area.toFixed(6)}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Viewport Quick Controls */}
        <div className="mt-auto pt-3 border-t border-slate-200 dark:border-[#1E2638] flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
          <span>x: [{xMin.toFixed(1)}, {xMax.toFixed(1)}]</span>
          <span>y: [{yMin.toFixed(1)}, {yMax.toFixed(1)}]</span>
        </div>
      </div>

      {/* SVG Plot Canvas */}
      <div className="lg:col-span-8 bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums min-h-[18px]">
            {probe
              ? `x = ${probe.x.toFixed(3)} · y = ${probe.y.toFixed(3)}${probe.dy !== null && Number.isFinite(probe.dy) ? ` · f'(x) = ${probe.dy.toFixed(3)}` : ''}`
              : 'Hover to probe coordinates · Drag to pan · Scroll to zoom'}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => setXSpan((p) => Math.max(0.5, p * 0.72))}
              className="p-1.5 rounded-md border border-slate-200 dark:border-[#232C3F] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2233]"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => setXSpan((p) => Math.min(400, p * 1.38))}
              className="p-1.5 rounded-md border border-slate-200 dark:border-[#232C3F] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2233]"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Reset view"
              onClick={() => {
                setCenterX(0);
                setCenterY(0);
                setXSpan(14);
              }}
              className="p-1.5 rounded-md border border-slate-200 dark:border-[#232C3F] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2233]"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Interactive 2D Cartesian function graph"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            dragRef.current = { x: e.clientX, y: e.clientY, cx: centerX, cy: centerY };
          }}
          onPointerUp={() => {
            dragRef.current = null;
          }}
          onPointerLeave={() => {
            dragRef.current = null;
            setProbe(null);
          }}
          onPointerMove={handlePointerMove}
          onWheel={handleWheel}
          className="w-full h-auto aspect-[800/460] rounded-lg bg-slate-50 dark:bg-[#080B12] border border-slate-200 dark:border-[#1E2638] cursor-crosshair select-none touch-none"
        >
          {/* Grid Lines */}
          {xTicks.map((x) => (
            <line
              key={`gx-${x}`}
              x1={toPxX(x)}
              y1={0}
              x2={toPxX(x)}
              y2={height}
              stroke="currentColor"
              className="text-slate-200 dark:text-slate-800/70"
              strokeWidth={1}
            />
          ))}
          {yTicks.map((y) => (
            <line
              key={`gy-${y}`}
              x1={0}
              y1={toPxY(y)}
              x2={width}
              y2={toPxY(y)}
              stroke="currentColor"
              className="text-slate-200 dark:text-slate-800/70"
              strokeWidth={1}
            />
          ))}

          {/* Principal Axes */}
          {xMin <= 0 && xMax >= 0 && (
            <line x1={toPxX(0)} y1={0} x2={toPxX(0)} y2={height} stroke="currentColor" className="text-slate-400 dark:text-slate-600" strokeWidth={1.5} />
          )}
          {yMin <= 0 && yMax >= 0 && (
            <line x1={0} y1={toPxY(0)} x2={width} y2={toPxY(0)} stroke="currentColor" className="text-slate-400 dark:text-slate-600" strokeWidth={1.5} />
          )}

          {/* Axis Tick Labels */}
          {xTicks.filter((x) => Math.abs(x) > 1e-6).map((x) => (
            <text
              key={`lx-${x}`}
              x={toPxX(x)}
              y={Math.min(height - 6, Math.max(14, toPxY(0) + 14))}
              textAnchor="middle"
              className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
            >
              {x}
            </text>
          ))}
          {yTicks.filter((y) => Math.abs(y) > 1e-6).map((y) => (
            <text
              key={`ly-${y}`}
              x={Math.min(width - 8, Math.max(24, toPxX(0) - 6))}
              y={toPxY(y) + 3}
              textAnchor="end"
              className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
            >
              {y}
            </text>
          ))}

          {/* Integral Shading */}
          {integralInfo && (
            <path d={integralInfo.d} fill="#0EA5E9" fillOpacity={0.18} stroke="#0EA5E9" strokeWidth={1} strokeOpacity={0.45} />
          )}

          {/* Function Curves */}
          {plottedPaths.map((p) =>
            p.visible && p.d ? (
              <path key={p.id} d={p.d} fill="none" stroke={p.color} strokeWidth={2.25} strokeLinejoin="round" />
            ) : null
          )}

          {/* Interactive Crosshair Probe */}
          {probe && Number.isFinite(probe.y) && (
            <g>
              <line x1={toPxX(probe.x)} y1={0} x2={toPxX(probe.x)} y2={height} stroke="#94A3B8" strokeDasharray="3 3" strokeWidth={1} />
              <circle cx={toPxX(probe.x)} cy={toPxY(probe.y)} r={5} fill="#0EA5E9" stroke="#FFFFFF" strokeWidth={2} />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
};
