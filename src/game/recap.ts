import type { CardElement } from './elements';
import { ELEMENTS } from './elements';

export interface TurnRecap {
  turn: number;
  heroSlot: number; // -1 when the hero passed
  heroCard: string | null;
  heroElement: CardElement | null;
  villainCard: string | null;
  villainElement: CardElement | null;
  villainName: string;
  heroLost: number;
  villainLost: number;
}

export interface RecapText {
  headline: string;
  result: string;
}

const side = (card: string | null, el: CardElement | null) => (card ? `${card} (${el ? ELEMENTS[el].label : '?'})` : 'Pass');
const life = (n: number) => `${n} life`;

/** Plain-language summary of the last turn, shown under the battle stage. */
export function describeRecap(r: TurnRecap): RecapText {
  const parts: string[] = [];
  if (r.heroLost > 0) parts.push(`You lost ${life(r.heroLost)}.`);
  if (r.villainLost > 0) parts.push(`${r.villainName} lost ${life(r.villainLost)}.`);
  return {
    headline: `You played ${side(r.heroCard, r.heroElement)}. ${r.villainName} played ${side(r.villainCard, r.villainElement)}.`,
    result: parts.length > 0 ? parts.join(' ') : 'Nobody lost life.',
  };
}
