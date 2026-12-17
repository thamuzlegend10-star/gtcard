import { ALLOY_CARDS } from './cardsAlloy';
import { COSMIC_CARDS } from './cardsCosmic';
import { GALE_CARDS } from './cardsGale';
import { PLASMA_CARDS } from './cardsPlasma';
import { RARE_CARDS } from './cardsRare';
import { SONIC_CARDS } from './cardsSonic';
import type { CardDef, CardRole } from './types';

export const CARD_CATALOG: CardDef[] = [
  ...PLASMA_CARDS,
  ...GALE_CARDS,
  ...ALLOY_CARDS,
  ...SONIC_CARDS,
  ...COSMIC_CARDS,
  ...RARE_CARDS,
];

const CARD_MAP = new Map<string, CardDef>(CARD_CATALOG.map((c) => [c.id, c]));

export function getCardById(id: string): CardDef {
  return CARD_MAP.get(id) ?? CARD_CATALOG[0];
}

export function cardRole(c: CardDef): CardRole {
  if (c.isPassive) return 'passive';
  const a = c.ability;
  if (!a) return 'attack';
  if (a.lockPlayed || a.onlyStyle || a.banSlot || a.silence || a.foeCdDelta || a.selfCdDelta || a.trap || a.purge || a.reveal || a.weakenFoe || a.mirrorStyle) return 'control';
  if (a.armor || a.barrier || a.heal || a.regen || a.revive || a.thorns || a.damageCap || a.dodgeChance || a.reduceIncoming) return 'defense';
  return 'attack';
}

export const DEFAULT_HAND: [string, string, string, string, string] = [
  'plasma_beam',
  'wind_slash',
  'alloy_punch',
  'sonic_pulse',
  'flare_shield',
];

export interface DeckPreset {
  id: string;
  name: string;
  subtitle: string;
  hand: [string, string, string, string, string];
}

export const DECK_PRESETS: DeckPreset[] = [
  {
    id: 'all_styles',
    name: 'All-Rounder',
    subtitle: 'All 4 styles + Flare Shield sustain',
    hand: ['plasma_beam', 'wind_slash', 'alloy_punch', 'sonic_pulse', 'flare_shield'],
  },
  {
    id: 'armor_foundry',
    name: 'Steel & Drones',
    subtitle: 'Deploy Sentry + Overplate + Shield Slam',
    hand: ['deploy_sentry', 'overplate', 'shield_slam', 'spike_plate', 'nano_repair'],
  },
  {
    id: 'sonic_tempo',
    name: 'Echo & Tempo',
    subtitle: 'Echo Cast + Tempo Cut + Boomwave',
    hand: ['echo_cast', 'tempo_cut', 'boomwave', 'resonance_storm', 'sonic_lullaby'],
  },
];
