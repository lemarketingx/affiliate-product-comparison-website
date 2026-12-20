import type { ReactElement } from "react";

/* TACHLES illustration set: five small original scenes drawn for the five questions the site answers.
   One language: 2px rounded strokes, two flat tints, no gradients, no people, no stock metaphors (no lightbulbs, rockets).
   Each scene shows the situation it sits in, not a decoration:
   nomatch  - a search with nothing under it (empty tag, the lens does not land)
   fit      - a part and its socket with a check on the verified side only
   basket   - a basket with one slot still empty (partial basket)
   home     - a shelf of owned things with a reminder tick
   price    - a price line with the last real observation marked
   Decorative: aria-hidden. The words next to it carry the meaning. */
const INK = "var(--rd-ink, #1b1f3b)";
const TINT = "var(--t-indigo, #4338ca)";
const SOFT = "color-mix(in srgb, var(--t-indigo, #4338ca) 12%, white)";
const S = { fill: "none", stroke: INK, strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const SCENES: Record<string, ReactElement> = {
  nomatch: (<>
    <rect x="22" y="40" width="64" height="44" rx="8" fill={SOFT} stroke={INK} strokeWidth="2" strokeDasharray="5 6" />
    <path {...S} d="M34 62h24M34 72h14" />
    <circle {...S} cx="92" cy="40" r="17" fill="white" />
    <path {...S} stroke={TINT} d="M104 53l14 14" />
    <path {...S} d="M85 40h14" />
  </>),
  fit: (<>
    <rect x="14" y="44" width="44" height="40" rx="8" fill={SOFT} stroke={INK} strokeWidth="2" />
    <path {...S} d="M58 56h10v16H58" />
    <rect {...S} x="72" y="50" width="46" height="28" rx="6" fill="white" />
    <path {...S} d="M82 64h26" />
    <circle cx="104" cy="30" r="12" fill={TINT} />
    <path d="M98 30l4 4 8-9" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
  </>),
  basket: (<>
    <path {...S} d="M24 52h96l-10 36H34z" fill={SOFT} />
    <path {...S} d="M44 52l12-20M100 52L88 32" />
    <rect {...S} x="42" y="60" width="18" height="18" rx="4" fill="white" />
    <rect {...S} x="68" y="60" width="18" height="18" rx="4" fill="white" />
    <rect x="94" y="60" width="14" height="18" rx="4" fill="none" stroke={TINT} strokeWidth="2" strokeDasharray="4 4" />
  </>),
  home: (<>
    <path {...S} d="M20 56L72 20l52 36" />
    <path {...S} d="M30 52v40h84V52" fill={SOFT} />
    <path {...S} d="M42 74h60M42 88h60" />
    <rect {...S} x="48" y="60" width="14" height="14" rx="3" fill="white" />
    <rect {...S} x="70" y="64" width="18" height="10" rx="3" fill="white" />
    <circle cx="100" cy="40" r="10" fill={TINT} />
    <path d="M95 40l3.5 3.5 6.5-7.5" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
  </>),
  price: (<>
    <path {...S} d="M20 24v64h104" />
    <path {...S} d="M30 70l22-16 18 8 24-26 24 12" stroke={INK} />
    <circle cx="118" cy="48" r="6" fill={TINT} />
    <path {...S} stroke={TINT} strokeDasharray="3 5" d="M118 54v34" />
  </>),
};

export type SceneName = keyof typeof SCENES;
export function Illustration({ name, size = 128 }: { name: SceneName; size?: number }) {
  return (
    <svg className="rd-illu" data-scene={name} width={size} height={Math.round(size * 0.8)} viewBox="0 0 144 112" aria-hidden="true" focusable="false">
      {SCENES[name]}
    </svg>
  );
}
