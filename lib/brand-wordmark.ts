/** Height (px, at the 24px base) that gives a wordmark of this aspect ratio about
 * the same visual weight as a 4.5:1 logo: wide logos get taller, square ones shorter.
 * Clamped to 16–30px so no logo dominates a tile or becomes unreadable. */
export function balancedWordmarkHeight(width: number, height: number): number {
  if (!(width > 0 && height > 0)) return 24;
  const ratio = width / height;
  return Math.round(Math.min(30, Math.max(16, 24 * Math.sqrt(4.5 / ratio))));
}
