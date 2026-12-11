import { sfx } from '../engine/audio';
import { SeededRNG } from '../engine/rng';
import { addRareCopy, consumeRareCards } from './cardStock';
import { getCardById } from './cards';
import { compareElements, ELEMENT_LIST, ELEMENTS, type ElementType } from './elements';
import { addItem, unlockCollectionAchievements } from './collection';
import { rollVictoryItems } from './drops';
import { ACHIEVEMENTS } from './gear';
import type {
  BattleResultSummary,
  BattleState,
  CardDef,
  CombatantState,
  CombatantStatuses,
  PlayerProgress,
} from './types';
import { getVillainById, resolveVillainHand, type VillainTier } from './villains';
import { chooseVillainSlot, gemMultiplier, predictHeroElement } from './villainAI';

function createEmptyStatuses(): CombatantStatuses {
  return {
    flameOnTurns: 0,
    overheatNext: false,
    liquifiedCardIndex: null,
    frostBreathNext: false,
    iceBarrier: false,
    puddleTurns: 0,
    superSpeedRevealNext: false,
    enrageBonusNext: 0,
    regenNextTurn: 0,
    thunderstormTurns: 0,
    overchargeActive: false,
    resuscitateTurns: 0,
    banWarnings: 0,
    zombies: 0,
    ductTapeElement: null,
    ductTapeTurns: 0,
    exhaustedTurns: 0,
    alienEggTurns: 0,
    alienEggLastElement: null,
    eggShieldTurns: 0,
  };
}

function hasPassive(combatant: CombatantState, cardId: string): boolean {
  return combatant.hand.includes(cardId);
}

export function isSlotPlayable(
  combatant: CombatantState,
  opponent: CombatantState,
  slotIndex: number,
): { playable: boolean; reason?: string } {
  const card = getCardById(combatant.hand[slotIndex]);
  if (card.isPassive) return { playable: false, reason: 'Passive' };
  if (combatant.cooldowns[slotIndex] > 0) {
    return { playable: false, reason: `CD ${combatant.cooldowns[slotIndex]}` };
  }
  if (opponent.statuses.liquifiedCardIndex === slotIndex) {
    return { playable: false, reason: 'Liquified' };
  }
  if (combatant.statuses.frostBreathNext && card.element !== 'fire') {
    return { playable: false, reason: 'Fire Only' };
  }
  if (
    combatant.statuses.ductTapeTurns > 0 &&
    combatant.statuses.ductTapeElement === card.element
  ) {
    return { playable: false, reason: 'Taped' };
  }
  if (combatant.statuses.exhaustedTurns > 0 && card.element !== 'lightning') {
    return { playable: false, reason: 'Exhausted' };
  }
  return { playable: true };
}

export function getPlayableSlots(combatant: CombatantState, opponent: CombatantState): number[] {
  const slots: number[] = [];
  for (let i = 0; i < combatant.hand.length; i++) {
    if (isSlotPlayable(combatant, opponent, i).playable) {
      slots.push(i);
    }
  }
  return slots;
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
    statuses: createEmptyStatuses(),
  };

  const villain: CombatantState = {
    name: template.name,
    hp: villainMaxHp,
    maxHp: villainMaxHp,
    hand: resolveVillainHand(template, rng),
    cooldowns: [0, 0, 0, 0, 0],
    statuses: createEmptyStatuses(),
  };

  const firstPending = pickVillainSlot(villain, player, rng, template.tier, []);

  return {
    crimeUid,
    villainId: template.id,
    villainName: template.name,
    villainTier: template.tier,
    villainAccent: template.accentColor,
    turn: 1,
    phase: 'fighting',
    player,
    villain,
    villainPendingSlot: firstPending,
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
  };
}

function pushLog(state: BattleState, msg: string): void {
  state.log.unshift(msg);
  if (state.log.length > 40) state.log.length = 40;
}

function addFloat(state: BattleState, x: number, y: number, text: string, color: string): void {
  state.floatingTexts.push({ x, y, text, color, alpha: 1, vy: -32 });
}

interface CardPlaySpec {
  card: CardDef | null;
  slotIndex: number;
  element: ElementType | null;
  luckyDmg: number;
  countered: boolean;
  reflectedByMirror: boolean;
}

function buildPlaySpec(
  combatant: CombatantState,
  slotIndex: number,
  rng: SeededRNG,
): CardPlaySpec {
  if (slotIndex < 0 || slotIndex >= combatant.hand.length) {
    return {
      card: null,
      slotIndex: -1,
      element: null,
      luckyDmg: 0,
      countered: false,
      reflectedByMirror: false,
    };
  }
  const card = getCardById(combatant.hand[slotIndex]);
  let element: ElementType = card.element === 'cosmic' ? 'muscle' : card.element;
  let luckyDmg = 0;

  if (card.id === 'lucky_shot') {
    element = rng.pick(ELEMENT_LIST);
    luckyDmg = rng.int(0, 4);
  }

  return {
    card,
    slotIndex,
    element,
    luckyDmg,
    countered: false,
    reflectedByMirror: false,
  };
}

