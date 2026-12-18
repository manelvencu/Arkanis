import type { CharacterId } from './gameData';

type Direction = 'down' | 'up' | 'right';
type Pose = 'idle' | '01' | '02';

const pathFor = (id: CharacterId, direction: Direction, pose: Pose): string => {
  const file = pose === 'idle' ? `idle-${direction}` : `walk-${direction}-${pose}`;
  const extension = id === 'tiana' || id === 'lupe' ? 'png' : 'webp';
  return `./assets/characters/${id}/walk-${direction}/${id}-${file}.${extension}`;
};

/** Keep asset names independent of texture IDs and preserve the original girls' art. */
export function getCharacterAssets(id: CharacterId) {
  return {
    down: pathFor(id, 'down', 'idle'),
    down1: pathFor(id, 'down', '01'),
    down2: pathFor(id, 'down', '02'),
    side: pathFor(id, 'right', 'idle'),
    side1: pathFor(id, 'right', '01'),
    side2: pathFor(id, 'right', '02'),
    up: pathFor(id, 'up', 'idle'),
    up1: pathFor(id, 'up', '01'),
    up2: pathFor(id, 'up', '02')
  } as const;
}

export function getCharacterTrainingAssets(id: CharacterId) {
  const assets = getCharacterAssets(id);
  return {
    'idle-down': assets.down, 'walk-down-01': assets.down1, 'walk-down-02': assets.down2,
    'idle-right': assets.side, 'walk-right-01': assets.side1, 'walk-right-02': assets.side2,
    'idle-up': assets.up, 'walk-up-01': assets.up1, 'walk-up-02': assets.up2
  } as const;
}

/** Top-down training actions; feet share the 94% anchor, with right-facing side art. */
export function getCharacterTrainingActionAssets(id: CharacterId) {
  const base = `./assets/characters/${id}/training-actions`;
  return {
    'jump-down': `${base}/jump-down.webp`,
    'jump-up': `${base}/jump-up.webp`,
    'jump-side': `${base}/jump-side.webp`,
    'push-down-01': `${base}/push-down-01.webp`,
    'push-down-02': `${base}/push-down-02.webp`,
    'push-up-01': `${base}/push-up-01.webp`,
    'push-up-02': `${base}/push-up-02.webp`,
    'push-side-01': `${base}/push-side-01.webp`,
    'push-side-02': `${base}/push-side-02.webp`
  } as const;
}

export function getCharacterSideActions(id: CharacterId) {
  const base = `./assets/characters/${id}/platform`;
  return {
    'jump-rise': `${base}/jump-rise.webp`,
    'jump-fall': `${base}/jump-fall.webp`,
    'push-01': `${base}/push-01.webp`,
    'push-02': `${base}/push-02.webp`
  } as const;
}

/** Platform frames share canvas dimensions and a baseline at 94% of height. */
export function getCharacterPlatformAssets(id: CharacterId) {
  const base = `./assets/characters/${id}/platform`;
  return {
    side: `${base}/side.webp`, side1: `${base}/side1.webp`, side2: `${base}/side2.webp`,
    ...getCharacterSideActions(id)
  } as const;
}

export function getCharacterDisplayScale(id: CharacterId): number {
  return id === 'manel' || id === 'cintia' ? 1.12 : 1;
}
