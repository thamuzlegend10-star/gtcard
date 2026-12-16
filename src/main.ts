import { equipItem, uniqueOwned, unequipItem, unlockCollectionAchievements } from './game/collection';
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
import { ACHIEVEMENTS, BASE_ACHIEVEMENTS, EVENT_SUMMON_ITEMS, GEAR_CATALOG } from './game/gear';
import { COLLECTION_ACHIEVEMENTS } from './game/collection';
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
import type { BattleState, CardDef, GameView, PlayerProgress, WorldCrime } from './game/types';
import {
  getVillainById,
  rollCrimeWaveVillains,
  rollHenchmanVillain,
  VILLAIN_CATALOG,
  type VillainTier,
} from './game/villains';
import { renderBattleCanvas } from './render/canvasRenderer';
import { confettiDone, createConfetti, drawConfetti, stepConfetti } from './render/confetti';
import type { Confetti } from './render/confetti';
import { elementGlyphSvg, tierCrestSvg } from './render/vectorEmblems';
import { attachPointerDrag } from './ui/dragDrop';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('Missing #app root element');

type DeckSubTab = 'fire' | 'ice' | 'muscle' | 'lightning' | 'rare' | 'cosmic' | 'gear';
type ShopSubTab = 'items' | 'gear';
type CodexSubTab = 'rules' | 'villains' | 'trophies';
type VillainFilter = 'ALL' | VillainTier;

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

// Remember which screen, tab and filter you were on, so a refresh puts you back where you were.
// Session storage is cleared when the tab or app is closed, so opening the app fresh starts on World.
const UI_KEY = 'gt_crimefighting_ui_v1';
const VIEWS: GameView[] = ['world', 'deck', 'shop', 'backpack', 'codex'];
const DECK_TABS: DeckSubTab[] = ['fire', 'ice', 'muscle', 'lightning', 'rare', 'cosmic', 'gear'];
function pick<T extends string>(list: readonly T[], v: unknown, fallback: T): T {
  return typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : fallback;
}
function saveUiState(): void {
  try {
    sessionStorage.setItem(
      UI_KEY,
      JSON.stringify({ currentView, deckSubTab, shopSubTab, codexSubTab, villainFilter, bpKind, bpRarity, selectedDeckSlot }),
    );
  } catch {
    /* storage unavailable: nothing to remember */
  }
}
function restoreUiState(): void {
  try {
    const raw = sessionStorage.getItem(UI_KEY);
    if (!raw) return;
    const u = JSON.parse(raw) as Record<string, unknown>;
    currentView = pick(VIEWS, u.currentView, 'world');
    deckSubTab = pick(DECK_TABS, u.deckSubTab, 'fire');
    shopSubTab = pick(['items', 'gear'] as const, u.shopSubTab, 'items');
    codexSubTab = pick(['rules', 'villains', 'trophies'] as const, u.codexSubTab, 'rules');
    villainFilter = pick(['ALL', 'VILLAIN', 'MASTERMIND', 'SUPERVILLAIN', 'EVENT'] as const, u.villainFilter, 'ALL') as VillainFilter;
    bpKind = pick(['all', ...ITEM_KINDS] as const, u.bpKind, 'all') as ItemKind | 'all';
    bpRarity = pick(['all', ...RARITIES] as const, u.bpRarity, 'all') as Rarity | 'all';
    const slot = Number(u.selectedDeckSlot);
    selectedDeckSlot = Number.isInteger(slot) && slot >= 0 && slot < 5 ? slot : 0;
  } catch {
    /* ignore a corrupt value */
  }
}
let battleDrawerOpen = false;
let shopNotice = '';
let bpKind: ItemKind | 'all' = 'all';
let bpRarity: Rarity | 'all' = 'all';
let bpNotice = '';
let currentFps = 60;
let suppressNextClick = false;
const CYCLE_SEEN_KEY = 'gt_crimefighting_cycle_seen_v1';
let showCycleIntro = false;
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
  } catch {
    // Not remembering is fine: the tip just shows again
  }
}

const rng = new SeededRNG(Date.now());
equippedDeck = sanitizeDeck(equippedDeck, progress);

if (worldCrimes.length === 0 && progress.crimeWaves > 0) {
  spawnCrimeWave(false);
}

function isCardUnlocked(card: CardDef): boolean {
  return isCardAvailable(progress, card);
}

/** Swaps out any rare card that has run out, and saves the hand. */
function refreshDeck(): void {
  equippedDeck = sanitizeDeck(equippedDeck, progress);
  saveEquippedDeck(equippedDeck);
}

