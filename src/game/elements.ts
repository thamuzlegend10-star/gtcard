export type ElementType = 'plasma' | 'gale' | 'alloy' | 'sonic';
export type CardElement = ElementType | 'cosmic';

export interface ElementMeta {
  id: CardElement;
  label: string;
  color: string;
  darkColor: string;
  tag: string;
  beats: ElementType | null;
}

export const ELEMENTS: Record<CardElement, ElementMeta> = {
  plasma: {
    id: 'plasma',
    label: 'PLASMA',
    color: '#e5484d',
    darkColor: '#8c1818',
    tag: 'P',
    beats: 'alloy',
  },
  gale: {
    id: 'gale',
    label: 'GALE',
    color: '#1098ad',
    darkColor: '#095b68',
    tag: 'G',
    beats: 'plasma',
  },
  alloy: {
    id: 'alloy',
    label: 'ALLOY',
    color: '#2f9e44',
    darkColor: '#195e28',
    tag: 'A',
    beats: 'sonic',
  },
  sonic: {
    id: 'sonic',
    label: 'SONIC',
    color: '#f59f00',
    darkColor: '#8f5800',
    tag: 'S',
    beats: 'gale',
  },
  cosmic: {
    id: 'cosmic',
    label: 'COSMIC',
    color: '#6b8bef',
    darkColor: '#2b3f9e',
    tag: 'C',
    beats: null,
  },
};

export const ELEMENT_LIST: ElementType[] = ['plasma', 'gale', 'alloy', 'sonic'];

export type MatchupResult = 'advantage' | 'clash' | 'disadvantage';

export function compareElements(attack: ElementType, defense: ElementType): MatchupResult {
  if (ELEMENTS[attack].beats === defense) return 'advantage';
  if (ELEMENTS[defense].beats === attack) return 'disadvantage';
  return 'clash';
}
