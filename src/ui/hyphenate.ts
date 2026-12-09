// Break points for long card words, so narrow phone cards wrap at a syllable
// instead of mid-letter. Browsers hyphenate unevenly, so the points are explicit.
const BREAKS: Record<string, string> = {
  'All-Rounder': 'All-Round­er',
  Backbreaker: 'Back­breaker',
  Incinerate: 'Incin­erate',
  Megawatt: 'Mega­watt',
  Overcharge: 'Over­charge',
  Overheat: 'Over­heat',
  Pineapple: 'Pine­apple',
  Regeneration: 'Regen­eration',
  Resuscitate: 'Resus­citate',
  Shocking: 'Shock­ing',
  Strength: 'Strength',
  Thunderstorm: 'Thunder­storm',
};

export function softHyphenate(text: string): string {
  return text
    .split(' ')
    .map((w) => BREAKS[w] ?? w)
    .join(' ');
}
