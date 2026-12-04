import { DEFAULT_HAND } from './cards';
import type { PlayerProgress, WorldCrime } from './types';

const PROGRESS_KEY = 'gt_crimefighting_progress_v1';
const DECK_KEY = 'gt_crimefighting_deck_v1';
const WORLD_CRIMES_KEY = 'gt_crimefighting_world_crimes_v1';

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
    cosmetics: [],
    defeatedVillains: [],
    achievements: [],
  };

  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      ...defaults,
      ...parsed,
      eventSummons: parsed.eventSummons ?? {},
      unlockedCards: Array.isArray(parsed.unlockedCards) ? parsed.unlockedCards : [],
      unlockedGear: Array.isArray(parsed.unlockedGear) ? parsed.unlockedGear : [],
      cosmetics: Array.isArray(parsed.cosmetics) ? parsed.cosmetics : [],
      defeatedVillains: Array.isArray(parsed.defeatedVillains) ? parsed.defeatedVillains : [],
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
    };
  } catch {
    return defaults;
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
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
  } catch {
    // Ignore storage quota errors
  }
}
