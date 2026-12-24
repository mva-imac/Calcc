import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EQUALS_UNLOCK_THRESHOLD,
  createInitialTriggerState,
  recordEqualsClick,
  recordOtherKey,
  lockLocker,
} from './lockerTrigger';

test('requires exactly 15 consecutive equals clicks to unlock', () => {
  assert.equal(EQUALS_UNLOCK_THRESHOLD, 15);
  let state = createInitialTriggerState();

  for (let i = 1; i <= 14; i++) {
    state = recordEqualsClick(state);
    assert.equal(state.unlocked, false, `Should stay locked on click ${i}`);
    assert.equal(state.equalsStreak, i);
  }

  state = recordEqualsClick(state);
  assert.equal(state.unlocked, true, 'Should unlock on 15th consecutive click');
  assert.equal(state.equalsStreak, 0, 'Should reset streak upon unlocking');
});

test('any non-equals key resets the streak', () => {
  let state = createInitialTriggerState();
  for (let i = 0; i < 10; i++) state = recordEqualsClick(state);
  assert.equal(state.equalsStreak, 10);

  state = recordOtherKey(state);
  assert.equal(state.equalsStreak, 0);
  assert.equal(state.unlocked, false);

  for (let i = 1; i <= 14; i++) state = recordEqualsClick(state);
  assert.equal(state.unlocked, false);
  state = recordEqualsClick(state);
  assert.equal(state.unlocked, true);
});

test('locking resets unlocked state and streak', () => {
  let state = createInitialTriggerState();
  for (let i = 0; i < 15; i++) state = recordEqualsClick(state);
  assert.equal(state.unlocked, true);

  state = lockLocker();
  assert.equal(state.unlocked, false);
  assert.equal(state.equalsStreak, 0);
});
