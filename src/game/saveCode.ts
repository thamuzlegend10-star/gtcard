import { sanitizeDeck } from './cardStock';
import { loadEquippedDeck, loadProgress, loadWorldCrimes, saveEquippedDeck, saveProgress, saveWorldCrimes } from './storage';
import type { PlayerProgress, WorldCrime } from './types';

/** Everything a player needs to carry the game to another device. */
export interface Snapshot {
  v: 1;
  savedAt: number;
  progress: PlayerProgress;
  deck: string[];
  worldCrimes: WorldCrime[];
}

export function buildSnapshot(): Snapshot {
  return { v: 1, savedAt: Date.now(), progress: loadProgress(), deck: [...loadEquippedDeck()], worldCrimes: loadWorldCrimes() };
}

/** Writes a snapshot into local storage. The caller reloads the page afterwards. */
export function applySnapshot(s: Snapshot): void {
  const progress = { ...loadProgress(), ...s.progress };
  saveProgress(progress);
  try {
    saveEquippedDeck(sanitizeDeck(Array.isArray(s.deck) ? s.deck : [], progress));
  } catch {
    // Keep the current deck if the saved one is unreadable
  }
  saveWorldCrimes(Array.isArray(s.worldCrimes) ? s.worldCrimes : []);
}

export function describeSnapshot(s: Snapshot): string {
  const p = s.progress;
  return `${p.xp ?? 0} XP · ${p.wins ?? 0} wins · ${p.gems ?? 0} gems`;
}

export function encodeSaveCode(s: Snapshot): string {
  const bytes = new TextEncoder().encode(JSON.stringify(s));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function decodeSaveCode(code: string): Snapshot | null {
  try {
    const bin = atob(code.replace(/\s+/g, ''));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Snapshot;
    if (parsed?.v !== 1 || !parsed.progress || typeof parsed.progress !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}
