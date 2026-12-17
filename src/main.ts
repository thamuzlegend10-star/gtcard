import { equipItem, uniqueOwned, unequipItem, unlockCollectionAchievements, COLLECTION_ACHIEVEMENTS } from './game/collection';
import { ITEM_CATALOG, ITEM_KINDS, KIND_LABEL, RARITIES, RARITY_LABEL, getItemById, heroLookFromEquipped } from './game/items';
import type { ItemKind, Rarity } from './game/items';
import { escapeHtml } from './ui/html';
import { filterItems, renderItemCard, renderItemDropList } from './ui/itemViews';
import { formatCount } from './ui/format';
import { openSaveCode } from './ui/saveCode';
import { renderCycleWheel } from './ui/cycleWheel';
import { describeRecap } from './game/recap';
import { gemMultiplier, smartness } from './game/villainAI';
import { softHyphenate } from './ui/hyphenate';
import './style.css';
import { sfx } from './engine/audio';
import { SeededRNG } from './engine/rng';
import { addRareCopy, isCardAvailable, ownedCopies, sanitizeDeck } from './game/cardStock';
import { CARD_CATALOG, getCardById } from './game/cards';
import { ELEMENTS } from './game/elements';
import type { CardElement } from './game/elements';
import { ACHIEVEMENTS, BASE_ACHIEVEMENTS, EVENT_SUMMON_ITEMS, GEAR_CATALOG, type GearDef } from './game/gear';
import {
  createBattleState,
  fleeBattle,
  getPlayableSlots,
  getPlayerXpRank,
  isSlotPlayable,
  playTurn,
  stepBattleAnimations,
} from './game/state';
import {
  loadEquippedDeck,
  loadProgress,
  loadWorldCrimes,
  saveEquippedDeck,
  saveProgress,
  saveWorldCrimes,
} from './game/storage';
import type { BattleState, GameView, PlayerProgress, WorldCrime } from './game/types';
import {
  getVillainById,
  rollCrimeWaveVillains,
  rollHenchmanVillain,
  VILLAIN_CATALOG,
  type VillainTier,
  type VillainTemplate,
} from './game/villains';
import { renderBattleCanvas } from './render/canvasRenderer';
import { confettiDone, createConfetti, drawConfetti, stepConfetti, type Confetti } from './render/confetti';
import { elementGlyphSvg, tierCrestSvg } from './render/vectorEmblems';
import { attachPointerDrag } from './ui/dragDrop';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('Missing #app root element');

type DeckSubTab = 'fire' | 'ice' | 'muscle' | 'lightning' | 'rare' | 'cosmic' | 'gear';
type ShopSubTab = 'items' | 'gear';
type CodexSubTab = 'rules' | 'villains' | 'trophies';
type VillainFilter = 'ALL' | VillainTier;

const UI_KEY = 'gt_crimefighting_ui_v1';
const CYCLE_SEEN_KEY = 'gt_crimefighting_cycle_seen_v1';
const VIEW_ORDER: GameView[] = ['world', 'deck', 'shop', 'backpack', 'codex'];
const DECK_TABS: DeckSubTab[] = ['fire', 'ice', 'muscle', 'lightning', 'rare', 'cosmic', 'gear'];

let progress: PlayerProgress = loadProgress();
let equippedDeck: [string, string, string, string, string] = loadEquippedDeck();
let worldCrimes: WorldCrime[] = loadWorldCrimes();
let selectedDeckSlot = 0;
let currentView: GameView = 'world';
let deckSubTab: DeckSubTab = 'fire';
let shopSubTab: ShopSubTab = 'items';
let codexSubTab: CodexSubTab = 'rules';
let villainFilter: VillainFilter = 'ALL';
let battle: BattleState | null = null;
let battleDrawerOpen = false;
let shopNotice = '';
let bpKind: ItemKind | 'all' = 'all';
let bpRarity: Rarity | 'all' = 'all';
let bpNotice = '';
let currentFps = 60;
let suppressNextClick = false;
let showCycleIntro = false;

const rng = new SeededRNG(Date.now());
equippedDeck = sanitizeDeck(equippedDeck, progress);
if (worldCrimes.length === 0 && progress.crimeWaves > 0) spawnCrimeWave(false);

function pick<T extends string>(list: readonly T[], v: unknown, fallback: T): T {
  return typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : fallback;
}

function saveUiState(): void {
  try {
    sessionStorage.setItem(
      UI_KEY,
      JSON.stringify({ currentView, deckSubTab, shopSubTab, codexSubTab, villainFilter, bpKind, bpRarity, selectedDeckSlot }),
    );
  } catch { /* storage unavailable */ }
}

function restoreUiState(): void {
  try {
    const raw = sessionStorage.getItem(UI_KEY);
    if (!raw) return;
    const u = JSON.parse(raw) as Record<string, unknown>;
    currentView = pick(VIEW_ORDER, u.currentView, 'world');
    deckSubTab = pick(DECK_TABS, u.deckSubTab, 'fire');
    shopSubTab = pick(['items', 'gear'] as const, u.shopSubTab, 'items');
    codexSubTab = pick(['rules', 'villains', 'trophies'] as const, u.codexSubTab, 'rules');
    villainFilter = pick(['ALL', 'VILLAIN', 'MASTERMIND', 'SUPERVILLAIN', 'EVENT'] as const, u.villainFilter, 'ALL');
    bpKind = pick(['all', ...ITEM_KINDS] as const, u.bpKind, 'all');
    bpRarity = pick(['all', ...RARITIES] as const, u.bpRarity, 'all');
    const slot = Number(u.selectedDeckSlot);
    selectedDeckSlot = Number.isInteger(slot) && slot >= 0 && slot < 5 ? slot : 0;
  } catch { /* ignore corrupt value */ }
}

function cycleSeen(): boolean {
  try {
    return localStorage.getItem(CYCLE_SEEN_KEY) === '1';
  } catch {
    return true;
  }
}

function markCycleSeen(): void {
  try {
    localStorage.setItem(CYCLE_SEEN_KEY, '1');
  } catch { /* ok if not remembered */ }
}

function refreshDeck(): void {
  equippedDeck = sanitizeDeck(equippedDeck, progress);
  saveEquippedDeck(equippedDeck);
}

