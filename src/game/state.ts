import { sfx } from '../engine/audio';
import { SeededRNG } from '../engine/rng';
import { CARD_CATALOG, getCardById } from './cards';
import { compareElements, ELEMENT_LIST, ELEMENTS, type CardElement, type ElementType } from './elements';
import { unlockCard } from './cardStock';
import { ACHIEVEMENTS } from './gear';
import type {
  BattleResultSummary,
  BattleState,
  CardAbility,
  CardDef,
  CombatantState,
  CombatantStatuses,
  DmgScale,
  PassiveHook,
  PlayerProgress,
} from './types';
import { getVillainById, resolveVillainHand, type VillainTier } from './villains';
import { chooseVillainSlot, gemMultiplier, predictHeroElement } from './villainAI';

const emptyStatuses = (): CombatantStatuses => ({
  armor: 0,
  barrier: false,
  smallShieldTurns: 0,
  thornsTurns: 0,
  thornsDmg: 0,
  reviveTurns: 0,
  damageCapTurns: 0,
  damageCapVal: 0,
  dodgeTurns: 0,
  dodgeChance: 0,
  reduceTurns: 0,
  reduceVal: 0,
  regenTurns: 0,
  regenAmt: 0,
  revealNext: false,
  nextHitBonus: 0,
  empowers: [],
  dots: [],
  drones: 0,
  bombs: [],
  traps: [],
  banishedSlot: null,
  lockedStyle: null,
  lockedStyleTurns: 0,
  onlyStyleNext: null,
  weakenTurns: 0,
  weakenAmt: 0,
  vulnTurns: 0,
  vulnAmt: 0,
  silenceTurns: 0,
  exhaustedTurns: 0,
  doomMarks: 0,
  doomLimit: 0,
  foeLastElement: null,
});

function passivesOf<K extends PassiveHook['on']>(c: CombatantState, on: K): Extract<PassiveHook, { on: K }>[] {
  if (!c?.statuses || c.statuses.silenceTurns > 0) return [];
  const out: Extract<PassiveHook, { on: K }>[] = [];
  for (const id of c.hand) {
    const p = getCardById(id).passive;
    if (p && p.on === on) out.push(p as Extract<PassiveHook, { on: K }>);
  }
  return out;
}

export function isSlotPlayable(
  combatant: CombatantState,
  opponent: CombatantState,
  slotIndex: number,
): { playable: boolean; reason?: string } {
  const card = getCardById(combatant.hand[slotIndex]);
  const st = combatant.statuses;
  if (card.isPassive) return { playable: false, reason: 'Passive' };
  if (combatant.cooldowns[slotIndex] > 0) return { playable: false, reason: `CD ${combatant.cooldowns[slotIndex]}` };
  if (opponent.statuses.banishedSlot === slotIndex) return { playable: false, reason: 'Banished' };
  if (st.onlyStyleNext && card.element !== st.onlyStyleNext) {
    return { playable: false, reason: `${ELEMENTS[st.onlyStyleNext].label} Only` };
  }
  if (st.lockedStyleTurns > 0 && st.lockedStyle === card.element) return { playable: false, reason: 'Locked' };
  if (st.exhaustedTurns > 0 && card.element !== 'sonic') return { playable: false, reason: 'Exhausted' };
  return { playable: true };
}

export function getPlayableSlots(combatant: CombatantState, opponent: CombatantState): number[] {
  return combatant.hand.reduce<number[]>((acc, _, i) => {
    if (isSlotPlayable(combatant, opponent, i).playable) acc.push(i);
    return acc;
  }, []);
}

function pickVillainSlot(
  villain: CombatantState,
  player: CombatantState,
  rng: SeededRNG,
  tier: VillainTier,
  heroHistory: readonly ElementType[],
): number {
  const playable = getPlayableSlots(villain, player);
  if (playable.length === 0) return -1;
  const handElements = player.hand.map((id) => getCardById(id).element).filter((e): e is ElementType => e !== 'cosmic');
  const predicted = predictHeroElement(heroHistory, handElements);
  const choices = playable.map((slot) => {
    const e = getCardById(villain.hand[slot]).element;
    return { slot, element: e === 'cosmic' ? null : e };
  });
  return chooseVillainSlot(choices, predicted, tier, rng);
}

function pushLog(state: BattleState, msg: string): void {
  state.log.unshift(msg);
  if (state.log.length > 50) state.log.length = 50;
}

export function createBattleState(
  villainId: string,
  playerHand: [string, string, string, string, string],
  progress: PlayerProgress,
  crimeUid: string | null,
  rng: SeededRNG,
): BattleState {
  const template = getVillainById(villainId);
  const playerMaxHp = 10 + (progress.equippedPlayerHpGear ? 2 : 0);
  const villainMaxHp = Math.max(4, template.maxHp - (progress.equippedVillainDebuffGear ? 2 : 0));

  const player: CombatantState = {
    name: 'Hero',
    hp: playerMaxHp,
    maxHp: playerMaxHp,
    hand: [...playerHand],
    cooldowns: [0, 0, 0, 0, 0],
    lastCardId: null,
    statuses: emptyStatuses(),
  };
  const villain: CombatantState = {
    name: template.name,
    hp: villainMaxHp,
    maxHp: villainMaxHp,
    hand: resolveVillainHand(template, rng),
    cooldowns: [0, 0, 0, 0, 0],
    lastCardId: null,
    statuses: emptyStatuses(),
  };

  const state: BattleState = {
    crimeUid,
    villainId: template.id,
    villainName: template.name,
    villainTier: template.tier,
    villainAccent: template.accentColor,
    turn: 1,
    phase: 'fighting',
    player,
    villain,
    villainPendingSlot: pickVillainSlot(villain, player, rng, template.tier, []),
    villainSeenHistory: [],
    heroElementHistory: [],
    lastTurn: null,
    log: [`Battle started against ${template.name} (${villainMaxHp} Life).`],
    latestAction: `${template.name} appeared! Choose a card to play.`,
    callout: 'CRIME IN PROGRESS!',
    calloutColor: '#ffd43b',
    calloutTimer: 1.0,
    shakeTimer: 0,
    playerFlashTimer: 0,
    villainFlashTimer: 0,
    projectiles: [],
    floatingTexts: [],
    summary: null,
    bonusGemsEarned: 0,
  };

  for (const [c, foe] of [[player, villain], [villain, player]] as const) {
    for (const h of passivesOf(c, 'battle_start')) {
      if (h.hp) {
        c.maxHp += h.hp;
        c.hp += h.hp;
      }
      if (h.armor) c.statuses.armor += h.armor;
      if (h.drones) c.statuses.drones = Math.min(5, c.statuses.drones + h.drones);
      if (h.regen) {
        c.statuses.regenTurns += h.regen;
        c.statuses.regenAmt = Math.max(c.statuses.regenAmt, 1);
      }
      if (h.foeBurn) foe.statuses.dots.push({ kind: 'burn', turns: h.foeBurn, dmg: 1 });
    }
  }
  return state;
}

