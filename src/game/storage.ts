import { withRareCopies } from './cardStock';
import { DEFAULT_HAND } from './cards';
import { sanitizeUnlockedGear } from './gear';
import { ITEM_KINDS, emptyEquipped, getItemById, itemIdByName } from './items';
import type { ItemKind } from './items';
import type { PlayerProgress, WorldCrime } from './types';

const PROGRESS_KEY = 'gt_crimefighting_progress_v1';
const DECK_KEY = 'gt_crimefighting_deck_v1';
const WORLD_CRIMES_KEY = 'gt_crimefighting_world_crimes_v1';

function loadJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function saveJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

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

  const raw = loadJson<Partial<PlayerProgress> & { cosmetics?: unknown }>(PROGRESS_KEY);
  if (!raw) return defaults;
  const { cosmetics: legacyCosmetics, ...parsed } = raw;
  const backpack = migrateLegacyCosmetics(legacyCosmetics, sanitizeBackpack(parsed.backpack));
  return {
    ...defaults,
    ...parsed,
    backpack,
    equipped: sanitizeEquipped(parsed.equipped, backpack),
    eventSummons: parsed.eventSummons ?? {},
    unlockedCards: Array.isArray(parsed.unlockedCards) ? parsed.unlockedCards : [],
    rareCopies: withRareCopies(parsed),
    unlockedGear: sanitizeUnlockedGear(parsed.unlockedGear),
    defeatedVillains: Array.isArray(parsed.defeatedVillains) ? parsed.defeatedVillains : [],
    achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
  };
}

export function saveProgress(progress: PlayerProgress): void {
  saveJson(PROGRESS_KEY, progress);
}

export function loadEquippedDeck(): [string, string, string, string, string] {
  const parsed = loadJson<unknown>(DECK_KEY);
  if (!Array.isArray(parsed) || parsed.length !== 5 || new Set(parsed).size !== 5) {
    return [...DEFAULT_HAND] as [string, string, string, string, string];
  }
  return parsed as [string, string, string, string, string];
}

export function saveEquippedDeck(deck: [string, string, string, string, string]): void {
  saveJson(DECK_KEY, deck);
}

export function loadWorldCrimes(): WorldCrime[] {
  const parsed = loadJson<unknown>(WORLD_CRIMES_KEY);
  return Array.isArray(parsed) ? (parsed as WorldCrime[]) : [];
}

export function saveWorldCrimes(crimes: WorldCrime[]): void {
  saveJson(WORLD_CRIMES_KEY, crimes);
}
