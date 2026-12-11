import { withRareCopies } from './cardStock';
import { DEFAULT_HAND } from './cards';
import { ITEM_KINDS, emptyEquipped, getItemById, itemIdByName } from './items';
import type { ItemKind } from './items';
import type { PlayerProgress, WorldCrime } from './types';

const PROGRESS_KEY = 'gt_crimefighting_progress_v1';
const DECK_KEY = 'gt_crimefighting_deck_v1';
const WORLD_CRIMES_KEY = 'gt_crimefighting_world_crimes_v1';

export function sanitizeBackpack(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!getItemById(id) || typeof value !== 'number' || !Number.isFinite(value)) continue;
    const n = Math.floor(value);
    if (n >= 1) out[id] = n;
  }
  return out;
}

export function sanitizeEquipped(raw: unknown, backpack: Record<string, number>): Record<ItemKind, string | null> {
  const out = emptyEquipped();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const kind of ITEM_KINDS) {
    const id = (raw as Record<string, unknown>)[kind];
    if (typeof id !== 'string') continue;
    const item = getItemById(id);
    if (item && item.kind === kind && (backpack[id] ?? 0) >= 1) out[kind] = id;
  }
  return out;
}

export function migrateLegacyCosmetics(names: unknown, backpack: Record<string, number>): Record<string, number> {
  const out = { ...backpack };
  if (!Array.isArray(names)) return out;
  for (const name of names) {
    if (typeof name !== 'string') continue;
    const id = itemIdByName(name);
    if (id && (out[id] ?? 0) < 1) out[id] = 1;
  }
  return out;
}

export function loadProgress(): PlayerProgress {
  const defaults: PlayerProgress = {
    xp: 0,
    gems: 500,
    wins: 0,
    crimeWaves: 2,
    henchmen: 2,
    eventSummons: {},
    unlockedCards: [],
    rareCopies: {},
    unlockedGear: [],
    equippedPlayerHpGear: null,
    equippedVillainDebuffGear: null,
    equippedMask: false,
    equippedBurger: false,
    backpack: {},
    equipped: emptyEquipped(),
    defeatedVillains: [],
    achievements: [],
  };

  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return defaults;
    const { cosmetics: legacyCosmetics, ...parsed } = JSON.parse(raw) as Partial<PlayerProgress> & { cosmetics?: unknown };
    const backpack = migrateLegacyCosmetics(legacyCosmetics, sanitizeBackpack(parsed.backpack));
    return {
      ...defaults,
      ...parsed,
      backpack,
      equipped: sanitizeEquipped(parsed.equipped, backpack),
      eventSummons: parsed.eventSummons ?? {},
      unlockedCards: Array.isArray(parsed.unlockedCards) ? parsed.unlockedCards : [],
      rareCopies: withRareCopies(parsed),
      unlockedGear: Array.isArray(parsed.unlockedGear) ? parsed.unlockedGear : [],
      defeatedVillains: Array.isArray(parsed.defeatedVillains) ? parsed.defeatedVillains : [],
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
    };
  } catch {
    return defaults;
  }
}

let saveListener: (() => void) | null = null;

/** Called after any successful local save. Used by cloud sync. */
export function setSaveListener(fn: (() => void) | null): void {
  saveListener = fn;
}

function notifySaved(): void {
  try {
    saveListener?.();
  } catch {
    // A sync problem must never break saving
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    notifySaved();
  } catch {
    // Ignore storage quota errors
  }
}

export function loadEquippedDeck(): [string, string, string, string, string] {
  try {
    const raw = localStorage.getItem(DECK_KEY);
    if (!raw) return [...DEFAULT_HAND] as [string, string, string, string, string];
    const parsed = JSON.parse(raw) as string[];
    if (!Array.isArray(parsed) || parsed.length !== 5 || new Set(parsed).size !== 5) {
      return [...DEFAULT_HAND] as [string, string, string, string, string];
    }
    return parsed as [string, string, string, string, string];
  } catch {
    return [...DEFAULT_HAND] as [string, string, string, string, string];
  }
}

export function saveEquippedDeck(deck: [string, string, string, string, string]): void {
  try {
    localStorage.setItem(DECK_KEY, JSON.stringify(deck));
    notifySaved();
  } catch {
    // Ignore storage quota errors
  }
}

export function loadWorldCrimes(): WorldCrime[] {
  try {
    const raw = localStorage.getItem(WORLD_CRIMES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WorldCrime[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveWorldCrimes(crimes: WorldCrime[]): void {
  try {
    localStorage.setItem(WORLD_CRIMES_KEY, JSON.stringify(crimes));
    notifySaved();
  } catch {
    // Ignore storage quota errors
  }
}