function applyIncomingDamage(
  state: BattleState,
  target: CombatantState,
  attacker: CombatantState,
  rawDmg: number,
  attackElement: ElementType | null,
  isDirectAttack: boolean,
  rng: SeededRNG,
): number {
  if (rawDmg <= 0) return 0;

  // Lunar Barrier (Cosmic): <= 25% HP, 25% chance to deflect
  if (
    hasPassive(target, 'lunar_barrier') &&
    target.hp <= target.maxHp * 0.25 &&
    rng.next() < 0.25
  ) {
    pushLog(state, `${target.name}'s Lunar Barrier deflected the hit!`);
    return 0;
  }

  // Ice Barrier: blocks next hit unless Lightning pierces it
  if (target.statuses.iceBarrier) {
    if (attackElement === 'lightning') {
      target.statuses.iceBarrier = false;
      pushLog(state, `Lightning pierced ${target.name}'s Ice Barrier!`);
    } else {
      target.statuses.iceBarrier = false;
      pushLog(state, `${target.name}'s Ice Barrier blocked ${rawDmg} damage!`);
      return 0;
    }
  }

  // Egg Shield: blocks 1 dmg attacks; >1 shatters it
  if (target.statuses.eggShieldTurns > 0) {
    if (rawDmg === 1) {
      pushLog(state, `${target.name}'s Egg Shield blocked 1 damage!`);
      return 0;
    } else {
      target.statuses.eggShieldTurns = 0;
      pushLog(state, `${target.name}'s Egg Shield shattered!`);
    }
  }

  // g-Virus zombies absorb damage point by point; the rest hurts
  let dmg = rawDmg;
  if (target.statuses.zombies > 0) {
    const absorbed = Math.min(target.statuses.zombies, dmg);
    target.statuses.zombies -= absorbed;
    dmg -= absorbed;
    pushLog(state, `g-Virus zombies absorbed ${absorbed} damage for ${target.name}!`);
    if (dmg <= 0) return 0;
  }

  // Enrage block (1 dmg) handled via turn temp block passed in or statuses?
  // Note: Enrage block 1 is applied at resolution before calling applyIncomingDamage.

  target.hp = Math.max(0, target.hp - dmg);

  // Resuscitate: if lethal during next 3 turns, recover with 1 Life
  if (target.hp === 0 && target.statuses.resuscitateTurns > 0) {
    target.hp = 1;
    target.statuses.resuscitateTurns = 0;
    pushLog(state, `${target.name}'s Resuscitate revived them with 1 Life!`);
  }

  // Visual feedback
  const isTargetVillain = target === state.villain;
  if (isTargetVillain) {
    state.villainFlashTimer = 0.25;
    addFloat(state, 825, 130, `-${dmg}`, '#ffa8a8');
  } else {
    state.playerFlashTimer = 0.25;
    addFloat(state, 275, 130, `-${dmg}`, '#ffa8a8');
  }

  // Reactive triggers when damaged
  if (isDirectAttack && dmg > 0) {
    // Muscle hit cancels Thunderstorm & Overcharge on target
    if (attackElement === 'muscle') {
      if (target.statuses.thunderstormTurns > 0) {
        target.statuses.thunderstormTurns = 0;
        pushLog(state, `Muscle hit ended ${target.name}'s Thunderstorm!`);
      }
      if (target.statuses.overchargeActive) {
        target.statuses.overchargeActive = false;
        pushLog(state, `Muscle hit ended ${target.name}'s Overcharge!`);
      }
    }

    // Flame On! thorns
    if (target.statuses.flameOnTurns > 0 && attacker.hp > 0) {
      attacker.hp = Math.max(0, attacker.hp - 1);
      pushLog(state, `${target.name}'s Flame On! burned ${attacker.name} for 1!`);
    }

    // Star Burst (Cosmic passive): >1 dmg at once -> attacker takes 1
    if (dmg > 1 && hasPassive(target, 'star_burst') && attacker.hp > 0) {
      attacker.hp = Math.max(0, attacker.hp - 1);
      pushLog(state, `${target.name}'s Star Burst retaliated for 1!`);
    }

    // Life Harvest (Cosmic passive): attacker heals 1 whenever dealing >1 dmg
    if (dmg > 1 && hasPassive(attacker, 'life_harvest') && attacker.hp > 0) {
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + 1);
      pushLog(state, `${attacker.name}'s Life Harvest healed 1 Life!`);
    }
  }

  return dmg;
}

/**
 * Protective effects take hold before any damage this turn, for both sides, because
 * both players choose at the same time. (Ice Barrier even says it blocks a hit this turn.)
 */
