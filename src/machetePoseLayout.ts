import type { CharacterId } from './gameData';

export type MacheteFacing = 'up' | 'down' | 'side';

/** Idle [body height, lowest grounded foot] as fractions of the source frame.
 * Character originals are intentionally left untouched. Most Tiana/Lupe
 * poses use 1254/1536 px canvases, while attack poses use 384 px canvases.
 * Measured from the opaque silhouettes (alpha >= 40) at idle. */
const IDLE_METRICS: Record<CharacterId, Record<MacheteFacing, readonly [number, number]>> = {
  tiana: { up: [1221/1254, 1230/1254], down: [1439/1536, 1471/1536], side: [1214/1254, 1223/1254] },
  lupe:  { up: [1452/1536, 1481/1536], down: [1519/1536, 1519/1536], side: [1498/1536, 1504/1536] },
  manel: { up: [345/384, 360/384], down: [345/384, 361/384], side: [346/384, 361/384] },
  cintia:{ up: [346/384, 361/384], down: [346/384, 361/384], side: [344/384, 360/384] }
};

const ATTACK_FEET = 361 / 384;

/** Reset Phaser's scale for the new texture and keep the idle footline.
 * Compare the actor's body, not the tallest raised blade tip. The fight
 * poses may still crouch slightly as part of the animation. */
export function getMachetePoseLayout(id: CharacterId, facing: MacheteFacing, idleSize: number) {
  const [idleBodyHeight, idleFeet] = IDLE_METRICS[id][facing];
  const attackBodyHeight = id === 'lupe' || id === 'tiana' ? 350/384 :
    id === 'manel' && facing === 'up' ? 342/384 : 331/384;
  const scale = idleBodyHeight / attackBodyHeight;
  return { size: idleSize * scale, originY: ATTACK_FEET - (idleFeet - .94) / scale };
}