interface CardPlaySpec {
  card: CardDef | null;
  slotIndex: number;
  style: ElementType | null;
  projElement: CardElement | null;
  countered: boolean;
  reflectedByMirror: boolean;
}

function buildPlaySpec(combatant: CombatantState, slotIndex: number, rng: SeededRNG): CardPlaySpec {
  if (slotIndex < 0 || slotIndex >= combatant.hand.length) {
    return { card: null, slotIndex: -1, style: null, projElement: null, countered: false, reflectedByMirror: false };
  }
  const card = getCardById(combatant.hand[slotIndex]);
  let style: ElementType | null = card.element === 'cosmic' ? null : card.element;
  if (card.ability?.randomStyle) style = rng.pick(ELEMENT_LIST);
  return { card, slotIndex, style, projElement: style ?? card.element, countered: false, reflectedByMirror: false };
}

function triggerHealTraps(state: BattleState, healed: CombatantState, foe: CombatantState, rng: SeededRNG): void {
  const traps = foe.statuses.traps;
  for (let i = traps.length - 1; i >= 0; i--) {
    if (traps[i].trigger === 'heal') {
      const dmg = traps[i].dmg;
      traps.splice(i, 1);
      applyIncomingDamage(state, healed, foe, dmg, null, false, rng, false, false);
      pushLog(state, `${foe.name}'s trap punished ${healed.name}'s heal for ${dmg}!`);
    }
  }
}

function applyHeal(state: BattleState, c: CombatantState, foe: CombatantState, amount: number, overhealArmor: boolean, rng: SeededRNG): void {
  if (amount <= 0 || c.hp <= 0) return;
  const before = c.hp;
  c.hp = Math.min(c.maxHp, c.hp + amount);
  const gained = c.hp - before;
  if (overhealArmor && amount > gained) {
    c.statuses.armor += amount - gained;
  }
  if (gained > 0) triggerHealTraps(state, c, foe, rng);
}

function applyIncomingDamage(
  state: BattleState,
  target: CombatantState,
  attacker: CombatantState,
  rawDmg: number,
  attackStyle: ElementType | null,
  isDirectAttack: boolean,
  rng: SeededRNG,
  ignoreShield = false,
  pierceBarrier = false,
): number {
  if (rawDmg <= 0 || target.hp <= 0) return 0;

  if (target.statuses.dodgeTurns > 0 && rng.next() < target.statuses.dodgeChance) {
    pushLog(state, `${target.name} dodged the hit!`);
    return 0;
  }
  for (const h of passivesOf(target, 'take_hit')) {
    if (h.dodgeChance && (!h.hpBelowRatio || target.hp <= target.maxHp * h.hpBelowRatio) && rng.next() < h.dodgeChance) {
      pushLog(state, `${target.name} dodged the hit!`);
      return 0;
    }
  }

  if (target.statuses.barrier && !ignoreShield && !pierceBarrier) {
    target.statuses.barrier = false;
    pushLog(state, `${target.name}'s Barrier blocked ${rawDmg} damage!`);
    return 0;
  }
  if (target.statuses.barrier && (ignoreShield || pierceBarrier)) {
    target.statuses.barrier = false;
    pushLog(state, `${attacker.name} pierced ${target.name}'s Barrier!`);
  }

  if (target.statuses.smallShieldTurns > 0 && !ignoreShield) {
    if (rawDmg === 1) {
      pushLog(state, `${target.name}'s shield blocked 1 damage!`);
      return 0;
    }
    target.statuses.smallShieldTurns = 0;
    pushLog(state, `${target.name}'s shield shattered!`);
  }

  let dmg = rawDmg;
  if (isDirectAttack && target.statuses.reduceTurns > 0) dmg = Math.max(0, dmg - target.statuses.reduceVal);
  if (isDirectAttack && target.statuses.damageCapTurns > 0) dmg = Math.min(dmg, target.statuses.damageCapVal);
  if (isDirectAttack) {
    for (const h of passivesOf(target, 'take_hit')) {
      if (h.cap !== undefined) dmg = Math.min(dmg, h.cap);
    }
  }
  if (dmg <= 0) return 0;

  if (!ignoreShield && target.statuses.drones > 0) {
    const blocked = Math.min(target.statuses.drones, dmg);
    target.statuses.drones -= blocked;
    dmg -= blocked;
    pushLog(state, `${target.name}'s drones absorbed ${blocked} damage!`);
    if (dmg <= 0) return 0;
  }

  if (!ignoreShield && target.statuses.armor > 0) {
    const absorbed = Math.min(target.statuses.armor, dmg);
    target.statuses.armor -= absorbed;
    dmg -= absorbed;
    pushLog(state, `${target.name}'s Armor absorbed ${absorbed} damage!`);
    if (dmg <= 0) return 0;
  }

  target.hp = Math.max(0, target.hp - dmg);
  if (target.hp === 0 && target.statuses.reviveTurns > 0) {
    target.hp = 1;
    target.statuses.reviveTurns = 0;
    pushLog(state, `${target.name} revived with 1 Life!`);
  }

  const isTargetVillain = target === state.villain;
  if (isTargetVillain) state.villainFlashTimer = 0.25;
  else state.playerFlashTimer = 0.25;
  state.floatingTexts.push({ x: isTargetVillain ? 825 : 275, y: 130, text: `-${dmg}`, color: '#ffa8a8', alpha: 1, vy: -32 });

  if (isDirectAttack && dmg > 0) {
    if (attackStyle) {
      for (let i = target.statuses.dots.length - 1; i >= 0; i--) {
        if (target.statuses.dots[i].breakOn === attackStyle) {
          target.statuses.dots.splice(i, 1);
          pushLog(state, `${ELEMENTS[attackStyle].label} hit ended ${target.name}'s storm!`);
        }
      }
    }
    if (target.statuses.thornsTurns > 0 && attacker.hp > 0) {
      applyIncomingDamage(state, attacker, target, target.statuses.thornsDmg, null, false, rng, false, false);
      pushLog(state, `${target.name}'s thorns hit ${attacker.name} for ${target.statuses.thornsDmg}!`);
    }
    for (const h of passivesOf(target, 'take_hit')) {
      if ((h.minDmg ?? 1) <= dmg) {
        if (h.reflect && attacker.hp > 0) {
          applyIncomingDamage(state, attacker, target, h.reflect, null, false, rng, false, false);
          pushLog(state, `${target.name}'s Cosmic passive retaliated for ${h.reflect}!`);
        }
        if (h.armor) target.statuses.armor += h.armor;
        if (h.nextBonus) target.statuses.nextHitBonus += h.nextBonus;
        if (h.cdCut) target.cooldowns = target.cooldowns.map((cd) => Math.max(0, cd - h.cdCut!));
      }
    }
    for (const h of passivesOf(attacker, 'deal_dmg')) {
      if ((h.minDmg ?? 1) <= dmg) {
        if (h.heal) applyHeal(state, attacker, target, h.heal, false, rng);
        if (h.shredArmor && target.statuses.armor > 0) target.statuses.armor = Math.max(0, target.statuses.armor - h.shredArmor);
        if (h.burn) target.statuses.dots.push({ kind: 'burn', turns: 1, dmg: h.burn });
        if (h.armor) attacker.statuses.armor += h.armor;
      }
    }
  }
  return dmg;
}

