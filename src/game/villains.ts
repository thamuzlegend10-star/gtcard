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
  summonItemName?: string;
  eventWeek?: string;
  strategyHint: string;
  accentColor: string;
}

export const VILLAIN_CATALOG: VillainTemplate[] = [
  // REGULAR VILLAINS (8 Life, 100 XP)
  {
    id: 'the_firebug',
    name: 'The Firebug',
    tier: 'VILLAIN',
    maxHp: 8,
    xpReward: 100,
    hand: ['plasma_beam', 'solar_melt', 'flare_shield', 'vaporize_slot', 'thermal_surge'],
    strategyHint: 'All Plasma hand. Alternate Tempest Mirror and Wind Slash.',
    accentColor: '#e5484d',
  },
  {
    id: 'jimmy_snow',
    name: 'Jimmy Snow',
    tier: 'VILLAIN',
    maxHp: 8,
    xpReward: 100,
    hand: ['wind_slash', 'shear_gust', 'cyclone_barrier', 'storm_trap', 'tempest_mirror'],
    strategyHint: 'All Gale hand. Alternate Resonance Storm and Sonic Pulse.',
    accentColor: '#1098ad',
  },
  {
    id: 'big_bertha',
    name: 'Big Bertha',
    tier: 'VILLAIN',
    maxHp: 8,
    xpReward: 100,
    hand: ['alloy_punch', 'armor_lock', 'steel_guard', 'sonic_crusher', 'nano_repair'],
    strategyHint: 'All Alloy hand. Alternate Thermal Surge and Solar Melt.',
    accentColor: '#2f9e44',
  },
  {
    id: 'shockinator',
    name: 'Shockinator',
    tier: 'VILLAIN',
    maxHp: 8,
    xpReward: 100,
    hand: ['sonic_pulse', 'resonance_storm', 'amped_pitch', 'boomwave', 'chime_revive'],
    strategyHint: 'All Sonic hand. Alternate Spike Plate and Shield Slam.',
    accentColor: '#f59f00',
  },

  // MASTERMIND VILLAINS (10 Life, 200 XP)
  {
    id: 'generic_thug_17',
    name: 'Generic Thug #17',
    tier: 'MASTERMIND',
    maxHp: 10,
    xpReward: 200,
    hand: ['alloy_punch', 'steel_guard', 'spike_plate', 'storm_trap', 'tempest_mirror'],
    rareDropCardId: 'kinetic_bulldozer',
    strategyHint: 'Alloy-heavy with Gale traps. Bring Plasma sustain and Afterburn.',
    accentColor: '#37b24d',
  },
  {
    id: 'professor_pummel',
    name: 'Professor Pummel',
    tier: 'MASTERMIND',
    maxHp: 10,
    xpReward: 200,
    hand: ['solar_melt', 'vaporize_slot', 'piston_double', 'armor_lock', 'nano_repair'],
    rareDropCardId: 'omega_colossus',
    strategyHint: 'Alloy + Plasma mix. Gale barriers and Cyclone Mirror work great.',
    accentColor: '#d9480f',
  },
  {
    id: 'dragon_hand',
    name: 'Dragon Hand',
    tier: 'MASTERMIND',
    maxHp: 10,
    xpReward: 200,
    hand: ['solar_melt', 'ember_barrage', 'amped_pitch', 'boomwave', 'boomwave'],
    rareDropCardId: 'infernal_volley',
    strategyHint: 'Dual Solar Melt + Boomwave. Alternate Alloy Guard and Gale.',
    accentColor: '#f08c00',
  },
  {
    id: 'kat_5',
    name: 'Kat 5',
    tier: 'MASTERMIND',
    maxHp: 10,
    xpReward: 200,
    hand: ['wind_slash', 'shear_gust', 'cyclone_barrier', 'resonance_storm', 'boomwave'],
    rareDropCardId: 'tempest_twinblade',
    strategyHint: 'Gale + Sonic storm. Lead with Amped Pitch and Sonic multi-hits.',
    accentColor: '#1c7ed6',
  },

  // SUPERVILLAINS (500 XP)
  {
    id: 'ms_terry',
    name: 'Ms. Terry',
    tier: 'SUPERVILLAIN',
    maxHp: 14,
    xpReward: 500,
    hand: 'random5',
    rareDropCardId: 'quantum_mimic',
    strategyHint: 'Five random active cards! Bring Radar Ping and all 4 styles.',
    accentColor: '#6b8bef',
  },
  {
    id: 'z_everett_koop',
    name: 'Z. Everett Koop',
    tier: 'SUPERVILLAIN',
    maxHp: 12,
    xpReward: 500,
    hand: ['wind_slash', 'cyclone_barrier', 'g_virus', 'g_virus', 'sonic_pulse'],
    rareDropCardId: 'g_virus',
    strategyHint: 'Deploys armored g-Drones! Bring multi-hit or Plasma cards.',
    accentColor: '#20c997',
  },
  {
    id: 'dr_destructo',
    name: 'Dr. Destructo',
    tier: 'SUPERVILLAIN',
    maxHp: 16,
    xpReward: 500,
    hand: ['thermal_surge', 'death_ray', 'tempest_mirror', 'steel_guard', 'boomwave'],
    rareDropCardId: 'death_ray',
    strategyHint: 'Carries Death Ray (3 dmg). Shear Gust + Tempest Mirror shuts him down.',
    accentColor: '#c92a2a',
  },
  {
    id: 'almighty_seth',
    name: 'Almighty Seth',
    tier: 'SUPERVILLAIN',
    maxHp: 18,
    xpReward: 500,
    hand: ['solar_melt', 'flare_shield', 'shear_gust', 'resonance_storm', 'duct_tape'],
    rareDropCardId: 'duct_tape',
    strategyHint: 'Locks styles with Duct Tape. Heavy Alloy armor & sustain helps.',
    accentColor: '#e67700',
  },
  {
    id: 'devil_ham',
    name: 'Devil Ham',
    tier: 'SUPERVILLAIN',
    maxHp: 18,
    xpReward: 500,
    hand: ['solar_melt', 'tempest_mirror', 'ban_hammer', 'sonic_crusher', 'chime_revive'],
    rareDropCardId: 'ban_hammer',
    strategyHint: '3 Ban Hammer warnings = defeat! Keep fast Plasma or Gale pressure.',
    accentColor: '#a61e4d',
  },
  {
    id: 'hr_geiger',
    name: 'H.R. Geiger',
    tier: 'SUPERVILLAIN',
    maxHp: 15,
    xpReward: 500,
    hand: ['vaporize_slot', 'alien_egg', 'nano_repair', 'resonance_storm', 'star_burst'],
    rareDropCardId: 'alien_egg',
    eventWeek: 'Geiger Day',
    summonItemName: 'Geiger Counter',
    strategyHint: 'Never repeat a style during Alien Egg! Rotate styles and repair.',
    accentColor: '#5c940d',
  },

  // EVENT VILLAINS (15-20 Life, 500 XP)
  {
    id: 'paddy_omalice',
    name: "Paddy O'Malice",
    tier: 'EVENT',
    maxHp: 15,
    xpReward: 500,
    hand: ['vaporize_slot', 'shear_gust', 'steel_guard', 'lucky_shot', 'resonance_storm'],
    rareDropCardId: 'lucky_shot',
    eventWeek: "St. Patrick's Week",
    strategyHint: 'Unpredictable Lucky Shot. Keep Armor and steady multi-hit pressure.',
    accentColor: '#2b8a3e',
  },
  {
    id: 'bunny_barko',
    name: 'Bunny Barko',
    tier: 'EVENT',
    maxHp: 15,
    xpReward: 500,
    hand: ['shear_gust', 'tempest_mirror', 'egg_shield', 'sonic_crusher', 'mirage_dash'],
    rareDropCardId: 'egg_shield',
    eventWeek: 'Easter Week',
    summonItemName: 'Cursed Jet Engine',
    strategyHint: 'Egg Shield blocks 1-dmg hits. Shatter it with 2+ damage Sonic or Plasma.',
    accentColor: '#e64980',
  },
  {
    id: 'el_peligro',
    name: 'El Peligro',
    tier: 'EVENT',
    maxHp: 15,
    xpReward: 500,
    hand: ['atomic_backbreaker', 'tempest_mirror', 'alloy_punch', 'mirage_dash', 'sonic_pulse'],
    rareDropCardId: 'atomic_backbreaker',
    eventWeek: 'Cinco De Mayo Week',
    summonItemName: 'Luchador Announcer',
    strategyHint: 'Banish Atomic Backbreaker early, then sustain with Armor and heals.',
    accentColor: '#d9480f',
  },
  {
    id: 'pine_fresh',
    name: 'Pine-Fresh',
    tier: 'EVENT',
    maxHp: 15,
    xpReward: 500,
    hand: ['pineapple_spear', 'flare_shield', 'shear_gust', 'mirage_dash', 'amped_pitch'],
    rareDropCardId: 'pineapple_spear',
    eventWeek: 'Super Pineapple Party Week',
    summonItemName: 'Pineapple Air Freshener',
    strategyHint: 'Punish exhaustion turns when he recovers with Sonic Amped Pitch.',
    accentColor: '#eab308',
  },
  {
    id: 'the_harvester',
    name: 'The Harvester',
    tier: 'EVENT',
    maxHp: 20,
    xpReward: 500,
    hand: ['solar_melt', 'tempest_mirror', 'sonic_crusher', 'boomwave', 'life_harvest'],
    rareDropCardId: 'life_harvest',
    eventWeek: 'Harvest Festival',
    summonItemName: 'Harvest Horn',
    strategyHint: '20 Life + Life Harvest! Silence his passives and chip carefully.',
    accentColor: '#5b7be8',
  },
];

const VILLAIN_MAP = new Map<string, VillainTemplate>(VILLAIN_CATALOG.map((v) => [v.id, v]));

export function getVillainById(id: string): VillainTemplate {
  return VILLAIN_MAP.get(id) ?? VILLAIN_CATALOG[0];
}

export function resolveVillainHand(template: VillainTemplate, rng: SeededRNG): [string, string, string, string, string] {
  if (template.hand !== 'random5') return [...template.hand] as [string, string, string, string, string];
  const activePool = CARD_CATALOG.filter((c) => !c.isPassive);
  return Array.from({ length: 5 }, () => rng.pick(activePool).id) as [string, string, string, string, string];
}

export function rollCrimeWaveVillains(rng: SeededRNG): VillainTemplate[] {
  const pool = VILLAIN_CATALOG.filter((v) => v.tier !== 'EVENT' || v.id === 'paddy_omalice');
  return Array.from({ length: 4 }, () => rng.pick(pool));
}

export function rollHenchmanVillain(rng: SeededRNG): VillainTemplate {
  return rng.pick(VILLAIN_CATALOG.filter((v) => v.tier !== 'EVENT'));
}
