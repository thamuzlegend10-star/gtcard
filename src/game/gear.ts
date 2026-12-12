import { COLLECTION_ACHIEVEMENTS } from './collection';

export interface GearDef {
  id: string;
  name: string;
  slot: 'player_hp' | 'villain_debuff' | 'xp_mask' | 'gem_burger';
  costGems: number;
  description: string;
}

export const GEAR_CATALOG: GearDef[] = [
  // Player +2 Life (non-stacking)
  {
    id: 'super_logo_crown',
    name: 'Super Logo - Crown',
    slot: 'player_hp',
    costGems: 800,
    description: '+2 Player Life in villain fights (does not stack with other Life gear).',
  },
  {
    id: 'avocado_advocate',
    name: 'Avocado Advocate',
    slot: 'player_hp',
    costGems: 800,
    description: '+2 Player Life in villain fights (does not stack).',
  },
  {
    id: 'petals_of_purity',
    name: 'Petals of Purity',
    slot: 'player_hp',
    costGems: 800,
    description: '+2 Player Life in villain fights (does not stack).',
  },
  {
    id: 'healing_antennae',
    name: 'Healing Antennae',
    slot: 'player_hp',
    costGems: 800,
    description: '+2 Player Life in villain fights (does not stack).',
  },

  // Villain -2 Life (non-stacking)
  {
    id: 'macho_mustache',
    name: 'Macho Mustache',
    slot: 'villain_debuff',
    costGems: 1000,
    description: 'Reduces the villain’s Life by 2 (does not stack with Prickly Pet).',
  },
  {
    id: 'prickly_pet',
    name: 'Prickly Pet',
    slot: 'villain_debuff',
    costGems: 1000,
    description: 'Reduces the villain’s Life by 2 (does not stack with Macho Mustache).',
  },

  // XP & Gem Bonuses
  {
    id: 'super_dragon_mask',
    name: 'Super-Dragon Mask',
    slot: 'xp_mask',
    costGems: 1200,
    description: '+200 extra XP per villain defeated.',
  },
  {
    id: 'bbq_bacon_burger',
    name: 'BBQ Bacon Burger',
    slot: 'gem_burger',
    costGems: 1200,
    description: '+100 extra Gems per villain defeated.',
  },
];

export interface EventSummonItem {
  id: string;
  name: string;
  villainId: string;
  costGems: number;
  description: string;
}

export const EVENT_SUMMON_ITEMS: EventSummonItem[] = [
  {
    id: 'geiger_counter',
    name: 'Geiger Counter',
    villainId: 'hr_geiger',
    costGems: 600,
    description: 'Calls H.R. Geiger (15 Life, drops Alien Egg).',
  },
  {
    id: 'clover_charm',
    name: "St. Patrick's Clover",
    villainId: 'paddy_omalice',
    costGems: 600,
    description: "Calls Paddy O'Malice (15 Life, drops Lucky Shot).",
  },
  {
    id: 'cursed_jet_engine',
    name: 'Cursed Jet Engine',
    villainId: 'bunny_barko',
    costGems: 600,
    description: 'Calls Bunny Barko (15 Life, drops Egg Shield).',
  },
  {
    id: 'luchador_announcer',
    name: 'Luchador Announcer',
    villainId: 'el_peligro',
    costGems: 600,
    description: 'Calls El Peligro (15 Life, drops Atomic Backbreaker).',
  },
  {
    id: 'pineapple_freshener',
    name: 'Pineapple Air Freshener',
    villainId: 'pine_fresh',
    costGems: 600,
    description: 'Calls Pine-Fresh (15 Life, drops Pineapple Spear).',
  },
  {
    id: 'harvest_horn',
    name: 'Harvest Horn',
    villainId: 'the_harvester',
    costGems: 900,
    description: 'Calls The Harvester (20 Life, drops Life Harvest).',
  },
];

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
}

export const BASE_ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'crime_fighter',
    name: 'Crime Fighter',
    description: 'Defeat any criminal.',
  },
  {
    id: 'savior_of_the_city',
    name: 'Savior Of The City',
    description: 'Defeat 100 villains.',
  },
  {
    id: 'hacked_the_server',
    name: 'Hacked The Server',
    description: 'Defeat Almighty Seth and Devil Ham.',
  },
  {
    id: 'got_lucky_charms',
    name: 'Got Lucky Charms',
    description: "Defeat Paddy O'Malice.",
  },
  {
    id: 'a_dead_rabbit',
    name: 'A Dead Rabbit',
    description: 'Defeat Bunny Barko.',
  },
  {
    id: 'campeon',
    name: 'Campeon',
    description: 'Defeat El Peligro.',
  },
  {
    id: 'fresh_air',
    name: 'Fresh Air',
    description: 'Defeat Pine-Fresh.',
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [...BASE_ACHIEVEMENTS, ...COLLECTION_ACHIEVEMENTS];

export const GENERAL_DROPS: string[] = [
  'Hero Portrait - Buddy',
  'Black Superhero Suit',
  'Gold Superhero Suit',
  'Heroic Tights of Prevention',
  'Kamishimo',
  'Axolotl Hood',
  'Spring-Loaded Fists',
  'Blade Fragment',
  'Bubble Blocks',
  'Manhole Cover',
  'Roughed-up Anime Hair',
  'Long Polka Dot Hair',
];

/** Keeps only gear ids that exist, once each. Old saves kept cosmetics here, which left the Gear tab blank. */
export function sanitizeUnlockedGear(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const known = new Set(GEAR_CATALOG.map((g) => g.id));
  return [...new Set(raw.filter((id): id is string => typeof id === 'string' && known.has(id)))];
}