function applyProtections(c: CombatantState, ab: CardAbility): void {
  if (ab.armor) c.statuses.armor += ab.armor;
  if (ab.barrier === 'full') c.statuses.barrier = true;
  if (ab.barrier === 'small') c.statuses.smallShieldTurns = Math.max(c.statuses.smallShieldTurns, ab.shieldTurns ?? 4);
  if (ab.thorns) {
    c.statuses.thornsTurns = Math.max(c.statuses.thornsTurns, ab.thorns[0]);
    c.statuses.thornsDmg = Math.max(c.statuses.thornsDmg, ab.thorns[1]);
  }
  if (ab.revive) c.statuses.reviveTurns = Math.max(c.statuses.reviveTurns, ab.revive);
  if (ab.damageCap) {
    c.statuses.damageCapTurns = Math.max(c.statuses.damageCapTurns, ab.damageCap[0]);
    c.statuses.damageCapVal = ab.damageCap[1];
  }
  if (ab.dodgeChance) {
    c.statuses.dodgeTurns = Math.max(c.statuses.dodgeTurns, ab.dodgeChance[0]);
    c.statuses.dodgeChance = Math.max(c.statuses.dodgeChance, ab.dodgeChance[1]);
  }
  if (ab.reduceIncoming) {
    c.statuses.reduceTurns = Math.max(c.statuses.reduceTurns, ab.reduceIncoming[0]);
    c.statuses.reduceVal = Math.max(c.statuses.reduceVal, ab.reduceIncoming[1]);
  }
}

function countStatuses(st: CombatantStatuses, debuffs: boolean): number {
  if (debuffs) {
    return (
      st.dots.length +
      st.bombs.length +
      (st.banishedSlot !== null ? 1 : 0) +
      (st.lockedStyleTurns > 0 ? 1 : 0) +
      (st.onlyStyleNext ? 1 : 0) +
      (st.weakenTurns > 0 ? 1 : 0) +
      (st.vulnTurns > 0 ? 1 : 0) +
      (st.silenceTurns > 0 ? 1 : 0) +
      (st.doomMarks > 0 ? 1 : 0)
    );
  }
  return (
    (st.armor > 0 ? 1 : 0) +
    (st.barrier ? 1 : 0) +
    (st.smallShieldTurns > 0 ? 1 : 0) +
    (st.thornsTurns > 0 ? 1 : 0) +
    (st.reviveTurns > 0 ? 1 : 0) +
    (st.regenTurns > 0 ? 1 : 0) +
    st.empowers.length +
    (st.drones > 0 ? 1 : 0)
  );
}

function evalScale(
  scale: DmgScale | undefined,
  state: BattleState,
  caster: CombatantState,
  foe: CombatantState,
  spec: CardPlaySpec,
  foeSpec: CardPlaySpec,
  wonMatchup: boolean,
): number {
  switch (scale) {
    case 'missing_hp_2': return Math.floor((caster.maxHp - caster.hp) / 2);
    case 'missing_hp_3': return Math.floor((caster.maxHp - caster.hp) / 3);
    case 'foe_half_hp': return foe.hp <= foe.maxHp / 2 ? 2 : 0;
    case 'foe_high_hp': return foe.hp >= foe.maxHp * 0.75 ? 2 : 0;
    case 'low_hp_4': return caster.hp <= 4 ? 2 : 0;
    case 'per_armor_2': return Math.floor(caster.statuses.armor / 2);
    case 'per_drone': return caster.statuses.drones;
    case 'per_foe_debuff': return countStatuses(foe.statuses, true);
    case 'per_own_status': return countStatuses(caster.statuses, false);
    case 'turn_even': return state.turn % 2 === 0 ? 1 : 0;
    case 'turn_odd': return state.turn % 2 === 1 ? 1 : 0;
    case 'if_foe_armor': return foe.statuses.armor > 0 || foe.statuses.barrier || foe.statuses.smallShieldTurns > 0 ? 2 : 0;
    case 'if_foe_cd_gt1': return (foeSpec.card?.cooldown ?? 1) > 1 ? 2 : 0;
    case 'if_foe_repeated': return foeSpec.style !== null && caster.statuses.foeLastElement === foeSpec.style ? 2 : 0;
    case 'if_advantage': return wonMatchup ? 2 : 0;
    case 'if_clash': return spec.style !== null && spec.style === foeSpec.style ? 2 : 0;
    case 'if_foe_plasma': return foeSpec.style === 'plasma' ? 2 : 0;
    case 'if_foe_gale': return foeSpec.style === 'gale' ? 2 : 0;
    case 'if_foe_alloy': return foeSpec.style === 'alloy' ? 2 : 0;
    case 'if_foe_sonic': return foeSpec.style === 'sonic' ? 2 : 0;
    case 'life_behind': return caster.hp < foe.hp ? 2 : 0;
    case 'life_ahead': return caster.hp > foe.hp ? 2 : 0;
    case 'armor_slam': return Math.max(0, caster.statuses.armor);
    default: return 0;
  }
}

