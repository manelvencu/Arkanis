export const FROZEN_FISH_TARGET = 5;

export type FishingPhase = 'ready' | 'waiting' | 'bite' | 'reeling' | 'complete';
export type FishingNotice = 'ready' | 'cast' | 'bite' | 'hooked' | 'missed' | 'early' | 'escaped' | 'snapped' | 'caught' | 'complete';
export type FishingState = {
  phase: FishingPhase;
  catches: number;
  elapsed: number;
  idle: number;
  distance: number;
  tension: number;
  attempt: number;
  notice: FishingNotice;
};
export function fishingDifficulty(catches: number) {
  const level = Math.max(0, Math.min(4, catches));
  return {
    hookWindow: 1.65 - level * .13,
    pullInterval: 2.26 - level * .16,
    pullLength: .66 + level * .06,
    idleLimit: 3.7 - level * .24,
    reelRate: .36 - level * .022,
    tensionRate: .91 + level * .08,
  };
}

export function createFishingState(catches = 0): FishingState {
  const count = Math.max(0, Math.min(FROZEN_FISH_TARGET, Math.round(catches)));
  return { phase: count === FROZEN_FISH_TARGET ? 'complete' : 'ready', catches: count, elapsed: 0,
    idle: 0, distance: 1, tension: 0, attempt: 0, notice: count === FROZEN_FISH_TARGET ? 'complete' : 'ready' };
}

export function fishIsPulling(s: FishingState): boolean {
  const d = fishingDifficulty(s.catches);
  // A freshly hooked fish always gives the player a first chance to reel.
  return s.phase === 'reeling' && s.elapsed % d.pullInterval >= d.pullInterval - d.pullLength;
}

/** Seconds; the press is an edge while held can continue across frames. No wall-clock time. */
export function updateFishing(s: FishingState, dt: number, pressed: boolean, held: boolean): FishingState {
  const step = Math.max(0, Math.min(.05, Number.isFinite(dt) ? dt : 0));
  const d = fishingDifficulty(s.catches);
  const elapsed = s.elapsed + step;
  const reset = (notice: FishingNotice, catches = s.catches): FishingState =>
    ({ ...createFishingState(catches), attempt: s.attempt, notice });
  switch (s.phase) {
    case 'ready':
      return pressed ? { ...s, phase: 'waiting', notice: 'cast', elapsed: 0, attempt: s.attempt + 1 } : s;
    case 'waiting':
      if (pressed) return reset('early');
      return elapsed >= 1.05 + (s.attempt * 37 % 11) * .095
        ? { ...s, phase: 'bite', notice: 'bite', elapsed: 0 }
        : { ...s, elapsed };
    case 'bite':
      if (pressed) return { ...s, phase: 'reeling', notice: 'hooked', elapsed: 0 };
      return elapsed >= d.hookWindow ? reset('missed') : { ...s, elapsed };
    case 'reeling': {
      const pulls = fishIsPulling(s);
      // Letting go during a pull is necessary; idleness only counts during opportunities to reel.
      const idle = held ? 0 : s.idle + (pulls ? 0 : step);
      const distance = Math.min(1, s.distance + (held && !pulls ? -d.reelRate : pulls ? .05 : 0) * step);
      const tension = Math.max(0, s.tension + (held ? (pulls ? d.tensionRate : -.25) : -.95) * step);
      if (tension >= 1) return reset('snapped');
      if (idle >= d.idleLimit) return reset('escaped');
      if (distance <= 0) return reset(s.catches + 1 === FROZEN_FISH_TARGET ? 'complete' : 'caught', s.catches + 1);
      return { ...s, elapsed, idle, distance, tension };
    }
    default:
      return s;
  }
}
