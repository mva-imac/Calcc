export type AngleMode = 'DEG' | 'RAD' | 'GRAD';
export type NumberFormatMode = 'STD' | 'SCI' | 'ENG' | 'FIX' | 'FRAC';

export interface PhysicalConstant {
  symbol: string;
  insert: string;
  name: string;
  value: number;
  unit: string;
  category: 'Math' | 'Physics' | 'Chemistry';
}

export const PHYSICAL_CONSTANTS: PhysicalConstant[] = [
  { symbol: 'π', insert: 'π', name: 'Pi', value: Math.PI, unit: '', category: 'Math' },
  { symbol: 'e', insert: 'e', name: "Euler's number", value: Math.E, unit: '', category: 'Math' },
  { symbol: 'φ', insert: 'φ', name: 'Golden ratio', value: (1 + Math.sqrt(5)) / 2, unit: '', category: 'Math' },
  { symbol: 'τ', insert: 'τ', name: 'Tau (2π)', value: Math.PI * 2, unit: '', category: 'Math' },
  { symbol: 'c', insert: 'c', name: 'Speed of light', value: 299792458, unit: 'm/s', category: 'Physics' },
  { symbol: 'h', insert: 'h', name: 'Planck constant', value: 6.62607015e-34, unit: 'J·s', category: 'Physics' },
  { symbol: 'G', insert: 'G', name: 'Gravitational constant', value: 6.6743e-11, unit: 'm³/(kg·s²)', category: 'Physics' },
  { symbol: 'g', insert: 'g', name: 'Standard gravity', value: 9.80665, unit: 'm/s²', category: 'Physics' },
  { symbol: 'ε₀', insert: 'eps0', name: 'Vacuum permittivity', value: 8.8541878128e-12, unit: 'F/m', category: 'Physics' },
  { symbol: 'mₑ', insert: 'me', name: 'Electron mass', value: 9.1093837015e-31, unit: 'kg', category: 'Physics' },
  { symbol: 'qₑ', insert: 'qe', name: 'Elementary charge', value: 1.602176634e-19, unit: 'C', category: 'Physics' },
  { symbol: 'Nₐ', insert: 'Na', name: 'Avogadro constant', value: 6.02214076e23, unit: 'mol⁻¹', category: 'Chemistry' },
  { symbol: 'kB', insert: 'kB', name: 'Boltzmann constant', value: 1.380649e-23, unit: 'J/K', category: 'Chemistry' },
  { symbol: 'R', insert: 'R', name: 'Molar gas constant', value: 8.314462618, unit: 'J/(mol·K)', category: 'Chemistry' },
];

const BUILTIN_CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  'π': Math.PI,
  e: Math.E,
  phi: (1 + Math.sqrt(5)) / 2,
  'φ': (1 + Math.sqrt(5)) / 2,
  tau: Math.PI * 2,
  'τ': Math.PI * 2,
  c: 299792458,
  h: 6.62607015e-34,
  G: 6.6743e-11,
  g: 9.80665,
  eps0: 8.8541878128e-12,
  me: 9.1093837015e-31,
  qe: 1.602176634e-19,
  Na: 6.02214076e23,
  kB: 1.380649e-23,
  R: 8.314462618,
};

function toRadians(val: number, mode: AngleMode): number {
  if (mode === 'DEG') return (val * Math.PI) / 180;
  if (mode === 'GRAD') return (val * Math.PI) / 200;
  return val;
}

function fromRadians(val: number, mode: AngleMode): number {
  if (mode === 'DEG') return (val * 180) / Math.PI;
  if (mode === 'GRAD') return (val * 200) / Math.PI;
  return val;
}

