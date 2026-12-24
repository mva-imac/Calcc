export const EQUALS_UNLOCK_THRESHOLD = 15;

export interface TriggerState {
  equalsStreak: number;
  unlocked: boolean;
}

export function createInitialTriggerState(): TriggerState {
  return { equalsStreak: 0, unlocked: false };
}

/**
 * Records a click/press on the '=' button.
 * Opens the hidden locker on the exact 15th consecutive '=' press.
 */
export function recordEqualsClick(state: TriggerState): TriggerState {
  const nextStreak = state.equalsStreak + 1;
  if (nextStreak >= EQUALS_UNLOCK_THRESHOLD) {
    return { equalsStreak: 0, unlocked: true };
  }
  return { equalsStreak: nextStreak, unlocked: state.unlocked };
}

/**
 * Resets the consecutive '=' counter whenever any other calculator key is used.
 */
export function recordOtherKey(state: TriggerState): TriggerState {
  if (state.equalsStreak === 0) return state;
  return { ...state, equalsStreak: 0 };
}

/**
 * Locks the file locker and resets the trigger sequence cleanly.
 */
export function lockLocker(): TriggerState {
  return { equalsStreak: 0, unlocked: false };
}