function spawnCrimeWave(consumeItem = true): void {
  if (consumeItem) {
    if (progress.crimeWaves <= 0) return;
    progress.crimeWaves -= 1;
  }
  const rolled = rollCrimeWaveVillains(rng);
  for (const v of rolled) {
    worldCrimes.push({
      uid: `crime_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      villainId: v.id,
      source: 'crime_wave',
      expiresAtLabel: '24h',
    });
  }
  saveProgress(progress);
  saveWorldCrimes(worldCrimes);
}

function spawnHenchman(): void {
  if (progress.henchmen <= 0) return;
  progress.henchmen -= 1;
  const v = rollHenchmanVillain(rng);
  worldCrimes.push({
    uid: `crime_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    villainId: v.id,
    source: 'henchman',
    expiresAtLabel: '24h',
  });
  saveProgress(progress);
  saveWorldCrimes(worldCrimes);
}

function spawnEventVillain(itemId: string): void {
  const count = progress.eventSummons[itemId] ?? 0;
  const item = EVENT_SUMMON_ITEMS.find((i) => i.id === itemId);
  if (!item || count <= 0) return;
  progress.eventSummons[itemId] = count - 1;
  worldCrimes.push({
    uid: `crime_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    villainId: item.villainId,
    source: item.villainId === 'hr_geiger' ? 'geiger' : 'event_summon',
    expiresAtLabel: '24h',
  });
  saveProgress(progress);
  saveWorldCrimes(worldCrimes);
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

function renderHeader(): string {
  const rank = getPlayerXpRank(progress.xp);
  return `
    <header class="gt-dialog gt-header">
      <div class="brand">
        <h1>GT CRIMEFIGHTING</h1>
      </div>

      <div class="hud-stats">
        <span class="stat-pill stat-gems" title="${progress.gems} gems">${formatCount(progress.gems)} GEMS</span>
        <span class="stat-pill hide-mobile" title="${progress.xp} XP">${formatCount(progress.xp)} XP · ${escapeHtml(rank)}</span>
        <span class="stat-pill hide-mobile" title="${progress.wins} wins">${formatCount(progress.wins)} WINS</span>
        <span class="fps-badge hide-mobile" id="fps-badge">${currentFps} FPS</span>
        <button class="btn btn-sm" id="btn-save-code" aria-label="Save code: back up or restore your progress"><span class="lbl-long">SAVE CODE</span><span class="lbl-short">CODE</span></button>
        <button class="btn btn-sm" id="btn-sfx" aria-pressed="${!sfx.muted}" aria-label="Sound effects ${!sfx.muted ? 'on' : 'off'}"><span class="lbl-long">${!sfx.muted ? 'SFX: ON' : 'SFX: OFF'}</span><span class="lbl-short">${!sfx.muted ? 'SFX' : 'MUTED'}</span></button>
      </div>
    </header>
  `;
}

function renderTaskbar(): string {
  const tabs: { id: GameView; label: string }[] = [
    { id: 'world', label: `WORLD<span class="tab-count"> (${worldCrimes.length})</span>` },
    { id: 'deck', label: 'DECK<span class="lbl-long"> & GEAR</span>' },
    { id: 'shop', label: 'SHOP' },
    { id: 'backpack', label: 'BACKPACK' },
    { id: 'codex', label: 'GUIDE &amp; ACHIEVEMENTS' },
  ];
  return `
    <footer class="gt-taskbar" aria-label="Main bar">
      <div class="taskbar-left">
        <div class="taskbar-dock" role="tablist" aria-label="Main navigation">
          <div class="taskbar-indicator" id="taskbar-indicator"></div>
          ${tabs
            .map(
              (t) =>
                `<button class="taskbar-tab ${currentView === t.id ? 'active' : ''}" role="tab" aria-selected="${currentView === t.id}" data-nav="${t.id}">${t.label}</button>`,
            )
            .join('')}
        </div>
      </div>
      <div class="taskbar-right">
        <span class="stat-pill" title="${progress.crimeWaves} crime waves">WAVES: ${formatCount(progress.crimeWaves)}</span>
        <span class="stat-pill" title="${progress.henchmen} henchmen">HENCHMEN: ${formatCount(progress.henchmen)}</span>
        <button class="btn btn-primary btn-sm" data-nav="world">PLAY</button>
      </div>
    </footer>
  `;
}

function renderWorldView(): string {
  const playerHpBonus = progress.equippedPlayerHpGear ? 2 : 0;
  const villainDebuff = progress.equippedVillainDebuffGear ? 2 : 0;
  const ownedSummons = EVENT_SUMMON_ITEMS.filter((i) => (progress.eventSummons[i.id] ?? 0) > 0);

  return `
    <main class="view-panel view-animate">
      <section class="gt-dialog loadout-strip">
        <div class="loadout-items">
          <span class="stat-pill stat-tile tile-life"><span class="stat-label">HERO LIFE</span><span class="stat-value">${10 + playerHpBonus}</span></span>
          <span class="stat-pill stat-tile tile-xp only-mobile" title="${progress.xp} XP"><span class="stat-label">XP</span><span class="stat-value">${formatCount(progress.xp)}</span></span>
          ${villainDebuff ? `<span class="stat-pill">VILLAIN -2 LIFE</span>` : ''}
          ${equippedDeck
            .map((id) => {
              const c = getCardById(id);
              return `<span class="mini-card-tag" style="border-color:${ELEMENTS[c.element].color}">${elementGlyphSvg(c.element, 14)}${escapeHtml(c.name)}</span>`;
            })
            .join('')}
        </div>
        <button class="btn btn-sm" data-nav="deck">EDIT HAND<span class="lbl-long"> & GEAR</span></button>
      </section>

      <section class="gt-dialog view-panel">
        <div class="section-bar">
          <h2>CRIMES IN PROGRESS (${worldCrimes.length})</h2>
          <div class="action-row">
            <button class="btn btn-primary btn-sm" id="btn-use-crime-wave" ${progress.crimeWaves <= 0 ? 'disabled' : ''}>
              USE CRIME WAVE (${formatCount(progress.crimeWaves)})
            </button>
            <button class="btn btn-sm" id="btn-use-henchman" ${progress.henchmen <= 0 ? 'disabled' : ''}>
              USE HENCHMAN (${formatCount(progress.henchmen)})
            </button>
            ${ownedSummons
              .map(
                (s) =>
                  `<button class="btn btn-sm" data-summon="${s.id}">SUMMON ${escapeHtml(s.name.toUpperCase())} (${progress.eventSummons[s.id]})</button>`,
              )
              .join('')}
          </div>
        </div>

        ${
          worldCrimes.length === 0
            ? `<div class="codex-box crime-empty">
                <h3>No Active Villains in World</h3>
                <p class="muted">Use a <strong>Crime Wave</strong> (spawns 4 villains), a <strong>Henchman</strong> (spawns 1), or visit the <strong>SHOP</strong> to get more.</p>
              </div>`
            : `<div class="crime-grid">
                ${worldCrimes
                  .map((crime) => {
                    const v = getVillainById(crime.villainId);
                    const effectiveHp = Math.max(4, v.maxHp - villainDebuff);
                    const handPreview =
                      v.hand === 'random5'
                        ? `<span class="mini-card-tag">5 Random Cards</span>`
                        : v.hand
                            .map((id) => {
                              const c = getCardById(id);
                              return `<span class="mini-card-tag" style="border-color:${ELEMENTS[c.element].color}">${elementGlyphSvg(c.element, 14)}${escapeHtml(c.name)}</span>`;
                            })
                            .join('');
                    return `
                      <article class="crime-card">
                        <div class="crime-card-head">
                          <span class="tier-crest crest-${v.tier.toLowerCase()}">${tierCrestSvg(v.tier, 44)}</span>
                          <h3 class="crime-card-title">${escapeHtml(v.name)}</h3>
                          <span class="tier-pill">${v.tier} · ${effectiveHp} HP</span>
                        </div>
                        <div class="crime-hand-list">${handPreview}</div>
                        <p class="muted">${escapeHtml(v.strategyHint)}</p>
                        ${smartnessNote(v.tier)}
                        <button class="btn btn-primary btn-sm" data-fight="${crime.uid}">FIGHT VILLAIN</button>
                      </article>
                    `;
                  })
                  .join('')}
              </div>`
        }
      </section>
    </main>
  `;
}

function smartnessNote(tier: VillainTier): string {
  const mult = gemMultiplier(tier);
  if (smartness(tier) === 0) return '';
  const how = smartness(tier) >= 0.8 ? 'Reads your moves well' : 'Sometimes reads your moves';
  return `<p class="smart-note">${how} · Gems x${mult}</p>`;
}

function renderDeckView(): string {
  const subTabs: { id: DeckSubTab; label: string }[] = [
    { id: 'fire', label: 'FIRE' },
    { id: 'ice', label: 'ICE' },
    { id: 'muscle', label: 'MUSCLE' },
    { id: 'lightning', label: 'LIGHTNING' },
    { id: 'rare', label: 'RARE (9)' },
    { id: 'cosmic', label: 'COSMIC (5)' },
    { id: 'gear', label: `GEAR (${progress.unlockedGear.length})` },
  ];

  const filteredCards = CARD_CATALOG.filter((c) => {
    if (deckSubTab === 'rare') return c.rarity === 'rare';
    if (deckSubTab === 'cosmic') return c.rarity === 'cosmic';
    return c.rarity === 'regular' && c.element === deckSubTab;
  });

  return `
    <main class="view-panel view-animate">
      <section class="gt-dialog view-panel">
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
                return `
                  <button class="slot-card ${selectedDeckSlot === idx ? 'selected' : ''}" data-rarity="${c.rarity}" aria-pressed="${selectedDeckSlot === idx}" data-slot="${idx}" style="--el-color:${meta.color}">
                    <span class="slot-num">${idx + 1}</span>
                    <span class="slot-glyph" aria-hidden="true">${elementGlyphSvg(c.element, 16)}</span>
                    <div class="slot-text">
                      <div class="slot-name">${softHyphenate(escapeHtml(c.name))}</div>
                      <div class="slot-meta">${elementGlyphSvg(c.element, 14)} ${meta.label} · ${c.isPassive ? 'PASSIVE' : `CD ${c.cooldown}`}</div>
                    </div>
                  </button>
                `;
              })
              .join('')}
            ${(() => {
              const c = getCardById(equippedDeck[selectedDeckSlot]);
              const meta = ELEMENTS[c.element];
              const recharge = c.isPassive ? 'PASSIVE' : `RECHARGE: ${c.cooldown} TURN${c.cooldown > 1 ? 'S' : ''}`;
              return `<div class="hand-focus" data-rarity="${c.rarity}" style="--el-color:${meta.color}">
                <div class="hf-band">
                  <span class="hf-glyph" aria-hidden="true">${elementGlyphSvg(c.element, 26)}</span>
                  <span class="hf-slot">SLOT ${selectedDeckSlot + 1}</span>
                  <span class="hf-el">${meta.label}</span>
                </div>
                <h3 class="hf-name">${escapeHtml(c.name)}</h3>
                <p class="hf-info">${escapeHtml(c.info)}</p>
                <div class="hf-foot"><span class="hf-tag">${c.rarity === 'rare' ? 'RARE · ONE USE' : c.rarity === 'cosmic' ? 'COSMIC' : 'REGULAR'}</span><span>${recharge}</span></div>
              </div>`;
            })()}
          </div>

          <div class="armory-panel">
            ${tabPicker('deck', 'CATEGORY', subTabs.map((t) => ({ id: t.id, label: t.label })), deckSubTab, 'data-deck-tab')}

            ${
              deckSubTab === 'gear'
                ? progress.unlockedGear.length === 0
                  ? `<div class="codex-box">
                      <h3>No Gear Owned</h3>
                      <p class="muted">Visit the <strong>SHOP</strong> to buy Crown (+2 Life), Macho Mustache (-2 Villain Life), Super-Dragon Mask (+200 XP), or BBQ Bacon Burger (+100 Gems).</p>
                    </div>`
                  : `<div class="action-row" style="flex-direction:column; align-items:stretch;">
                      ${progress.unlockedGear
                        .map((gid) => {
                          const g = GEAR_CATALOG.find((x) => x.id === gid);
                          if (!g) return '';
                          const equipped =
                            progress.equippedPlayerHpGear === g.id ||
                            progress.equippedVillainDebuffGear === g.id ||
                            (g.slot === 'xp_mask' && progress.equippedMask) ||
                            (g.slot === 'gem_burger' && progress.equippedBurger);
                          return `
                            <div class="gear-row">
                              <div>
                                <strong>${escapeHtml(g.name)}</strong>
                                <div class="muted">${escapeHtml(g.description)}</div>
                              </div>
                              <button class="btn btn-sm ${equipped ? 'btn-primary' : ''}" data-toggle-gear="${g.id}">
                                ${equipped ? 'EQUIPPED' : 'EQUIP'}
                              </button>
                            </div>
                          `;
                        })
                        .join('')}
                    </div>`
                : `<div class="armory-grid">
                    ${filteredCards
                      .map((card) => {
                        const unlocked = isCardUnlocked(card);
                        const copies = ownedCopies(progress, card.id);
                        const meta = ELEMENTS[card.element];
                        const inHand = equippedDeck.includes(card.id);
                        const inOtherSlot = inHand && equippedDeck[selectedDeckSlot] !== card.id;
                        const canSelect = unlocked && !inOtherSlot;
                        return `
                          <button style="--el-color:${meta.color}" class="armory-card ${canSelect ? '' : 'locked'} ${inHand ? 'in-deck' : ''}"
                            data-rarity="${card.rarity}" data-armory-card="${card.id}" ${canSelect ? '' : 'disabled'}>
                            <div class="armory-top">
                              <span class="el-dot" style="--el-color:${meta.color}">${elementGlyphSvg(card.element, 18)}</span>
                              <span class="armory-name">${escapeHtml(card.name)}</span>
                              <span class="rarity-pill">${card.rarity}</span>
                            </div>
                            <div class="armory-desc">${escapeHtml(card.info)}</div>
                            <div class="armory-meta">
                              ${
                                !unlocked
                                  ? `${card.rarity === 'rare' ? 'NONE LEFT' : 'LOCKED'} · Drop: ${escapeHtml(card.dropSource ?? 'Shop')}`
                                  : inOtherSlot
                                    ? 'ALREADY IN DECK (NO DUPLICATES)'
                                    : card.rarity === 'rare'
                                      ? `ONE-USE · ${formatCount(copies)} LEFT`
                                    : card.isPassive
                                      ? 'PASSIVE IN HAND'
                                      : `RECHARGE: ${card.cooldown} TURN${card.cooldown > 1 ? 'S' : ''}`
                              }
                            </div>
                          </button>
                        `;
                      })
                      .join('')}
                  </div>`
            }
          </div>
        </div>
      </section>
    </main>
  `;
}

function renderBackpackView(): string {
  const total = ITEM_CATALOG.length;
  const owned = uniqueOwned(progress);
  const slots = ITEM_KINDS.map((kind) => {
    const item = progress.equipped[kind] ? getItemById(progress.equipped[kind]!) : undefined;
    return `<div class="bp-slot${item ? ' filled' : ''}">
      <span class="bp-slot-kind">${KIND_LABEL[kind]}</span>
      <span class="bp-slot-name">${item ? escapeHtml(item.name) : 'Empty'}</span>
    </div>`;
  }).join('');
  const kindTabs = tabPicker(
    'bpKind',
    'TYPE',
    (['all', ...ITEM_KINDS] as const).map((k) => ({ id: k, label: k === 'all' ? 'ALL' : KIND_LABEL[k] })),
    bpKind,
    'data-bp-kind',
  );
  const rarityTabs = tabPicker(
    'bpRarity',
    'RARITY',
    (['all', ...RARITIES] as const).map((r) => ({ id: r, label: r === 'all' ? 'ALL' : RARITY_LABEL[r] })),
    bpRarity,
    'data-bp-rarity',
  );
  const shown = filterItems(ITEM_CATALOG, bpKind, bpRarity);
  const count = (id: string) => progress.backpack[id] ?? 0;
  const sorted = [...shown].sort((a, b) => Number(count(b.id) > 0) - Number(count(a.id) > 0));
  const cards = sorted
    .map((item) =>
      renderItemCard(item, { count: count(item.id), equipped: progress.equipped[item.kind] === item.id }),
    )
    .join('');
  return `
    <main class="view-panel view-animate">
      <section class="gt-dialog view-panel">
        <div class="section-bar">
          <h2>BACKPACK</h2>
          <span class="stamp bp-progress">${owned}/${total} COLLECTED</span>
        </div>
        ${bpNotice ? `<div class="codex-box"><strong>${escapeHtml(bpNotice)}</strong></div>` : ''}
        <div class="bp-slots" aria-label="Equipped items">${slots}</div>
        ${
          owned === 0
            ? `<div class="crime-empty bp-empty"><h3>Your backpack is empty</h3><p class="muted">Win battles to collect items. Villains drop hair, masks, suits, capes, weapons and badges.</p></div>`
            : ''
        }
        <div class="bp-filters">
          ${kindTabs}
          ${rarityTabs}
        </div>
        <div class="bp-grid">${cards}</div>
      </section>
    </main>
  `;
}

function renderShopView(): string {
  return `
    <main class="view-panel view-animate">
      <section class="gt-dialog view-panel">
        <div class="section-bar">
          <h2>CRIMEFIGHTING SHOP</h2>
          <div class="sub-tabs">
            <button class="sub-tab ${shopSubTab === 'items' ? 'active' : ''}" data-shop-tab="items">PACKS & SUMMONS</button>
            <button class="sub-tab ${shopSubTab === 'gear' ? 'active' : ''}" data-shop-tab="gear">GEAR</button>
          </div>
        </div>

        ${shopNotice ? `<div class="codex-box"><strong>${escapeHtml(shopNotice)}</strong></div>` : ''}

        ${
          shopSubTab === 'items'
            ? `<div class="shop-grid">
                <div class="shop-item">
                  <div>
                    <h3>Crime Wave</h3>
                    <p class="muted">Calls 4 random villains into your world.</p>
                  </div>
                  <button class="btn btn-primary btn-sm" data-buy="crime_wave" ${progress.gems < 500 ? 'disabled' : ''}>BUY — 500 GEMS</button>
                </div>

                <div class="shop-item">
                  <div>
                    <h3>Henchman</h3>
                    <p class="muted">Spawns 1 random villain in your world.</p>
                  </div>
                  <button class="btn btn-primary btn-sm" data-buy="henchman" ${progress.gems < 150 ? 'disabled' : ''}>BUY — 150 GEMS</button>
                </div>

                <div class="shop-item">
                  <div>
                    <h3>Crime Wave Pack</h3>
                    <p class="muted">Includes 1 Crime Wave, 1 Henchman, and 1 random Rare (one-use) or new Cosmic card.</p>
                  </div>
                  <button class="btn btn-primary btn-sm" data-buy="crime_wave_pack" ${progress.gems < 5000 ? 'disabled' : ''}>BUY — 5,000 GEMS</button>
                </div>

                ${EVENT_SUMMON_ITEMS.map(
                  (item) => `
                    <div class="shop-item">
                      <div>
                        <h3>${escapeHtml(item.name)}</h3>
                        <p class="muted">${escapeHtml(item.description)}</p>
                      </div>
                      <button class="btn btn-sm" data-buy-summon="${item.id}" ${progress.gems < item.costGems ? 'disabled' : ''}>
                        BUY — ${item.costGems} GEMS (OWNED: ${formatCount(progress.eventSummons[item.id] ?? 0)})
                      </button>
                    </div>
                  `,
                ).join('')}
              </div>`
            : `<div class="shop-grid">
                ${GEAR_CATALOG.map((g) => {
                  const owned = progress.unlockedGear.includes(g.id);
                  return `
                    <div class="shop-item">
                      <div>
                        <h3>${escapeHtml(g.name)}</h3>
                        <p class="muted">${escapeHtml(g.description)}</p>
                      </div>
                      <button class="btn btn-sm ${owned ? '' : 'btn-primary'}" data-buy-gear="${g.id}" ${owned || progress.gems < g.costGems ? 'disabled' : ''}>
                        ${owned ? 'OWNED' : `BUY — ${g.costGems} GEMS`}
                      </button>
                    </div>
                  `;
                }).join('')}
              </div>`
        }
      </section>
    </main>
  `;
}

function achCard(a: { id: string; name: string; description: string }): string {
  const done = progress.achievements.includes(a.id);
  return `
    <div class="ach-card ${done ? 'unlocked' : ''}">
      <strong>${escapeHtml(a.name)}</strong>${done ? '<span class="stamp ach-stamp">EARNED</span>' : ''}
      <div class="muted">${escapeHtml(a.description)}</div>
    </div>
  `;
}

function renderCodexView(): string {
  const filteredVillains =
    villainFilter === 'ALL'
      ? VILLAIN_CATALOG
      : VILLAIN_CATALOG.filter((v) => v.tier === villainFilter);

  return `
    <main class="view-panel view-animate">
      <section class="gt-dialog view-panel">
        <div class="section-bar">
          <h2>CRIMEFIGHTING GUIDE</h2>
          <div class="sub-tabs">
            <button class="sub-tab ${codexSubTab === 'rules' ? 'active' : ''}" data-codex-tab="rules">RULES</button>
            <button class="sub-tab ${codexSubTab === 'villains' ? 'active' : ''}" data-codex-tab="villains">VILLAINS (19)</button>
            <button class="sub-tab ${codexSubTab === 'trophies' ? 'active' : ''}" data-codex-tab="trophies">ACHIEVEMENTS (${progress.achievements.length}/${ACHIEVEMENTS.length})</button>
          </div>
        </div>

        ${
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
                      (v) => `
                        <article class="crime-card">
                          <div class="crime-card-head">
                            <span class="tier-crest crest-${v.tier.toLowerCase()}">${tierCrestSvg(v.tier, 44)}</span>
                          <h3 class="crime-card-title">${escapeHtml(v.name)}</h3>
                            <span class="tier-pill">${v.tier} · ${v.maxHp} HP</span>
                          </div>
                          <div class="muted">${v.xpReward} XP${v.rareDropCardId ? ` · Drop: ${escapeHtml(getCardById(v.rareDropCardId).name)}` : ''}${v.eventWeek ? ` · ${escapeHtml(v.eventWeek)}` : ''}</div>
                          <div class="crime-hand-list">
                            ${
                              v.hand === 'random5'
                                ? `<span class="mini-card-tag">5 Random Cards</span>`
                                : v.hand.map((id) => `<span class="mini-card-tag">${escapeHtml(getCardById(id).name)}</span>`).join('')
                            }
                          </div>
                          <p class="muted">${escapeHtml(v.strategyHint)}</p>
                        </article>
                      `,
                    )
                    .join('')}
                </div>`
              : `<div class="codex-box">
                  <h3>Achievements (${progress.achievements.filter((id) => BASE_ACHIEVEMENTS.some((a) => a.id === id)).length}/${BASE_ACHIEVEMENTS.length})</h3>
                  <div class="ach-grid">
                    ${BASE_ACHIEVEMENTS.map(achCard).join('')}
                  </div>
                </div>
                <div class="codex-box">
                  <h3>Collection (${progress.achievements.filter((id) => COLLECTION_ACHIEVEMENTS.some((a) => a.id === id)).length}/${COLLECTION_ACHIEVEMENTS.length})</h3>
                  <div class="ach-grid">
                    ${COLLECTION_ACHIEVEMENTS.map(achCard).join('')}
                  </div>
                </div>`
        }
      </section>
    </main>
  `;
}