function applyProtection(state: BattleState, caster: CombatantState, cardId: string): void {
  switch (cardId) {
    case 'flame_on':
      caster.hp = Math.min(caster.maxHp, caster.hp + 1);
      caster.statuses.flameOnTurns = 3;
      pushLog(state, `${caster.name} healed 1 Life (Flame On!).`);
      break;
    case 'ice_barrier':
      caster.statuses.iceBarrier = true;
      pushLog(state, `${caster.name} raised Ice Barrier!`);
      break;
    case 'egg_shield':
      caster.statuses.eggShieldTurns = 4;
      pushLog(state, `${caster.name} raised Egg Shield for 4 turns!`);
      break;
    case 'resuscitate':
      caster.statuses.resuscitateTurns = 3;
      pushLog(state, `${caster.name} prepared Resuscitate for 3 turns.`);
      break;
    case 'g_virus':
      caster.statuses.zombies += 1;
      pushLog(state, `${caster.name} summoned a g-Virus zombie!`);
      break;
  }
}

interface ExecOptions {
  /** Protections were already applied for this turn. */
  protectionsApplied?: boolean;
  /** Reflected cards only send their damage back; their other effects are dropped. */
  damageOnly?: boolean;
}

function executeCardEffect(
  state: BattleState,
  caster: CombatantState,
  opponent: CombatantState,
  spec: CardPlaySpec,
  opponentSpec: CardPlaySpec,
  opponentEnrageBlock: number,
  rng: SeededRNG,
  opts: ExecOptions = {},
): number {
  const card = spec.card;
  if (!card || !spec.element) return 0;
  const quiet = opts.damageOnly === true;
  if (!opts.protectionsApplied && !quiet) applyProtection(state, caster, card.id);

  let baseDamage = 0;
  let enrageApplies = true;

  switch (card.id) {
    case 'heat_vision':
    case 'ice_shards':
    case 'super_strength':
    case 'shocking_fist':
      baseDamage = 1;
      break;
    case 'incinerate':
      baseDamage = opponentSpec.element === 'muscle' ? 2 : 1;
      break;
    case 'flame_on':
      enrageApplies = false;
      break;
    case 'liquify':
      baseDamage = 1;
      if (!quiet && opponentSpec.slotIndex >= 0) {
        caster.statuses.liquifiedCardIndex = opponentSpec.slotIndex;
        pushLog(
          state,
          `${caster.name}'s Liquify removed ${opponent.name}'s ${opponentSpec.card?.name}!`,
        );
      }
      break;
    case 'overheat':
      if (!quiet) {
        caster.statuses.overheatNext = true;
        pushLog(state, `${caster.name} primed Overheat for next turn!`);
      }
      enrageApplies = false;
      break;
    case 'frost_breath':
      if (!quiet) {
        opponent.statuses.frostBreathNext = true;
        pushLog(state, `${caster.name}'s Frost Breath locked ${opponent.name} to Fire next turn!`);
      }
      enrageApplies = false;
      break;
    case 'ice_barrier':
      enrageApplies = false;
      break;
    case 'puddle':
      if (!quiet) {
        caster.statuses.puddleTurns = 3;
        pushLog(state, `${caster.name} created a Puddle for 3 turns.`);
      }
      enrageApplies = false;
      break;
    case 'frozen_mirror':
      baseDamage = 1;
      break;
    case 'super_speed':
      baseDamage = 1;
      if (!quiet) {
        caster.statuses.superSpeedRevealNext = true;
        pushLog(state, `${caster.name} activated Super Speed!`);
      }
      break;
    case 'enrage':
      if (!quiet) {
        caster.statuses.enrageBonusNext += 1;
        pushLog(state, `${caster.name} Enraged (+1 next attack, -1 dmg taken).`);
      }
      enrageApplies = false;
      break;
    case 'crush':
      baseDamage = opponentSpec.element === 'lightning' ? 3 : 0;
      if (baseDamage === 0) {
        pushLog(state, `${caster.name}'s Crush missed (not Lightning).`);
      }
      enrageApplies = baseDamage > 0;
      break;
    case 'regeneration':
      if (!quiet) {
        caster.hp = Math.min(caster.maxHp, caster.hp + 1);
        caster.statuses.regenNextTurn += 1;
        pushLog(state, `${caster.name} healed 1 Life (Regeneration).`);
      }
      enrageApplies = false;
      break;
    case 'thunderstorm':
      if (!quiet) {
        caster.statuses.thunderstormTurns = 2;
        pushLog(state, `${caster.name} summoned Thunderstorm for 2 turns!`);
      }
      enrageApplies = false;
      break;
    case 'overcharge':
      if (!quiet) {
        caster.statuses.overchargeActive = true;
        pushLog(state, `${caster.name} activated Overcharge (+1 Lightning dmg)!`);
      }
      enrageApplies = false;
      break;
    case 'megawatt_pulse':
      baseDamage = 2;
      break;
    case 'resuscitate':
      enrageApplies = false;
      break;
    case 'death_ray':
      baseDamage = 3;
      break;
    case 'ban_hammer':
      if (!quiet) {
        opponent.statuses.banWarnings += 1;
        pushLog(
          state,
          `${caster.name}'s Ban Hammer gave ${opponent.name} Warning ${opponent.statuses.banWarnings}/3!`,
        );
        if (opponent.statuses.banWarnings >= 3) {
          opponent.hp = 0;
          pushLog(state, `BAN HAMMER! ${opponent.name} was banned from the battle!`);
        }
      }
      enrageApplies = false;
      break;
    case 'g_virus':
      enrageApplies = false;
      break;
    case 'duct_tape':
      if (!quiet && opponentSpec.element) {
        opponent.statuses.ductTapeElement = opponentSpec.element;
        opponent.statuses.ductTapeTurns = 3;
        pushLog(
          state,
          `${caster.name}'s Duct Tape blocked ${opponent.name}'s ${ELEMENTS[opponentSpec.element].label} for 3 turns!`,
        );
      }
      enrageApplies = false;
      break;
    case 'atomic_backbreaker':
      baseDamage = 1;
      break;
    case 'pineapple_spear':
      baseDamage = 3;
      if (!quiet) {
        caster.statuses.exhaustedTurns = 1;
        pushLog(state, `${caster.name} threw Pineapple Spear and is exhausted next turn!`);
      }
      break;
    case 'alien_egg':
      if (!quiet) {
        caster.statuses.alienEggTurns = 4;
        caster.statuses.alienEggLastElement = opponentSpec.element;
        pushLog(state, `${caster.name} planted an Alien Egg for 4 turns!`);
      }
      enrageApplies = false;
      break;
    case 'egg_shield':
      enrageApplies = false;
      break;
    case 'lucky_shot':
      baseDamage = spec.luckyDmg;
      if (baseDamage === 0) {
        pushLog(state, `${caster.name}'s Lucky Shot rolled 0 damage!`);
      }
      enrageApplies = baseDamage > 0;
      break;
  }

  // Element & buff damage bonuses
  if (baseDamage > 0) {
    if (spec.element === 'fire' && caster.statuses.overheatNext) {
      baseDamage += 1;
    }
    if (spec.element === 'lightning' && caster.statuses.overchargeActive) {
      baseDamage += 1;
    }
    if (enrageApplies && caster.statuses.enrageBonusNext > 0) {
      baseDamage += caster.statuses.enrageBonusNext;
      caster.statuses.enrageBonusNext = 0;
    }
    baseDamage = Math.max(0, baseDamage - opponentEnrageBlock);
  }

  const dealt = applyIncomingDamage(
    state,
    opponent,
    caster,
    baseDamage,
    spec.element,
    true,
    rng,
  );

  // Atomic Backbreaker follow-up with random non-passive card from hand
  if (card.id === 'atomic_backbreaker' && !quiet && opponent.hp > 0) {
    const others = caster.hand
      .map((id, idx) => ({ id, idx }))
      .filter((x) => x.idx !== spec.slotIndex && !getCardById(x.id).isPassive);
    if (others.length > 0) {
      const follow = rng.pick(others);
      const followSpec = buildPlaySpec(caster, follow.idx, rng);
      pushLog(state, `Atomic Backbreaker followed up with ${followSpec.card?.name}!`);
      executeCardEffect(state, caster, opponent, followSpec, opponentSpec, 0, rng);
    }
  }

  return dealt;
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

  // 1. Start-of-turn upkeep (Regeneration, Zombies, Thunderstorm)
  if (p.statuses.regenNextTurn > 0) {
    p.hp = Math.min(p.maxHp, p.hp + p.statuses.regenNextTurn);
    pushLog(state, `Hero healed ${p.statuses.regenNextTurn} from Regeneration.`);
    p.statuses.regenNextTurn = 0;
  }
  if (v.statuses.regenNextTurn > 0) {
    v.hp = Math.min(v.maxHp, v.hp + v.statuses.regenNextTurn);
    pushLog(state, `${v.name} healed ${v.statuses.regenNextTurn} from Regeneration.`);
    v.statuses.regenNextTurn = 0;
  }
  if (p.statuses.zombies > 0) {
    applyIncomingDamage(state, v, p, p.statuses.zombies, 'muscle', false, rng);
    pushLog(state, `Hero's zombies dealt ${p.statuses.zombies} damage!`);
  }
  if (v.statuses.zombies > 0) {
    applyIncomingDamage(state, p, v, v.statuses.zombies, 'muscle', false, rng);
    pushLog(state, `${v.name}'s zombies dealt ${v.statuses.zombies} damage!`);
  }
  if (p.statuses.thunderstormTurns > 0) {
    applyIncomingDamage(state, v, p, 1, 'lightning', false, rng);
    pushLog(state, `Hero's Thunderstorm zapped ${v.name} for 1!`);
  }
  if (v.statuses.thunderstormTurns > 0) {
    applyIncomingDamage(state, p, v, 1, 'lightning', false, rng);
    pushLog(state, `${v.name}'s Thunderstorm zapped Hero for 1!`);
  }

  if (p.hp <= 0 || v.hp <= 0) {
    finalizeBattleIfEnded(state, progress, rng);
    return state.phase;
  }

  // 2. Build card specs
  const pSpec = buildPlaySpec(p, playerSlotIndex, rng);
  const vSpec = buildPlaySpec(v, state.villainPendingSlot, rng);

  // Pineapple Spear second wind check
  if (p.statuses.exhaustedTurns > 0 && pSpec.element === 'lightning') {
    pushLog(state, `Hero caught a Second Wind with Lightning!`);
  }
  p.statuses.exhaustedTurns = 0;
  if (v.statuses.exhaustedTurns > 0 && vSpec.element === 'lightning') {
    pushLog(state, `${v.name} caught a Second Wind with Lightning!`);
  }
  v.statuses.exhaustedTurns = 0;

  if (pSpec.element) {
    state.heroElementHistory.push(pSpec.element);
    if (state.heroElementHistory.length > 6) state.heroElementHistory.shift();
  }

  if (vSpec.card && vSpec.element) {
    state.villainSeenHistory.push(`${vSpec.card.name} (${ELEMENTS[vSpec.element].label})`);
    if (state.villainSeenHistory.length > 6) state.villainSeenHistory.shift();
  }

  // Projectiles for visual polish
  if (pSpec.element && pSpec.card) {
    state.projectiles.push({
      from: 'player',
      element: pSpec.element,
      label: pSpec.card.name,
      progress: 0,
    });
  }
  if (vSpec.element && vSpec.card) {
    state.projectiles.push({
      from: 'villain',
      element: vSpec.element,
      label: vSpec.card.name,
      progress: 0,
    });
  }

  // 3. Puddle & Alien Egg triggers on played element
  if (vSpec.element === 'lightning' && p.statuses.puddleTurns > 0) {
    applyIncomingDamage(state, v, p, 1, 'ice', false, rng);
    pushLog(state, `Puddle shocked ${v.name} for 1!`);
  }
  if (pSpec.element === 'lightning' && v.statuses.puddleTurns > 0) {
    applyIncomingDamage(state, p, v, 1, 'ice', false, rng);
    pushLog(state, `${v.name}'s Puddle shocked Hero for 1!`);
  }

  if (p.statuses.alienEggTurns > 0 && vSpec.element) {
    if (p.statuses.alienEggLastElement === vSpec.element) {
      p.statuses.alienEggTurns = 0;
      applyIncomingDamage(state, v, p, 5, 'ice', false, rng);
      pushLog(state, `ALIEN EGG BURST! ${v.name} took 5 damage!`);
    } else {
      p.statuses.alienEggLastElement = vSpec.element;
    }
  }
  if (v.statuses.alienEggTurns > 0 && pSpec.element) {
    if (v.statuses.alienEggLastElement === pSpec.element) {
      v.statuses.alienEggTurns = 0;
      applyIncomingDamage(state, p, v, 5, 'ice', false, rng);
      pushLog(state, `${v.name}'s ALIEN EGG BURST! Hero took 5 damage!`);
    } else {
      v.statuses.alienEggLastElement = pSpec.element;
    }
  }

  // 4. Determine element countering & Frozen Mirror
  if (pSpec.element && vSpec.element) {
    const res = compareElements(pSpec.element, vSpec.element);
    // Frozen Mirror reflects a Fire card instead of countering it, so a reflection is
    // not a counter: Nebula Gas and Comet Strike do not react to it.
    if (res === 'advantage') {
      if (pSpec.card?.id === 'frozen_mirror' && vSpec.element === 'fire') {
        vSpec.reflectedByMirror = true;
      } else if (!(vSpec.element === 'fire' && v.statuses.overheatNext && pSpec.element === 'ice')) {
        vSpec.countered = true;
      } else {
        pushLog(state, `${v.name}'s Overheat prevented Ice counter!`);
      }
    } else if (res === 'disadvantage') {
      if (vSpec.card?.id === 'frozen_mirror' && pSpec.element === 'fire') {
        pSpec.reflectedByMirror = true;
      } else if (!(pSpec.element === 'fire' && p.statuses.overheatNext && vSpec.element === 'ice')) {
        pSpec.countered = true;
      } else {
        pushLog(state, `Hero's Overheat prevented Ice counter!`);
      }
    }
  }

  // Nebula Gas (Cosmic passive): 25% chance countered card still works
  if (pSpec.countered && hasPassive(p, 'nebula_gas') && rng.next() < 0.25) {
    pSpec.countered = false;
    pushLog(state, `Hero's Nebula Gas bypassed the counter!`);
  }
  if (vSpec.countered && hasPassive(v, 'nebula_gas') && rng.next() < 0.25) {
    vSpec.countered = false;
    pushLog(state, `${v.name}'s Nebula Gas bypassed the counter!`);
  }

  // Comet Strike (Cosmic passive): 25% chance for +1 extra dmg when countering
  if (vSpec.countered && hasPassive(p, 'comet_strike') && rng.next() < 0.25) {
    applyIncomingDamage(state, v, p, 1, pSpec.element, false, rng);
    pushLog(state, `Hero's Comet Strike dealt +1 bonus damage!`);
  }
  if (pSpec.countered && hasPassive(v, 'comet_strike') && rng.next() < 0.25) {
    applyIncomingDamage(state, p, v, 1, vSpec.element, false, rng);
    pushLog(state, `${v.name}'s Comet Strike dealt +1 bonus damage!`);
  }

  // Pre-compute Enrage 1-dmg blocks for this turn
  const pEnrageBlock = !pSpec.countered && !pSpec.reflectedByMirror && pSpec.card?.id === 'enrage' ? 1 : 0;
  const vEnrageBlock = !vSpec.countered && !vSpec.reflectedByMirror && vSpec.card?.id === 'enrage' ? 1 : 0;

  // Tick existing turn-based statuses BEFORE applying this turn's new card effects
  const tickTurns = (s: CombatantStatuses) => {
    if (s.flameOnTurns > 0) s.flameOnTurns -= 1;
    if (s.puddleTurns > 0) s.puddleTurns -= 1;
    if (s.thunderstormTurns > 0) s.thunderstormTurns -= 1;
    if (s.resuscitateTurns > 0) s.resuscitateTurns -= 1;
    if (s.ductTapeTurns > 0) {
      s.ductTapeTurns -= 1;
      if (s.ductTapeTurns === 0) s.ductTapeElement = null;
    }
    if (s.alienEggTurns > 0) s.alienEggTurns -= 1;
    if (s.eggShieldTurns > 0) s.eggShieldTurns -= 1;
  };
  tickTurns(p.statuses);
  tickTurns(v.statuses);

  // 5. Protections first (both sides), then every card's effect
  const pBlocked = pSpec.countered || pSpec.reflectedByMirror;
  const vBlocked = vSpec.countered || vSpec.reflectedByMirror;
  if (!pBlocked && pSpec.card) applyProtection(state, p, pSpec.card.id);
  if (!vBlocked && vSpec.card) applyProtection(state, v, vSpec.card.id);
  const done: ExecOptions = { protectionsApplied: true };

  if (!pBlocked) {
    executeCardEffect(state, p, v, pSpec, vSpec, vEnrageBlock, rng, done);
    if (vSpec.reflectedByMirror && vSpec.card) {
      pushLog(state, `Hero's Frozen Mirror reflected ${vSpec.card.name} back!`);
      executeCardEffect(state, p, v, vSpec, pSpec, 0, rng, { damageOnly: true });
    }
  } else if (pSpec.reflectedByMirror) {
    // reflected: handled by the opponent's Frozen Mirror below
  } else if (pSpec.card?.id === 'pineapple_spear') {
    applyIncomingDamage(state, v, p, 1, 'lightning', true, rng);
    pushLog(state, `Hero's Pineapple Spear was countered, still dealt 1 damage!`);
  } else if (pSpec.card) {
    pushLog(state, `Hero's ${pSpec.card.name} was countered!`);
  }

  if (!vBlocked) {
    executeCardEffect(state, v, p, vSpec, pSpec, pEnrageBlock, rng, done);
    if (pSpec.reflectedByMirror && pSpec.card) {
      pushLog(state, `${v.name}'s Frozen Mirror reflected ${pSpec.card.name} back!`);
      executeCardEffect(state, v, p, pSpec, vSpec, 0, rng, { damageOnly: true });
    }
  } else if (vSpec.reflectedByMirror) {
    // reflected: handled by the opponent's Frozen Mirror above
  } else if (vSpec.card?.id === 'pineapple_spear') {
    applyIncomingDamage(state, p, v, 1, 'lightning', true, rng);
    pushLog(state, `${v.name}'s Pineapple Spear was countered, still dealt 1 damage!`);
  } else if (vSpec.card) {
    pushLog(state, `${v.name}'s ${vSpec.card.name} was countered!`);
  }

  // Callout & Latest action summary
  const pName = pSpec.card?.name ?? 'Pass';
  const vName = vSpec.card?.name ?? 'Pass';
  state.latestAction = `Turn ${state.turn}: Hero [${pName}] vs ${v.name} [${vName}]`;
  state.lastTurn = {
    turn: state.turn,
    heroSlot: pSpec.card ? pSpec.slotIndex : -1,
    heroCard: pSpec.card?.name ?? null,
    heroElement: pSpec.card?.element ?? null,
    villainCard: vSpec.card?.name ?? null,
    villainElement: vSpec.card?.element ?? null,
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

  // 6. Tick cooldowns & end-of-turn status durations
  for (let i = 0; i < 5; i++) {
    if (p.cooldowns[i] > 0) p.cooldowns[i] -= 1;
    if (v.cooldowns[i] > 0) v.cooldowns[i] -= 1;
  }
  if (pSpec.slotIndex >= 0 && pSpec.card) {
    p.cooldowns[pSpec.slotIndex] = pSpec.card.cooldown;
  }
  if (vSpec.slotIndex >= 0 && vSpec.card) {
    v.cooldowns[vSpec.slotIndex] = vSpec.card.cooldown;
  }

  // Clear 1-turn flags (unless just applied this turn—handled cleanly by checking if they played Frost Breath/Overheat)
  if (vBlocked || vSpec.card?.id !== 'frost_breath') {
    p.statuses.frostBreathNext = false;
  }
  if (pBlocked || pSpec.card?.id !== 'frost_breath') {
    v.statuses.frostBreathNext = false;
  }
  if (pBlocked || pSpec.card?.id !== 'overheat') {
    p.statuses.overheatNext = false;
  }
  if (vBlocked || vSpec.card?.id !== 'overheat') {
    v.statuses.overheatNext = false;
  }
  if (pBlocked || pSpec.card?.id !== 'super_speed') {
    p.statuses.superSpeedRevealNext = false;
  }
  if (vBlocked || vSpec.card?.id !== 'super_speed') {
    v.statuses.superSpeedRevealNext = false;
  }
  // Two Super Speeds at once: both still hit, but both are equally fast, so neither can see ahead.
  if (!pBlocked && !vBlocked && pSpec.card?.id === 'super_speed' && vSpec.card?.id === 'super_speed') {
    p.statuses.superSpeedRevealNext = false;
    v.statuses.superSpeedRevealNext = false;
    pushLog(state, 'Both Super Speeds clashed: neither side can see the next move!');
  }

  state.turn += 1;
  state.villainPendingSlot = pickVillainSlot(v, p, rng, state.villainTier, state.heroElementHistory);

  finalizeBattleIfEnded(state, progress, rng);
  return state.phase;
}

export function fleeBattle(state: BattleState, progress?: PlayerProgress): void {
  if (state.phase !== 'fighting') return;
  state.phase = 'fled';
  const usedUpCards = progress ? consumeRareCards(progress, state.player.hand) : [];
  state.summary = {
    outcome: 'fled',
    villainId: state.villainId,
    villainName: state.villainName,
    villainTier: state.villainTier,
    turns: state.turn - 1,
    xpGained: 0,
    gemsGained: 0,
    drops: [],
    itemDrops: [],
    newAchievements: [],
    usedUpCards,
  };
}

function finalizeBattleIfEnded(
  state: BattleState,
  progress: PlayerProgress,
  rng: SeededRNG,
): void {
  if (state.villain.hp <= 0) {
    state.phase = 'victory';
    sfx.playVictory();
    // The cards in the hand are used up first, so a rare card dropped by this win is kept.
    const usedUpCards = consumeRareCards(progress, state.player.hand);
    state.summary = { ...grantVictoryRewards(state, progress, rng), usedUpCards };
  } else if (state.player.hp <= 0) {
    state.phase = 'defeat';
    sfx.playBackfire();
    const usedUpCards = consumeRareCards(progress, state.player.hand);
    state.summary = {
      outcome: 'defeat',
      villainId: state.villainId,
      villainName: state.villainName,
      villainTier: state.villainTier,
      turns: state.turn - 1,
      xpGained: 0,
      gemsGained: 0,
      drops: [],
      itemDrops: [],
      newAchievements: [],
      usedUpCards,
    };
  }
}

export function grantVictoryRewards(
  state: BattleState,
  progress: PlayerProgress,
  rng: SeededRNG,
): BattleResultSummary {
  const template = getVillainById(state.villainId);
  const xpGained = template.xpReward + (progress.equippedMask ? 200 : 0);
  const baseGems = Math.round(rng.pick([100, 200, 500]) * gemMultiplier(template.tier));
  const gemsGained = baseGems + (progress.equippedBurger ? 100 : 0);

  progress.xp += xpGained;
  progress.gems += gemsGained;
  progress.wins += 1;
  if (!progress.defeatedVillains.includes(template.id)) {
    progress.defeatedVillains.push(template.id);
  }

  const drops: string[] = [];

  // Chance for Henchman drop
  if (rng.next() < 0.35) {
    progress.henchmen += 1;
    drops.push('Henchman (+1)');
  }

  // Rare card drop
  // Rare cards are one-use, so the first win always drops a copy and later wins often do.
  if (template.rareDropCardId) {
    const first = !progress.unlockedCards.includes(template.rareDropCardId);
    if (first || rng.next() < 0.5) {
      addRareCopy(progress, template.rareDropCardId);
      drops.push(`Rare Card: ${getCardById(template.rareDropCardId).name}`);
    }
  }

  // Item drops go to the backpack
  const itemDrops = rollVictoryItems(rng, template.tier, template.exclusiveCosmetics).map((id) => addItem(progress, id));

  // Achievements check
  const newAchievements: string[] = [];
  const unlockAch = (id: string) => {
    if (!progress.achievements.includes(id)) {
      progress.achievements.push(id);
      const found = ACHIEVEMENTS.find((a) => a.id === id);
      if (found) newAchievements.push(found.name);
    }
  };

  for (const def of unlockCollectionAchievements(progress)) newAchievements.push(def.name);

  unlockAch('crime_fighter');
  if (progress.wins >= 100) unlockAch('savior_of_the_city');
  if (
    progress.defeatedVillains.includes('almighty_seth') &&
    progress.defeatedVillains.includes('devil_ham')
  ) {
    unlockAch('hacked_the_server');
  }
  if (template.id === 'paddy_omalice') unlockAch('got_lucky_charms');
  if (template.id === 'bunny_barko') unlockAch('a_dead_rabbit');
  if (template.id === 'el_peligro') unlockAch('campeon');
  if (template.id === 'pine_fresh') unlockAch('fresh_air');

  return {
    outcome: 'victory',
    villainId: template.id,
    villainName: template.name,
    villainTier: template.tier,
    turns: state.turn - 1,
    xpGained,
    gemsGained,
    drops,
    itemDrops,
    newAchievements,
    usedUpCards: [],
  };
}

export function stepBattleAnimations(state: BattleState, dt: number): void {
  if (state.calloutTimer > 0) state.calloutTimer = Math.max(0, state.calloutTimer - dt);
  if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
  if (state.playerFlashTimer > 0) state.playerFlashTimer = Math.max(0, state.playerFlashTimer - dt);
  if (state.villainFlashTimer > 0) state.villainFlashTimer = Math.max(0, state.villainFlashTimer - dt);

  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    state.projectiles[i].progress += dt * 3.8;
    if (state.projectiles[i].progress >= 1) {
      state.projectiles.splice(i, 1);
    }
  }

  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.y += ft.vy * dt;
    ft.alpha -= dt * 1.1;
    if (ft.alpha <= 0) {
      state.floatingTexts.splice(i, 1);
    }
  }
}

