import { AngleMode, evaluateExpression } from './mathEngine';

/* ---------- Calculus & Solvers ---------- */

export function numericalDerivative(
  expr: string,
  x: number,
  angleMode: AngleMode = 'RAD',
  order: 1 | 2 = 1
): number {
  const h = order === 1 ? 1e-5 * Math.max(1, Math.abs(x)) : 1e-4 * Math.max(1, Math.abs(x));
  const f = (v: number) => evaluateExpression(expr, { angleMode, variables: { x: v } });
  if (order === 1) {
    return (f(x + h) - f(x - h)) / (2 * h);
  }
  return (f(x + h) - 2 * f(x) + f(x - h)) / (h * h);
}

export function numericalIntegral(
  expr: string,
  a: number,
  b: number,
  angleMode: AngleMode = 'RAD',
  subintervals = 200
): number {
  if (a === b) return 0;
  const n = subintervals % 2 === 0 ? subintervals : subintervals + 1;
  const h = (b - a) / n;
  const f = (v: number) => evaluateExpression(expr, { angleMode, variables: { x: v } });

  let sum = f(a) + f(b);
  for (let i = 1; i < n; i++) {
    sum += (i % 2 === 0 ? 2 : 4) * f(a + i * h);
  }
  return (h / 3) * sum;
}

export function evaluateSeries(
  expr: string,
  start: number,
  end: number,
  mode: 'sum' | 'prod',
  angleMode: AngleMode = 'RAD'
): number {
  const lo = Math.ceil(start);
  const hi = Math.floor(end);
  if (hi - lo > 10000) throw new Error('Series range exceeds 10,000 terms');
  let acc = mode === 'sum' ? 0 : 1;
  for (let k = lo; k <= hi; k++) {
    const val = evaluateExpression(expr, { angleMode, variables: { k, x: k, n: k } });
    acc = mode === 'sum' ? acc + val : acc * val;
  }
  return acc;
}

export interface ComplexNumber {
  re: number;
  im: number;
}

export function solveQuadratic(a: number, b: number, c: number): ComplexNumber[] {
  if (Math.abs(a) < 1e-14) {
    if (Math.abs(b) < 1e-14) throw new Error('Degenerate equation (a = 0, b = 0)');
    return [{ re: -c / b, im: 0 }];
  }
  const disc = b * b - 4 * a * c;
  if (disc >= 0) {
    const s = Math.sqrt(disc);
    return [
      { re: (-b + s) / (2 * a), im: 0 },
      { re: (-b - s) / (2 * a), im: 0 },
    ];
  }
  const s = Math.sqrt(-disc);
  return [
    { re: -b / (2 * a), im: s / (2 * a) },
    { re: -b / (2 * a), im: -s / (2 * a) },
  ];
}

export function solveCubic(a: number, b: number, c: number, d: number): ComplexNumber[] {
  if (Math.abs(a) < 1e-14) return solveQuadratic(b, c, d);
  // Depressed cubic t^3 + pt + q = 0 where x = t - b/(3a)
  const p = (3 * a * c - b * b) / (3 * a * a);
  const q = (2 * b * b * b - 9 * a * b * c + 27 * a * a * d) / (27 * a * a * a);
  const shift = -b / (3 * a);
  const disc = (q * q) / 4 + (p * p * p) / 27;

  if (disc > 1e-12) {
    const s = Math.sqrt(disc);
    const u = Math.cbrt(-q / 2 + s);
    const v = Math.cbrt(-q / 2 - s);
    const r1 = u + v + shift;
    const realPart = -(u + v) / 2 + shift;
    const imagPart = ((u - v) * Math.sqrt(3)) / 2;
    return [
      { re: r1, im: 0 },
      { re: realPart, im: imagPart },
      { re: realPart, im: -imagPart },
    ];
  }

  if (Math.abs(disc) <= 1e-12) {
    const u = Math.cbrt(-q / 2);
    return [
      { re: 2 * u + shift, im: 0 },
      { re: -u + shift, im: 0 },
      { re: -u + shift, im: 0 },
    ];
  }

  const r = Math.sqrt(-(p * p * p) / 27);
  const phi = Math.acos(Math.max(-1, Math.min(1, -q / (2 * r))));
  const m = 2 * Math.cbrt(r);
  return [
    { re: m * Math.cos(phi / 3) + shift, im: 0 },
    { re: m * Math.cos((phi + 2 * Math.PI) / 3) + shift, im: 0 },
    { re: m * Math.cos((phi + 4 * Math.PI) / 3) + shift, im: 0 },
  ];
}