function renderBattleView(): string {
  if (!battle) return '';
  const playable = getPlayableSlots(battle.player, battle.villain);
  const canPlayAny = playable.length > 0;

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
              <div class="drawer-wheel">
                <strong>ELEMENT CYCLE</strong>
                ${renderCycleWheel()}
              </div>
              <div class="log-box">
                ${battle.log.map((l) => `<div>${escapeHtml(l)}</div>`).join('')}
              </div>
            </div>`
          : ''
      }

      <section class="gt-dialog battle-hand-wrap">
        <div class="battle-notice">
          <span class="turn-prompt">${battle.phase === 'fighting' ? `YOUR TURN · TURN ${battle.turn}` : ''}</span>
          <span class="battle-hint">PICK A CARD (KEYS 1–5) · HOLD A CARD FOR INFO</span>
          ${
            !canPlayAny && battle.phase === 'fighting'
              ? `<button class="btn btn-primary btn-sm" id="btn-pass-turn">PASS TURN (NO PLAYABLE CARDS)</button>`
              : ''
          }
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
                </button>
              `;
            })
            .join('')}
        </div>
      </section>
    </main>
    ${showCycleIntro && !battle.summary ? renderCycleIntro() : ''}
    ${battle.summary ? renderSummaryModal() : ''}
  `;
}

function renderCycleIntro(): string {
  return `
    <div class="modal-backdrop">
      <div class="gt-dialog modal-card cycle-intro" role="dialog" aria-modal="true" aria-labelledby="cycle-title">
        <h2 id="cycle-title">WIN THE ELEMENT FIGHT</h2>
        ${renderCycleWheel()}
        <p class="muted">An arrow points at the element it beats. Play the winner and your hit lands while theirs is cancelled. Same element clashes. Open LOG to see this again.</p>
        <button class="btn btn-primary" id="btn-cycle-ok">GOT IT</button>
      </div>
    </div>`;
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
  const title =
    s.outcome === 'victory'
      ? `VICTORY! ${escapeHtml(s.villainName.toUpperCase())} DEFEATED!`
      : s.outcome === 'fled'
        ? 'RAN AWAY'
        : 'DEFEATED!';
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
                 ${
                   s.itemDrops.length > 0
                     ? `<div class="summary-items"><strong>Items:</strong>${renderItemDropList(s.itemDrops)}</div>`
                     : ''
                 }
                 ${
                   s.newAchievements.length > 0
                     ? `<div><strong>New Achievements:</strong> ${s.newAchievements.map(escapeHtml).join(', ')}</div>`
                     : ''
                 }`
              : `<div>Your Hero reached 0 Life or fled the fight. Adjust your 5-card hand or gear and try again!</div>`
          }
        </div>
        ${
          s.usedUpCards.length > 0
            ? `<p class="muted used-up"><strong>Used up:</strong> ${s.usedUpCards.map((id) => escapeHtml(getCardById(id).name)).join(', ')} (rare cards are one-use)</p>`
            : ''
        }
        <div class="action-row">
          <button class="btn btn-primary" id="btn-finish-battle">RETURN TO WORLD</button>
        </div>
      </div>
    </div>
  `;
}

let resizeObserver: ResizeObserver | null = null;
let canvasEl: HTMLCanvasElement | null = null;
let canvasCtx: CanvasRenderingContext2D | null = null;
let viewW = 1100;
let viewH = 340;

function attachCanvas(): void {
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
  canvasEl = document.querySelector<HTMLCanvasElement>('#game-canvas');
  if (!canvasEl) {
    canvasCtx = null;
    return;
  }
  canvasCtx = canvasEl.getContext('2d');
  const wrap = canvasEl.parentElement;
  if (!wrap) return;

  const syncSize = () => {
    if (!canvasEl || !wrap) return;
    const rect = wrap.getBoundingClientRect();
    viewW = Math.max(320, Math.floor(rect.width));
    viewH = Math.max(180, Math.floor(rect.height));
    const dpr = window.devicePixelRatio || 1;
    canvasEl.width = Math.floor(viewW * dpr);
    canvasEl.height = Math.floor(viewH * dpr);
    if (canvasCtx) {
      canvasCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  };

  syncSize();
  resizeObserver = new ResizeObserver(syncSize);
  resizeObserver.observe(wrap);
}

function wireEvents(): void {
  document.querySelectorAll<HTMLElement>('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => {
      const target = el.dataset.nav as GameView;
      if (target) {
        currentView = target;
        shopNotice = '';
        bpNotice = '';
        renderApp();
      }
    });
  });

  // Closing: play a short collapse first, then let the real click through.
  const closeThen = (el: HTMLElement): ((ev: Event) => void) => (ev) => {
    const picker = el.closest<HTMLElement>('.tab-picker');
    if (!picker || !picker.classList.contains('open') || el.dataset.closeDone === '1') {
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
  document.querySelectorAll<HTMLElement>('.picker-list .sub-tab, .picker-toggle').forEach((el) => {
    el.addEventListener('click', closeThen(el), true);
  });
  document.querySelectorAll<HTMLElement>('.picker-list .sub-tab').forEach((el) => {
    el.addEventListener('click', () => openPickers.clear());
  });
  document.querySelectorAll<HTMLElement>('[data-picker]').forEach((el) => {
    el.addEventListener('click', () => {
      const g = el.dataset.picker ?? '';
      if (openPickers.has(g)) openPickers.delete(g);
      else openPickers.add(g);
      renderApp();
      if (openPickers.has(g)) {
        document.querySelector<HTMLElement>('.tab-picker.open .picker-list')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    });
  });

  const afterBackpackChange = (): void => {
    const unlocked = unlockCollectionAchievements(progress);
    bpNotice = unlocked.length > 0 ? `Achievement unlocked: ${unlocked.map((a) => a.name).join(', ')}` : '';
    saveProgress(progress);
    renderApp();
  };
  document.querySelectorAll<HTMLElement>('[data-bp-kind]').forEach((el) => {
    el.addEventListener('click', () => {
      bpKind = (el.dataset.bpKind as ItemKind | 'all') ?? 'all';
      renderApp();
    });
  });
  document.querySelectorAll<HTMLElement>('[data-bp-rarity]').forEach((el) => {
    el.addEventListener('click', () => {
      bpRarity = (el.dataset.bpRarity as Rarity | 'all') ?? 'all';
      renderApp();
    });
  });
  document.querySelectorAll<HTMLElement>('[data-equip]').forEach((el) => {
    el.addEventListener('click', () => {
      if (equipItem(progress, el.dataset.equip ?? '')) afterBackpackChange();
    });
  });
  document.querySelectorAll<HTMLElement>('[data-unequip]').forEach((el) => {
    el.addEventListener('click', () => {
      unequipItem(progress, el.dataset.unequip as ItemKind);
      afterBackpackChange();
    });
  });

  document.querySelectorAll<HTMLElement>('[data-deck-tab]').forEach((el) => {
    el.addEventListener('click', () => {
      deckSubTab = (el.dataset.deckTab as DeckSubTab) ?? 'fire';
      renderApp();
    });
  });

  document.querySelectorAll<HTMLElement>('[data-shop-tab]').forEach((el) => {
    el.addEventListener('click', () => {
      shopSubTab = (el.dataset.shopTab as ShopSubTab) ?? 'items';
      renderApp();
    });
  });

  document.querySelectorAll<HTMLElement>('[data-codex-tab]').forEach((el) => {
    el.addEventListener('click', () => {
      codexSubTab = (el.dataset.codexTab as CodexSubTab) ?? 'rules';
      renderApp();
    });
  });

  document.querySelectorAll<HTMLElement>('[data-v-filter]').forEach((el) => {
    el.addEventListener('click', () => {
      villainFilter = (el.dataset.vFilter as VillainFilter) ?? 'ALL';
      renderApp();
    });
  });

  document.querySelector('#btn-save-code')?.addEventListener('click', openSaveCode);
  document.querySelector('#btn-sfx')?.addEventListener('click', () => {
    sfx.muted = !sfx.muted;
    renderApp();
  });

  document.querySelector('#btn-use-crime-wave')?.addEventListener('click', () => {
    spawnCrimeWave(true);
    sfx.playCombo();
    renderApp();
  });

  document.querySelector('#btn-use-henchman')?.addEventListener('click', () => {
    spawnHenchman();
    sfx.playHit(false);
    renderApp();
  });

  document.querySelectorAll<HTMLElement>('[data-summon]').forEach((el) => {
    el.addEventListener('click', () => {
      if (el.dataset.summon) {
        spawnEventVillain(el.dataset.summon);
        sfx.playCombo();
        renderApp();
      }
    });
  });

  document.querySelectorAll<HTMLElement>('[data-fight]').forEach((el) => {
    el.addEventListener('click', () => {
      if (el.dataset.fight) startCrimeFight(el.dataset.fight);
    });
  });

  document.querySelectorAll<HTMLElement>('[data-toggle-gear]').forEach((el) => {
    el.addEventListener('click', () => {
      const gid = el.dataset.toggleGear;
      const g = GEAR_CATALOG.find((x) => x.id === gid);
      if (!g) return;
      if (g.slot === 'player_hp') {
        progress.equippedPlayerHpGear = progress.equippedPlayerHpGear === g.id ? null : g.id;
      } else if (g.slot === 'villain_debuff') {
        progress.equippedVillainDebuffGear =
          progress.equippedVillainDebuffGear === g.id ? null : g.id;
      } else if (g.slot === 'xp_mask') {
        progress.equippedMask = !progress.equippedMask;
      } else if (g.slot === 'gem_burger') {
        progress.equippedBurger = !progress.equippedBurger;
      }
      saveProgress(progress);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLElement>('[data-slot]').forEach((el) => {
    el.addEventListener('click', () => {
      if (suppressNextClick) return;
      selectedDeckSlot = Number(el.dataset.slot ?? 0);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLElement>('[data-armory-card]').forEach((el) => {
    el.addEventListener('click', () => {
      if (suppressNextClick) return;
      const id = el.dataset.armoryCard;
      if (!id) return;
      if (equippedDeck.some((cid, idx) => cid === id && idx !== selectedDeckSlot)) return;
      equippedDeck[selectedDeckSlot] = id;
      saveEquippedDeck(equippedDeck);
      selectedDeckSlot = (selectedDeckSlot + 1) % 5;
      renderApp();
    });
  });

  document.querySelectorAll<HTMLElement>('[data-buy]').forEach((el) => {
    el.addEventListener('click', () => {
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
        // Rare cards can be won again and again (one-use); a cosmic card only once.
        const prizes = CARD_CATALOG.filter(
          (c) => c.rarity === 'rare' || (c.rarity === 'cosmic' && !progress.unlockedCards.includes(c.id)),
        );
        const reward = rng.pick(prizes);
        if (reward.rarity === 'rare') addRareCopy(progress, reward.id);
        else progress.unlockedCards.push(reward.id);
        shopNotice = `Crime Wave Pack opened! +1 Crime Wave, +1 Henchman, and ${reward.name}${reward.rarity === 'rare' ? ' (one-use)' : ''}!`;
      }
      saveProgress(progress);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLElement>('[data-buy-summon]').forEach((el) => {
    el.addEventListener('click', () => {
      const item = EVENT_SUMMON_ITEMS.find((i) => i.id === el.dataset.buySummon);
      if (!item || progress.gems < item.costGems) return;
      progress.gems -= item.costGems;
      progress.eventSummons[item.id] = (progress.eventSummons[item.id] ?? 0) + 1;
      shopNotice = `Purchased ${item.name}! Summon them in the WORLD tab.`;
      saveProgress(progress);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLElement>('[data-buy-gear]').forEach((el) => {
    el.addEventListener('click', () => {
      const g = GEAR_CATALOG.find((x) => x.id === el.dataset.buyGear);
      if (!g || progress.gems < g.costGems || progress.unlockedGear.includes(g.id)) return;
      progress.gems -= g.costGems;
      progress.unlockedGear.push(g.id);
      shopNotice = `Purchased ${g.name}! Equip it in DECK & GEAR.`;
      saveProgress(progress);
      renderApp();
    });
  });

  document.querySelector('#btn-toggle-drawer')?.addEventListener('click', () => {
    battleDrawerOpen = !battleDrawerOpen;
    renderApp();
  });

  document.querySelector('#btn-flee')?.addEventListener('click', () => {
    if (!battle) return;
    fleeBattle(battle, progress);
    saveProgress(progress);
    renderApp();
  });

  document.querySelector('#btn-cycle-ok')?.addEventListener('click', () => {
    showCycleIntro = false;
    markCycleSeen();
    renderApp();
  });

  document.querySelector('#btn-pass-turn')?.addEventListener('click', () => {
    if (!battle || battle.phase !== 'fighting') return;
    playTurn(battle, -1, progress, rng);
    saveProgress(progress);
    renderApp();
  });

  wireCardInfoHold();

  document.querySelectorAll<HTMLElement>('[data-play-slot]').forEach((el) => {
    el.addEventListener('click', () => {
      if (suppressNextClick || !battle || battle.phase !== 'fighting') return;
      const slot = Number(el.dataset.playSlot);
      if (!Number.isNaN(slot)) {
        playTurn(battle, slot, progress, rng);
        saveProgress(progress);
        renderApp();
      }
    });
  });

  document.querySelector('#btn-finish-battle')?.addEventListener('click', () => {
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

/** Hold a card in battle to read what it does. A short tap still plays it. */
function wireCardInfoHold(): void {
  const box = document.querySelector<HTMLElement>('#card-info');
  if (!box) return;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  document.querySelectorAll<HTMLElement>('[data-play-slot]').forEach((el) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let x0 = 0;
    let y0 = 0;
    const cancel = () => {
      if (timer) clearTimeout(timer);
      timer = undefined;
    };
    el.addEventListener('pointerdown', (e) => {
      x0 = e.clientX;
      y0 = e.clientY;
      cancel();
      timer = setTimeout(() => {
        timer = undefined;
        box.textContent = el.dataset.info ?? '';
        box.hidden = false;
        suppressNextClick = true;
        if (hideTimer) clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
          box.hidden = true;
        }, 4000);
        setTimeout(() => {
          suppressNextClick = false;
        }, 700);
      }, 450);
    });
    el.addEventListener('pointermove', (e) => {
      if (Math.hypot(e.clientX - x0, e.clientY - y0) > 8) cancel();
    });
    el.addEventListener('pointerup', cancel);
    el.addEventListener('pointercancel', cancel);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  });
}

/** Phones: only one row shows the current choice; tapping opens the full list. Desktop: plain pill row. */
const openPickers = new Set<string>();
function tabPicker(
  group: string,
  title: string,
  options: { id: string; label: string }[],
  activeId: string,
  attr: string,
): string {
  const open = openPickers.has(group);
  const active = options.find((o) => o.id === activeId) ?? options[0];
  const list = options
    .map(
      (o) =>
        `<button class="sub-tab ${o.id === activeId ? 'active' : ''}" ${attr}="${o.id}" aria-pressed="${o.id === activeId}">${o.label}</button>`,
    )
    .join('');
  return `<div class="tab-picker ${open ? 'open' : ''}">
    <button class="picker-toggle" data-picker="${group}" aria-expanded="${open}"><span class="picker-title">${title}</span><span class="picker-value">${active.label}</span><span class="picker-chev" aria-hidden="true"></span></button>
    <div class="sub-tabs picker-list" aria-label="${title}">${list}</div>
  </div>`;
}

const VIEW_ORDER: GameView[] = ['world', 'deck', 'shop', 'backpack', 'codex'];
let confetti: Confetti | null = null;
const confettiShown = new WeakSet<object>();

function motionAllowed(): boolean {
  return typeof matchMedia !== 'function' || !matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Entering a fight: two diagonal slabs slam in with the names, a VS burst pops, then everything wipes off. */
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

let lastRenderedView: GameView | null = null;
function renderApp(): void {
  if (!app) return;
  // Re-rendering rebuilds the page; keep the scroll position when staying on the same screen.
  const keepY = lastRenderedView === currentView ? (document.querySelector<HTMLElement>('.gt-dialog.view-panel')?.scrollTop ?? 0) : 0;
  const enteringBattle = currentView === 'battle' && lastRenderedView !== null && lastRenderedView !== 'battle';
  if (currentView === 'battle' && battle) {
    app.innerHTML = renderBattleView();
    app.classList.remove('rerender');
    attachCanvas();
    if (enteringBattle && motionAllowed()) showVsBanner(battle);
    if (battle.summary && battle.summary.outcome === 'victory' && !confettiShown.has(battle.summary)) {
      confettiShown.add(battle.summary);
      if (motionAllowed()) confetti = createConfetti(window.innerWidth, window.innerHeight);
    }
  } else {
    confetti = null;
    // Screens slide in from the side you are moving toward: later tabs from the right, earlier ones from the left.
    const from = lastRenderedView ? VIEW_ORDER.indexOf(lastRenderedView) : -1;
    const to = VIEW_ORDER.indexOf(currentView);
    app.style.setProperty('--view-dir', String(from >= 0 && to >= 0 && to < from ? -1 : 1));
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    canvasEl = null;
    canvasCtx = null;

    let body = '';
    if (currentView === 'world') body = renderWorldView();
    else if (currentView === 'deck') body = renderDeckView();
    else if (currentView === 'shop') body = renderShopView();
    else if (currentView === 'backpack') body = renderBackpackView();
    else body = renderCodexView();

    app.innerHTML = renderHeader() + body + renderTaskbar();
    // Entrance animations are for moving between screens: not on opening or refreshing the app, not on every button press.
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
  const x = activeTab.offsetLeft - 3;
  indicator.style.width = `${activeTab.offsetWidth}px`;
  indicator.style.transform = `translate3d(${x}px, 0, 0)`;
}

function wireDragAndDrop(): void {
  const markDragEnded = () => {
    suppressNextClick = true;
    setTimeout(() => {
      suppressNextClick = false;
    }, 40);
  };

  if (currentView === 'deck') {
    const slotEls = Array.from(document.querySelectorAll<HTMLElement>('[data-slot]'));

    const handleDeckDrop = (
      targetSlot: HTMLElement,
      payload: { type: 'armory'; cardId: string } | { type: 'slot'; fromIdx: number },
    ) => {
      const toIdx = Number(targetSlot.dataset.slot ?? -1);
      if (toIdx < 0 || toIdx > 4) return;
      if (payload.type === 'armory') {
        if (equippedDeck.some((cid, idx) => cid === payload.cardId && idx !== toIdx)) return;
        equippedDeck[toIdx] = payload.cardId;
      } else if (payload.fromIdx !== toIdx) {
        const tmp = equippedDeck[toIdx];
        equippedDeck[toIdx] = equippedDeck[payload.fromIdx];
        equippedDeck[payload.fromIdx] = tmp;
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
        element: el,
        ghostTitle: card.name,
        ghostMeta: `${ELEMENTS[card.element].label} · ${card.rarity.toUpperCase()}`,
        targets: slotEls,
        payload: { type: 'armory', cardId },
        onDragEnd: markDragEnded,
        onDrop: handleDeckDrop,
      });
    });

    slotEls.forEach((el) => {
      const idx = Number(el.dataset.slot ?? -1);
      if (idx < 0 || idx > 4) return;
      const card = getCardById(equippedDeck[idx]);
      attachPointerDrag({
        element: el,
        ghostTitle: card.name,
        ghostMeta: `${ELEMENTS[card.element].label} · SLOT ${idx + 1}`,
        targets: slotEls,
        payload: { type: 'slot', fromIdx: idx },
        onDragEnd: markDragEnded,
        onDrop: handleDeckDrop,
      });
    });
  }

  if (currentView === 'battle' && battle && battle.phase === 'fighting') {
    const stageWrap = document.querySelector<HTMLElement>('#stage-wrap');
    if (!stageWrap) return;

    document.querySelectorAll<HTMLElement>('[data-play-slot]').forEach((el) => {
      const slot = Number(el.dataset.playSlot ?? -1);
      if (slot < 0 || !isSlotPlayable(battle!.player, battle!.villain, slot).playable) return;
      const card = getCardById(battle!.player.hand[slot]);
      attachPointerDrag({
        element: el,
        ghostTitle: card.name,
        ghostMeta: ELEMENTS[card.element].label,
        targets: [stageWrap],
        payload: slot,
        onDragEnd: markDragEnded,
        onDrop: (_target, playedSlot) => {
          if (battle && battle.phase === 'fighting') {
            playTurn(battle, playedSlot, progress, rng);
            saveProgress(progress);
            renderApp();
          }
        },
      });
    });
  }
}

window.addEventListener('keydown', (e) => {
  if (currentView !== 'battle' || !battle || battle.phase !== 'fighting' || showCycleIntro) return;
  const idx = Number(e.key) - 1;
  if (idx >= 0 && idx <= 4) {
    if (isSlotPlayable(battle.player, battle.villain, idx).playable) {
      playTurn(battle, idx, progress, rng);
      saveProgress(progress);
      renderApp();
    }
  }
});

let lastTs = performance.now();
let fpsFrames = 0;
let fpsLastSample = performance.now();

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
      const dpr = window.devicePixelRatio || 1;
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (cv.width !== Math.floor(w * dpr) || cv.height !== Math.floor(h * dpr)) {
        cv.width = Math.floor(w * dpr);
        cv.height = Math.floor(h * dpr);
      }
      const cctx = cv.getContext('2d');
      if (cctx) {
        cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawConfetti(cctx, confetti, w, h);
      }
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

// Offline cache. Needs http(s): browsers refuse service workers on file://, where the game still runs normally.
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}
restoreUiState();
renderApp();
requestAnimationFrame(loop);
