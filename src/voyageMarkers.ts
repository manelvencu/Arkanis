import Phaser from 'phaser';

/** Reuse the same flag silhouette on the buoy and on the nautical chart. */
export function paintVisitedBuoy(g: Phaser.GameObjects.Graphics, x: number, y: number, scale=1): void {
  g.lineStyle(4*scale,0x16353f,1).lineBetween(x,y+15*scale,x,y-15*scale);
  g.lineStyle(2*scale,0xe3fbef,1).lineBetween(x,y+15*scale,x,y-15*scale);
  g.fillStyle(0x16353f,1).fillTriangle(x,y-17*scale,x+26*scale,y-7*scale,x,y+3*scale);
  g.fillStyle(0x56e9cc,1).fillTriangle(x+2*scale,y-14*scale,x+21*scale,y-7*scale,x+2*scale,y);
}