export function findRootNewton(
  expr: string,
  guess: number,
  angleMode: AngleMode = 'RAD',
  maxIter = 80
): number {
  let x = guess;
  const f = (v: number) => evaluateExpression(expr, { angleMode, variables: { x: v } });
  for (let i = 0; i < maxIter; i++) {
    const fx = f(x);
    if (Math.abs(fx) < 1e-11) return Math.abs(x) < 1e-12 ? 0 : x;
    const dfx = numericalDerivative(expr, x, angleMode, 1);
    if (Math.abs(dfx) < 1e-12) {
      x += 0.1;
      continue;
    }
    const next = x - fx / dfx;
    if (!Number.isFinite(next)) throw new Error('Solver diverged; try a closer initial guess');
    if (Math.abs(next - x) < 1e-11) return Math.abs(next) < 1e-12 ? 0 : next;
    x = next;
  }
  const finalFx = f(x);
  if (Math.abs(finalFx) > 1e-5) {
    throw new Error('Did not converge to a root from this guess');
  }
  return Math.abs(x) < 1e-12 ? 0 : x;
}

/* ---------- Matrices ---------- */

export type Matrix = number[][];

export function matrixAdd(a: Matrix, b: Matrix): Matrix {
  if (a.length !== b.length || a[0].length !== b[0].length) {
    throw new Error('Matrices must have identical dimensions');
  }
  return a.map((row, i) => row.map((v, j) => v + b[i][j]));
}

export function matrixSub(a: Matrix, b: Matrix): Matrix {
  if (a.length !== b.length || a[0].length !== b[0].length) {
    throw new Error('Matrices must have identical dimensions');
  }
  return a.map((row, i) => row.map((v, j) => v - b[i][j]));
}

export function matrixMul(a: Matrix, b: Matrix): Matrix {
  const m = a.length;
  const n = a[0].length;
  const p = b[0].length;
  if (n !== b.length) throw new Error('Inner dimensions must match for multiplication');
  const out: Matrix = Array.from({ length: m }, () => Array(p).fill(0));
  for (let i = 0; i < m; i++) {
    for (let k = 0; k < n; k++) {
      for (let j = 0; j < p; j++) {
        out[i][j] += a[i][k] * b[k][j];
      }
    }
  }
  return out;
}

export function matrixTranspose(a: Matrix): Matrix {
  const m = a.length;
  const n = a[0].length;
  return Array.from({ length: n }, (_, j) => Array.from({ length: m }, (__, i) => a[i][j]));
}

export function matrixTrace(a: Matrix): number {
  if (a.length !== a[0].length) throw new Error('Trace requires a square matrix');
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i][i];
  return sum;
}

export function matrixDet(a: Matrix): number {
  const n = a.length;
  if (n !== a[0].length) throw new Error('Determinant requires a square matrix');
  const m = a.map((row) => [...row]);
  let det = 1;
  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let r = i + 1; r < n; r++) {
      if (Math.abs(m[r][i]) > Math.abs(m[pivot][i])) pivot = r;
    }
    if (Math.abs(m[pivot][i]) < 1e-12) return 0;
    if (pivot !== i) {
      [m[i], m[pivot]] = [m[pivot], m[i]];
      det = -det;
    }
    det *= m[i][i];
    for (let r = i + 1; r < n; r++) {
      const factor = m[r][i] / m[i][i];
      for (let c = i; c < n; c++) m[r][c] -= factor * m[i][c];
    }
  }
  return Math.abs(det) < 1e-12 ? 0 : det;
}

export function matrixInverse(a: Matrix): Matrix {
  const n = a.length;
  if (n !== a[0].length) throw new Error('Inverse requires a square matrix');
  const aug: Matrix = a.map((row, i) => [
    ...row,
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ]);

  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let r = i + 1; r < n; r++) {
      if (Math.abs(aug[r][i]) > Math.abs(aug[pivot][i])) pivot = r;
    }
    if (Math.abs(aug[pivot][i]) < 1e-12) {
      throw new Error('Matrix is singular (determinant is 0)');
    }
    if (pivot !== i) [aug[i], aug[pivot]] = [aug[pivot], aug[i]];
    const pv = aug[i][i];
    for (let c = 0; c < 2 * n; c++) aug[i][c] /= pv;
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const factor = aug[r][i];
      for (let c = 0; c < 2 * n; c++) aug[r][c] -= factor * aug[i][c];
    }
  }

  return aug.map((row) => row.slice(n).map((v) => (Math.abs(v) < 1e-12 ? 0 : v)));
}

