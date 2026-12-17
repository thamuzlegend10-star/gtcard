// Break points for long card words so narrow phone cards wrap cleanly at a syllable.
const BREAKS: Record<string, string> = {
  Backbreaker: 'Back\u00ADbreaker',
  Pineapple: 'Pine\u00ADapple',
  Resonance: 'Reso\u00ADnance',
  Thunderstorm: 'Thunder\u00ADstorm',
};

function splitWord(part: string): string {
  if (BREAKS[part]) return BREAKS[part];
  const clean = part.replace(/\W/g, '');
  if (clean.length < 9) return part;
  const mid = Math.floor(part.length / 2);
  return `${part.slice(0, mid)}\u00AD${part.slice(mid)}`;
}

export function softHyphenate(text: string): string {
  return text
    .split(' ')
    .map((w) => (w.includes('-') ? w.split('-').map(splitWord).join('-') : splitWord(w)))
    .join(' ');
}
