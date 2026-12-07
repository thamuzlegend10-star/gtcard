export type ItemKind = 'hair' | 'mask' | 'suit' | 'cape' | 'weapon' | 'badge';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export interface ItemLook {
  shape: string;
  c1: string;
  c2: string;
}

export interface ItemDef {
  id: string;
  name: string;
  kind: ItemKind;
  rarity: Rarity;
  look: ItemLook;
  description: string;
  source?: string;
}

export const ITEM_KINDS: readonly ItemKind[] = ['hair', 'mask', 'suit', 'cape', 'weapon', 'badge'];
export const RARITIES: readonly Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

export const KIND_LABEL: Record<ItemKind, string> = {
  hair: 'HAIR',
  mask: 'MASK',
  suit: 'SUIT',
  cape: 'CAPE',
  weapon: 'WEAPON',
  badge: 'BADGE',
};

export const RARITY_LABEL: Record<Rarity, string> = {
  common: 'COMMON',
  uncommon: 'UNCOMMON',
  rare: 'RARE',
  epic: 'EPIC',
  legendary: 'LEGENDARY',
};

export const RARITY_PIPS: Record<Rarity, number> = {
  common: 1,
  uncommon: 2,
  rare: 3,
  epic: 4,
  legendary: 5,
};

export const LOOK_SHAPES: Record<ItemKind, readonly string[]> = {
  hair: ['spikes', 'mohawk', 'bob', 'long', 'ponytail', 'hood'],
  mask: ['domino', 'full', 'visor', 'skull', 'bandana', 'jackal'],
  suit: ['plain', 'stripe', 'chevron', 'checker', 'dots', 'bolt'],
  cape: ['short', 'long', 'tattered', 'pointed', 'scarf', 'wings'],
  weapon: ['blade', 'fists', 'shield', 'staff', 'hammer', 'disc'],
  badge: ['star', 'circle', 'bolt', 'shield', 'crest', 'diamond'],
};

export const LOOK_PALETTE: readonly string[] = [
  '#16120f',
  '#f4ecd8',
  '#e8512a',
  '#c9a227',
  '#1098ad',
  '#2f9e44',
  '#d9d2c4',
  '#b42318',
  '#7a4a21',
  '#2b6cb0',
];

const [K, P, A, G, T, N, S, R, B, U] = LOOK_PALETTE;

// name, kind, rarity, shape, c1, c2, description, source
type Row = [string, ItemKind, Rarity, string, string, string, string, string?];

