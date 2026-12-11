import { loadEquippedDeck, loadProgress, loadWorldCrimes, saveEquippedDeck, saveProgress, saveWorldCrimes, setSaveListener } from '../game/storage';
import { sanitizeDeck } from '../game/cardStock';
import { CloudClient, type Snapshot } from './cloud';

export const cloud = new CloudClient();

export type SyncStatus = 'off' | 'saved' | 'saving' | 'error';
let status: SyncStatus = cloud.isSignedIn() ? 'saved' : 'off';
let timer: ReturnType<typeof setTimeout> | null = null;
let onChange: (() => void) | null = null;

export function getSyncStatus(): SyncStatus {
  return cloud.isSignedIn() ? status : 'off';
}
export function onSyncStatus(fn: () => void): void {
  onChange = fn;
}
function setStatus(s: SyncStatus): void {
  status = s;
  onChange?.();
}

export function buildSnapshot(): Snapshot {
  return { v: 1, savedAt: Date.now(), progress: loadProgress(), deck: [...loadEquippedDeck()], worldCrimes: loadWorldCrimes() };
}

/** Writes a snapshot into local storage. Caller reloads the page afterwards. */
export function applySnapshot(s: Snapshot): void {
  const progress = { ...loadProgress(), ...s.progress };
  saveProgress(progress);
  try {
    saveEquippedDeck(sanitizeDeck(Array.isArray(s.deck) ? s.deck : [], progress));
  } catch {
    // Keep the current deck if the cloud deck is unreadable
  }
  saveWorldCrimes(Array.isArray(s.worldCrimes) ? s.worldCrimes : []);
}

export function describeSnapshot(s: Snapshot): string {
  const p = s.progress;
  return `${p.xp ?? 0} XP · ${p.wins ?? 0} wins · ${p.gems ?? 0} gems`;
}

export async function pushNow(): Promise<boolean> {
  if (!cloud.isSignedIn()) return false;
  setStatus('saving');
  const r = await cloud.push(buildSnapshot());
  setStatus(r.ok ? 'saved' : 'error');
  return r.ok;
}

function schedulePush(): void {
  if (!cloud.isSignedIn()) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void pushNow(), 2500);
}

export function startAutoSync(): void {
  setSaveListener(schedulePush);
  window.addEventListener('online', () => {
    if (status === 'error') void pushNow();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && timer) {
      clearTimeout(timer);
      timer = null;
      void pushNow();
    }
  });
}