function executeCardEffect(
  state: BattleState,
  caster: CombatantState,
  foe: CombatantState,
  spec: CardPlaySpec,
  foeSpec: CardPlaySpec,
  wonMatchup: boolean,
  rng: SeededRNG,
  opts: { protectionsApplied?: boolean; damageOnly?: boolean; depth?: number } = {},
): number {
  const card = spec.card;
  const ab = card?.ability;
  if (!card || !ab) return 0;

  const quiet = opts.damageOnly === true;
  const depth = opts.depth ?? 0;

  if (!opts.protectionsApplied && !quiet) applyProtections(caster, ab);

  if (!quiet) {
    if (ab.purge === 'self_debuffs') {
      caster.statuses.dots = [];
      caster.statuses.bombs = [];
      caster.statuses.lockedStyle = null;
      caster.statuses.lockedStyleTurns = 0;
      caster.statuses.onlyStyleNext = null;
      caster.statuses.weakenTurns = 0;
      caster.statuses.vulnTurns = 0;
      caster.statuses.silenceTurns = 0;
      caster.statuses.doomMarks = 0;
      caster.statuses.exhaustedTurns = 0;
    } else if (ab.purge === 'foe_buffs') {
      foe.statuses.empowers = [];
      foe.statuses.regenTurns = 0;
      foe.statuses.thornsTurns = 0;
      foe.statuses.dodgeTurns = 0;
      foe.statuses.reduceTurns = 0;
    } else if (ab.purge === 'steal_armor' && foe.statuses.armor > 0) {
      caster.statuses.armor += foe.statuses.armor;
      foe.statuses.armor = 0;
      pushLog(state, `${caster.name} stole ${foe.name}'s Armor!`);
    }
    if (ab.shatterArmor && foe.statuses.armor > 0) {
      foe.statuses.armor = 0;
      pushLog(state, `${caster.name} shattered ${foe.name}'s Armor!`);
    }
    if (ab.heal) applyHeal(state, caster, foe, ab.heal, Boolean(ab.overhealArmor), rng);
    if (ab.regen) {
      caster.statuses.regenTurns = Math.max(caster.statuses.regenTurns, ab.regen[0]);
      caster.statuses.regenAmt = Math.max(caster.statuses.regenAmt, ab.regen[1]);
    }
    if (ab.drones) caster.statuses.drones = Math.min(5, caster.statuses.drones + ab.drones);
    if (ab.dot) foe.statuses.dots.push({ ...ab.dot });
    if (ab.bomb) foe.statuses.bombs.push({ ...ab.bomb });
    if (ab.trap) caster.statuses.traps.push({ ...ab.trap });
    if (ab.empower) caster.statuses.empowers.push({ ...ab.empower });
    if (ab.reveal) caster.statuses.revealNext = true;
    if (ab.nextHitBonus) caster.statuses.nextHitBonus += ab.nextHitBonus;
    if (ab.weakenFoe) {
      foe.statuses.weakenTurns = Math.max(foe.statuses.weakenTurns, ab.weakenFoe[0]);
      foe.statuses.weakenAmt = Math.max(foe.statuses.weakenAmt, ab.weakenFoe[1]);
    }
    if (ab.vulnFoe) {
      foe.statuses.vulnTurns = Math.max(foe.statuses.vulnTurns, ab.vulnFoe[0]);
      foe.statuses.vulnAmt = Math.max(foe.statuses.vulnAmt, ab.vulnFoe[1]);
    }
    if (ab.lockStyle) {
      foe.statuses.lockedStyle = ab.lockStyle[0];
      foe.statuses.lockedStyleTurns = Math.max(foe.statuses.lockedStyleTurns, ab.lockStyle[1]);
    }
    if (ab.lockPlayed && foeSpec.style) {
      foe.statuses.lockedStyle = foeSpec.style;
      foe.statuses.lockedStyleTurns = Math.max(foe.statuses.lockedStyleTurns, ab.lockPlayed);
    }
    if (ab.onlyStyle) foe.statuses.onlyStyleNext = ab.onlyStyle;
    if (ab.banSlot && foeSpec.slotIndex >= 0) {
      caster.statuses.banishedSlot = foeSpec.slotIndex;
      pushLog(state, `${caster.name}'s ${card.name} banished ${foe.name}'s ${foeSpec.card?.name}!`);
    }
    if (ab.silence) foe.statuses.silenceTurns = Math.max(foe.statuses.silenceTurns, ab.silence);
    if (ab.selfCdDelta) {
      caster.cooldowns = caster.cooldowns.map((cd, i) => (i === spec.slotIndex ? cd : Math.max(0, cd + ab.selfCdDelta!)));
    }
    if (ab.foeCdDelta) {
      foe.cooldowns = foe.cooldowns.map((cd) => cd + ab.foeCdDelta!);
    }
    if (ab.selfExhaust) caster.statuses.exhaustedTurns = 1;
    if (ab.doom) {
      foe.statuses.doomMarks += ab.doom.add;
      foe.statuses.doomLimit = ab.doom.limit;
      pushLog(state, `${caster.name}'s ${card.name} marked ${foe.name} (${foe.statuses.doomMarks}/${ab.doom.limit})!`);
      if (foe.statuses.doomMarks >= ab.doom.limit) {
        foe.hp = 0;
        pushLog(state, `${card.name} triggered instant defeat!`);
      }
    }
  }

  let base = ab.dmgRange ? rng.int(ab.dmgRange[0], ab.dmgRange[1]) : (ab.dmg ?? 0) + (ab.drainHp ?? 0);
  base += evalScale(ab.dmgScale, state, caster, foe, spec, foeSpec, wonMatchup);
  if (ab.dmgScale === 'armor_slam' && !ab.dmg) base = Math.max(1, caster.statuses.armor);

  const hits = Math.max(1, ab.hits ?? 1);
  let totalDealt = 0;

  if (base > 0) {
    let bonus = 0;
    for (const e of caster.statuses.empowers) {
      if (!e.style || e.style === spec.style) bonus += e.bonus;
    }
    if (caster.statuses.nextHitBonus > 0) {
      bonus += caster.statuses.nextHitBonus;
      caster.statuses.nextHitBonus = 0;
    }
    if (wonMatchup) {
      for (const h of passivesOf(caster, 'advantage')) {
        if (h.dmg) bonus += h.dmg;
      }
    }
    if (foe.statuses.vulnTurns > 0) bonus += foe.statuses.vulnAmt;
    if (caster.statuses.weakenTurns > 0) bonus = Math.max(-base, bonus - caster.statuses.weakenAmt);

    for (let i = 0; i < hits; i++) {
      const packet = Math.max(0, base + (i === 0 ? bonus : 0));
      const d = applyIncomingDamage(
        state, foe, caster, packet, spec.style, true, rng,
        Boolean(ab.ignoreShield),
        Boolean(ab.pierceBarrier || caster.statuses.empowers.some((e) => e.pierce)),
      );
      totalDealt += d;
    }
    if (ab.lifesteal && totalDealt > 0) applyHeal(state, caster, foe, totalDealt, Boolean(ab.overhealArmor), rng);
    if (ab.drainHp && totalDealt > 0) applyHeal(state, caster, foe, Math.min(ab.drainHp, totalDealt), Boolean(ab.overhealArmor), rng);
  }

  if (ab.selfDmg && !quiet) {
    applyIncomingDamage(state, caster, caster, ab.selfDmg, null, false, rng, false, false);
  }

  if (!quiet && depth < 1 && ab.followUp && foe.hp > 0) {
    let followSpec: CardPlaySpec | null = null;
    if (ab.followUp === 'random_ready') {
      const pool = caster.hand
        .map((id, idx) => ({ id, idx }))
        .filter((x) => x.idx !== spec.slotIndex && !getCardById(x.id).isPassive);
      if (pool.length > 0) followSpec = buildPlaySpec(caster, rng.pick(pool).idx, rng);
    } else if (ab.followUp === 'echo_self' && caster.lastCardId) {
      const echoCard = getCardById(caster.lastCardId);
      if (!echoCard.isPassive) followSpec = { card: echoCard, slotIndex: -1, style: spec.style, projElement: spec.projElement, countered: false, reflectedByMirror: false };
    } else if (ab.followUp === 'copy_foe' && foeSpec.card && !foeSpec.card.isPassive) {
      followSpec = { ...foeSpec, slotIndex: -1, countered: false, reflectedByMirror: false };
    }
    if (followSpec?.card) {
      pushLog(state, `${card.name} triggered ${followSpec.card.name}!`);
      executeCardEffect(state, caster, foe, followSpec, foeSpec, wonMatchup, rng, { depth: depth + 1 });
    }
  }

  return totalDealt;
}