export function describeStatuses(s: CombatantStatuses): string[] {
  const tags: string[] = [];
  if (s.flameOnTurns > 0) tags.push(`Flame On (${s.flameOnTurns})`);
  if (s.overheatNext) tags.push('Overheat');
  if (s.iceBarrier) tags.push('Ice Barrier');
  if (s.puddleTurns > 0) tags.push(`Puddle (${s.puddleTurns})`);
  if (s.frostBreathNext) tags.push('Fire Only');
  if (s.superSpeedRevealNext) tags.push('Super Speed');
  if (s.enrageBonusNext > 0) tags.push(`Enrage +${s.enrageBonusNext}`);
  if (s.regenNextTurn > 0) tags.push(`Regen +${s.regenNextTurn}`);
  if (s.thunderstormTurns > 0) tags.push(`Storm (${s.thunderstormTurns})`);
  if (s.overchargeActive) tags.push('Overcharge');
  if (s.resuscitateTurns > 0) tags.push(`Resuscitate (${s.resuscitateTurns})`);
  if (s.banWarnings > 0) tags.push(`Warnings ${s.banWarnings}/3`);
  if (s.zombies > 0) tags.push(`Zombies x${s.zombies}`);
  if (s.ductTapeTurns > 0 && s.ductTapeElement) {
    tags.push(`No ${ELEMENTS[s.ductTapeElement].label} (${s.ductTapeTurns})`);
  }
  if (s.exhaustedTurns > 0) tags.push('Exhausted');
  if (s.alienEggTurns > 0) tags.push(`Alien Egg (${s.alienEggTurns})`);
  if (s.eggShieldTurns > 0) tags.push(`Egg Shield (${s.eggShieldTurns})`);
  return tags;
}

export function getPlayerXpRank(xp: number): string {
  if (xp >= 10000) return 'Crimefighting Legend';
  if (xp >= 5000) return 'Super-Hero';
  if (xp >= 2000) return 'City Guardian';
  if (xp >= 700) return 'Vigilante';
  return 'Rookie Hero';
}
