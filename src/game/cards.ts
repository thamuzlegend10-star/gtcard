import type { CardDef } from './types';

export const CARD_CATALOG: CardDef[] = [
  // =========================================================================
  // 20 REGULAR SUPERPOWER CARDS
  // =========================================================================

  // FIRE (5)
  {
    id: 'heat_vision',
    name: 'Heat Vision',
    element: 'fire',
    rarity: 'regular',
    cooldown: 1,
    info: 'Deal 1 damage.',
  },
  {
    id: 'incinerate',
    name: 'Incinerate',
    element: 'fire',
    rarity: 'regular',
    cooldown: 1,
    info: 'Deal 1 damage; deal 2 instead if the opponent plays a Muscle card.',
  },
  {
    id: 'flame_on',
    name: 'Flame On!',
    element: 'fire',
    rarity: 'regular',
    cooldown: 1,
    info: 'Heal 1 Life. If the opponent hits you within the next 3 turns, they take 1 damage.',
  },
  {
    id: 'liquify',
    name: 'Liquify',
    element: 'fire',
    rarity: 'regular',
    cooldown: 1,
    info: 'Deal 1 damage and remove the card the opponent played from their hand. If you Liquify a different card later, the first removed card returns.',
  },
  {
    id: 'overheat',
    name: 'Overheat',
    element: 'fire',
    rarity: 'regular',
    cooldown: 1,
    info: 'On your next turn, your Fire cards deal +1 damage and are not countered by Ice.',
  },

  // ICE (5)
  {
    id: 'ice_shards',
    name: 'Ice Shards',
    element: 'ice',
    rarity: 'regular',
    cooldown: 1,
    info: 'Deal 1 damage.',
  },
  {
    id: 'frost_breath',
    name: 'Frost Breath',
    element: 'ice',
    rarity: 'regular',
    cooldown: 1,
    info: 'On the next turn, the opponent cannot use cards except Fire cards.',
  },
  {
    id: 'ice_barrier',
    name: 'Ice Barrier',
    element: 'ice',
    rarity: 'regular',
    cooldown: 1,
    info: 'Blocks the next hit you would take, including a hit this turn. Lightning pierces it.',
  },
  {
    id: 'puddle',
    name: 'Puddle',
    element: 'ice',
    rarity: 'regular',
    cooldown: 1,
    info: 'For the next 3 turns, the opponent takes 1 damage whenever they use Lightning.',
  },
  {
    id: 'frozen_mirror',
    name: 'Frozen Mirror',
    element: 'ice',
    rarity: 'regular',
    cooldown: 1,
    info: 'Deal 1 damage. If the opponent plays Fire, their card is reflected back at them instead of being countered.',
  },

  // MUSCLE (5)
  {
    id: 'super_strength',
    name: 'Super Strength',
    element: 'muscle',
    rarity: 'regular',
    cooldown: 1,
    info: 'Deal 1 damage.',
  },
  {
    id: 'super_speed',
    name: 'Super Speed',
    element: 'muscle',
    rarity: 'regular',
    cooldown: 2,
    info: 'Deal 1 damage and, on your next turn, see which card the opponent chose before choosing yours. Takes 2 turns to recharge.',
  },
  {
    id: 'enrage',
    name: 'Enrage',
    element: 'muscle',
    rarity: 'regular',
    cooldown: 1,
    info: 'Block 1 damage this turn; your next attack that hits deals +1 damage.',
  },
  {
    id: 'crush',
    name: 'Crush',
    element: 'muscle',
    rarity: 'regular',
    cooldown: 1,
    info: 'If the opponent plays Lightning this turn, deal 3 damage. Otherwise, it has no effect.',
  },
  {
    id: 'regeneration',
    name: 'Regeneration',
    element: 'muscle',
    rarity: 'regular',
    cooldown: 1,
    info: 'Heal 1 Life this turn and 1 Life on the next turn.',
  },

  // LIGHTNING (5)
  {
    id: 'shocking_fist',
    name: 'Shocking Fist',
    element: 'lightning',
    rarity: 'regular',
    cooldown: 1,
    info: 'Deal 1 damage.',
  },
  {
    id: 'thunderstorm',
    name: 'Thunderstorm',
    element: 'lightning',
    rarity: 'regular',
    cooldown: 1,
    info: 'No immediate damage. The opponent takes 1 damage each turn for the next 2 turns. The storm ends if a Muscle card damages you.',
  },
  {
    id: 'overcharge',
    name: 'Overcharge',
    element: 'lightning',
    rarity: 'regular',
    cooldown: 1,
    info: 'Your Lightning cards deal +1 damage for the rest of the battle, until a Muscle card hits you.',
  },
  {
    id: 'megawatt_pulse',
    name: 'Megawatt Pulse',
    element: 'lightning',
    rarity: 'regular',
    cooldown: 2,
    info: 'Deal 2 damage. Takes 2 turns to recharge.',
  },
  {
    id: 'resuscitate',
    name: 'Resuscitate',
    element: 'lightning',
    rarity: 'regular',
    cooldown: 1,
    info: 'If an attack would kill you during the next 3 turns, you recover with 1 Life instead.',
  },

  // =========================================================================
  // 9 RARE SUPERPOWER CARDS
  // =========================================================================
  {
    id: 'death_ray',
    name: 'Death Ray',
    element: 'fire',
    rarity: 'rare',
    cooldown: 1,
    info: 'Deal 3 damage.',
    dropSource: 'Dr. Destructo',
  },
  {
    id: 'ban_hammer',
    name: 'Ban Hammer',
    element: 'ice',
    rarity: 'rare',
    cooldown: 1,
    info: 'Each use gives the opponent a warning; after 3 uses, it immediately defeats them in the battle.',
    dropSource: 'Devil Ham',
  },
  {
    id: 'g_virus',
    name: 'g-Virus',
    element: 'muscle',
    rarity: 'rare',
    cooldown: 1,
    info: 'Summons a zombie that deals 1 damage per turn. Damage you take kills a zombie instead of hurting you.',
    dropSource: 'Z. Everett Koop',
  },
  {
    id: 'duct_tape',
    name: 'Duct Tape',
    element: 'lightning',
    rarity: 'rare',
    cooldown: 1,
    info: 'For 3 turns, prevent the opponent from using the element they used this turn.',
    dropSource: 'Almighty Seth',
  },
  {
    id: 'atomic_backbreaker',
    name: 'Atomic Backbreaker',
    element: 'fire',
    rarity: 'rare',
    cooldown: 1,
    info: 'Deal 1 damage, then automatically follow up with a randomly chosen card from your hand while the opponent is dazed.',
    dropSource: 'El Peligro',
  },
  {
    id: 'pineapple_spear',
    name: 'Pineapple Spear',
    element: 'lightning',
    rarity: 'rare',
    cooldown: 1,
    info: 'Deal 3 damage and exhaust yourself for a turn. A Lightning card can give you a second wind. If countered, it still deals 1 damage.',
    dropSource: 'Pine-Fresh',
  },
  {
    id: 'alien_egg',
    name: 'Alien Egg',
    element: 'ice',
    rarity: 'rare',
    cooldown: 1,
    info: 'If the opponent repeats an element during the next 4 turns, the egg bursts for 5 damage.',
    dropSource: 'H.R. Geiger',
  },
  {
    id: 'egg_shield',
    name: 'Egg Shield',
    element: 'ice',
    rarity: 'rare',
    cooldown: 1,
    info: 'Blocks attacks that deal 1 damage for 4 turns. An attack dealing more than 1 damage shatters it.',
    dropSource: 'Bunny Barko',
  },
  {
    id: 'lucky_shot',
    name: 'Lucky Shot',
    element: 'muscle',
    rarity: 'rare',
    cooldown: 1,
    info: 'Its element is random and it deals a random amount from 0 to 4 damage.',
    dropSource: "Paddy O'Malice",
  },

  // =========================================================================
  // 5 COSMIC POWER CARDS (PASSIVE IN HAND)
  // =========================================================================
  {
    id: 'comet_strike',
    name: 'Comet Strike',
    element: 'cosmic',
    rarity: 'cosmic',
    cooldown: 0,
    isPassive: true,
    info: 'Passive: Each time your card counters the opponent’s card, there is a 25% chance to deal 1 extra damage.',
    dropSource: 'Galactic Starseed / Shop',
  },
  {
    id: 'lunar_barrier',
    name: 'Lunar Barrier',
    element: 'cosmic',
    rarity: 'cosmic',
    cooldown: 0,
    isPassive: true,
    info: 'Passive: At or below 25% Life, there is a 25% chance to deflect incoming damage.',
    dropSource: 'Galactic Starseed / Shop',
  },
  {
    id: 'nebula_gas',
    name: 'Nebula Gas',
    element: 'cosmic',
    rarity: 'cosmic',
    cooldown: 0,
    isPassive: true,
    info: 'Passive: When your card is countered, there is a 25% chance it still works.',
    dropSource: 'Galactic Starseed / Shop',
  },
  {
    id: 'star_burst',
    name: 'Star Burst',
    element: 'cosmic',
    rarity: 'cosmic',
    cooldown: 0,
    isPassive: true,
    info: 'Passive: When you take more than 1 damage at once, the opponent takes 1 damage.',
    dropSource: 'Galactic Starseed / Shop',
  },
  {
    id: 'life_harvest',
    name: 'Life Harvest',
    element: 'cosmic',
    rarity: 'cosmic',
    cooldown: 0,
    isPassive: true,
    info: 'Passive (Rare Cosmic): Heal 1 Life whenever you deal more than 1 damage.',
    dropSource: 'The Harvester',
  },
];