export function playTurn(
  state: BattleState,
  playerSlotIndex: number,
  progress: PlayerProgress,
  rng: SeededRNG,
): BattleState['phase'] {
  if (state.phase !== 'fighting') return state.phase;
  sfx.playShoot();

  const p = state.player;
  const v = state.villain;
  const heroHpBefore = p.hp;
  const villainHpBefore = v.hp;
  const sides = [[p, v], [v, p]] as const;

  // 1. Start-of-turn passives, regen, drones, DoTs & delayed bombs
  for (const [c, foe] of sides) {
    for (const h of passivesOf(c, 'turn_start')) {
      if (h.every && state.turn % h.every !== 0) continue;
      if (h.armor) c.statuses.armor += h.armor;
      if (h.heal) applyHeal(state, c, foe, h.heal, false, rng);
      if (h.dmg) applyIncomingDamage(state, foe, c, h.dmg, null, false, rng);
      if (h.cdCut) c.cooldowns = c.cooldowns.map((cd) => Math.max(0, cd - h.cdCut!));
      if (h.thorns) {
        c.statuses.thornsTurns = Math.max(c.statuses.thornsTurns, 1);
        c.statuses.thornsDmg = Math.max(c.statuses.thornsDmg, h.thorns);
      }
    }
    if (c.statuses.regenTurns > 0) {
      applyHeal(state, c, foe, c.statuses.regenAmt, false, rng);
      c.statuses.regenTurns -= 1;
    }
    if (c.statuses.drones > 0) {
      applyIncomingDamage(state, foe, c, c.statuses.drones, 'alloy', false, rng);
      pushLog(state, `${c.name}'s drones dealt ${c.statuses.drones} damage!`);
    }
    for (let i = c.statuses.dots.length - 1; i >= 0; i--) {
      const dot = c.statuses.dots[i];
      applyIncomingDamage(state, c, foe, dot.dmg, null, false, rng);
      dot.turns -= 1;
      if (dot.turns <= 0) c.statuses.dots.splice(i, 1);
    }
    for (let i = c.statuses.bombs.length - 1; i >= 0; i--) {
      const b = c.statuses.bombs[i];
      b.turns -= 1;
      if (b.turns <= 0) {
        c.statuses.bombs.splice(i, 1);
        applyIncomingDamage(state, c, foe, b.dmg, null, false, rng);
        pushLog(state, `Delayed bomb detonated on ${c.name} for ${b.dmg} damage!`);
      }
    }
  }

  if (p.hp <= 0 || v.hp <= 0) {
    finalizeBattleIfEnded(state, progress, rng);
    return state.phase;
  }

  // 2. Build played specs & record projectiles/history
  const pSpec = buildPlaySpec(p, playerSlotIndex, rng);
  const vSpec = buildPlaySpec(v, state.villainPendingSlot, rng);

  for (const [c, spec] of [[p, pSpec], [v, vSpec]] as const) {
    if (c.statuses.exhaustedTurns > 0 && spec.style === 'sonic') {
      pushLog(state, `${c.name} recovered with a Sonic Second Wind!`);
    }
    c.statuses.exhaustedTurns = 0;
    if (spec.card && spec.projElement) {
      state.projectiles.push({ from: c === p ? 'player' : 'villain', element: spec.projElement, label: spec.card.name, progress: 0 });
    }
  }

  if (pSpec.style) {
    state.heroElementHistory.push(pSpec.style);
    if (state.heroElementHistory.length > 6) state.heroElementHistory.shift();
  }
  if (vSpec.card) {
    const label = vSpec.style ? ELEMENTS[vSpec.style].label : 'COSMIC';
    state.villainSeenHistory.push(`${vSpec.card.name} (${label})`);
    if (state.villainSeenHistory.length > 6) state.villainSeenHistory.shift();
  }

  // 3. Punish Traps (style, repeat, high_cd)
  for (const [owner, foe, foeSpec] of [[p, v, vSpec], [v, p, pSpec]] as const) {
    const traps = owner.statuses.traps;
    for (let i = traps.length - 1; i >= 0; i--) {
      const tr = traps[i];
      const hit =
        (tr.trigger === 'style' && foeSpec.style === tr.style) ||
        (tr.trigger === 'repeat' && foeSpec.style !== null && owner.statuses.foeLastElement === foeSpec.style) ||
        (tr.trigger === 'high_cd' && (foeSpec.card?.cooldown ?? 1) > 1);
      if (hit) {
        traps.splice(i, 1);
        applyIncomingDamage(state, foe, owner, tr.dmg, null, false, rng);
        pushLog(state, `${owner.name}'s trap hit ${foe.name} for ${tr.dmg}!`);
      } else {
        tr.turns -= 1;
        if (tr.turns <= 0) traps.splice(i, 1);
      }
    }
    if (foeSpec.style) owner.statuses.foeLastElement = foeSpec.style;
  }

  // 4. Determine style matchup, mirrors & overrides
  let pWon = false;
  let vWon = false;
  const pMirror = pSpec.card?.ability?.mirrorStyle;
  const vMirror = vSpec.card?.ability?.mirrorStyle;

  if (pMirror && vSpec.style && (pMirror === 'any' || pMirror === vSpec.style)) vSpec.reflectedByMirror = true;
  if (vMirror && pSpec.style && (vMirror === 'any' || vMirror === pSpec.style)) pSpec.reflectedByMirror = true;

  if (!pSpec.reflectedByMirror && !vSpec.reflectedByMirror && pSpec.card && vSpec.card) {
    const res = pSpec.style && vSpec.style ? compareElements(pSpec.style, vSpec.style) : 'clash';
    const pClashWin = Boolean(pSpec.card.ability?.clashWins || passivesOf(p, 'clash').some((h) => h.winTie));
    const vClashWin = Boolean(vSpec.card.ability?.clashWins || passivesOf(v, 'clash').some((h) => h.winTie));

    if (res === 'advantage') {
      if (vSpec.card.ability?.reverseToWin) { vWon = true; pSpec.countered = true; }
      else { pWon = true; vSpec.countered = true; }
    } else if (res === 'disadvantage') {
      if (pSpec.card.ability?.reverseToWin) { pWon = true; vSpec.countered = true; }
      else { vWon = true; pSpec.countered = true; }
    } else {
      if (pClashWin && !vClashWin) { pWon = true; vSpec.countered = true; }
      else if (vClashWin && !pClashWin) { vWon = true; pSpec.countered = true; }
      for (const [c, foe] of sides) {
        for (const h of passivesOf(c, 'clash')) {
          if (h.armor) c.statuses.armor += h.armor;
          if (h.heal) applyHeal(state, c, foe, h.heal, false, rng);
          if (h.dmg) applyIncomingDamage(state, foe, c, h.dmg, null, false, rng);
        }
      }
    }
  }

  for (const [c, foe, spec] of [[p, v, pSpec], [v, p, vSpec]] as const) {
    if (!spec.countered) continue;
    const uncounter = Boolean(
      spec.card?.ability?.uncounterable ||
      c.statuses.empowers.some((e) => (!e.style || e.style === spec.style) && e.uncounterable),
    );
    if (uncounter) {
      spec.countered = false;
      pushLog(state, `${c.name}'s attack ignored the counter!`);
      continue;
    }
    for (const h of passivesOf(c, 'countered')) {
      if (h.bypassChance && rng.next() < h.bypassChance) {
        spec.countered = false;
        pushLog(state, `${c.name}'s Cosmic passive bypassed the counter!`);
      }
      if (h.armor) c.statuses.armor += h.armor;
      if (h.heal) applyHeal(state, c, foe, h.heal, false, rng);
      if (h.dmg) applyIncomingDamage(state, foe, c, h.dmg, null, false, rng);
    }
  }

  if (pWon) {
    for (const h of passivesOf(p, 'advantage')) {
      if (h.armor) p.statuses.armor += h.armor;
      if (h.heal) applyHeal(state, p, v, h.heal, false, rng);
      if (h.cdCut) p.cooldowns = p.cooldowns.map((cd) => Math.max(0, cd - h.cdCut!));
    }
  }
  if (vWon) {
    for (const h of passivesOf(v, 'advantage')) {
      if (h.armor) v.statuses.armor += h.armor;
      if (h.heal) applyHeal(state, v, p, h.heal, false, rng);
      if (h.cdCut) v.cooldowns = v.cooldowns.map((cd) => Math.max(0, cd - h.cdCut!));
    }
  }

  // 5. Tick existing timed buffs/debuffs before new applications
  for (const s of [p.statuses, v.statuses]) {
    if (s.smallShieldTurns > 0) s.smallShieldTurns -= 1;
    if (s.thornsTurns > 0) s.thornsTurns -= 1;
    if (s.reviveTurns > 0) s.reviveTurns -= 1;
    if (s.damageCapTurns > 0) s.damageCapTurns -= 1;
    if (s.dodgeTurns > 0) s.dodgeTurns -= 1;
    if (s.reduceTurns > 0) s.reduceTurns -= 1;
    if (s.weakenTurns > 0) s.weakenTurns -= 1;
    if (s.vulnTurns > 0) s.vulnTurns -= 1;
    if (s.silenceTurns > 0) s.silenceTurns -= 1;
    if (s.lockedStyleTurns > 0) {
      s.lockedStyleTurns -= 1;
      if (s.lockedStyleTurns === 0) s.lockedStyle = null;
    }
    s.onlyStyleNext = null;
    s.revealNext = false;
    s.empowers = s.empowers.filter((e) => --e.turns >= 0);
  }

  const pBlocked = pSpec.countered || pSpec.reflectedByMirror;
  const vBlocked = vSpec.countered || vSpec.reflectedByMirror;

  // Apply priority protections before hits resolve
  if (!pBlocked && pSpec.card?.ability?.priority) applyProtections(p, pSpec.card.ability);
  if (!vBlocked && vSpec.card?.ability?.priority) applyProtections(v, vSpec.card.ability);

  const resolveSide = (
    actor: CombatantState,
    foe: CombatantState,
    spec: CardPlaySpec,
    foeSpec: CardPlaySpec,
    won: boolean,
    blocked: boolean,
  ): void => {
    if (!blocked && spec.card) {
      executeCardEffect(state, actor, foe, spec, foeSpec, won, rng, { protectionsApplied: Boolean(spec.card.ability?.priority) });
      if (foeSpec.reflectedByMirror && foeSpec.card) {
        pushLog(state, `${actor.name} reflected ${foeSpec.card.name} back!`);
        executeCardEffect(state, actor, foe, foeSpec, spec, won, rng, { damageOnly: true });
      }
    } else if (!spec.reflectedByMirror && spec.card?.ability?.counterDmg) {
      applyIncomingDamage(state, foe, actor, spec.card.ability.counterDmg, spec.style, true, rng);
      pushLog(state, `${actor.name}'s ${spec.card.name} was countered, still dealt ${spec.card.ability.counterDmg}!`);
    } else if (!spec.reflectedByMirror && spec.card) {
      pushLog(state, `${actor.name}'s ${spec.card.name} was countered!`);
    }
  };

  resolveSide(p, v, pSpec, vSpec, pWon, pBlocked);
  resolveSide(v, p, vSpec, pSpec, vWon, vBlocked);

  const pName = pSpec.card?.name ?? 'Pass';
  const vName = vSpec.card?.name ?? 'Pass';
  state.latestAction = `Turn ${state.turn}: Hero [${pName}] vs ${v.name} [${vName}]`;
  state.lastTurn = {
    turn: state.turn,
    heroSlot: pSpec.card ? pSpec.slotIndex : -1,
    heroCard: pSpec.card?.name ?? null,
    heroElement: pSpec.projElement,
    villainCard: vSpec.card?.name ?? null,
    villainElement: vSpec.projElement,
    villainName: v.name,
    heroLost: Math.max(0, heroHpBefore - p.hp),
    villainLost: Math.max(0, villainHpBefore - v.hp),
  };

  if (pSpec.reflectedByMirror !== vSpec.reflectedByMirror) {
    state.callout = 'REFLECTED!';
    state.calloutColor = '#69db7c';
    sfx.playCombo();
  } else if (vSpec.countered && !pSpec.countered) {
    state.callout = 'COUNTERED!';
    state.calloutColor = '#69db7c';
    sfx.playCombo();
  } else if (pSpec.countered && !vSpec.countered) {
    state.callout = 'OUTMATCHED!';
    state.calloutColor = '#ffa8a8';
    state.shakeTimer = 0.25;
    sfx.playBackfire();
  } else {
    state.callout = 'CLASH!';
    state.calloutColor = '#ffd43b';
    sfx.playHit(false);
  }
  state.calloutTimer = 0.9;

  for (let i = 0; i < 5; i++) {
    if (p.cooldowns[i] > 0) p.cooldowns[i] -= 1;
    if (v.cooldowns[i] > 0) v.cooldowns[i] -= 1;
  }
  if (pSpec.slotIndex >= 0 && pSpec.card) {
    p.cooldowns[pSpec.slotIndex] = pSpec.card.cooldown;
    p.lastCardId = pSpec.card.id;
  }
  if (vSpec.slotIndex >= 0 && vSpec.card) {
    v.cooldowns[vSpec.slotIndex] = vSpec.card.cooldown;
    v.lastCardId = vSpec.card.id;
  }

  state.turn += 1;
  state.villainPendingSlot = pickVillainSlot(v, p, rng, state.villainTier, state.heroElementHistory);

  finalizeBattleIfEnded(state, progress, rng);
  return state.phase;
}

