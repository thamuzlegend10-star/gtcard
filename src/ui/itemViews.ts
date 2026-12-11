import { KIND_LABEL, RARITY_LABEL, RARITY_PIPS, getItemById } from '../game/items';
import type { ItemDef, ItemKind, Rarity } from '../game/items';
import type { ItemDrop } from '../game/types';
import { escapeHtml } from './html';
import { formatCount } from './format';

export function rarityPips(rarity: Rarity): string {
  const on = RARITY_PIPS[rarity];
  let out = '';
  for (let i = 0; i < 5; i++) out += `<i class="pip${i < on ? ' pip-on' : ''}"></i>`;
  return `<span class="pips" aria-hidden="true">${out}</span>`;
}

export function rarityStamp(rarity: Rarity): string {
  return `<span class="stamp rarity-stamp rarity-${rarity}">${RARITY_LABEL[rarity]}</span>${rarityPips(rarity)}`;
}

export function lookSwatch(item: ItemDef): string {
  return `<span class="look-swatch" aria-hidden="true" style="--c1:${item.look.c1};--c2:${item.look.c2}"></span>`;
}

export function renderItemCard(item: ItemDef, state: { count: number; equipped: boolean }): string {
  if (state.count < 1) {
    const hint = item.source ? `Dropped by ${item.source}` : 'Win battles to find it';
    return `
      <div class="item-card item-locked rarity-border-${item.rarity}">
        <div class="item-head"><span class="item-kind">${KIND_LABEL[item.kind]}</span></div>
        <div class="item-name">???</div>
        <div class="item-meta">${rarityPips(item.rarity)}</div>
        <p class="item-desc">${escapeHtml(hint)}</p>
      </div>`;
  }
  const button = state.equipped
    ? `<button class="btn item-btn" data-unequip="${item.kind}">UNEQUIP</button>`
    : `<button class="btn btn-primary item-btn" data-equip="${item.id}">EQUIP</button>`;
  return `
    <div class="item-card rarity-border-${item.rarity}${state.equipped ? ' item-equipped' : ''}">
      <div class="item-head">
        ${lookSwatch(item)}
        <span class="item-kind">${KIND_LABEL[item.kind]}</span>
        ${state.count >= 2 ? `<span class="item-count">x${formatCount(state.count)}</span>` : ''}
      </div>
      <div class="item-name">${escapeHtml(item.name)}</div>
      <div class="item-meta">${rarityStamp(item.rarity)}</div>
      <p class="item-desc">${escapeHtml(item.description)}</p>
      ${button}
    </div>`;
}

export function renderItemDropList(drops: ItemDrop[]): string {
  const rows = drops
    .map((d) => {
      const item = getItemById(d.id);
      if (!item) return '';
      return `<li class="drop-row"><span class="drop-name">${escapeHtml(item.name)}</span>${rarityStamp(item.rarity)}${
        d.isNew ? '<span class="stamp new-stamp">NEW</span>' : ''
      }${d.count >= 2 ? `<span class="drop-count">x${formatCount(d.count)}</span>` : ''}</li>`;
    })
    .join('');
  return rows ? `<ul class="drop-list">${rows}</ul>` : '';
}

export function filterItems(items: readonly ItemDef[], kind: ItemKind | 'all', rarity: Rarity | 'all'): ItemDef[] {
  return items.filter((i) => (kind === 'all' || i.kind === kind) && (rarity === 'all' || i.rarity === rarity));
}
