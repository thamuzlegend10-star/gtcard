import type { CardElement, ElementType } from './elements';
import type { VillainTier } from './villains';
import type { TurnRecap } from './recap';

export type CardRarity = 'regular' | 'rare' | 'cosmic';
export type CardRole = 'attack' | 'defense' | 'control' | 'passive';

export type DmgScale =
  | 'missing_hp_2'
  | 'missing_hp_3'
  | 'foe_half_hp'
  | 'foe_high_hp'
  | 'low_hp_4'
  | 'per_armor_2'
  | 'per_drone'
  | 'per_foe_debuff'
  | 'per_own_status'
  | 'turn_even'
  | 'turn_odd'
  | 'if_foe_armor'
  | 'if_foe_cd_gt1'
  | 'if_foe_repeated'
  | 'if_advantage'
  | 'if_clash'
  | 'if_foe_plasma'
  | 'if_foe_gale'
  | 'if_foe_alloy'
  | 'if_foe_sonic'
  | 'life_behind'
  | 'life_ahead'
  | 'armor_slam';

export type PassiveHook =
  | { on: 'battle_start'; armor?: number; hp?: number; drones?: number; regen?: number; foeBurn?: number }
  | { on: 'turn_start'; every?: number; armor?: number; heal?: number; dmg?: number; cdCut?: number; thorns?: number }
  | { on: 'advantage'; dmg?: number; armor?: number; heal?: number; cdCut?: number; burn?: number }
  | { on: 'clash'; winTie?: boolean; armor?: number; dmg?: number; heal?: number; cdCut?: number }
  | { on: 'countered'; bypassChance?: number; dmg?: number; armor?: number; heal?: number }
  | { on: 'take_hit'; minDmg?: number; reflect?: number; cap?: number; armor?: number; nextBonus?: number; dodgeChance?: number; hpBelowRatio?: number; cdCut?: number }
  | { on: 'deal_dmg'; minDmg?: number; heal?: number; shredArmor?: number; burn?: number; armor?: number }
  | { on: 'foe_style'; style: ElementType; dmg?: number; armor?: number; heal?: number }
  | { on: 'low_hp'; ratio: number; bonusDmg?: number; armor?: number; regen?: number }
  | { on: 'rewards'; xpPct?: number; gemPct?: number };

export interface CardAbility {
  uncounterable?: boolean;
  clashWins?: boolean;
  reverseToWin?: boolean;
  mirrorStyle?: ElementType | 'any';
  ignoreShield?: boolean;
  pierceBarrier?: boolean;
  counterDmg?: number;
  priority?: boolean;

  dmg?: number;
  hits?: number;
  dmgScale?: DmgScale;
  dmgRange?: [number, number];
  randomStyle?: boolean;
  selfDmg?: number;
  heal?: number;
  lifesteal?: boolean;
  overhealArmor?: boolean;
  shatterArmor?: boolean;
  drainHp?: number;

  armor?: number;
  barrier?: 'full' | 'small';
  shieldTurns?: number;
  thorns?: [number, number];
  revive?: number;
  damageCap?: [number, number];

  dot?: { kind: 'burn' | 'storm' | 'crush' | 'echo'; turns: number; dmg: number; breakOn?: ElementType };
  drones?: number;
  bomb?: { turns: number; dmg: number };
  trap?: { trigger: 'style' | 'repeat' | 'heal' | 'high_cd'; style?: ElementType; turns: number; dmg: number };

  empower?: { turns: number; bonus: number; style?: ElementType; pierce?: boolean; uncounterable?: boolean };
  dodgeChance?: [number, number];
  regen?: [number, number];
  reveal?: boolean;
  nextHitBonus?: number;
  reduceIncoming?: [number, number];
  weakenFoe?: [number, number];
  vulnFoe?: [number, number];
  lockStyle?: [ElementType, number];
  lockPlayed?: number;
  onlyStyle?: ElementType;
  banSlot?: boolean;
  silence?: number;
  selfCdDelta?: number;
  foeCdDelta?: number;
  selfExhaust?: boolean;
  purge?: 'foe_buffs' | 'self_debuffs' | 'steal_armor';
  followUp?: 'random_ready' | 'echo_self' | 'copy_foe';
  doom?: { add: number; limit: number };
  bonusGems?: number;
}

export interface CardDef {
  id: string;
  name: string;
  element: CardElement;
  rarity: CardRarity;
  cooldown: number; // 0 = rapid/passive, 1+ = turns disabled after play
  info: string;
  isPassive?: boolean;
  dropSource?: string;
  ability?: CardAbility;
  passive?: PassiveHook;
}

export interface DotEffect {
  kind: 'burn' | 'storm' | 'crush' | 'echo';
  turns: number;
  dmg: number;
  breakOn?: ElementType;
}

export interface BombEffect {
  turns: number;
  dmg: number;
}

export interface TrapEffect {
  trigger: 'style' | 'repeat' | 'heal' | 'high_cd';
  style?: ElementType;
  turns: number;
  dmg: number;
}

export interface EmpowerBuff {
  turns: number;
  bonus: number;
  style?: ElementType;
  pierce?: boolean;
  uncounterable?: boolean;
}

export interface CombatantStatuses {
  armor: number;
  barrier: boolean;
  smallShieldTurns: number;
  thornsTurns: number;
  thornsDmg: number;
  reviveTurns: number;
  damageCapTurns: number;
  damageCapVal: number;
  dodgeTurns: number;
  dodgeChance: number;
  reduceTurns: number;
  reduceVal: number;
  regenTurns: number;
  regenAmt: number;
  revealNext: boolean;
  nextHitBonus: number;
  empowers: EmpowerBuff[];
  dots: DotEffect[];
  drones: number;
  bombs: BombEffect[];
  traps: TrapEffect[];
  banishedSlot: number | null;
  lockedStyle: ElementType | null;
  lockedStyleTurns: number;
  onlyStyleNext: ElementType | null;
  weakenTurns: number;
  weakenAmt: number;
  vulnTurns: number;
  vulnAmt: number;
  silenceTurns: number;
  exhaustedTurns: number;
  doomMarks: number;
  doomLimit: number;
  foeLastElement: ElementType | null;
}

export interface CombatantState {
  name: string;
  hp: number;
  maxHp: number;
  hand: string[]; // 5 card IDs
  cooldowns: number[]; // Remaining turns disabled per slot (0 = ready)
  lastCardId: string | null;
  statuses: CombatantStatuses;
}

export interface WorldCrime {
  uid: string;
  villainId: string;
  source: 'crime_wave' | 'henchman' | 'event_summon' | 'geiger';
  expiresAtLabel: string;
}

export type GameView = 'world' | 'deck' | 'shop' | 'codex' | 'battle';
export type BattlePhase = 'fighting' | 'victory' | 'defeat' | 'fled';

export interface ActiveProjectile {
  from: 'player' | 'villain';
  element: CardElement;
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
  newAchievements: string[];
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
  villainPendingSlot: number;
  villainSeenHistory: string[];
  lastTurn: TurnRecap | null;
  heroElementHistory: ElementType[];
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
  bonusGemsEarned: number;
}

export interface PlayerProgress {
  xp: number;
  gems: number;
  wins: number;
  crimeWaves: number;
  henchmen: number;
  eventSummons: Record<string, number>;
  unlockedCards: string[]; // Cosmic & Rare permanent card IDs unlocked
  unlockedGear: string[];
  equippedPlayerHpGear: string | null;
  equippedVillainDebuffGear: string | null;
  equippedMask: boolean;
  equippedBurger: boolean;
  defeatedVillains: string[];
  achievements: string[];
}