function endSummary(
  state: BattleState,
  outcome: BattleResultSummary['outcome'],
  extra: Partial<BattleResultSummary> = {},
): BattleResultSummary {
  return {
    outcome,
    villainId: state.villainId,
    villainName: state.villainName,
    villainTier: state.villainTier,
    turns: state.turn - 1,
    xpGained: 0,
    gemsGained: 0,
    drops: [],
    newAchievements: [],
    ...extra,
  };
}

export function fleeBattle(state: BattleState): void {
  if (state.phase !== 'fighting') return;
  state.phase = 'fled';
  state.summary = endSummary(state, 'fled');
}

function finalizeBattleIfEnded(state: BattleState, progress: PlayerProgress, rng: SeededRNG): void {
  if (state.villain.hp <= 0) {
    state.phase = 'victory';
    sfx.playVictory();
    state.summary = grantVictoryRewards(state, progress, rng);
  } else if (state.player.hp <= 0) {
    state.phase = 'defeat';
    sfx.playBackfire();
    state.summary = endSummary(state, 'defeat');
  }
}

export function grantVictoryRewards(state: BattleState, progress: PlayerProgress, rng: SeededRNG): BattleResultSummary {
  const template = getVillainById(state.villainId);
  let xpBonusPct = 0;
  let gemBonusPct = 0;
  if (state.player) {
    for (const h of passivesOf(state.player, 'rewards')) {
      xpBonusPct += h.xpPct ?? 0;
      gemBonusPct += h.gemPct ?? 0;
    }
  }

  const baseXp = template.xpReward + (progress.equippedMask ? 200 : 0);
  const baseGems = Math.round(rng.pick([100, 200, 500]) * gemMultiplier(template.tier)) + (progress.equippedBurger ? 100 : 0);
  const xpGained = Math.round(baseXp * (1 + xpBonusPct / 100));
  const gemsGained = Math.round(baseGems * (1 + gemBonusPct / 100));

  progress.xp += xpGained;
  progress.gems += gemsGained;
  progress.wins += 1;
  if (!progress.defeatedVillains.includes(template.id)) progress.defeatedVillains.push(template.id);

  const drops: string[] = [];
  if (rng.next() < 0.35) {
    progress.henchmen += 1;
    drops.push('Henchman (+1)');
  }
  if (template.rareDropCardId && unlockCard(progress, template.rareDropCardId)) {
    drops.push(`Rare Card: ${getCardById(template.rareDropCardId).name}`);
  } else {
    const rollChance = template.tier === 'SUPERVILLAIN' || template.tier === 'EVENT' ? 0.65 : 0.35;
    if (rng.next() < rollChance) {
    const pool = (template.tier === 'SUPERVILLAIN' || template.tier === 'EVENT')
      ? CARD_CATALOG.filter((c) => (c.rarity === 'rare' || c.rarity === 'cosmic') && !progress.unlockedCards.includes(c.id))
      : CARD_CATALOG.filter((c) => c.rarity === 'rare' && !progress.unlockedCards.includes(c.id));
      if (pool.length > 0) {
        const picked = rng.pick(pool);
        unlockCard(progress, picked.id);
        drops.push(`${picked.rarity === 'cosmic' ? 'Cosmic' : 'Rare'} Card: ${picked.name}`);
      }
    }
  }

  const newAchievements: string[] = [];
  const unlockAch = (id: string) => {
    if (progress.achievements.includes(id)) return;
    progress.achievements.push(id);
    const found = ACHIEVEMENTS.find((a) => a.id === id);
    if (found) newAchievements.push(found.name);
  };

  unlockAch('crime_fighter');
  if (progress.wins >= 100) unlockAch('savior_of_the_city');
  if (progress.defeatedVillains.includes('almighty_seth') && progress.defeatedVillains.includes('devil_ham')) {
    unlockAch('hacked_the_server');
  }
  const bossAchs: Record<string, string> = {
    paddy_omalice: 'got_lucky_charms',
    bunny_barko: 'a_dead_rabbit',
    el_peligro: 'campeon',
    pine_fresh: 'fresh_air',
  };
  if (bossAchs[template.id]) unlockAch(bossAchs[template.id]);

  const rareCount = progress.unlockedCards.filter((id) => getCardById(id).rarity === 'rare').length;
  const cosmicCount = progress.unlockedCards.filter((id) => getCardById(id).rarity === 'cosmic').length;
  if (progress.unlockedCards.length >= 25) unlockAch('card_collector_25');
  if (rareCount >= 10) unlockAch('rare_hunter_10');
  if (cosmicCount >= 10) unlockAch('cosmic_voyager_10');

  return endSummary(state, 'victory', { xpGained, gemsGained, drops, newAchievements });
}

