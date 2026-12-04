import type { SeededRNG } from '../engine/rng';
import { CARD_CATALOG } from './cards';

export type VillainTier = 'VILLAIN' | 'MASTERMIND' | 'SUPERVILLAIN' | 'EVENT';

export interface VillainTemplate {
  id: string;
  name: string;
  tier: VillainTier;
  maxHp: number;
  xpReward: number;
  hand: [string, string, string, string, string] | 'random5';
  rareDropCardId?: string;
  exclusiveCosmetics?: string[];
  summonItemName?: string;
  eventWeek?: string;
  strategyHint: string;
  accentColor: string;
}

export const VILLAIN_CATALOG: VillainTemplate[] = [
  // REGULAR VILLAINS — 8 Life, 100 XP
  {
    id: 'the_firebug',
    name: 'The Firebug',
    tier: 'VILLAIN',
    maxHp: 8,
    xpReward: 100,
    hand: ['heat_vision', 'incinerate', 'flame_on', 'liquify', 'overheat'],
    exclusiveCosmetics: ['Fire Punk Hair'],
    strategyHint: 'All Fire hand. Alternate Frozen Mirror and Ice Shards.',
    accentColor: '#e03131',
  },
  {
    id: 'jimmy_snow',
    name: 'Jimmy Snow',
    tier: 'VILLAIN',
    maxHp: 8,
    xpReward: 100,
    hand: ['ice_shards', 'frost_breath', 'ice_barrier', 'puddle', 'frozen_mirror'],
    exclusiveCosmetics: ['Bubblicious Hair'],
    strategyHint: 'All Ice hand. Alternate Thunderstorm and Shocking Fist.',
    accentColor: '#1098ad',
  },
  {
    id: 'big_bertha',
    name: 'Big Bertha',
    tier: 'VILLAIN',
    maxHp: 8,
    xpReward: 100,
    hand: ['super_strength', 'super_speed', 'enrage', 'crush', 'regeneration'],
    strategyHint: 'All Muscle hand. Alternate Overheat and Incinerate.',
    accentColor: '#2f9e44',
  },
  {
    id: 'shockinator',
    name: 'Shockinator',
    tier: 'VILLAIN',
    maxHp: 8,
    xpReward: 100,
    hand: ['shocking_fist', 'thunderstorm', 'overcharge', 'megawatt_pulse', 'resuscitate'],
    strategyHint: 'All Lightning hand. Alternate Enrage and Crush.',
    accentColor: '#f59f00',
  },

  // MASTERMIND VILLAINS — 10 Life, 200 XP
  {
    id: 'generic_thug_17',
    name: 'Generic Thug #17',
    tier: 'MASTERMIND',
    maxHp: 10,
    xpReward: 200,
    hand: ['super_strength', 'super_strength', 'enrage', 'puddle', 'frozen_mirror'],
    strategyHint: 'Muscle-heavy with Puddle & Frozen Mirror. Alternate Incinerate and Flame On!',
    accentColor: '#37b24d',
  },
  {
    id: 'professor_pummel',
    name: 'Professor Pummel',
    tier: 'MASTERMIND',
    maxHp: 10,
    xpReward: 200,
    hand: ['incinerate', 'liquify', 'super_speed', 'enrage', 'regeneration'],
    strategyHint: 'Muscle + Fire mix. Alternate Incinerate and Flame On!',
    accentColor: '#d9480f',
  },
  {
    id: 'dragon_hand',
    name: 'Dragon Hand',
    tier: 'MASTERMIND',
    maxHp: 10,
    xpReward: 200,
    hand: ['incinerate', 'incinerate', 'overcharge', 'megawatt_pulse', 'megawatt_pulse'],
    exclusiveCosmetics: ['Fire Punk Hair'],
    strategyHint: 'Dual Incinerate + Dual Megawatt Pulse. Alternate Crush and Regeneration.',
    accentColor: '#f08c00',
  },
  {
    id: 'kat_5',
    name: 'Kat 5',
    tier: 'MASTERMIND',
    maxHp: 10,
    xpReward: 200,
    hand: ['ice_shards', 'frost_breath', 'ice_barrier', 'thunderstorm', 'megawatt_pulse'],
    strategyHint: 'Ice + Storm. Start with Overcharge, then alternate Shocking Fist and Thunderstorm.',
    accentColor: '#1c7ed6',
  },

  // SUPERVILLAINS — 500 XP
  {
    id: 'ms_terry',
    name: 'Ms. Terry',
    tier: 'SUPERVILLAIN',
    maxHp: 14,
    xpReward: 500,
    hand: 'random5',
    exclusiveCosmetics: ['Anubis Mask', 'Blanket Cape'],
    strategyHint: 'Five random cards! Bring Super Speed and all 4 elements to counter her.',
    accentColor: '#7950f2',
  },
  {
    id: 'z_everett_koop',
    name: 'Z. Everett Koop',
    tier: 'SUPERVILLAIN',
    maxHp: 12,
    xpReward: 500,
    hand: ['ice_shards', 'ice_barrier', 'g_virus', 'g_virus', 'shocking_fist'],
    rareDropCardId: 'g_virus',
    exclusiveCosmetics: ['Blanket Cape'],
    strategyHint: 'Summons zombies with dual g-Virus. Clear zombies fast with multi-hit or Fire/Muscle.',
    accentColor: '#20c997',
  },
  {
    id: 'dr_destructo',
    name: 'Dr. Destructo',
    tier: 'SUPERVILLAIN',
    maxHp: 16,
    xpReward: 500,
    hand: ['overheat', 'death_ray', 'frozen_mirror', 'enrage', 'megawatt_pulse'],
    rareDropCardId: 'death_ray',
    exclusiveCosmetics: ["Rayman's Hoodie", 'Blanket Cape'],
    strategyHint: 'Carries Death Ray (3 dmg). Frost Breath + Frozen Mirror shuts down his Fire bursts.',
    accentColor: '#c92a2a',
  },
  {
    id: 'almighty_seth',
    name: 'Almighty Seth',
    tier: 'SUPERVILLAIN',
    maxHp: 18,
    xpReward: 500,
    hand: ['incinerate', 'flame_on', 'frost_breath', 'thunderstorm', 'duct_tape'],
    rareDropCardId: 'duct_tape',
    exclusiveCosmetics: ["Rayman's Hoodie", 'Blanket Cape'],
    strategyHint: 'Locks elements with Duct Tape. Crush + Regeneration works well.',
    accentColor: '#e67700',
  },
  {
    id: 'devil_ham',
    name: 'Devil Ham',
    tier: 'SUPERVILLAIN',
    maxHp: 18,
    xpReward: 500,
    hand: ['incinerate', 'frozen_mirror', 'ban_hammer', 'crush', 'resuscitate'],
    rareDropCardId: 'ban_hammer',
    exclusiveCosmetics: ["Loki's Scepter", 'Blanket Cape'],
    strategyHint: '3 Ban Hammer hits = instant defeat! Alternate Frost Breath + Frozen Mirror, or Liquify Crush.',
    accentColor: '#a61e4d',
  },
  {
    id: 'hr_geiger',
    name: 'H.R. Geiger',
    tier: 'SUPERVILLAIN',
    maxHp: 15,
    xpReward: 500,
    hand: ['liquify', 'alien_egg', 'regeneration', 'thunderstorm', 'star_burst'],
    rareDropCardId: 'alien_egg',
    exclusiveCosmetics: ['Blanket Cape'],
    eventWeek: 'Geiger Day',
    summonItemName: 'Geiger Counter',
    strategyHint: 'Avoid repeating elements during Alien Egg! Use Overcharge + healing/Storm.',
    accentColor: '#5c940d',
  },

  // EVENT VILLAINS — 15-20 Life, 500 XP
  {
    id: 'paddy_omalice',
    name: "Paddy O'Malice",
    tier: 'EVENT',
    maxHp: 15,
    xpReward: 500,
    hand: ['liquify', 'frost_breath', 'enrage', 'lucky_shot', 'thunderstorm'],
    rareDropCardId: 'lucky_shot',
    eventWeek: "St. Patrick's Week",
    strategyHint: 'Unpredictable Lucky Shot. Alternate Incinerate and Heat Vision; keep Regeneration.',
    accentColor: '#2b8a3e',
  },
  {
    id: 'bunny_barko',
    name: 'Bunny Barko',
    tier: 'EVENT',
    maxHp: 15,
    xpReward: 500,
    hand: ['frost_breath', 'frozen_mirror', 'egg_shield', 'crush', 'super_speed'],
    rareDropCardId: 'egg_shield',
    eventWeek: 'Easter Week',
    summonItemName: 'Cursed Jet Engine',
    strategyHint: 'Egg Shield blocks 1-dmg hits. Use Overheat + Incinerate to shatter it.',
    accentColor: '#e64980',
  },
  {
    id: 'el_peligro',
    name: 'El Peligro',
    tier: 'EVENT',
    maxHp: 15,
    xpReward: 500,
    hand: ['atomic_backbreaker', 'frozen_mirror', 'super_strength', 'super_speed', 'shocking_fist'],
    rareDropCardId: 'atomic_backbreaker',
    eventWeek: 'Cinco De Mayo Week',
    summonItemName: 'Luchador Announcer',
    strategyHint: 'Liquify Atomic Backbreaker early, then rotate Regeneration and Super Strength.',
    accentColor: '#d9480f',
  },
  {
    id: 'pine_fresh',
    name: 'Pine-Fresh',
    tier: 'EVENT',
    maxHp: 15,
    xpReward: 500,
    hand: ['pineapple_spear', 'flame_on', 'frost_breath', 'super_speed', 'overcharge'],
    rareDropCardId: 'pineapple_spear',
    eventWeek: 'Super Pineapple Party Week',
    summonItemName: 'Pineapple Air Freshener',
    strategyHint: 'Crush when he follows exhaustion with Overcharge; use Regeneration when low.',
    accentColor: '#eab308',
  },
  {
    id: 'the_harvester',
    name: 'The Harvester',
    tier: 'EVENT',
    maxHp: 20,
    xpReward: 500,
    hand: ['incinerate', 'frozen_mirror', 'crush', 'megawatt_pulse', 'life_harvest'],
    rareDropCardId: 'life_harvest',
    eventWeek: 'Harvest Festival',
    summonItemName: 'Harvest Horn',
    strategyHint: '20 Life + Life Harvest! Frost Breath + Frozen Mirror, watching out for Megawatt Pulse.',
    accentColor: '#9c36b5',
  },
];

