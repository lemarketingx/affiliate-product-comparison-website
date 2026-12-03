/** Hebrew abbreviation marks written as ASCII: ס''מ, מ"ל, תפו”א → ס״מ, מ״ל, תפו״א (gershayim between Hebrew letters). */
export function hebrewGershayim(s: string): string {
  return s.replace(/([א-ת])(?:''|"|”|“|״)(?=[א-ת])/g, "$1״");
}

/** A name that ends right after a number and a lone unit letter ("50 מ", "60 ס") was cut at a quote mark. */
export function looksTruncated(name: string): boolean {
  return /[0-9]\s?[-–]?\s?[מסקג]$/.test(name);
}
