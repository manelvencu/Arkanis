/** Balance for this adventure. Screens, saves of area state and Registry are
 * projections, never sources of currency. Claims are scoped to one adventure. */
let balance = 0;
const claimed = new Set<string>();
const listeners = new Set<(balance: number) => void>();

export const COIN_REGISTRY_KEY = 'arkanis.player.coins';

export function getCoinBalance(): number { return balance; }
export function hasCoinClaim(id: string): boolean { return claimed.has(id); }

function notify(): void {
  for (const listener of listeners) listener(balance);
}

export function observeCoinBalance(listener: (balance: number) => void): () => void {
  listeners.add(listener);
  listener(balance);
  return () => { listeners.delete(listener); };
}

export function claimCoins(id: string, amount: number): boolean {
  if (!id || claimed.has(id) || !Number.isSafeInteger(amount) || amount <= 0 ||
    !Number.isSafeInteger(balance + amount)) return false;
  claimed.add(id);
  balance += amount;
  notify();
  return true;
}

export function spendCoins(amount: number): boolean {
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > balance) return false;
  balance -= amount;
  notify();
  return true;
}

export function resetCoinWallet(): void {
  balance = 0;
  claimed.clear();
  notify();
}