export function matrixRREF(a: Matrix): { rref: Matrix; rank: number } {
  const rows = a.length;
  const cols = a[0].length;
  const m: Matrix = a.map((r) => [...r]);
  let lead = 0;
  let rank = 0;
  for (let r = 0; r < rows; r++) {
    if (lead >= cols) break;
    let i = r;
    while (Math.abs(m[i][lead]) < 1e-12) {
      i++;
      if (i === rows) {
        i = r;
        lead++;
        if (lead === cols) {
          return { rref: m.map((row) => row.map((v) => (Math.abs(v) < 1e-12 ? 0 : v))), rank };
        }
      }
    }
    [m[i], m[r]] = [m[r], m[i]];
    const pv = m[r][lead];
    for (let c = 0; c < cols; c++) m[r][c] /= pv;
    for (let k = 0; k < rows; k++) {
      if (k !== r) {
        const factor = m[k][lead];
        for (let c = 0; c < cols; c++) m[k][c] -= factor * m[r][c];
      }
    }
    rank++;
    lead++;
  }
  return { rref: m.map((row) => row.map((v) => (Math.abs(v) < 1e-12 ? 0 : v))), rank };
}

/* ---------- Statistics & Regression ---------- */

export interface StatsSummary {
  n: number;
  sum: number;
  mean: number;
  median: number;
  min: number;
  max: number;
  range: number;
  q1: number;
  q3: number;
  iqr: number;
  sampleVar: number;
  popVar: number;
  sampleStd: number;
  popStd: number;
}