export const DEFAULT_HAND: [string, string, string, string, string] = [
  'heat_vision',
  'ice_shards',
  'super_strength',
  'shocking_fist',
  'flame_on',
];

export interface DeckPreset {
  id: string;
  name: string;
  subtitle: string;
  hand: [string, string, string, string, string];
}

export const DECK_PRESETS: DeckPreset[] = [
  {
    id: 'all_elements',
    name: 'All-Rounder',
    subtitle: 'All 4 elements + Flame On! sustain',
    hand: ['heat_vision', 'ice_shards', 'super_strength', 'shocking_fist', 'flame_on'],
  },
  {
    id: 'counter_ice_fire',
    name: 'Mirror & Burn',
    subtitle: 'Frozen Mirror + Overheat + Incinerate',
    hand: ['frozen_mirror', 'ice_shards', 'frost_breath', 'overheat', 'incinerate'],
  },
  {
    id: 'storm_crusher',
    name: 'Storm & Crush',
    subtitle: 'Overcharge + Thunderstorm + Crush',
    hand: ['overcharge', 'thunderstorm', 'shocking_fist', 'crush', 'regeneration'],
  },
];

const CARD_MAP = new Map<string, CardDef>(CARD_CATALOG.map((c) => [c.id, c]));

export function getCardById(id: string): CardDef {
  return CARD_MAP.get(id) ?? CARD_CATALOG[0];
}