export function stepBattleAnimations(state: BattleState, dt: number): void {
  state.calloutTimer = Math.max(0, state.calloutTimer - dt);
  state.shakeTimer = Math.max(0, state.shakeTimer - dt);
  state.playerFlashTimer = Math.max(0, state.playerFlashTimer - dt);
  state.villainFlashTimer = Math.max(0, state.villainFlashTimer - dt);

  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    state.projectiles[i].progress += dt * 3.8;
    if (state.projectiles[i].progress >= 1) state.projectiles.splice(i, 1);
  }
  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.y += ft.vy * dt;
    ft.alpha -= dt * 1.1;
    if (ft.alpha <= 0) state.floatingTexts.splice(i, 1);
  }
}

export function describeStatuses(s: CombatantStatuses): string[] {
  const tags: string[] = [];
  if (s.armor > 0) tags.push(`Armor ${s.armor}`);
  if (s.barrier) tags.push('Barrier');
  if (s.smallShieldTurns > 0) tags.push(`Light Shield (${s.smallShieldTurns})`);
  if (s.thornsTurns > 0) tags.push(`Thorns ${s.thornsDmg} (${s.thornsTurns})`);
  if (s.reviveTurns > 0) tags.push(`Revive (${s.reviveTurns})`);
  if (s.damageCapTurns > 0) tags.push(`Cap ${s.damageCapVal} (${s.damageCapTurns})`);
  if (s.dodgeTurns > 0) tags.push(`Dodge ${Math.round(s.dodgeChance * 100)}% (${s.dodgeTurns})`);
  if (s.reduceTurns > 0) tags.push(`Reduce -${s.reduceVal} (${s.reduceTurns})`);
  if (s.regenTurns > 0) tags.push(`Regen +${s.regenAmt} (${s.regenTurns})`);
  if (s.revealNext) tags.push('Radar');
  if (s.nextHitBonus > 0) tags.push(`Boost +${s.nextHitBonus}`);
  if (s.empowers.length > 0) tags.push(`Empower x${s.empowers.length}`);
  if (s.drones > 0) tags.push(`Drones x${s.drones}`);
  if (s.dots.length > 0) tags.push(`DoT x${s.dots.length}`);
  if (s.bombs.length > 0) tags.push(`Bomb (${s.bombs[0].turns})`);
  if (s.lockedStyleTurns > 0 && s.lockedStyle) tags.push(`No ${ELEMENTS[s.lockedStyle].label} (${s.lockedStyleTurns})`);
  if (s.onlyStyleNext) tags.push(`${ELEMENTS[s.onlyStyleNext].label} Only`);
  if (s.weakenTurns > 0) tags.push(`Weak -${s.weakenAmt} (${s.weakenTurns})`);
  if (s.vulnTurns > 0) tags.push(`Fragile +${s.vulnAmt} (${s.vulnTurns})`);
  if (s.silenceTurns > 0) tags.push(`Silenced (${s.silenceTurns})`);
  if (s.exhaustedTurns > 0) tags.push('Exhausted');
  if (s.doomMarks > 0) tags.push(`Marks ${s.doomMarks}/${s.doomLimit}`);
  return tags;
}

export function getPlayerXpRank(xp: number): string {
  if (xp >= 10000) return 'Crimefighting Legend';
  if (xp >= 5000) return 'Super-Hero';
  if (xp >= 2000) return 'City Guardian';
  if (xp >= 700) return 'Vigilante';
  return 'Rookie Hero';
}
