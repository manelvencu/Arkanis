import Phaser from 'phaser';

/** A small bronze lantern fixed to the nautical buoy, not a floating UI badge. */
export function paintLitBuoy(g: Phaser.GameObjects.Graphics, x: number, y: number, scale=1): void {
  g.fillStyle(0x71ffd1,.10).fillEllipse(x,y,38*scale,26*scale);
  g.fillStyle(0x79f6ca,.19).fillEllipse(x,y,27*scale,18*scale);
  g.fillStyle(0x39271b,.98).fillEllipse(x,y+1.5*scale,23*scale,14*scale);
  g.fillStyle(0x987040,1).fillEllipse(x,y,22*scale,13*scale);
  g.lineStyle(1.2*scale,0xeccd88,1).strokeEllipse(x,y-.8*scale,20*scale,10*scale);
  g.fillStyle(0x1c5547,1).fillEllipse(x,y,15*scale,8*scale);
  g.fillStyle(0x70edb0,1).fillEllipse(x,y-.5*scale,12*scale,6*scale);
  g.fillStyle(0xf1ffca,.96).fillEllipse(x-2*scale,y-1.6*scale,4.5*scale,2.4*scale);
}
