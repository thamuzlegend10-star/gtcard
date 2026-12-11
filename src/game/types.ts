import type { CardElement, ElementType } from './elements';
import type { VillainTier } from './villains';
import type { TurnRecap } from './recap';
import type { ItemKind } from './items';

export interface ItemDrop {
  id: string;
  isNew: boolean;
  count: number;
}

export type CardRarity = 'regular' | 'rare' | 'cosmic';

export interface CardDef {
  id: string;
  name: string;
  element: CardElement;
  rarity: CardRarity;
  cooldown: number; // 0 = disabled only for next turn (1 turn). 1+ = extra recharge turns.
  info: string;
  isPassive?: boolean;
  dropSource?: string;
}

export interface CombatantStatuses {
  // Fire
  flameOnTurns: number;        // Heal 1 on cast; attacker takes 1 dmg when hitting within next 3 turns
  overheatNext: boolean;       // Next turn Fire cards deal +1 dmg and cannot be countered by Ice
  liquifiedCardIndex: number | null; // Index of opponent's card currently removed by this combatant's Liquify

  // Ice
  frostBreathNext: boolean;    // Next turn, this combatant can ONLY use Fire cards (applied BY opponent's Frost Breath)
  iceBarrier: boolean;         // Blocks next hit (including this turn). Lightning pierces it.
  puddleTurns: number;         // Opponent takes 1 dmg whenever they use Lightning for next 3 turns

  // Muscle
  superSpeedRevealNext: boolean; // Next turn, see opponent's chosen card before choosing yours
  enrageBonusNext: number;     // Next attack that hits deals +1 dmg
  regenNextTurn: number;       // Heal 1 Life on next turn

  // Lightning
  thunderstormTurns: number;   // Opponent takes 1 dmg each turn for next 2 turns; ends if Muscle damages caster
  overchargeActive: boolean;   // Lightning cards deal +1 dmg for rest of battle until Muscle hits caster
  resuscitateTurns: number;    // If an attack would kill during next 3 turns, recover with 1 Life instead

  // Rare
  banWarnings: number;         // Warnings received from Ban Hammer; 3 warnings = instant defeat
  zombies: number;             // g-Virus zombies: each deals 1 dmg/turn; incoming dmg kills 1 zombie instead of hurting
  ductTapeElement: ElementType | null; // Prevented from using this element
  ductTapeTurns: number;       // Turns remaining on duct tape lock
  exhaustedTurns: number;      // Pineapple Spear self-exhaustion (skip turn unless Lightning second wind)
  alienEggTurns: number;       // Watching opponent for repeated element (bursts for 5 dmg)
  alienEggLastElement: ElementType | null;
  eggShieldTurns: number;      // Blocks attacks dealing 1 dmg for 4 turns; >1 dmg shatters it
}

export interface CombatantState {
  name: string;
  hp: number;
  maxHp: number;
  hand: string[]; // 5 card IDs
  cooldowns: number[]; // Remaining turns disabled per slot (0 = ready)
  statuses: CombatantStatuses;
}

export interface WorldCrime {
  uid: string;
  villainId: string;
  source: 'crime_wave' | 'henchman' | 'event_summon' | 'geiger';
  expiresAtLabel: string; // e.g., "24h"
}

export type GameView = 'world' | 'deck' | 'shop' | 'backpack' | 'codex' | 'battle';
export type BattlePhase = 'fighting' | 'victory' | 'defeat' | 'fled';

export interface ActiveProjectile {
  from: 'player' | 'villain';
  element: ElementType;
  label: string;
  progress: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
  vy: number;
}

export interface BattleResultSummary {
  outcome: 'victory' | 'defeat' | 'fled';
  villainId: string;
  villainName: string;
  villainTier: VillainTier;
  turns: number;
  xpGained: number;
  gemsGained: number;
  drops: string[];
  itemDrops: ItemDrop[];
  newAchievements: string[];
  /** Rare cards from the hand that this fight used up. */
  usedUpCards: string[];
}

export interface BattleState {
  crimeUid: string | null;
  villainId: string;
  villainName: string;
  villainTier: VillainTier;
  villainAccent: string;
  turn: number;
  phase: BattlePhase;
  player: CombatantState;
  villain: CombatantState;
  villainPendingSlot: number; // Pre-picked slot for this turn (revealed if Super Speed is active!)
  villainSeenHistory: string[]; // Card names/elements seen so far
  lastTurn: TurnRecap | null; // What happened on the previous turn, for the recap strip
  heroElementHistory: ElementType[]; // Hero's recent elements, used by smarter villains
  log: string[];
  latestAction: string;
  callout: string;
  calloutColor: string;
  calloutTimer: number;
  shakeTimer: number;
  playerFlashTimer: number;
  villainFlashTimer: number;
  projectiles: ActiveProjectile[];
  floatingTexts: FloatingText[];
  summary: BattleResultSummary | null;
}

export interface PlayerProgress {
  xp: number;
  gems: number;
  wins: number;
  crimeWaves: number;
  henchmen: number;
  eventSummons: Record<string, number>; // itemId -> count
  unlockedCards: string[]; // Rare & Cosmic IDs ever found. Cosmic cards stay owned for good; regular cards are always available
  rareCopies: Record<string, number>; // Rare card id -> one-use copies left
  unlockedGear: string[];  // Gear IDs owned
  equippedPlayerHpGear: string | null;
  equippedVillainDebuffGear: string | null;
  equippedMask: boolean;   // Super-Dragon Mask (+200 XP)
  equippedBurger: boolean; // BBQ Bacon Burger (+100 Gems)
  backpack: Record<string, number>; // item id -> copies owned (1 or more)
  equipped: Record<ItemKind, string | null>;
  defeatedVillains: string[]; // Unique villain IDs defeated
  achievements: string[];  // Achievement IDs unlocked
}
