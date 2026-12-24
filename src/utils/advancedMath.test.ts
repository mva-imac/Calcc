import test from 'node:test';
import assert from 'node:assert/strict';
import {
  numericalDerivative,
  numericalIntegral,
  evaluateSeries,
  solveQuadratic,
  solveCubic,
  findRootNewton,
  matrixDet,
  matrixInverse,
  matrixMul,
  matrixRREF,
  computeStats,
  computeLinearRegression,
  complexMul,
  complexDiv,
  formatComplex,
  parseBigIntInBase,
  formatBigIntInBase,
} from './advancedMath';
import { convertUnit } from './units';

test('numerical derivative and integral', () => {
  assert.ok(Math.abs(numericalDerivative('x^3', 2, 'RAD', 1) - 12) < 1e-4);
  assert.ok(Math.abs(numericalDerivative('x^3', 2, 'RAD', 2) - 12) < 1e-2);
  assert.ok(Math.abs(numericalIntegral('x^2', 0, 3, 'RAD') - 9) < 1e-6);
  assert.ok(Math.abs(numericalIntegral('sin(x)', 0, Math.PI, 'RAD') - 2) < 1e-5);
});

test('series summation and product', () => {
  assert.equal(evaluateSeries('k', 1, 100, 'sum'), 5050);
  assert.equal(evaluateSeries('k', 1, 5, 'prod'), 120);
});

test('polynomial and newton solvers', () => {
  const q = solveQuadratic(1, -5, 6);
  assert.equal(q[0].re, 3);
  assert.equal(q[1].re, 2);

  const qc = solveQuadratic(1, 0, 4);
  assert.equal(qc[0].im, 2);
  assert.equal(qc[1].im, -2);

  const cubic = solveCubic(1, -6, 11, -6);
  const reals = cubic.map((r) => Math.round(r.re)).sort((a, b) => a - b);
  assert.deepEqual(reals, [1, 2, 3]);

  assert.ok(Math.abs(findRootNewton('x^2 - 2', 1.5, 'RAD') - Math.SQRT2) < 1e-9);
});

test('matrix determinant, inverse, multiply, and RREF', () => {
  const A = [
    [4, 7],
    [2, 6],
  ];
  assert.ok(Math.abs(matrixDet(A) - 10) < 1e-9);
  const invA = matrixInverse(A);
  const prod = matrixMul(A, invA);
  assert.ok(Math.abs(prod[0][0] - 1) < 1e-9);
  assert.ok(Math.abs(prod[1][1] - 1) < 1e-9);
  assert.ok(Math.abs(prod[0][1]) < 1e-9);
  assert.equal(matrixRREF(A).rank, 2);
});

test('statistics and linear regression', () => {
  const s = computeStats([2, 4, 4, 4, 5, 5, 7, 9]);
  assert.equal(s.mean, 5);
  assert.equal(s.median, 4.5);
  assert.equal(s.popStd, 2);

  const reg = computeLinearRegression([
    { x: 1, y: 3 },
    { x: 2, y: 5 },
    { x: 3, y: 7 },
  ]);
  assert.ok(Math.abs(reg.r2 - 1) < 1e-9);
  assert.ok(Math.abs(reg.predict(4) - 9) < 1e-9);
});

test('complex numbers and Base-N conversions', () => {
  const z1 = { re: 3, im: 2 };
  const z2 = { re: 1, im: -4 };
  assert.equal(formatComplex(complexMul(z1, z2)), '11 - 10i');
  const q = complexDiv(complexMul(z1, z2), z2);
  assert.ok(Math.abs(q.re - 3) < 1e-9);
  assert.ok(Math.abs(q.im - 2) < 1e-9);

  const val = parseBigIntInBase('FF', 16);
  assert.equal(val, 255n);
  assert.equal(formatBigIntInBase(val, 2), '1111 1111');
  assert.equal(formatBigIntInBase(val, 8), '377');
});

test('unit conversions', () => {
  assert.ok(Math.abs(convertUnit('temperature', 100, 'C', 'F') - 212) < 1e-9);
  assert.ok(Math.abs(convertUnit('length', 1, 'km', 'm') - 1000) < 1e-9);
  assert.ok(Math.abs(convertUnit('data', 1, 'KiB', 'B') - 1024) < 1e-9);
});