function quantile(sorted: number[], p: number): number {
  const pos = (sorted.length - 1) * p;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export function computeStats(values: number[]): StatsSummary {
  if (values.length === 0) throw new Error('Dataset is empty');
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;
  const ss = sorted.reduce((acc, v) => acc + (v - mean) * (v - mean), 0);
  const popVar = ss / n;
  const sampleVar = n > 1 ? ss / (n - 1) : 0;
  const q1 = quantile(sorted, 0.25);
  const median = quantile(sorted, 0.5);
  const q3 = quantile(sorted, 0.75);
  return {
    n,
    sum,
    mean,
    median,
    min: sorted[0],
    max: sorted[n - 1],
    range: sorted[n - 1] - sorted[0],
    q1,
    q3,
    iqr: q3 - q1,
    sampleVar,
    popVar,
    sampleStd: Math.sqrt(sampleVar),
    popStd: Math.sqrt(popVar),
  };
}

export interface RegressionResult {
  type: 'linear' | 'quadratic' | 'exponential';
  coeffs: number[];
  r2: number;
  equation: string;
  predict: (x: number) => number;
}

export function computeLinearRegression(points: { x: number; y: number }[]): RegressionResult {
  const n = points.length;
  if (n < 2) throw new Error('Need at least 2 points');
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (const pt of points) {
    sx += pt.x;
    sy += pt.y;
    sxx += pt.x * pt.x;
    sxy += pt.x * pt.y;
  }
  const denom = n * sxx - sx * sx;
  if (Math.abs(denom) < 1e-12) throw new Error('Points are collinear vertically');
  const m = (n * sxy - sx * sy) / denom;
  const b = (sy - m * sx) / n;
  const meanY = sy / n;
  const ssTot = points.reduce((acc, p) => acc + (p.y - meanY) ** 2, 0);
  const ssRes = points.reduce((acc, p) => acc + (p.y - (m * p.x + b)) ** 2, 0);
  const r2 = ssTot === 0 ? 1 : 1 - ssRes / ssTot;
  const sign = b >= 0 ? '+' : '-';
  return {
    type: 'linear',
    coeffs: [m, b],
    r2,
    equation: `y = ${m.toFixed(4)}x ${sign} ${Math.abs(b).toFixed(4)}`,
    predict: (x: number) => m * x + b,
  };
}

export function computeQuadraticRegression(points: { x: number; y: number }[]): RegressionResult {
  const n = points.length;
  if (n < 3) throw new Error('Need at least 3 points');
  let s1 = 0, s2 = 0, s3 = 0, s4 = 0, sy = 0, sxy = 0, sx2y = 0;
  for (const p of points) {
    const x2 = p.x * p.x;
    s1 += p.x;
    s2 += x2;
    s3 += x2 * p.x;
    s4 += x2 * x2;
    sy += p.y;
    sxy += p.x * p.y;
    sx2y += x2 * p.y;
  }
  const normal: Matrix = [
    [n, s1, s2],
    [s1, s2, s3],
    [s2, s3, s4],
  ];
  const inv = matrixInverse(normal);
  const rhs = [sy, sxy, sx2y];
  const c = inv[0][0] * rhs[0] + inv[0][1] * rhs[1] + inv[0][2] * rhs[2];
  const b = inv[1][0] * rhs[0] + inv[1][1] * rhs[1] + inv[1][2] * rhs[2];
  const a = inv[2][0] * rhs[0] + inv[2][1] * rhs[1] + inv[2][2] * rhs[2];
  const meanY = sy / n;
  const ssTot = points.reduce((acc, p) => acc + (p.y - meanY) ** 2, 0);
  const ssRes = points.reduce((acc, p) => acc + (p.y - (a * p.x * p.x + b * p.x + c)) ** 2, 0);
  const r2 = ssTot === 0 ? 1 : 1 - ssRes / ssTot;
  return {
    type: 'quadratic',
    coeffs: [a, b, c],
    r2,
    equation: `y = ${a.toFixed(4)}x² ${b >= 0 ? '+' : '-'} ${Math.abs(b).toFixed(4)}x ${c >= 0 ? '+' : '-'} ${Math.abs(c).toFixed(4)}`,
    predict: (x: number) => a * x * x + b * x + c,
  };
}

export function computeExponentialRegression(points: { x: number; y: number }[]): RegressionResult {
  const positive = points.filter((p) => p.y > 0);
  if (positive.length < 2) throw new Error('Exponential regression requires at least 2 points with y > 0');
  const lin = computeLinearRegression(positive.map((p) => ({ x: p.x, y: Math.log(p.y) })));
  const b = lin.coeffs[0];
  const a = Math.exp(lin.coeffs[1]);
  const meanY = positive.reduce((acc, p) => acc + p.y, 0) / positive.length;
  const ssTot = positive.reduce((acc, p) => acc + (p.y - meanY) ** 2, 0);
  const ssRes = positive.reduce((acc, p) => acc + (p.y - a * Math.exp(b * p.x)) ** 2, 0);
  const r2 = ssTot === 0 ? 1 : Math.max(0, 1 - ssRes / ssTot);
  return {
    type: 'exponential',
    coeffs: [a, b],
    r2,
    equation: `y = ${a.toFixed(4)} · e^(${b.toFixed(4)}x)`,
    predict: (x: number) => a * Math.exp(b * x),
  };
}

/* ---------- Complex Arithmetic ---------- */

export function complexAdd(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  return { re: a.re + b.re, im: a.im + b.im };
}

export function complexSub(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  return { re: a.re - b.re, im: a.im - b.im };
}

export function complexMul(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}

export function complexDiv(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  const denom = b.re * b.re + b.im * b.im;
  if (denom === 0) throw new Error('Division by zero complex number');
  return { re: (a.re * b.re + a.im * b.im) / denom, im: (a.im * b.re - a.re * b.im) / denom };
}

export function complexPow(a: ComplexNumber, n: number): ComplexNumber {
  const r = Math.hypot(a.re, a.im);
  const theta = Math.atan2(a.im, a.re);
  const rn = Math.pow(r, n);
  return { re: rn * Math.cos(n * theta), im: rn * Math.sin(n * theta) };
}

export function formatComplex(z: ComplexNumber, decimals = 4): string {
  const re = Math.abs(z.re) < 1e-12 ? 0 : z.re;
  const im = Math.abs(z.im) < 1e-12 ? 0 : z.im;
  const rStr = Number(re.toFixed(decimals)).toString();
  if (im === 0) return rStr;
  const iAbs = Number(Math.abs(im).toFixed(decimals)).toString();
  if (re === 0) return `${im < 0 ? '-' : ''}${iAbs === '1' ? '' : iAbs}i`;
  return `${rStr} ${im < 0 ? '-' : '+'} ${iAbs === '1' ? '' : iAbs}i`;
}

/* ---------- Base-N Programmer ---------- */

export type BaseMode = 16 | 10 | 8 | 2;

export function parseBigIntInBase(str: string, base: BaseMode): bigint {
  const clean = str.trim().replace(/[\s_]/g, '').toUpperCase();
  if (!clean) return 0n;
  const neg = clean.startsWith('-');
  const body = neg ? clean.slice(1) : clean;
  if (!body) return 0n;
  const prefix = base === 16 ? '0x' : base === 8 ? '0o' : base === 2 ? '0b' : '';
  const pattern =
    base === 16 ? /^[0-9A-F]+$/ :
    base === 10 ? /^[0-9]+$/ :
    base === 8 ? /^[0-7]+$/ :
    /^[01]+$/;
  if (!pattern.test(body)) throw new Error(`Invalid base-${base} digit`);
  const val = BigInt(prefix + body);
  return neg ? -val : val;
}

export function formatBigIntInBase(val: bigint, base: BaseMode): string {
  const out = val.toString(base).toUpperCase();
  if (base === 2) {
    const neg = out.startsWith('-');
    const digits = neg ? out.slice(1) : out;
    const pad = Math.ceil(digits.length / 4) * 4;
    const padded = digits.padStart(Math.max(4, pad), '0');
    return (neg ? '-' : '') + padded.replace(/(.{4})/g, '$1 ').trim();
  }
  return out;
}
