import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateExpression,
  formatResult,
  toFraction,
  factorial,
  extractTrailingOperation,
} from './mathEngine';

test('basic arithmetic and operator precedence', () => {
  assert.equal(evaluateExpression('2 + 3 * 4'), 14);
  assert.equal(evaluateExpression('(2 + 3) × 4'), 20);
  assert.equal(evaluateExpression('10 ÷ 4 − 0.5'), 2);
  assert.equal(evaluateExpression('2^3^2'), 512);
});

test('implicit multiplication and constants', () => {
  assert.ok(Math.abs(evaluateExpression('2π') - Math.PI * 2) < 1e-12);
  assert.equal(evaluateExpression('3(4+5)'), 27);
  assert.equal(evaluateExpression('2sin(30)', { angleMode: 'DEG' }), 1);
  assert.equal(evaluateExpression('(2)(5)'), 10);
});

test('trigonometric modes DEG, RAD, GRAD', () => {
  assert.equal(evaluateExpression('sin(30)', { angleMode: 'DEG' }), 0.5);
  assert.equal(evaluateExpression('cos(60)', { angleMode: 'DEG' }), 0.5);
  assert.equal(evaluateExpression('tan(45)', { angleMode: 'DEG' }), 1);
  assert.ok(Math.abs(evaluateExpression('sin(pi/2)', { angleMode: 'RAD' }) - 1) < 1e-12);
  assert.equal(evaluateExpression('sin(100)', { angleMode: 'GRAD' }), 1);
  assert.equal(evaluateExpression('asin(0.5)', { angleMode: 'DEG' }), 30);
});

test('logarithms, roots, factorial, combinatorics', () => {
  assert.equal(evaluateExpression('log(1000)'), 3);
  assert.equal(evaluateExpression('log2(1024)'), 10);
  assert.ok(Math.abs(evaluateExpression('ln(e^5)') - 5) < 1e-12);
  assert.equal(evaluateExpression('sqrt(144)'), 12);
  assert.equal(evaluateExpression('cbrt(27)'), 3);
  assert.equal(evaluateExpression('5!'), 120);
  assert.equal(factorial(0), 1);
  assert.equal(evaluateExpression('nCr(10, 3)'), 120);
  assert.equal(evaluateExpression('nPr(5, 2)'), 20);
  assert.equal(evaluateExpression('gcd(48, 18)'), 6);
  assert.equal(evaluateExpression('lcm(12, 18)'), 36);
});

test('variables, Ans, and percentages', () => {
  assert.equal(evaluateExpression('Ans * 2', { ans: 15 }), 30);
  assert.equal(evaluateExpression('200 * 15%'), 30);
  assert.equal(evaluateExpression('x^2 + 3x + 1', { variables: { x: 4 } }), 29);
});

test('error handling for invalid domains', () => {
  assert.throws(() => evaluateExpression('10/0'), /Division by zero/);
  assert.throws(() => evaluateExpression('sqrt(-4)'), /negative/);
  assert.throws(() => evaluateExpression('ln(0)'), /x > 0/);
  assert.throws(() => evaluateExpression('tan(90)', { angleMode: 'DEG' }), /asymptote/);
});

test('formatting and rational approximation', () => {
  assert.deepEqual(toFraction(0.75), { n: 3, d: 4 });
  assert.equal(formatResult(0.75, 'FRAC'), '3/4');
  assert.equal(formatResult(12345, 'ENG', 4), '12.345e+3');
  assert.equal(formatResult(1234.5, 'SCI', 3), '1.235e+3');
  assert.equal(formatResult(3.14159, 'FIX', 2), '3.14');
});

test('extractTrailingOperation supports hardware-style repeated equals', () => {
  assert.deepEqual(extractTrailingOperation('5+3'), { op: '+', rhs: '3' });
  assert.deepEqual(extractTrailingOperation('100×2'), { op: '*', rhs: '2' });
  assert.equal(extractTrailingOperation('42'), null);
});