const ROWS: Row[] = [
  // hair 11
  ['Roughed-up Anime Hair', 'hair', 'common', 'spikes', K, S, 'Spiky and a bit scuffed, like a fight just ended.'],
  ['Long Polka Dot Hair', 'hair', 'common', 'long', B, P, 'Long flowing hair with a playful polka dot ribbon.'],
  ['Messy Bedhead', 'hair', 'common', 'spikes', B, K, 'Slept through the alarm, still saved the day.'],
  ['Neat Side Part', 'hair', 'common', 'bob', K, S, 'Every strand in place, even mid-battle.'],
  ['Axolotl Hood', 'hair', 'uncommon', 'hood', A, P, 'A soft pink hood with gill frills on each side.'],
  ['Bubblicious Hair', 'hair', 'uncommon', 'bob', A, G, 'Bouncy bubblegum curls.', 'Jimmy Snow'],
  ['Twin Tail Flash', 'hair', 'uncommon', 'ponytail', T, K, 'Two tails that whip behind you at top speed.'],
  ['Neon Mohawk', 'hair', 'uncommon', 'mohawk', N, K, 'A bright ridge you can spot across the city.'],
  ['Fire Punk Hair', 'hair', 'rare', 'spikes', R, G, 'Flame-red spikes that never go out.', 'The Firebug or Dragon Hand'],
  ['Storm Swept Mane', 'hair', 'rare', 'long', U, S, 'A mane that always blows as if a storm is near.'],
  ['Halo of Embers', 'hair', 'epic', 'mohawk', A, G, 'A glowing crest of drifting sparks.'],
  // mask 10
  ['Plain Domino Mask', 'mask', 'common', 'domino', K, P, 'The classic. Hides nothing, looks great.'],
  ['Corner Store Bandana', 'mask', 'common', 'bandana', R, P, 'Bought with spare change, worn with pride.'],
  ['Cardboard Visor', 'mask', 'common', 'visor', B, K, 'Cut from a shipping box. Surprisingly sturdy.'],
  ['Paper Bag Face', 'mask', 'common', 'full', B, K, 'Two eye holes and a lot of confidence.'],
  ['Night Owl Visor', 'mask', 'uncommon', 'visor', U, K, 'Sees clearly after dark.'],
  ['Alley Cat Domino', 'mask', 'uncommon', 'domino', K, A, 'Pointed corners for a sly look.'],
  ['Rusty Skull Mask', 'mask', 'uncommon', 'skull', S, K, 'Found in a junkyard. Scary enough.'],
  ['Chrome Jackal Mask', 'mask', 'rare', 'jackal', S, T, 'Polished metal ears and a sharp snout.'],
  ['Mirror Full Mask', 'mask', 'rare', 'full', T, P, 'Enemies only see themselves.'],
  ['Anubis Mask', 'mask', 'epic', 'jackal', G, K, 'A golden guardian mask of the old kingdoms.', 'Ms. Terry'],
  // suit 11
  ['Black Superhero Suit', 'suit', 'common', 'plain', K, S, 'A plain black suit for any hero.'],
  ['Gray Gym Jumpsuit', 'suit', 'common', 'plain', S, K, 'Comfortable and ready for training day.'],
  ['Striped Rookie Suit', 'suit', 'common', 'stripe', U, P, 'A first suit with bold racing stripes.'],
  ['Patchwork Pajamas', 'suit', 'common', 'checker', T, P, 'Sewn from old sheets. Warm and brave.'],
  ['Heroic Tights of Prevention', 'suit', 'uncommon', 'chevron', N, P, 'Tights that help prevent trouble before it starts.'],
  ['Sunrise Spandex', 'suit', 'uncommon', 'dots', A, G, 'Bright orange with golden dots.'],
  ['Gold Superhero Suit', 'suit', 'rare', 'plain', G, K, 'A shining gold suit for a proven hero.'],
  ['Kamishimo', 'suit', 'rare', 'chevron', U, P, 'Winged shoulders in the style of old formal robes.'],
  ["Rayman's Hoodie", 'suit', 'rare', 'plain', R, K, 'A comfy hoodie with a hero heart.', 'Dr. Destructo or Almighty Seth'],
  ['Thunderweave Suit', 'suit', 'epic', 'bolt', G, U, 'Woven with threads that crackle in the dark.'],
  ['Suit of the Last Sunrise', 'suit', 'legendary', 'bolt', A, G, 'Said to glow at the end of the longest night.'],
  // cape 10
  ['Dish Towel Cape', 'cape', 'common', 'short', P, T, 'Grabbed from the kitchen in a hurry.'],
  ['Bedsheet Cape', 'cape', 'common', 'long', P, S, 'Long, white and a little wrinkled.'],
  ['Scout Scarf', 'cape', 'common', 'scarf', N, K, 'A long scarf that trails behind you.'],
  ['Blanket Cape', 'cape', 'uncommon', 'long', R, B, 'A cozy blanket worn like a cloak.', 'Ms. Terry and other masterminds'],
  ['Tattered Banner', 'cape', 'uncommon', 'tattered', R, K, 'A torn city banner, proud of every rip.'],
  ['Pointed Mantle', 'cape', 'uncommon', 'pointed', U, K, 'Sharp corners that snap in the wind.'],
  ['Windrunner Cloak', 'cape', 'rare', 'long', T, P, 'Light as air. Catches every breeze.'],
  ['Emberwing Cape', 'cape', 'rare', 'wings', A, R, 'Fans out like glowing wings.'],
  ['Wings of the Skyline', 'cape', 'epic', 'wings', G, U, 'Spreads wide over the rooftops.'],
  ['Mantle of a Thousand Rescues', 'cape', 'legendary', 'pointed', A, G, 'Each stitch is a person you saved.'],
  // weapon 11
  ['Blade Fragment', 'weapon', 'common', 'blade', S, K, 'A broken piece of something much bigger.'],
  ['Manhole Cover', 'weapon', 'common', 'shield', S, K, 'Round, heavy and always nearby.'],
  ['Rolled Newspaper', 'weapon', 'common', 'staff', P, K, 'Old news, new justice.'],
  ['Brass Knuckle Gloves', 'weapon', 'common', 'fists', G, K, 'Gloves with a little extra shine.'],
  ['Spring-Loaded Fists', 'weapon', 'uncommon', 'fists', R, S, 'Punches that bounce back for another go.'],
  ['Lamp Post Staff', 'weapon', 'uncommon', 'staff', K, G, 'Pulled right out of the sidewalk.'],
  ['Pizza Tray Disc', 'weapon', 'uncommon', 'disc', S, A, 'A flying tray. Do not ask about the toppings.'],
  ['Sledge of Justice', 'weapon', 'rare', 'hammer', B, S, 'Slow to swing, impossible to ignore.'],
  ['Boomerang Blade', 'weapon', 'rare', 'blade', T, K, 'Always comes back to your hand.'],
  ["Loki's Scepter", 'weapon', 'epic', 'staff', G, T, 'A trickster staff with a bright blue core.', 'Devil Ham'],
  ['Dawnbreaker Maul', 'weapon', 'legendary', 'hammer', A, G, 'Hits like the first light of morning.'],
  // badge 10
  ['Hero Portrait - Buddy', 'badge', 'common', 'circle', P, K, 'A small portrait of your best buddy.'],
  ['Bubble Blocks', 'badge', 'common', 'diamond', T, P, 'Stackable blocks that float and pop.'],
  ['Rookie Star', 'badge', 'common', 'star', G, K, 'Given to every new hero on day one.'],
  ['Lucky Penny Pin', 'badge', 'common', 'circle', B, G, 'Heads you win. Tails you also win.'],
  ['Sticker Shield', 'badge', 'common', 'shield', N, P, 'A sticker from a cereal box. Still counts.'],
  ['Bolt Brooch', 'badge', 'uncommon', 'bolt', G, U, 'A zig-zag pin that hums softly.'],
  ['Sheriff Crest', 'badge', 'uncommon', 'crest', S, K, 'A badge for keeping the peace.'],
  ['Silver Diamond', 'badge', 'uncommon', 'diamond', S, T, 'Cold, clear and sparkling.'],
  ['Golden Star of Merit', 'badge', 'rare', 'star', G, R, 'Awarded for brave deeds across the city.'],
  ['Crest of the Skyline', 'badge', 'epic', 'crest', A, G, 'Worn by heroes who guard the tallest towers.'],
];

function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export const ITEM_CATALOG: readonly ItemDef[] = ROWS.map(([name, kind, rarity, shape, c1, c2, description, source]) => ({
  id: slug(name),
  name,
  kind,
  rarity,
  look: { shape, c1, c2 },
  description,
  ...(source ? { source } : {}),
}));

const BY_ID = new Map(ITEM_CATALOG.map((i) => [i.id, i]));
const BY_NAME = new Map(ITEM_CATALOG.map((i) => [i.name, i.id]));

export function getItemById(id: string): ItemDef | undefined {
  return BY_ID.get(id);
}

export function itemIdByName(name: string): string | undefined {
  return BY_NAME.get(name);
}

export function emptyEquipped(): Record<ItemKind, string | null> {
  return { hair: null, mask: null, suit: null, cape: null, weapon: null, badge: null };
}

export function heroLookFromEquipped(equipped: Record<ItemKind, string | null>): Partial<Record<ItemKind, ItemLook>> {
  const look: Partial<Record<ItemKind, ItemLook>> = {};
  for (const kind of ITEM_KINDS) {
    const id = equipped[kind];
    const item = id ? BY_ID.get(id) : undefined;
    if (item && item.kind === kind) look[kind] = item.look;
  }
  return look;
}
