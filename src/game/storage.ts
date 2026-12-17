import { CARD_CATALOG, DEFAULT_HAND } from './cards';
import { sanitizeUnlockedGear } from './gear';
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

export function loadProgress(): PlayerProgress {
  const defaults: PlayerProgress = {
    xp: 0,
    gems: 500,
    wins: 0,
    crimeWaves: 2,
    henchmen: 2,
    eventSummons: {},
    unlockedCards: [],
    unlockedGear: [],
    equippedPlayerHpGear: null,
    equippedVillainDebuffGear: null,
    equippedMask: false,
    equippedBurger: false,
    defeatedVillains: [],
    achievements: [],
  };

  const raw = loadJson<Partial<PlayerProgress>>(PROGRESS_KEY);
  if (!raw || typeof raw !== 'object') return defaults;

  const validCards = new Set(CARD_CATALOG.filter((c) => c.rarity !== 'regular').map((c) => c.id));
  const unlockedCards = Array.isArray(raw.unlockedCards)
    ? Array.from(new Set(raw.unlockedCards.filter((id): id is string => typeof id === 'string' && validCards.has(id))))
    : [];

  return {
    xp: typeof raw.xp === 'number' && Number.isFinite(raw.xp) ? Math.max(0, raw.xp) : defaults.xp,
    gems: typeof raw.gems === 'number' && Number.isFinite(raw.gems) ? Math.max(0, raw.gems) : defaults.gems,
    wins: typeof raw.wins === 'number' && Number.isFinite(raw.wins) ? Math.max(0, raw.wins) : defaults.wins,
    crimeWaves: typeof raw.crimeWaves === 'number' && Number.isFinite(raw.crimeWaves) ? Math.max(0, raw.crimeWaves) : defaults.crimeWaves,
    henchmen: typeof raw.henchmen === 'number' && Number.isFinite(raw.henchmen) ? Math.max(0, raw.henchmen) : defaults.henchmen,
    eventSummons: raw.eventSummons && typeof raw.eventSummons === 'object' ? raw.eventSummons : {},
    unlockedCards,
    unlockedGear: sanitizeUnlockedGear(raw.unlockedGear),
    equippedPlayerHpGear: typeof raw.equippedPlayerHpGear === 'string' ? raw.equippedPlayerHpGear : null,
    equippedVillainDebuffGear: typeof raw.equippedVillainDebuffGear === 'string' ? raw.equippedVillainDebuffGear : null,
    equippedMask: Boolean(raw.equippedMask),
    equippedBurger: Boolean(raw.equippedBurger),
    defeatedVillains: Array.isArray(raw.defeatedVillains) ? raw.defeatedVillains.filter((x): x is string => typeof x === 'string') : [],
    achievements: Array.isArray(raw.achievements) ? raw.achievements.filter((x): x is string => typeof x === 'string') : [],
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