function gamma(z: number): number {
  // Lanczos approximation for real gamma function
  if (z < 0.5) {
    return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
  }
  const p = [
    676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012,
    9.9843695780195716e-6, 1.5056327351493116e-7,
  ];
  let x = 0.99999999999980993;
  const zm = z - 1;
  for (let i = 0; i < p.length; i++) {
    x += p[i] / (zm + i + 1);
  }
  const t = zm + p.length - 0.5;
  return Math.sqrt(2 * Math.PI) * Math.pow(t, zm + 0.5) * Math.exp(-t) * x;
}

export function factorial(n: number): number {
  if (!Number.isFinite(n)) return NaN;
  if (n < 0 && Number.isInteger(n)) {
    throw new Error('Factorial undefined for negative integers');
  }
  if (n === 0 || n === 1) return 1;
  if (Number.isInteger(n) && n > 0 && n <= 170) {
    let acc = 1;
    for (let i = 2; i <= n; i++) acc *= i;
    return acc;
  }
  if (n > 170) return Infinity;
  return gamma(n + 1);
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

function lcm(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return Math.abs(Math.round(a) * Math.round(b)) / gcd(a, b);
}

function nPr(n: number, r: number): number {
  if (n < 0 || r < 0 || r > n) throw new Error('Invalid nPr arguments');
  if (Number.isInteger(n) && Number.isInteger(r)) {
    let acc = 1;
    for (let i = 0; i < r; i++) acc *= n - i;
    return acc;
  }
  return factorial(n) / factorial(n - r);
}

function nCr(n: number, r: number): number {
  if (n < 0 || r < 0 || r > n) throw new Error('Invalid nCr arguments');
  if (Number.isInteger(n) && Number.isInteger(r)) {
    const k = Math.min(r, n - r);
    let acc = 1;
    for (let i = 0; i < k; i++) {
      acc = (acc * (n - i)) / (i + 1);
    }
    return Math.round(acc);
  }
  return factorial(n) / (factorial(r) * factorial(n - r));
}

function cleanTrigZero(val: number): number {
  if (Math.abs(val) < 1e-13) return 0;
  if (Math.abs(val - 0.5) < 1e-12) return 0.5;
  if (Math.abs(val + 0.5) < 1e-12) return -0.5;
  if (Math.abs(val - 1) < 1e-12) return 1;
  if (Math.abs(val + 1) < 1e-12) return -1;
  return val;
}

type TokenType = 'NUMBER' | 'IDENT' | 'OP' | 'LPAREN' | 'RPAREN' | 'COMMA' | 'BANG' | 'PERCENT';

interface Token {
  type: TokenType;
  value: string;
}

const KNOWN_FUNCTIONS = new Set([
  'sin', 'cos', 'tan', 'asin', 'acos', 'atan',
  'sinh', 'cosh', 'tanh', 'asinh', 'acosh', 'atanh',
  'sec', 'csc', 'cot',
  'ln', 'log', 'log2', 'logb',
  'sqrt', 'cbrt', 'root', 'abs', 'floor', 'ceil', 'round', 'sign', 'exp',
  'pow', 'fact', 'npr', 'ncr', 'gcd', 'lcm', 'mod', 'deg', 'rad',
  'min', 'max', 'rand',
]);

function normalizeInput(raw: string): string {
  return raw
    .replace(/×/g, '*')
    .replace(/·/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/–/g, '-')
    .replace(/√\(/g, 'sqrt(')
    .replace(/√(\d+(\.\d+)?)/g, 'sqrt($1)')
    .replace(/∛\(/g, 'cbrt(')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/ⁿ/g, '^n')
    .replace(/⁻¹/g, '^(-1)')
    .trim();
}

function tokenize(input: string): Token[] {
  const s = normalizeInput(input);
  const tokens: Token[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Number (supports decimal and scientific notation like 1.5e-4)
    if (/[0-9]/.test(ch) || (ch === '.' && i + 1 < s.length && /[0-9]/.test(s[i + 1]))) {
      let num = '';
      while (i < s.length && /[0-9.]/.test(s[i])) {
        num += s[i++];
      }
      if (i < s.length && (s[i] === 'e' || s[i] === 'E')) {
        const next = s[i + 1];
        const next2 = s[i + 2];
        if (/[0-9]/.test(next || '') || ((next === '+' || next === '-') && /[0-9]/.test(next2 || ''))) {
          num += s[i++];
          if (s[i] === '+' || s[i] === '-') num += s[i++];
          while (i < s.length && /[0-9]/.test(s[i])) num += s[i++];
        }
      }
      tokens.push({ type: 'NUMBER', value: num });
      continue;
    }

    // Identifiers (functions, constants, variables)
    if (/[a-zA-Zπφτ_]/.test(ch)) {
      let id = '';
      while (i < s.length && /[a-zA-Z0-9πφτ_]/.test(s[i])) {
        id += s[i++];
      }
      tokens.push({ type: 'IDENT', value: id });
      continue;
    }

    if (ch === '(') { tokens.push({ type: 'LPAREN', value: '(' }); i++; continue; }
    if (ch === ')') { tokens.push({ type: 'RPAREN', value: ')' }); i++; continue; }
    if (ch === ',') { tokens.push({ type: 'COMMA', value: ',' }); i++; continue; }
    if (ch === '!') { tokens.push({ type: 'BANG', value: '!' }); i++; continue; }
    if (ch === '%') { tokens.push({ type: 'PERCENT', value: '%' }); i++; continue; }
    if ('+-*/^'.includes(ch)) { tokens.push({ type: 'OP', value: ch }); i++; continue; }

    throw new Error(`Unexpected symbol "${ch}"`);
  }

  // Insert implicit multiplication tokens where mathematically standard
  const expanded: Token[] = [];
  for (let idx = 0; idx < tokens.length; idx++) {
    const cur = tokens[idx];
    expanded.push(cur);
    const next = tokens[idx + 1];
    if (!next) continue;

    const curEndsValue =
      cur.type === 'NUMBER' ||
      cur.type === 'RPAREN' ||
      cur.type === 'BANG' ||
      cur.type === 'PERCENT' ||
      (cur.type === 'IDENT' && !KNOWN_FUNCTIONS.has(cur.value.toLowerCase()));

    const nextStartsValue =
      next.type === 'NUMBER' ||
      next.type === 'LPAREN' ||
      next.type === 'IDENT';

    // Don't insert * if cur is a known function followed by '(' (e.g. sin(30))
    const isFuncCall =
      cur.type === 'IDENT' &&
      KNOWN_FUNCTIONS.has(cur.value.toLowerCase()) &&
      next.type === 'LPAREN';

    if (curEndsValue && nextStartsValue && !isFuncCall) {
      expanded.push({ type: 'OP', value: '*' });
    }
  }

  return expanded;
}

export interface EvalOptions {
  angleMode?: AngleMode;
  ans?: number;
  variables?: Record<string, number>;
}

export function evaluateExpression(raw: string, options: EvalOptions = {}): number {
  const trimmed = raw.trim();
  if (!trimmed) return 0;

  const angleMode = options.angleMode ?? 'DEG';
  const variables: Record<string, number> = {
    ans: options.ans ?? 0,
    ...(options.variables ?? {}),
  };

  const tokens = tokenize(trimmed);
  let pos = 0;

  const peek = (): Token | undefined => tokens[pos];
  const consume = (): Token => tokens[pos++];

  function parseExpression(): number {
    let left = parseTerm();
    while (peek()?.type === 'OP' && (peek()?.value === '+' || peek()?.value === '-')) {
      const op = consume().value;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseUnary();
    while (peek()?.type === 'OP' && (peek()?.value === '*' || peek()?.value === '/')) {
      const op = consume().value;
      const right = parseUnary();
      if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parseUnary(): number {
    if (peek()?.type === 'OP' && peek()?.value === '+') {
      consume();
      return parseUnary();
    }
    if (peek()?.type === 'OP' && peek()?.value === '-') {
      consume();
      return -parseUnary();
    }
    return parsePower();
  }

  function parsePower(): number {
    const base = parsePostfix();
    if (peek()?.type === 'OP' && peek()?.value === '^') {
      consume();
      const exponent = parseUnary();
      return Math.pow(base, exponent);
    }
    return base;
  }

  function parsePostfix(): number {
    let val = parsePrimary();
    while (peek()?.type === 'BANG' || peek()?.type === 'PERCENT') {
      const tk = consume();
      if (tk.type === 'BANG') {
        val = factorial(val);
      } else {
        val = val / 100;
      }
    }
    return val;
  }

  function callFunction(name: string, args: number[]): number {
    const fn = name.toLowerCase();
    const arg = (idx: number, required = true): number => {
      if (idx >= args.length) {
        if (required) throw new Error(`Function ${name}() missing argument`);
        return 0;
      }
      return args[idx];
    };

    switch (fn) {
      case 'sin': return cleanTrigZero(Math.sin(toRadians(arg(0), angleMode)));
      case 'cos': return cleanTrigZero(Math.cos(toRadians(arg(0), angleMode)));
      case 'tan': {
        const rad = toRadians(arg(0), angleMode);
        if (Math.abs(Math.cos(rad)) < 1e-14) throw new Error('Undefined (tan asymptote)');
        return cleanTrigZero(Math.tan(rad));
      }
      case 'sec': {
        const rad = toRadians(arg(0), angleMode);
        if (Math.abs(Math.cos(rad)) < 1e-14) throw new Error('Undefined (sec asymptote)');
        return 1 / Math.cos(rad);
      }
      case 'csc': {
        const rad = toRadians(arg(0), angleMode);
        if (Math.abs(Math.sin(rad)) < 1e-14) throw new Error('Undefined (csc asymptote)');
        return 1 / Math.sin(rad);
      }
      case 'cot': {
        const rad = toRadians(arg(0), angleMode);
        if (Math.abs(Math.sin(rad)) < 1e-14) throw new Error('Undefined (cot asymptote)');
        return cleanTrigZero(Math.cos(rad) / Math.sin(rad));
      }
      case 'asin': {
        const x = arg(0);
        if (x < -1 || x > 1) throw new Error('Domain error: asin requires [-1, 1]');
        return fromRadians(Math.asin(x), angleMode);
      }
      case 'acos': {
        const x = arg(0);
        if (x < -1 || x > 1) throw new Error('Domain error: acos requires [-1, 1]');
        return fromRadians(Math.acos(x), angleMode);
      }
      case 'atan': return fromRadians(Math.atan(arg(0)), angleMode);
      case 'sinh': return Math.sinh(arg(0));
      case 'cosh': return Math.cosh(arg(0));
      case 'tanh': return Math.tanh(arg(0));
      case 'asinh': return Math.asinh(arg(0));
      case 'acosh': {
        const x = arg(0);
        if (x < 1) throw new Error('Domain error: acosh requires x ≥ 1');
        return Math.acosh(x);
      }
      case 'atanh': {
        const x = arg(0);
        if (x <= -1 || x >= 1) throw new Error('Domain error: atanh requires (-1, 1)');
        return Math.atanh(x);
      }
      case 'ln': {
        const x = arg(0);
        if (x <= 0) throw new Error('Domain error: ln requires x > 0');
        return Math.log(x);
      }
      case 'log': {
        const x = arg(0);
        if (x <= 0) throw new Error('Domain error: log requires x > 0');
        if (args.length >= 2) {
          const base = arg(1);
          if (base <= 0 || base === 1) throw new Error('Invalid logarithm base');
          return Math.log(x) / Math.log(base);
        }
        return Math.log10(x);
      }
      case 'log2': {
        const x = arg(0);
        if (x <= 0) throw new Error('Domain error: log2 requires x > 0');
        return Math.log2(x);
      }
      case 'logb': {
        const x = arg(0);
        const b = arg(1);
        if (x <= 0 || b <= 0 || b === 1) throw new Error('Invalid logb arguments');
        return Math.log(x) / Math.log(b);
      }
      case 'sqrt': {
        const x = arg(0);
        if (x < 0) throw new Error('Domain error: √ of negative number');
        return Math.sqrt(x);
      }
      case 'cbrt': return Math.cbrt(arg(0));
      case 'root': {
        const x = arg(0);
        const n = arg(1);
        if (n === 0) throw new Error('Zeroth root undefined');
        if (x < 0 && Math.abs(n % 2) === 1) return -Math.pow(-x, 1 / n);
        if (x < 0) throw new Error('Even root of negative number');
        return Math.pow(x, 1 / n);
      }
      case 'abs': return Math.abs(arg(0));
      case 'floor': return Math.floor(arg(0));
      case 'ceil': return Math.ceil(arg(0));
      case 'round': {
        const x = arg(0);
        const d = args.length >= 2 ? arg(1) : 0;
        const factor = Math.pow(10, d);
        return Math.round(x * factor) / factor;
      }
      case 'sign': return Math.sign(arg(0));
      case 'exp': return Math.exp(arg(0));
      case 'pow': return Math.pow(arg(0), arg(1));
      case 'fact': return factorial(arg(0));
      case 'npr': return nPr(arg(0), arg(1));
      case 'ncr': return nCr(arg(0), arg(1));
      case 'gcd': return gcd(arg(0), arg(1));
      case 'lcm': return lcm(arg(0), arg(1));
      case 'mod': {
        const a = arg(0);
        const b = arg(1);
        if (b === 0) throw new Error('Modulo by zero');
        return ((a % b) + b) % b;
      }
      case 'deg': return (arg(0) * 180) / Math.PI;
      case 'rad': return (arg(0) * Math.PI) / 180;
      case 'min': {
        if (args.length === 0) throw new Error('min() requires arguments');
        return Math.min(...args);
      }
      case 'max': {
        if (args.length === 0) throw new Error('max() requires arguments');
        return Math.max(...args);
      }
      case 'rand': return Math.random();
      default:
        throw new Error(`Unknown function "${name}"`);
    }
  }

  function parsePrimary(): number {
    const tk = peek();
    if (!tk) throw new Error('Incomplete expression');

    if (tk.type === 'NUMBER') {
      consume();
      const val = Number(tk.value);
      if (Number.isNaN(val)) throw new Error(`Invalid number "${tk.value}"`);
      return val;
    }

    if (tk.type === 'LPAREN') {
      consume();
      const val = parseExpression();
      if (peek()?.type === 'RPAREN') {
        consume();
      }
      // Allow graceful auto-close for trailing unclosed parentheses just like handheld calculators
      return val;
    }

    if (tk.type === 'IDENT') {
      consume();
      const name = tk.value;
      const lower = name.toLowerCase();

      // Function call
      if (peek()?.type === 'LPAREN' && KNOWN_FUNCTIONS.has(lower)) {
        consume();
        const args: number[] = [];
        if (peek()?.type !== 'RPAREN') {
          args.push(parseExpression());
          while (peek()?.type === 'COMMA') {
            consume();
            args.push(parseExpression());
          }
        }
        if (peek()?.type === 'RPAREN') consume();
        return callFunction(name, args);
      }

      // Variable lookup (case-insensitive for Ans, exact first otherwise)
      if (name in variables) return variables[name];
      if (lower in variables) return variables[lower];

      // Constant lookup
      if (name in BUILTIN_CONSTANTS) return BUILTIN_CONSTANTS[name];
      if (lower in BUILTIN_CONSTANTS) return BUILTIN_CONSTANTS[lower];

      throw new Error(`Unknown identifier "${name}"`);
    }

    throw new Error(`Unexpected token "${tk.value}"`);
  }

  const result = parseExpression();
  if (pos < tokens.length) {
    throw new Error(`Unexpected token "${tokens[pos].value}"`);
  }
  if (!Number.isFinite(result)) {
    throw new Error(Number.isNaN(result) ? 'Math error' : result > 0 ? 'Overflow (+∞)' : 'Overflow (-∞)');
  }
  // Eliminate floating-point noise like 0.30000000000000004 while preserving tiny physical constants
  if (result === 0) return 0;
  return Number(result.toPrecision(14));
}

export function toFraction(value: number, maxDenominator = 10000): { n: number; d: number } | null {
  if (!Number.isFinite(value) || Number.isInteger(value)) return null;
  const sign = value < 0 ? -1 : 1;
  let x = Math.abs(value);
  let h1 = 1, h2 = 0, k1 = 0, k2 = 1;
  let b = x;
  for (let iter = 0; iter < 32; iter++) {
    const a = Math.floor(b);
    let aux = h1; h1 = a * h1 + h2; h2 = aux;
    aux = k1; k1 = a * k1 + k2; k2 = aux;
    if (k1 > maxDenominator) return null;
    if (Math.abs(x - h1 / k1) < 1e-9) {
      return { n: sign * h1, d: k1 };
    }
    const diff = b - a;
    if (diff < 1e-12) break;
    b = 1 / diff;
  }
  return k1 > 1 && Math.abs(x - h1 / k1) < 1e-7 ? { n: sign * h1, d: k1 } : null;
}

export function formatResult(
  value: number,
  mode: NumberFormatMode = 'STD',
  precision = 6
): string {
  if (!Number.isFinite(value)) return String(value);
  const cleaned = Math.abs(value) < 1e-15 ? 0 : value;

  if (mode === 'FRAC') {
    const frac = toFraction(cleaned);
    if (frac) return `${frac.n}/${frac.d}`;
  }

  if (mode === 'SCI') {
    return cleaned.toExponential(Math.max(1, Math.min(12, precision)));
  }

  if (mode === 'FIX') {
    return cleaned.toFixed(Math.max(0, Math.min(10, precision)));
  }

  if (mode === 'ENG') {
    if (cleaned === 0) return '0';
    const exp = Math.floor(Math.log10(Math.abs(cleaned)) / 3) * 3;
    const mantissa = cleaned / Math.pow(10, exp);
    const rounded = Number(mantissa.toPrecision(Math.max(3, precision + 1)));
    return exp === 0 ? String(rounded) : `${rounded}e${exp >= 0 ? '+' : ''}${exp}`;
  }

  // Standard clean display
  if (cleaned !== 0 && (Math.abs(cleaned) >= 1e12 || Math.abs(cleaned) < 1e-9)) {
    return cleaned.toExponential(8).replace(/\.?0+e/, 'e');
  }
  return String(Number(cleaned.toPrecision(12)));
}

/**
 * Repeats the trailing binary operation on '=' press like a hardware scientific calculator.
 * E.g., "5+3" -> trailing op is { op: '+', rhs: '3' } so pressing '=' again computes 8+3=11, 14, ...
 */
export function extractTrailingOperation(expr: string): { op: string; rhs: string } | null {
  const cleaned = normalizeInput(expr);
  let depth = 0;
  for (let i = cleaned.length - 1; i >= 1; i--) {
    const ch = cleaned[i];
    if (ch === ')') depth++;
    else if (ch === '(') depth--;
    else if (depth === 0 && '+-*/^'.includes(ch)) {
      const prev = cleaned[i - 1];
      if (prev && !'+-*/^(,eE'.includes(prev)) {
        const rhs = cleaned.slice(i + 1).trim();
        if (rhs) return { op: ch, rhs };
      }
    }
  }
  return null;
}
