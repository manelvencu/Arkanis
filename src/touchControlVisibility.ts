import type * as Phaser from 'phaser';

export const TOUCH_VISIBILITY_STORAGE_KEY = 'arkanis.touch-controls-visible';

type TouchShortcutEvent = Pick<KeyboardEvent, 'isTrusted' | 'code' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey' | 'getModifierState'>;
type Visible = Phaser.GameObjects.GameObject & { visible: boolean; setVisible(value: boolean): unknown };
const listeners = new Set<(visible: boolean) => void>();
const registered = new WeakSet<Visible>();
let visible = true;

export function isTouchControlsShortcut(event: TouchShortcutEvent): boolean {
  return event.isTrusted && event.code === 'KeyT' && event.ctrlKey && event.altKey &&
    !event.shiftKey && !event.metaKey && !event.getModifierState('AltGraph');
}

export function touchControlsVisible(): boolean { return visible; }

function showTouchControls(next: boolean): void {
  if (visible === next) return;
  visible = next;
  for (const listener of listeners) listener(next);
}

export function installTouchControlsShortcut(game: Phaser.Game): void {
  try { showTouchControls(window.localStorage.getItem(TOUCH_VISIBILITY_STORAGE_KEY) !== 'false'); }
  catch { /* The toggle still works for the current page if storage is blocked. */ }
  const onKey = (event: KeyboardEvent): void => {
    if (!isTouchControlsShortcut(event)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    showTouchControls(!visible);
    try { window.localStorage.setItem(TOUCH_VISIBILITY_STORAGE_KEY, String(visible)); } catch {}
  };
  window.addEventListener('keydown', onKey, true);
  game.events.once('destroy', () => window.removeEventListener('keydown', onKey, true));
}

/** Mark only virtual controls. Keep the scene's own visibility (e.g. a
 * cinematic hides its button when recovery starts) independent of the toggle.
 * Phaser excludes invisible objects from both rendering and hit-testing. */
export function registerTouchControl<T extends Visible>(object: T): T {
  if (registered.has(object)) return object;
  registered.add(object);
  let sceneVisible = object.visible;
  const setVisible = object.setVisible.bind(object);
  const sync = (controlsVisible: boolean): void => { setVisible(sceneVisible && controlsVisible); };
  object.setVisible = (value: boolean): T => { sceneVisible = value; sync(visible); return object; };
  listeners.add(sync);
  object.once('destroy', () => listeners.delete(sync));
  sync(visible);
  return object;
}

/** Release held pointers and discard queued touch-only actions while hiding. */
export function onTouchControlsHidden(scene: Phaser.Scene, reset: () => void): () => void {
  const listener = (controlsVisible: boolean): void => { if (!controlsVisible) reset(); };
  listeners.add(listener);
  scene.events.on('adventure-pause-input-clear',reset);
  const stop = (): void => {
    listeners.delete(listener);scene.events.off('adventure-pause-input-clear',reset);scene.events.off('shutdown',stop);
  };
  scene.events.once('shutdown', stop);
  return stop;
}