const VILLAIN_MAP = new Map<string, VillainTemplate>(VILLAIN_CATALOG.map((v) => [v.id, v]));

export function getVillainById(id: string): VillainTemplate {
  return VILLAIN_MAP.get(id) ?? VILLAIN_CATALOG[0];
}

export function resolveVillainHand(template: VillainTemplate, rng: SeededRNG): [string, string, string, string, string] {
  if (template.hand !== 'random5') {
    return [...template.hand] as [string, string, string, string, string];
  }
  const activePool = CARD_CATALOG.filter((c) => !c.isPassive);
  const picked: string[] = [];
  for (let i = 0; i < 5; i++) {
    picked.push(rng.pick(activePool).id);
  }
  return picked as [string, string, string, string, string];
}

export function rollCrimeWaveVillains(rng: SeededRNG): VillainTemplate[] {
  const pool = VILLAIN_CATALOG.filter((v) => v.tier !== 'EVENT' || v.id === 'paddy_omalice');
  const picked: VillainTemplate[] = [];
  for (let i = 0; i < 4; i++) {
    picked.push(rng.pick(pool));
  }
  return picked;
}

export function rollHenchmanVillain(rng: SeededRNG): VillainTemplate {
  const pool = VILLAIN_CATALOG.filter((v) => v.tier !== 'EVENT');
  return rng.pick(pool);
}