function addCrime(villainId: string, source: WorldCrime['source']): void {
  worldCrimes.push({
    uid: `crime_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    villainId,
    source,
    expiresAtLabel: '24h',
  });
}

function persistWorld(): void {
  saveProgress(progress);
  saveWorldCrimes(worldCrimes);
}

function spawnCrimeWave(consumeItem = true): void {
  if (consumeItem) {
    if (progress.crimeWaves <= 0) return;
    progress.crimeWaves -= 1;
  }
  for (const v of rollCrimeWaveVillains(rng)) addCrime(v.id, 'crime_wave');
  persistWorld();
}

function spawnHenchman(): void {
  if (progress.henchmen <= 0) return;
  progress.henchmen -= 1;
  addCrime(rollHenchmanVillain(rng).id, 'henchman');
  persistWorld();
}

function spawnEventVillain(itemId: string): void {
  const count = progress.eventSummons[itemId] ?? 0;
  const item = EVENT_SUMMON_ITEMS.find((i) => i.id === itemId);
  if (!item || count <= 0) return;
  progress.eventSummons[itemId] = count - 1;
  addCrime(item.villainId, item.villainId === 'hr_geiger' ? 'geiger' : 'event_summon');
  persistWorld();
}

function startCrimeFight(crimeUid: string): void {
  const crime = worldCrimes.find((c) => c.uid === crimeUid);
  if (!crime) return;
  refreshDeck();
  battle = createBattleState(crime.villainId, equippedDeck, progress, crime.uid, rng);
  battleDrawerOpen = false;
  showCycleIntro = !cycleSeen();
  currentView = 'battle';
  renderApp();
}

function saveAndRender(): void {
  saveProgress(progress);
  renderApp();
}

function sizeCanvas(cv: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D | null {
  const dpr = window.devicePixelRatio || 1;
  const pw = Math.floor(w * dpr);
  const ph = Math.floor(h * dpr);
  if (cv.width !== pw || cv.height !== ph) {
    cv.width = pw;
    cv.height = ph;
  }
  const ctx = cv.getContext('2d');
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function commitTurn(slot: number): void {
  if (!battle || battle.phase !== 'fighting') return;
  playTurn(battle, slot, progress, rng);
  saveAndRender();
}

const viewShell = (inner: string, boxed = true): string =>
  `<main class="view-panel view-animate">${boxed ? `<section class="gt-dialog view-panel">${inner}</section>` : inner}</main>`;

const cardTag = (id: string, withGlyph = true): string => {
  const c = getCardById(id);
  if (!withGlyph) return `<span class="mini-card-tag">${escapeHtml(c.name)}</span>`;
  return `<span class="mini-card-tag" style="border-color:${ELEMENTS[c.element].color}">${elementGlyphSvg(c.element, 14)}${escapeHtml(c.name)}</span>`;
};

const villainHeader = (v: VillainTemplate, hp: number): string => `
  <div class="crime-card-head">
    <span class="tier-crest crest-${v.tier.toLowerCase()}">${tierCrestSvg(v.tier, 44)}</span>
    <h3 class="crime-card-title">${escapeHtml(v.name)}</h3>
    <span class="tier-pill">${v.tier} · ${hp} HP</span>
  </div>`;

const villainHandHtml = (hand: VillainTemplate['hand'], withGlyph: boolean): string =>
  hand === 'random5'
    ? '<span class="mini-card-tag">5 Random Cards</span>'
    : hand.map((id) => cardTag(id, withGlyph)).join('');

const isGearEquipped = (g: GearDef): boolean =>
  progress.equippedPlayerHpGear === g.id ||
  progress.equippedVillainDebuffGear === g.id ||
  (g.slot === 'xp_mask' && progress.equippedMask) ||
  (g.slot === 'gem_burger' && progress.equippedBurger);

function renderHeader(): string {
  const rank = getPlayerXpRank(progress.xp);
  return `
    <header class="gt-dialog gt-header">
      <div class="brand"><h1>GT CRIMEFIGHTING</h1></div>
      <div class="hud-stats">
        <span class="stat-pill stat-gems" title="${progress.gems} gems">${formatCount(progress.gems)} GEMS</span>
        <span class="stat-pill hide-mobile" title="${progress.xp} XP">${formatCount(progress.xp)} XP · ${escapeHtml(rank)}</span>
        <span class="stat-pill hide-mobile" title="${progress.wins} wins">${formatCount(progress.wins)} WINS</span>
        <span class="fps-badge hide-mobile" id="fps-badge">${currentFps} FPS</span>
        <button class="btn btn-sm" id="btn-save-code" aria-label="Save code: back up or restore your progress"><span class="lbl-long">SAVE CODE</span><span class="lbl-short">CODE</span></button>
        <button class="btn btn-sm" id="btn-sfx" aria-pressed="${!sfx.muted}" aria-label="Sound effects ${!sfx.muted ? 'on' : 'off'}"><span class="lbl-long">${!sfx.muted ? 'SFX: ON' : 'SFX: OFF'}</span><span class="lbl-short">${!sfx.muted ? 'SFX' : 'MUTED'}</span></button>
      </div>
    </header>`;
}

function renderTaskbar(): string {
  const tabs: [GameView, string][] = [
    ['world', `WORLD<span class="tab-count"> (${worldCrimes.length})</span>`],
    ['deck', 'DECK<span class="lbl-long"> & GEAR</span>'],
    ['shop', 'SHOP'],
    ['backpack', 'BACKPACK'],
    ['codex', 'GUIDE &amp; ACHIEVEMENTS'],
  ];
  return `
    <footer class="gt-taskbar" aria-label="Main bar">
      <div class="taskbar-left">
        <div class="taskbar-dock" role="tablist" aria-label="Main navigation">
          <div class="taskbar-indicator" id="taskbar-indicator"></div>
          ${tabs.map(([id, label]) => `<button class="taskbar-tab ${currentView === id ? 'active' : ''}" role="tab" aria-selected="${currentView === id}" data-nav="${id}">${label}</button>`).join('')}
        </div>
      </div>
      <div class="taskbar-right">
        <span class="stat-pill" title="${progress.crimeWaves} crime waves">WAVES: ${formatCount(progress.crimeWaves)}</span>
        <span class="stat-pill" title="${progress.henchmen} henchmen">HENCHMEN: ${formatCount(progress.henchmen)}</span>
        <button class="btn btn-primary btn-sm" data-nav="world">PLAY</button>
      </div>
    </footer>`;
}

function renderWorldView(): string {
  const playerHpBonus = progress.equippedPlayerHpGear ? 2 : 0;
  const villainDebuff = progress.equippedVillainDebuffGear ? 2 : 0;
  const ownedSummons = EVENT_SUMMON_ITEMS.filter((i) => (progress.eventSummons[i.id] ?? 0) > 0);
  const crimeContent =
    worldCrimes.length === 0
      ? `<div class="codex-box crime-empty">
          <h3>No Active Villains in World</h3>
          <p class="muted">Use a <strong>Crime Wave</strong> (spawns 4 villains), a <strong>Henchman</strong> (spawns 1), or visit the <strong>SHOP</strong> to get more.</p>
        </div>`
      : `<div class="crime-grid">
          ${worldCrimes
            .map((crime) => {
              const v = getVillainById(crime.villainId);
              const hp = Math.max(4, v.maxHp - villainDebuff);
              const mult = gemMultiplier(v.tier);
              const note = smartness(v.tier) === 0
                ? ''
                : `<p class="smart-note">${smartness(v.tier) >= 0.8 ? 'Reads your moves well' : 'Sometimes reads your moves'} · Gems x${mult}</p>`;
              return `
                <article class="crime-card">
                  ${villainHeader(v, hp)}
                  <div class="crime-hand-list">${villainHandHtml(v.hand, true)}</div>
                  <p class="muted">${escapeHtml(v.strategyHint)}</p>
                  ${note}
                  <button class="btn btn-primary btn-sm" data-fight="${crime.uid}">FIGHT VILLAIN</button>
                </article>`;
            })
            .join('')}
        </div>`;

  return viewShell(
    `<section class="gt-dialog loadout-strip">
      <div class="loadout-items">
        <span class="stat-pill stat-tile tile-life"><span class="stat-label">HERO LIFE</span><span class="stat-value">${10 + playerHpBonus}</span></span>
        <span class="stat-pill stat-tile tile-xp only-mobile" title="${progress.xp} XP"><span class="stat-label">XP</span><span class="stat-value">${formatCount(progress.xp)}</span></span>
        ${villainDebuff ? '<span class="stat-pill">VILLAIN -2 LIFE</span>' : ''}
        ${equippedDeck.map((id) => cardTag(id)).join('')}
      </div>
      <button class="btn btn-sm" data-nav="deck">EDIT HAND<span class="lbl-long"> & GEAR</span></button>
    </section>
    <section class="gt-dialog view-panel">
      <div class="section-bar">
        <h2>CRIMES IN PROGRESS (${worldCrimes.length})</h2>
        <div class="action-row">
          <button class="btn btn-primary btn-sm" id="btn-use-crime-wave" ${progress.crimeWaves <= 0 ? 'disabled' : ''}>USE CRIME WAVE (${formatCount(progress.crimeWaves)})</button>
          <button class="btn btn-sm" id="btn-use-henchman" ${progress.henchmen <= 0 ? 'disabled' : ''}>USE HENCHMAN (${formatCount(progress.henchmen)})</button>
          ${ownedSummons.map((s) => `<button class="btn btn-sm" data-summon="${s.id}">SUMMON ${escapeHtml(s.name.toUpperCase())} (${progress.eventSummons[s.id]})</button>`).join('')}
        </div>
      </div>
      ${crimeContent}
    </section>`,
    false,
  );
}

function renderDeckView(): string {
  const subTabs = [
    { id: 'fire', label: 'FIRE' },
    { id: 'ice', label: 'ICE' },
    { id: 'muscle', label: 'MUSCLE' },
    { id: 'lightning', label: 'LIGHTNING' },
    { id: 'rare', label: 'RARE (9)' },
    { id: 'cosmic', label: 'COSMIC (5)' },
    { id: 'gear', label: `GEAR (${progress.unlockedGear.length})` },
  ];
  const filteredCards = CARD_CATALOG.filter((c) =>
    deckSubTab === 'rare' || deckSubTab === 'cosmic' ? c.rarity === deckSubTab : c.rarity === 'regular' && c.element === deckSubTab,
  );
  const focus = getCardById(equippedDeck[selectedDeckSlot]);
  const focusMeta = ELEMENTS[focus.element];
  const focusRecharge = focus.isPassive ? 'PASSIVE' : `RECHARGE: ${focus.cooldown} TURN${focus.cooldown > 1 ? 'S' : ''}`;

  const gearPanel =
    progress.unlockedGear.length === 0
      ? `<div class="codex-box">
          <h3>No Gear Owned</h3>
          <p class="muted">Visit the <strong>SHOP</strong> to buy Crown (+2 Life), Macho Mustache (-2 Villain Life), Super-Dragon Mask (+200 XP), or BBQ Bacon Burger (+100 Gems).</p>
        </div>`
      : `<div class="action-row" style="flex-direction:column; align-items:stretch;">
          ${progress.unlockedGear
            .map((gid) => {
              const g = GEAR_CATALOG.find((x) => x.id === gid);
              if (!g) return '';
              const eq = isGearEquipped(g);
              return `<div class="gear-row">
                <div><strong>${escapeHtml(g.name)}</strong><div class="muted">${escapeHtml(g.description)}</div></div>
                <button class="btn btn-sm ${eq ? 'btn-primary' : ''}" data-toggle-gear="${g.id}">${eq ? 'EQUIPPED' : 'EQUIP'}</button>
              </div>`;
            })
            .join('')}
        </div>`;

  const armoryPanel = `<div class="armory-grid">
    ${filteredCards
      .map((card) => {
        const unlocked = isCardAvailable(progress, card);
        const meta = ELEMENTS[card.element];
        const inHand = equippedDeck.includes(card.id);
        const inOther = inHand && equippedDeck[selectedDeckSlot] !== card.id;
        const canSelect = unlocked && !inOther;
        const metaText = !unlocked
          ? `${card.rarity === 'rare' ? 'NONE LEFT' : 'LOCKED'} · Drop: ${escapeHtml(card.dropSource ?? 'Shop')}`
          : inOther
            ? 'ALREADY IN DECK (NO DUPLICATES)'
            : card.rarity === 'rare'
              ? `ONE-USE · ${formatCount(ownedCopies(progress, card.id))} LEFT`
              : card.isPassive
                ? 'PASSIVE IN HAND'
                : `RECHARGE: ${card.cooldown} TURN${card.cooldown > 1 ? 'S' : ''}`;
        return `<button style="--el-color:${meta.color}" class="armory-card ${canSelect ? '' : 'locked'} ${inHand ? 'in-deck' : ''}"
          data-rarity="${card.rarity}" data-armory-card="${card.id}" ${canSelect ? '' : 'disabled'}>
          <div class="armory-top">
            <span class="el-dot" style="--el-color:${meta.color}">${elementGlyphSvg(card.element, 18)}</span>
            <span class="armory-name">${escapeHtml(card.name)}</span>
            <span class="rarity-pill">${card.rarity}</span>
          </div>
          <div class="armory-desc">${escapeHtml(card.info)}</div>
          <div class="armory-meta">${metaText}</div>
        </button>`;
      })
      .join('')}
  </div>`;

  return viewShell(`
    <div class="section-bar">
      <div>
        <h2>5-CARD HAND & GEAR</h2>
        <p class="muted">Tap a slot, then pick a card. Rare cards are one-use: a fight uses up each rare card in your hand.</p>
        <details class="deck-cycle"><summary>Element cycle: what beats what</summary>${renderCycleWheel()}</details>
      </div>
    </div>
    <div class="deck-layout">
      <div class="deck-sidebar">
        ${equippedDeck
          .map((cardId, idx) => {
            const c = getCardById(cardId);
            const meta = ELEMENTS[c.element];
            return `<button class="slot-card ${selectedDeckSlot === idx ? 'selected' : ''}" data-rarity="${c.rarity}" aria-pressed="${selectedDeckSlot === idx}" data-slot="${idx}" style="--el-color:${meta.color}">
              <span class="slot-num">${idx + 1}</span>
              <span class="slot-glyph" aria-hidden="true">${elementGlyphSvg(c.element, 16)}</span>
              <div class="slot-text">
                <div class="slot-name">${softHyphenate(escapeHtml(c.name))}</div>
                <div class="slot-meta">${elementGlyphSvg(c.element, 14)} ${meta.label} · ${c.isPassive ? 'PASSIVE' : `CD ${c.cooldown}`}</div>
              </div>
            </button>`;
          })
          .join('')}
        <div class="hand-focus" data-rarity="${focus.rarity}" style="--el-color:${focusMeta.color}">
          <div class="hf-band">
            <span class="hf-glyph" aria-hidden="true">${elementGlyphSvg(focus.element, 26)}</span>
            <span class="hf-slot">SLOT ${selectedDeckSlot + 1}</span>
            <span class="hf-el">${focusMeta.label}</span>
          </div>
          <h3 class="hf-name">${escapeHtml(focus.name)}</h3>
          <p class="hf-info">${escapeHtml(focus.info)}</p>
          <div class="hf-foot"><span class="hf-tag">${focus.rarity === 'rare' ? 'RARE · ONE USE' : focus.rarity === 'cosmic' ? 'COSMIC' : 'REGULAR'}</span><span>${focusRecharge}</span></div>
        </div>
      </div>
      <div class="armory-panel">
        ${tabPicker('deck', 'CATEGORY', subTabs, deckSubTab, 'data-deck-tab')}
        ${deckSubTab === 'gear' ? gearPanel : armoryPanel}
      </div>
    </div>`);
}

function renderBackpackView(): string {
  const owned = uniqueOwned(progress);
  const count = (id: string) => progress.backpack[id] ?? 0;
  const slots = ITEM_KINDS.map((kind) => {
    const item = progress.equipped[kind] ? getItemById(progress.equipped[kind]!) : undefined;
    return `<div class="bp-slot${item ? ' filled' : ''}">
      <span class="bp-slot-kind">${KIND_LABEL[kind]}</span>
      <span class="bp-slot-name">${item ? escapeHtml(item.name) : 'Empty'}</span>
    </div>`;
  }).join('');
  const sorted = [...filterItems(ITEM_CATALOG, bpKind, bpRarity)].sort((a, b) => Number(count(b.id) > 0) - Number(count(a.id) > 0));

  return viewShell(`
    <div class="section-bar">
      <h2>BACKPACK</h2>
      <span class="stamp bp-progress">${owned}/${ITEM_CATALOG.length} COLLECTED</span>
    </div>
    ${bpNotice ? `<div class="codex-box"><strong>${escapeHtml(bpNotice)}</strong></div>` : ''}
    <div class="bp-slots" aria-label="Equipped items">${slots}</div>
    ${owned === 0 ? '<div class="crime-empty bp-empty"><h3>Your backpack is empty</h3><p class="muted">Win battles to collect items. Villains drop hair, masks, suits, capes, weapons and badges.</p></div>' : ''}
    <div class="bp-filters">
      ${tabPicker('bpKind', 'TYPE', (['all', ...ITEM_KINDS] as const).map((k) => ({ id: k, label: k === 'all' ? 'ALL' : KIND_LABEL[k] })), bpKind, 'data-bp-kind')}
      ${tabPicker('bpRarity', 'RARITY', (['all', ...RARITIES] as const).map((r) => ({ id: r, label: r === 'all' ? 'ALL' : RARITY_LABEL[r] })), bpRarity, 'data-bp-rarity')}
    </div>
    <div class="bp-grid">${sorted.map((item) => renderItemCard(item, { count: count(item.id), equipped: progress.equipped[item.kind] === item.id })).join('')}</div>`);
}

function renderShopView(): string {
  const packs: [string, string, string, number][] = [
    ['crime_wave', 'Crime Wave', 'Calls 4 random villains into your world.', 500],
    ['henchman', 'Henchman', 'Spawns 1 random villain in your world.', 150],
    ['crime_wave_pack', 'Crime Wave Pack', 'Includes 1 Crime Wave, 1 Henchman, and 1 random Rare (one-use) or new Cosmic card.', 5000],
  ];
  const grid =
    shopSubTab === 'items'
      ? `${packs
          .map(
            ([id, name, desc, cost]) => `<div class="shop-item">
              <div><h3>${name}</h3><p class="muted">${desc}</p></div>
              <button class="btn btn-primary btn-sm" data-buy="${id}" ${progress.gems < cost ? 'disabled' : ''}>BUY — ${formatCount(cost)} GEMS</button>
            </div>`,
          )
          .join('')}
        ${EVENT_SUMMON_ITEMS.map(
          (item) => `<div class="shop-item">
            <div><h3>${escapeHtml(item.name)}</h3><p class="muted">${escapeHtml(item.description)}</p></div>
            <button class="btn btn-sm" data-buy-summon="${item.id}" ${progress.gems < item.costGems ? 'disabled' : ''}>
              BUY — ${item.costGems} GEMS (OWNED: ${formatCount(progress.eventSummons[item.id] ?? 0)})
            </button>
          </div>`,
        ).join('')}`
      : GEAR_CATALOG.map((g) => {
          const owned = progress.unlockedGear.includes(g.id);
          return `<div class="shop-item">
            <div><h3>${escapeHtml(g.name)}</h3><p class="muted">${escapeHtml(g.description)}</p></div>
            <button class="btn btn-sm ${owned ? '' : 'btn-primary'}" data-buy-gear="${g.id}" ${owned || progress.gems < g.costGems ? 'disabled' : ''}>
              ${owned ? 'OWNED' : `BUY — ${g.costGems} GEMS`}
            </button>
          </div>`;
        }).join('');

  return viewShell(`
    <div class="section-bar">
      <h2>CRIMEFIGHTING SHOP</h2>
      <div class="sub-tabs">
        <button class="sub-tab ${shopSubTab === 'items' ? 'active' : ''}" data-shop-tab="items">PACKS & SUMMONS</button>
        <button class="sub-tab ${shopSubTab === 'gear' ? 'active' : ''}" data-shop-tab="gear">GEAR</button>
      </div>
    </div>
    ${shopNotice ? `<div class="codex-box"><strong>${escapeHtml(shopNotice)}</strong></div>` : ''}
    <div class="shop-grid">${grid}</div>`);
}

function achSection(title: string, list: readonly { id: string; name: string; description: string }[]): string {
  const earned = list.filter((a) => progress.achievements.includes(a.id)).length;
  return `<div class="codex-box">
    <h3>${title} (${earned}/${list.length})</h3>
    <div class="ach-grid">
      ${list
        .map((a) => {
          const done = progress.achievements.includes(a.id);
          return `<div class="ach-card ${done ? 'unlocked' : ''}">
            <strong>${escapeHtml(a.name)}</strong>${done ? '<span class="stamp ach-stamp">EARNED</span>' : ''}
            <div class="muted">${escapeHtml(a.description)}</div>
          </div>`;
        })
        .join('')}
    </div>
  </div>`;
}

function renderCodexView(): string {
  const filteredVillains = villainFilter === 'ALL' ? VILLAIN_CATALOG : VILLAIN_CATALOG.filter((v) => v.tier === villainFilter);
  const body =
    codexSubTab === 'rules'
      ? `<div class="codex-grid">
          <div class="codex-box">
            <h3>Element Counter Cycle</h3>
            ${renderCycleWheel()}
            <ul class="codex-list">
              <li><strong style="color:${ELEMENTS.ice.color}">ICE</strong> beats <strong>FIRE</strong> (cancels Fire)</li>
              <li><strong style="color:${ELEMENTS.fire.color}">FIRE</strong> beats <strong>MUSCLE</strong> (cancels Muscle)</li>
              <li><strong style="color:${ELEMENTS.muscle.color}">MUSCLE</strong> beats <strong>LIGHTNING</strong> (cancels Lightning)</li>
              <li><strong style="color:${ELEMENTS.lightning.color}">LIGHTNING</strong> beats <strong>ICE</strong> (cancels Ice)</li>
              <li><strong style="color:${ELEMENTS.cosmic.color}">COSMIC</strong> cards are passive in hand</li>
            </ul>
          </div>
          <div class="codex-box">
            <h3>Key Battle Rules & Exceptions</h3>
            <ul class="codex-list">
              <li>Card <strong>INFO</strong> is hidden during battle—check cards in Deck first.</li>
              <li>Played cards are disabled for 1 turn (2 turns for Super Speed & Megawatt Pulse).</li>
              <li><strong>Frozen Mirror</strong> reflects Fire back; <strong>Overheat</strong> protects Fire from Ice.</li>
              <li><strong>Ice Barrier</strong> blocks next hit except Lightning; <strong>Pineapple Spear</strong> deals 1 dmg even if countered.</li>
            </ul>
          </div>
        </div>`
      : codexSubTab === 'villains'
        ? `${tabPicker('villain', 'TIER', (['ALL', 'VILLAIN', 'MASTERMIND', 'SUPERVILLAIN', 'EVENT'] as VillainFilter[]).map((t) => ({ id: t, label: t })), villainFilter, 'data-v-filter')}
          <div class="crime-grid">
            ${filteredVillains
              .map(
                (v) => `<article class="crime-card">
                  ${villainHeader(v, v.maxHp)}
                  <div class="muted">${v.xpReward} XP${v.rareDropCardId ? ` · Drop: ${escapeHtml(getCardById(v.rareDropCardId).name)}` : ''}${v.eventWeek ? ` · ${escapeHtml(v.eventWeek)}` : ''}</div>
                  <div class="crime-hand-list">${villainHandHtml(v.hand, false)}</div>
                  <p class="muted">${escapeHtml(v.strategyHint)}</p>
                </article>`,
              )
              .join('')}
          </div>`
        : `${achSection('Achievements', BASE_ACHIEVEMENTS)}${achSection('Collection', COLLECTION_ACHIEVEMENTS)}`;

  return viewShell(`
    <div class="section-bar">
      <h2>CRIMEFIGHTING GUIDE</h2>
      <div class="sub-tabs">
        <button class="sub-tab ${codexSubTab === 'rules' ? 'active' : ''}" data-codex-tab="rules">RULES</button>
        <button class="sub-tab ${codexSubTab === 'villains' ? 'active' : ''}" data-codex-tab="villains">VILLAINS (19)</button>
        <button class="sub-tab ${codexSubTab === 'trophies' ? 'active' : ''}" data-codex-tab="trophies">ACHIEVEMENTS (${progress.achievements.length}/${ACHIEVEMENTS.length})</button>
      </div>
    </div>
    ${body}`);
}

function renderRecapStrip(): string {
  if (!battle) return '';
  const r = battle.lastTurn;
  if (!r) return `<div class="gt-dialog latest-strip">${escapeHtml(battle.latestAction)}</div>`;
  const t = describeRecap(r);
  const chip = (name: string | null, el: CardElement | null) =>
    `<span class="recap-chip" style="--el-color:${el ? ELEMENTS[el].color : 'var(--color-ink)'}">${el ? elementGlyphSvg(el, 16) : ''}${escapeHtml(name ?? 'Pass')}${el ? ` · ${ELEMENTS[el].label}` : ''}</span>`;
  return `<div class="gt-dialog latest-strip recap-strip" data-turn="${r.turn}" aria-live="polite">
    <div class="recap-cards">${chip(r.heroCard, r.heroElement)}<span class="recap-vs">VS</span>${chip(r.villainCard, r.villainElement)}</div>
    <div class="recap-text"><span class="sr-only">${escapeHtml(t.headline)} </span>${escapeHtml(t.result)}</div>
  </div>`;
}

function renderSummaryModal(): string {
  if (!battle?.summary) return '';
  const s = battle.summary;
  const title = s.outcome === 'victory' ? `VICTORY! ${escapeHtml(s.villainName.toUpperCase())} DEFEATED!` : s.outcome === 'fled' ? 'RAN AWAY' : 'DEFEATED!';
  return `
    ${s.outcome === 'victory' ? '<canvas id="confetti-canvas" class="confetti-canvas" aria-hidden="true"></canvas>' : ''}
    <div class="modal-backdrop">
      <div class="gt-dialog modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-summary-title">
        <h2 id="modal-summary-title">${title}</h2>
        <p class="summary-sub">${s.villainTier} · ${s.turns} Turns</p>
        <div class="summary-grid">
          ${
            s.outcome === 'victory'
              ? `<div><strong>XP Gained:</strong> +${formatCount(s.xpGained)} XP</div>
                 <div><strong>Gems Gained:</strong> +${formatCount(s.gemsGained)} Gems</div>
                 <div><strong>Drops:</strong> ${s.drops.length > 0 ? s.drops.map(escapeHtml).join(', ') : 'None'}</div>
                 ${s.itemDrops.length > 0 ? `<div class="summary-items"><strong>Items:</strong>${renderItemDropList(s.itemDrops)}</div>` : ''}
                 ${s.newAchievements.length > 0 ? `<div><strong>New Achievements:</strong> ${s.newAchievements.map(escapeHtml).join(', ')}</div>` : ''}`
              : '<div>Your Hero reached 0 Life or fled the fight. Adjust your 5-card hand or gear and try again!</div>'
          }
        </div>
        ${s.usedUpCards.length > 0 ? `<p class="muted used-up"><strong>Used up:</strong> ${s.usedUpCards.map((id) => escapeHtml(getCardById(id).name)).join(', ')} (rare cards are one-use)</p>` : ''}
        <div class="action-row"><button class="btn btn-primary" id="btn-finish-battle">RETURN TO WORLD</button></div>
      </div>
    </div>`;
}

function renderBattleView(): string {
  if (!battle) return '';
  const canPlayAny = getPlayableSlots(battle.player, battle.villain).length > 0;
  return `
    <main class="battle-shell">
      <div class="gt-dialog battle-topbar">
        <div class="action-row">
          <span class="stage-pill"><span class="lbl-long">${battle.villainTier}: </span>${escapeHtml(battle.villainName.toUpperCase())}</span>
          <span class="stage-pill stage-pill-turn">TURN ${battle.turn}</span>
        </div>
        <div class="action-row">
          <button class="btn btn-sm" id="btn-toggle-drawer" aria-label="${battleDrawerOpen ? 'Hide log' : 'Log and wheel'}"><span class="lbl-long">${battleDrawerOpen ? 'HIDE LOG' : 'LOG & WHEEL'}</span><span class="lbl-short">${battleDrawerOpen ? 'HIDE' : 'LOG'}</span></button>
          <button class="btn btn-sm" id="btn-flee" aria-label="Run away"><span class="lbl-long">RUN AWAY</span><span class="lbl-short">RUN</span></button>
        </div>
      </div>
      <div class="stage-wrap" id="stage-wrap">
        <canvas id="game-canvas" aria-label="Battle arena"></canvas>
        <div class="arena-drop-banner">DROP CARD HERE TO PLAY</div>
      </div>
      ${renderRecapStrip()}
      ${
        battleDrawerOpen
          ? `<div class="gt-dialog battle-drawer">
              <div class="drawer-wheel"><strong>ELEMENT CYCLE</strong>${renderCycleWheel()}</div>
              <div class="log-box">${battle.log.map((l) => `<div>${escapeHtml(l)}</div>`).join('')}</div>
            </div>`
          : ''
      }
      <section class="gt-dialog battle-hand-wrap">
        <div class="battle-notice">
          <span class="turn-prompt">${battle.phase === 'fighting' ? `YOUR TURN · TURN ${battle.turn}` : ''}</span>
          <span class="battle-hint">PICK A CARD (KEYS 1–5) · HOLD A CARD FOR INFO</span>
          ${!canPlayAny && battle.phase === 'fighting' ? '<button class="btn btn-primary btn-sm" id="btn-pass-turn">PASS TURN (NO PLAYABLE CARDS)</button>' : ''}
        </div>
        <div class="card-info" id="card-info" role="status" hidden></div>
        <div class="battle-hand-grid">
          ${battle.player.hand
            .map((cardId, idx) => {
              const card = getCardById(cardId);
              const meta = ELEMENTS[card.element];
              const check = isSlotPlayable(battle!.player, battle!.villain, idx);
              return `
                <button class="deck-card ${check.playable ? '' : 'disabled'}${battle!.lastTurn?.heroSlot === idx ? ' just-played' : ''}"
                  style="--el-color:${meta.color}" data-rarity="${card.rarity}"
                  data-info="${escapeHtml(`${card.name}: ${card.info}`)}"
                  data-play-slot="${idx}"
                  ${check.playable && battle!.phase === 'fighting' ? '' : 'disabled'}>
                  <div class="card-top">
                    <span class="card-key">${idx + 1}</span>
                    <span class="card-el">${elementGlyphSvg(card.element, 14)}${meta.label}</span>
                    <span class="card-status${check.playable ? ' ready' : ''}">${check.playable ? 'READY' : escapeHtml(check.reason ?? 'LOCKED')}</span>
                  </div>
                  <div class="card-name">${softHyphenate(escapeHtml(card.name))}</div>
                  <div class="card-desc">${card.isPassive ? 'PASSIVE COSMIC' : card.rarity.toUpperCase()}</div>
                </button>`;
            })
            .join('')}
        </div>
      </section>
    </main>
    ${
      showCycleIntro && !battle.summary
        ? `<div class="modal-backdrop">
            <div class="gt-dialog modal-card cycle-intro" role="dialog" aria-modal="true" aria-labelledby="cycle-title">
              <h2 id="cycle-title">WIN THE ELEMENT FIGHT</h2>
              ${renderCycleWheel()}
              <p class="muted">An arrow points at the element it beats. Play the winner and your hit lands while theirs is cancelled. Same element clashes. Open LOG to see this again.</p>
              <button class="btn btn-primary" id="btn-cycle-ok">GOT IT</button>
            </div>
          </div>`
        : ''
    }
    ${battle.summary ? renderSummaryModal() : ''}`;
}

let resizeObserver: ResizeObserver | null = null;
let canvasEl: HTMLCanvasElement | null = null;
let canvasCtx: CanvasRenderingContext2D | null = null;
let viewW = 1100;
let viewH = 340;

function attachCanvas(): void {
  resizeObserver?.disconnect();
  resizeObserver = null;
  canvasEl = document.querySelector<HTMLCanvasElement>('#game-canvas');
  canvasCtx = canvasEl?.getContext('2d') ?? null;
  const wrap = canvasEl?.parentElement;
  if (!canvasEl || !wrap) return;

  const syncSize = () => {
    if (!canvasEl || !wrap) return;
    const rect = wrap.getBoundingClientRect();
    viewW = Math.max(320, Math.floor(rect.width));
    viewH = Math.max(180, Math.floor(rect.height));
    canvasCtx = sizeCanvas(canvasEl, viewW, viewH);
  };
  syncSize();
  resizeObserver = new ResizeObserver(syncSize);
  resizeObserver.observe(wrap);
}

const openPickers = new Set<string>();
function tabPicker(group: string, title: string, options: { id: string; label: string }[], activeId: string, attr: string): string {
  const open = openPickers.has(group);
  const active = options.find((o) => o.id === activeId) ?? options[0];
  return `<div class="tab-picker ${open ? 'open' : ''}">
    <button class="picker-toggle" data-picker="${group}" aria-expanded="${open}"><span class="picker-title">${title}</span><span class="picker-value">${active.label}</span><span class="picker-chev" aria-hidden="true"></span></button>
    <div class="sub-tabs picker-list" aria-label="${title}">${options.map((o) => `<button class="sub-tab ${o.id === activeId ? 'active' : ''}" ${attr}="${o.id}" aria-pressed="${o.id === activeId}">${o.label}</button>`).join('')}</div>
  </div>`;
}

function wireEvents(): void {
  const on = (sel: string, fn: (el: HTMLElement) => void) =>
    document.querySelectorAll<HTMLElement>(sel).forEach((el) => el.addEventListener('click', () => fn(el)));
  const onId = (id: string, fn: () => void) => document.querySelector(id)?.addEventListener('click', fn);

  on('[data-nav]', (el) => {
    const target = el.dataset.nav as GameView;
    if (!target) return;
    currentView = target;
    shopNotice = '';
    bpNotice = '';
    renderApp();
  });

  // Closing: play a short collapse first, then let the real click through.
  const closeThen = (el: HTMLElement) => (ev: Event) => {
    const picker = el.closest<HTMLElement>('.tab-picker');
    if (!picker?.classList.contains('open') || el.dataset.closeDone === '1') {
      delete el.dataset.closeDone;
      return;
    }
    ev.stopImmediatePropagation();
    ev.preventDefault();
    picker.classList.add('closing');
    window.setTimeout(() => {
      el.dataset.closeDone = '1';
      el.click();
    }, 170);
  };
  document.querySelectorAll<HTMLElement>('.picker-list .sub-tab, .picker-toggle').forEach((el) => el.addEventListener('click', closeThen(el), true));
  on('.picker-list .sub-tab', () => openPickers.clear());
  on('[data-picker]', (el) => {
    const g = el.dataset.picker ?? '';
    if (openPickers.has(g)) openPickers.delete(g);
    else openPickers.add(g);
    renderApp();
    if (openPickers.has(g)) document.querySelector<HTMLElement>('.tab-picker.open .picker-list')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });

  const afterBackpackChange = () => {
    const unlocked = unlockCollectionAchievements(progress);
    bpNotice = unlocked.length > 0 ? `Achievement unlocked: ${unlocked.map((a) => a.name).join(', ')}` : '';
    saveAndRender();
  };
  on('[data-bp-kind]', (el) => { bpKind = (el.dataset.bpKind as ItemKind | 'all') ?? 'all'; renderApp(); });
  on('[data-bp-rarity]', (el) => { bpRarity = (el.dataset.bpRarity as Rarity | 'all') ?? 'all'; renderApp(); });
  on('[data-equip]', (el) => { if (equipItem(progress, el.dataset.equip ?? '')) afterBackpackChange(); });
  on('[data-unequip]', (el) => { unequipItem(progress, el.dataset.unequip as ItemKind); afterBackpackChange(); });
  on('[data-deck-tab]', (el) => { deckSubTab = (el.dataset.deckTab as DeckSubTab) ?? 'fire'; renderApp(); });
  on('[data-shop-tab]', (el) => { shopSubTab = (el.dataset.shopTab as ShopSubTab) ?? 'items'; renderApp(); });
  on('[data-codex-tab]', (el) => { codexSubTab = (el.dataset.codexTab as CodexSubTab) ?? 'rules'; renderApp(); });
  on('[data-v-filter]', (el) => { villainFilter = (el.dataset.vFilter as VillainFilter) ?? 'ALL'; renderApp(); });

  onId('#btn-save-code', openSaveCode);
  onId('#btn-sfx', () => { sfx.muted = !sfx.muted; renderApp(); });
  onId('#btn-use-crime-wave', () => { spawnCrimeWave(true); sfx.playCombo(); renderApp(); });
  onId('#btn-use-henchman', () => { spawnHenchman(); sfx.playHit(false); renderApp(); });
  on('[data-summon]', (el) => { if (el.dataset.summon) { spawnEventVillain(el.dataset.summon); sfx.playCombo(); renderApp(); } });
  on('[data-fight]', (el) => { if (el.dataset.fight) startCrimeFight(el.dataset.fight); });

  on('[data-toggle-gear]', (el) => {
    const g = GEAR_CATALOG.find((x) => x.id === el.dataset.toggleGear);
    if (!g) return;
    if (g.slot === 'player_hp') progress.equippedPlayerHpGear = progress.equippedPlayerHpGear === g.id ? null : g.id;
    else if (g.slot === 'villain_debuff') progress.equippedVillainDebuffGear = progress.equippedVillainDebuffGear === g.id ? null : g.id;
    else if (g.slot === 'xp_mask') progress.equippedMask = !progress.equippedMask;
    else if (g.slot === 'gem_burger') progress.equippedBurger = !progress.equippedBurger;
    saveAndRender();
  });

  on('[data-slot]', (el) => { if (!suppressNextClick) { selectedDeckSlot = Number(el.dataset.slot ?? 0); renderApp(); } });
  on('[data-armory-card]', (el) => {
    const id = el.dataset.armoryCard;
    if (suppressNextClick || !id || equippedDeck.some((cid, idx) => cid === id && idx !== selectedDeckSlot)) return;
    equippedDeck[selectedDeckSlot] = id;
    saveEquippedDeck(equippedDeck);
    selectedDeckSlot = (selectedDeckSlot + 1) % 5;
    renderApp();
  });

  on('[data-buy]', (el) => {
    const what = el.dataset.buy;
    if (what === 'crime_wave' && progress.gems >= 500) {
      progress.gems -= 500;
      progress.crimeWaves += 1;
      shopNotice = 'Purchased Crime Wave! Use it in the WORLD tab.';
    } else if (what === 'henchman' && progress.gems >= 150) {
      progress.gems -= 150;
      progress.henchmen += 1;
      shopNotice = 'Purchased Henchman! Use it in the WORLD tab.';
    } else if (what === 'crime_wave_pack' && progress.gems >= 5000) {
      progress.gems -= 5000;
      progress.crimeWaves += 1;
      progress.henchmen += 1;
      const reward = rng.pick(CARD_CATALOG.filter((c) => c.rarity === 'rare' || (c.rarity === 'cosmic' && !progress.unlockedCards.includes(c.id))));
      if (reward.rarity === 'rare') addRareCopy(progress, reward.id);
      else progress.unlockedCards.push(reward.id);
      shopNotice = `Crime Wave Pack opened! +1 Crime Wave, +1 Henchman, and ${reward.name}${reward.rarity === 'rare' ? ' (one-use)' : ''}!`;
    }
    saveAndRender();
  });

  on('[data-buy-summon]', (el) => {
    const item = EVENT_SUMMON_ITEMS.find((i) => i.id === el.dataset.buySummon);
    if (!item || progress.gems < item.costGems) return;
    progress.gems -= item.costGems;
    progress.eventSummons[item.id] = (progress.eventSummons[item.id] ?? 0) + 1;
    shopNotice = `Purchased ${item.name}! Summon them in the WORLD tab.`;
    saveAndRender();
  });

  on('[data-buy-gear]', (el) => {
    const g = GEAR_CATALOG.find((x) => x.id === el.dataset.buyGear);
    if (!g || progress.gems < g.costGems || progress.unlockedGear.includes(g.id)) return;
    progress.gems -= g.costGems;
    progress.unlockedGear.push(g.id);
    shopNotice = `Purchased ${g.name}! Equip it in DECK & GEAR.`;
    saveAndRender();
  });

  onId('#btn-toggle-drawer', () => { battleDrawerOpen = !battleDrawerOpen; renderApp(); });
  onId('#btn-flee', () => { if (battle) { fleeBattle(battle, progress); saveAndRender(); } });
  onId('#btn-cycle-ok', () => { showCycleIntro = false; markCycleSeen(); renderApp(); });
  onId('#btn-pass-turn', () => commitTurn(-1));
  wireCardInfoHold();
  on('[data-play-slot]', (el) => {
    if (suppressNextClick) return;
    const slot = Number(el.dataset.playSlot);
    if (!Number.isNaN(slot)) commitTurn(slot);
  });
  onId('#btn-finish-battle', () => {
    if (battle?.summary?.outcome === 'victory' && battle.crimeUid) {
      worldCrimes = worldCrimes.filter((c) => c.uid !== battle!.crimeUid);
      saveWorldCrimes(worldCrimes);
    }
    saveProgress(progress);
    refreshDeck();
    battle = null;
    currentView = 'world';
    renderApp();
  });
}

function wireCardInfoHold(): void {
  const box = document.querySelector<HTMLElement>('#card-info');
  if (!box) return;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  document.querySelectorAll<HTMLElement>('[data-play-slot]').forEach((el) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let x0 = 0, y0 = 0;
    const cancel = () => { if (timer) clearTimeout(timer); timer = undefined; };
    el.addEventListener('pointerdown', (e) => {
      x0 = e.clientX; y0 = e.clientY;
      cancel();
      timer = setTimeout(() => {
        timer = undefined;
        box.textContent = el.dataset.info ?? '';
        box.hidden = false;
        suppressNextClick = true;
        if (hideTimer) clearTimeout(hideTimer);
        hideTimer = setTimeout(() => { box.hidden = true; }, 4000);
        setTimeout(() => { suppressNextClick = false; }, 700);
      }, 450);
    });
    el.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 8) cancel(); });
    el.addEventListener('pointerup', cancel);
    el.addEventListener('pointercancel', cancel);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  });
}

let confetti: Confetti | null = null;
const confettiShown = new WeakSet<object>();
const motionAllowed = () => typeof matchMedia !== 'function' || !matchMedia('(prefers-reduced-motion: reduce)').matches;

function showVsBanner(b: BattleState): void {
  document.querySelector('.vs-banner')?.remove();
  const el = document.createElement('div');
  el.className = 'vs-banner';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `
    <div class="vs-slab vs-left"><span class="vs-name">HERO</span></div>
    <div class="vs-slab vs-right"><span class="vs-name">${escapeHtml(b.villainName.toUpperCase())}</span><span class="vs-tier">${escapeHtml(b.villainTier)}</span></div>
    <div class="vs-burst"><span>VS</span></div>`;
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 1250);
}

const VIEW_RENDERERS: Record<Exclude<GameView, 'battle'>, () => string> = {
  world: renderWorldView,
  deck: renderDeckView,
  shop: renderShopView,
  backpack: renderBackpackView,
  codex: renderCodexView,
};

let lastRenderedView: GameView | null = null;
function renderApp(): void {
  if (!app) return;
  const keepY = lastRenderedView === currentView ? (document.querySelector<HTMLElement>('.gt-dialog.view-panel')?.scrollTop ?? 0) : 0;
  const enteringBattle = currentView === 'battle' && lastRenderedView !== null && lastRenderedView !== 'battle';
  if (currentView === 'battle' && battle) {
    app.innerHTML = renderBattleView();
    app.classList.remove('rerender');
    attachCanvas();
    if (enteringBattle && motionAllowed()) showVsBanner(battle);
    if (battle.summary?.outcome === 'victory' && !confettiShown.has(battle.summary)) {
      confettiShown.add(battle.summary);
      if (motionAllowed()) confetti = createConfetti(window.innerWidth, window.innerHeight);
    }
  } else {
    confetti = null;
    const from = lastRenderedView ? VIEW_ORDER.indexOf(lastRenderedView) : -1;
    const to = VIEW_ORDER.indexOf(currentView);
    app.style.setProperty('--view-dir', String(from >= 0 && to >= 0 && to < from ? -1 : 1));
    resizeObserver?.disconnect();
    resizeObserver = null;
    canvasEl = null;
    canvasCtx = null;

    app.innerHTML = renderHeader() + VIEW_RENDERERS[currentView === 'battle' ? 'codex' : currentView]() + renderTaskbar();
    app.classList.toggle('rerender', lastRenderedView === null || lastRenderedView === currentView);
  }
  syncTaskbarIndicator();
  wireEvents();
  wireDragAndDrop();
  if (keepY > 0 && currentView !== 'battle') {
    const panel = document.querySelector<HTMLElement>('.gt-dialog.view-panel');
    if (panel) panel.scrollTop = keepY;
  }
  lastRenderedView = currentView;
  if (currentView !== 'battle') saveUiState();
}

function syncTaskbarIndicator(): void {
  const indicator = document.querySelector<HTMLElement>('#taskbar-indicator');
  const activeTab = document.querySelector<HTMLElement>('.taskbar-tab.active');
  if (!indicator || !activeTab) return;
  indicator.style.width = `${activeTab.offsetWidth}px`;
  indicator.style.transform = `translate3d(${activeTab.offsetLeft - 3}px, 0, 0)`;
}

function wireDragAndDrop(): void {
  const onDragEnd = () => {
    suppressNextClick = true;
    setTimeout(() => { suppressNextClick = false; }, 40);
  };

  if (currentView === 'deck') {
    const slotEls = Array.from(document.querySelectorAll<HTMLElement>('[data-slot]'));
    const handleDeckDrop = (targetSlot: HTMLElement, payload: { type: 'armory'; cardId: string } | { type: 'slot'; fromIdx: number }) => {
      const toIdx = Number(targetSlot.dataset.slot ?? -1);
      if (toIdx < 0 || toIdx > 4) return;
      if (payload.type === 'armory') {
        if (equippedDeck.some((cid, idx) => cid === payload.cardId && idx !== toIdx)) return;
        equippedDeck[toIdx] = payload.cardId;
      } else if (payload.fromIdx !== toIdx) {
        [equippedDeck[toIdx], equippedDeck[payload.fromIdx]] = [equippedDeck[payload.fromIdx], equippedDeck[toIdx]];
      }
      selectedDeckSlot = toIdx;
      saveEquippedDeck(equippedDeck);
      renderApp();
    };

    document.querySelectorAll<HTMLElement>('[data-armory-card]').forEach((el) => {
      const cardId = el.dataset.armoryCard;
      if (!cardId) return;
      const card = getCardById(cardId);
      attachPointerDrag({
        element: el, ghostTitle: card.name, ghostMeta: `${ELEMENTS[card.element].label} · ${card.rarity.toUpperCase()}`,
        targets: slotEls, payload: { type: 'armory', cardId }, onDragEnd, onDrop: handleDeckDrop,
      });
    });

    slotEls.forEach((el) => {
      const idx = Number(el.dataset.slot ?? -1);
      if (idx < 0 || idx > 4) return;
      const card = getCardById(equippedDeck[idx]);
      attachPointerDrag({
        element: el, ghostTitle: card.name, ghostMeta: `${ELEMENTS[card.element].label} · SLOT ${idx + 1}`,
        targets: slotEls, payload: { type: 'slot', fromIdx: idx }, onDragEnd, onDrop: handleDeckDrop,
      });
    });
  }

  if (currentView === 'battle' && battle?.phase === 'fighting') {
    const stageWrap = document.querySelector<HTMLElement>('#stage-wrap');
    if (!stageWrap) return;
    document.querySelectorAll<HTMLElement>('[data-play-slot]').forEach((el) => {
      const slot = Number(el.dataset.playSlot ?? -1);
      if (slot < 0 || !isSlotPlayable(battle!.player, battle!.villain, slot).playable) return;
      const card = getCardById(battle!.player.hand[slot]);
      attachPointerDrag({
        element: el, ghostTitle: card.name, ghostMeta: ELEMENTS[card.element].label,
        targets: [stageWrap], payload: slot, onDragEnd, onDrop: (_target, playedSlot) => commitTurn(playedSlot),
      });
    });
  }
}

window.addEventListener('keydown', (e) => {
  if (currentView !== 'battle' || !battle || battle.phase !== 'fighting' || showCycleIntro) return;
  const idx = Number(e.key) - 1;
  if (idx >= 0 && idx <= 4 && isSlotPlayable(battle.player, battle.villain, idx).playable) commitTurn(idx);
});

let lastTs = performance.now();
let fpsFrames = 0;
let fpsLastSample = lastTs;

function loop(ts: number): void {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  fpsFrames += 1;
  if (ts - fpsLastSample >= 500) {
    currentFps = Math.round((fpsFrames * 1000) / (ts - fpsLastSample));
    fpsFrames = 0;
    fpsLastSample = ts;
    const badge = document.querySelector<HTMLElement>('#fps-badge');
    if (badge) badge.textContent = `${currentFps} FPS`;
  }

  if (confetti) {
    stepConfetti(confetti, dt);
    const cv = document.querySelector<HTMLCanvasElement>('#confetti-canvas');
    if (cv) {
      const w = window.innerWidth, h = window.innerHeight;
      const cctx = sizeCanvas(cv, w, h);
      if (cctx) drawConfetti(cctx, confetti, w, h);
    }
    if (confettiDone(confetti)) confetti = null;
  }

  if (currentView === 'battle' && battle && canvasCtx) {
    stepBattleAnimations(battle, dt);
    renderBattleCanvas(canvasCtx, battle, viewW, viewH, heroLookFromEquipped(progress.equipped));
  }
  requestAnimationFrame(loop);
}

window.addEventListener('resize', syncTaskbarIndicator);
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}
restoreUiState();
renderApp();
requestAnimationFrame(loop);
