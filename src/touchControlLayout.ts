/** Lift movement/action clusters away from tablet OS gesture controls.
 * Shared D-pad spans 324px at 1920×1080; half its height is 162px.
 * Other scene scales use the same proportional offset.
 */
export const TOUCH_CONTROL_LIFT_HD = 160;

export function raisedTouchY(originalY: number, sceneWidth = 1920): number {
  return originalY - TOUCH_CONTROL_LIFT_HD * sceneWidth / 1920;
}
