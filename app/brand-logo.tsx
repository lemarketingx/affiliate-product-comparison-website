"use client";

import { useCallback, useState, type CSSProperties } from "react";
import { balancedWordmarkHeight } from "../lib/brand-wordmark";

/** Real logo files, self-hosted under /public/brands, used only to identify the
 * brand of a listed product (no affiliation implied). Sources and licences:
 * docs/BRAND-ASSETS.md. "wordmark" logos contain the name and replace the text;
 * "mark" logos are a symbol shown next to the name. Brands without a free logo
 * file keep the typographic monogram: an official mark is never invented. */
const logos: Record<string, { file: string; kind: "wordmark" | "mark" }> = {
  // Free-licence files (Simple Icons CC0, Wikimedia Commons public domain)
  xiaomi: { file: "/brands/xiaomi.svg", kind: "mark" },
  anker: { file: "/brands/anker.svg", kind: "wordmark" },
  creality: { file: "/brands/creality.svg", kind: "wordmark" },
  anycubic: { file: "/brands/anycubic.svg", kind: "mark" },
  // From each brand's official website, owner decision 2026-11-18 (identification only)
  ugreen: { file: "/brands/ugreen.svg", kind: "wordmark" },
  baseus: { file: "/brands/baseus.png", kind: "mark" },
  rockbros: { file: "/brands/rockbros.png", kind: "wordmark" },
  qcy: { file: "/brands/qcy.png", kind: "wordmark" },
  edifier: { file: "/brands/edifier.png", kind: "wordmark" },
  ddpai: { file: "/brands/ddpai.svg", kind: "wordmark" },
  viofo: { file: "/brands/viofo.png", kind: "wordmark" },
  dreame: { file: "/brands/dreame.svg", kind: "wordmark" },
  roborock: { file: "/brands/roborock.svg", kind: "mark" },
  reolink: { file: "/brands/reolink.svg", kind: "wordmark" },
  naturehike: { file: "/brands/naturehike.png", kind: "wordmark" },
  ulanzi: { file: "/brands/ulanzi.png", kind: "mark" },
  vention: { file: "/brands/vention.png", kind: "wordmark" },
  haylou: { file: "/brands/haylou.png", kind: "wordmark" },
  soundpeats: { file: "/brands/soundpeats.png", kind: "wordmark" },
  yeelight: { file: "/brands/yeelight.png", kind: "wordmark" },
  moondrop: { file: "/brands/moondrop.svg", kind: "mark" },
  // Official brand sources and Wikimedia public domain, owner decision 2026-12-09 (identification only). Sources: docs/BRAND-ASSETS.md
  "70mai": { file: "/brands/70mai.svg", kind: "wordmark" },
  amazfit: { file: "/brands/amazfit.png", kind: "wordmark" },
  babyliss: { file: "/brands/babyliss.svg", kind: "wordmark" },
  belkin: { file: "/brands/belkin.svg", kind: "wordmark" },
  beurer: { file: "/brands/beurer.svg", kind: "wordmark" },
  bioderma: { file: "/brands/bioderma.svg", kind: "wordmark" },
  braun: { file: "/brands/braun.svg", kind: "wordmark" },
  breville: { file: "/brands/breville.svg", kind: "wordmark" },
  duracell: { file: "/brands/duracell.svg", kind: "wordmark" },
  dyson: { file: "/brands/dyson.svg", kind: "wordmark" },
  ecoflow: { file: "/brands/ecoflow.svg", kind: "wordmark" },
  eufy: { file: "/brands/eufy.svg", kind: "wordmark" },
  gopro: { file: "/brands/gopro.svg", kind: "wordmark" },
  "harman-kardon": { file: "/brands/harman-kardon.svg", kind: "wordmark" },
  "head-shoulders": { file: "/brands/head-shoulders.svg", kind: "wordmark" },
  keter: { file: "/brands/keter.svg", kind: "wordmark" },
  lenor: { file: "/brands/lenor.svg", kind: "wordmark" },
  metabo: { file: "/brands/metabo.png", kind: "wordmark" },
  milwaukee: { file: "/brands/milwaukee.svg", kind: "wordmark" },
  narwal: { file: "/brands/narwal.svg", kind: "wordmark" },
  "old-spice": { file: "/brands/old-spice.svg", kind: "wordmark" },
  pantene: { file: "/brands/pantene.svg", kind: "wordmark" },
  pioneer: { file: "/brands/pioneer.svg", kind: "wordmark" },
  redmi: { file: "/brands/redmi.svg", kind: "wordmark" },
  revlon: { file: "/brands/revlon.svg", kind: "wordmark" },
  rexona: { file: "/brands/rexona.svg", kind: "wordmark" },
  rode: { file: "/brands/rode.svg", kind: "wordmark" },
  shokz: { file: "/brands/shokz.svg", kind: "wordmark" },
  tapo: { file: "/brands/tapo.svg", kind: "wordmark" },
  tramontina: { file: "/brands/tramontina.png", kind: "wordmark" },
  vichy: { file: "/brands/vichy.svg", kind: "wordmark" },
  wahl: { file: "/brands/wahl.svg", kind: "wordmark" },
  wella: { file: "/brands/wella.svg", kind: "wordmark" },
  withings: { file: "/brands/withings.svg", kind: "wordmark" },
  akg: { file: "/brands/akg.svg", kind: "wordmark" },
  canon: { file: "/brands/canon.svg", kind: "wordmark" },
  garnier: { file: "/brands/garnier.svg", kind: "wordmark" },
  gillette: { file: "/brands/gillette.svg", kind: "wordmark" },
  nespresso: { file: "/brands/nespresso.svg", kind: "wordmark" },
  omron: { file: "/brands/omron.svg", kind: "wordmark" },
  onkyo: { file: "/brands/onkyo.svg", kind: "wordmark" },
  tefal: { file: "/brands/tefal.svg", kind: "wordmark" },
  yamaha: { file: "/brands/yamaha.svg", kind: "wordmark" },
  agiva: { file: "/brands/agiva.png", kind: "wordmark" },
  bialetti: { file: "/brands/bialetti.png", kind: "wordmark" },
  brita: { file: "/brands/brita.png", kind: "wordmark" },
  "broil-king": { file: "/brands/broil-king.png", kind: "wordmark" },
  brother: { file: "/brands/brother.svg", kind: "wordmark" },
  careline: { file: "/brands/careline.png", kind: "wordmark" },
  casio: { file: "/brands/casio.svg", kind: "wordmark" },
  cerave: { file: "/brands/cerave.svg", kind: "wordmark" },
  chicco: { file: "/brands/chicco.svg", kind: "wordmark" },
  coleman: { file: "/brands/coleman.png", kind: "wordmark" },
  colgate: { file: "/brands/colgate.svg", kind: "wordmark" },
  cosrx: { file: "/brands/cosrx.png", kind: "wordmark" },
  "d-link": { file: "/brands/d-link.png", kind: "wordmark" },
  deerma: { file: "/brands/deerma.png", kind: "wordmark" },
  dewalt: { file: "/brands/dewalt.svg", kind: "wordmark" },
  dove: { file: "/brands/dove.svg", kind: "wordmark" },
  "dr-fischer": { file: "/brands/dr-fischer.png", kind: "wordmark" },
  einhell: { file: "/brands/einhell.png", kind: "wordmark" },
  elmex: { file: "/brands/elmex.png", kind: "wordmark" },
  energizer: { file: "/brands/energizer.svg", kind: "wordmark" },
  eucerin: { file: "/brands/eucerin.svg", kind: "wordmark" },
  ezviz: { file: "/brands/ezviz.svg", kind: "wordmark" },
  gigabyte: { file: "/brands/gigabyte.png", kind: "wordmark" },
  gliss: { file: "/brands/gliss.png", kind: "wordmark" },
  hasbro: { file: "/brands/hasbro.svg", kind: "wordmark" },
  huggies: { file: "/brands/huggies.png", kind: "wordmark" },
  indola: { file: "/brands/indola.png", kind: "wordmark" },
  jabra: { file: "/brands/jabra.png", kind: "wordmark" },
  kapro: { file: "/brands/kapro.png", kind: "wordmark" },
  karcher: { file: "/brands/karcher.svg", kind: "wordmark" },
  kenwood: { file: "/brands/kenwood.svg", kind: "wordmark" },
  kingston: { file: "/brands/kingston.svg", kind: "wordmark" },
  "la-roche-posay": { file: "/brands/la-roche-posay.svg", kind: "wordmark" },
  lancome: { file: "/brands/lancome.svg", kind: "wordmark" },
  lego: { file: "/brands/lego.svg", kind: "wordmark" },
  lexar: { file: "/brands/lexar.png", kind: "wordmark" },
  makita: { file: "/brands/makita.png", kind: "wordmark" },
  marshall: { file: "/brands/marshall.svg", kind: "wordmark" },
  mattel: { file: "/brands/mattel.svg", kind: "wordmark" },
  maybelline: { file: "/brands/maybelline.svg", kind: "wordmark" },
  medisana: { file: "/brands/medisana.svg", kind: "wordmark" },
  moraz: { file: "/brands/moraz.png", kind: "wordmark" },
  nanoleaf: { file: "/brands/nanoleaf.svg", kind: "wordmark" },
  napoleon: { file: "/brands/napoleon.png", kind: "wordmark" },
  neutrogena: { file: "/brands/neutrogena.svg", kind: "wordmark" },
  ninja: { file: "/brands/ninja.svg", kind: "wordmark" },
  nishman: { file: "/brands/nishman.png", kind: "wordmark" },
  nivea: { file: "/brands/nivea.svg", kind: "wordmark" },
  "oral-b": { file: "/brands/oral-b.svg", kind: "wordmark" },
  palmers: { file: "/brands/palmers.svg", kind: "wordmark" },
  palmolive: { file: "/brands/palmolive.png", kind: "wordmark" },
  pampers: { file: "/brands/pampers.svg", kind: "wordmark" },
  persil: { file: "/brands/persil.png", kind: "wordmark" },
  playmobil: { file: "/brands/playmobil.svg", kind: "wordmark" },
  poco: { file: "/brands/poco.svg", kind: "wordmark" },
  polar: { file: "/brands/polar.svg", kind: "wordmark" },
  realme: { file: "/brands/realme.svg", kind: "wordmark" },
  remington: { file: "/brands/remington.png", kind: "wordmark" },
  rowenta: { file: "/brands/rowenta.png", kind: "wordmark" },
  "russell-hobbs": { file: "/brands/russell-hobbs.png", kind: "wordmark" },
  ryobi: { file: "/brands/ryobi.png", kind: "wordmark" },
  samsonite: { file: "/brands/samsonite.svg", kind: "wordmark" },
  schwarzkopf: { file: "/brands/schwarzkopf.png", kind: "wordmark" },
  sensodyne: { file: "/brands/sensodyne.png", kind: "wordmark" },
  shure: { file: "/brands/shure.svg", kind: "wordmark" },
  soundcore: { file: "/brands/soundcore.png", kind: "wordmark" },
  stanley: { file: "/brands/stanley.png", kind: "wordmark" },
  suunto: { file: "/brands/suunto.svg", kind: "wordmark" },
  syoss: { file: "/brands/syoss.png", kind: "wordmark" },
  thermaltake: { file: "/brands/thermaltake.svg", kind: "wordmark" },
  tresemme: { file: "/brands/tresemme.png", kind: "wordmark" },
  vaseline: { file: "/brands/vaseline.svg", kind: "wordmark" },
  weber: { file: "/brands/weber.svg", kind: "wordmark" },
  worx: { file: "/brands/worx.png", kind: "wordmark" },
  wusthof: { file: "/brands/wusthof.svg", kind: "wordmark" },
  // Simple Icons (CC0), added 2026-12-09 for KSP brands; trademarks stay with the brands.
  samsung: { file: "/brands/samsung.svg", kind: "mark" },
  apple: { file: "/brands/apple.svg", kind: "mark" },
  sony: { file: "/brands/sony.svg", kind: "mark" },
  jbl: { file: "/brands/jbl.svg", kind: "mark" },
  bosch: { file: "/brands/bosch.svg", kind: "mark" },
  lg: { file: "/brands/lg.svg", kind: "mark" },
  lenovo: { file: "/brands/lenovo.svg", kind: "mark" },
  asus: { file: "/brands/asus.svg", kind: "mark" },
  acer: { file: "/brands/acer.svg", kind: "mark" },
  dell: { file: "/brands/dell.svg", kind: "mark" },
  msi: { file: "/brands/msi.svg", kind: "mark" },
  "tp-link": { file: "/brands/tp-link.svg", kind: "mark" },
  sennheiser: { file: "/brands/sennheiser.svg", kind: "mark" },
  bose: { file: "/brands/bose.svg", kind: "mark" },
  huawei: { file: "/brands/huawei.svg", kind: "mark" },
  oneplus: { file: "/brands/oneplus.svg", kind: "mark" },
  google: { file: "/brands/google.svg", kind: "mark" },
  garmin: { file: "/brands/garmin.svg", kind: "mark" },
  logitech: { file: "/brands/logitech.svg", kind: "mark" },
  razer: { file: "/brands/razer.svg", kind: "mark" },
  corsair: { file: "/brands/corsair.svg", kind: "mark" },
  steelseries: { file: "/brands/steelseries.svg", kind: "mark" },
  hyperx: { file: "/brands/hyperx.svg", kind: "mark" },
  sandisk: { file: "/brands/sandisk.svg", kind: "mark" },
  seagate: { file: "/brands/seagate.svg", kind: "mark" },
  nikon: { file: "/brands/nikon.svg", kind: "mark" },
  fujifilm: { file: "/brands/fujifilm.svg", kind: "mark" },
  dji: { file: "/brands/dji.svg", kind: "mark" },
  "insta360": { file: "/brands/insta360.svg", kind: "mark" },
  beats: { file: "/brands/beats.svg", kind: "mark" },
  nintendo: { file: "/brands/nintendo.svg", kind: "mark" },
  microsoft: { file: "/brands/microsoft.svg", kind: "mark" },
  panasonic: { file: "/brands/panasonic.svg", kind: "mark" },
  delonghi: { file: "/brands/delonghi.svg", kind: "mark" },
  ecovacs: { file: "/brands/ecovacs.svg", kind: "mark" },
  irobot: { file: "/brands/irobot.svg", kind: "mark" },
  netgear: { file: "/brands/netgear.svg", kind: "mark" },
  imou: { file: "/brands/imou.svg", kind: "mark" },
  sonos: { file: "/brands/sonos.svg", kind: "mark" },
  denon: { file: "/brands/denon.svg", kind: "mark" },
  "audio-technica": { file: "/brands/audio-technica.svg", kind: "mark" },
  godox: { file: "/brands/godox.svg", kind: "mark" },
  elgato: { file: "/brands/elgato.svg", kind: "mark" },
  wacom: { file: "/brands/wacom.svg", kind: "mark" },
  epson: { file: "/brands/epson.svg", kind: "mark" },
  intel: { file: "/brands/intel.svg", kind: "mark" },
  amd: { file: "/brands/amd.svg", kind: "mark" },
  "cooler-master": { file: "/brands/cooler-master.svg", kind: "mark" },
  nzxt: { file: "/brands/nzxt.svg", kind: "mark" },
  oppo: { file: "/brands/oppo.svg", kind: "mark" },
  motorola: { file: "/brands/motorola.svg", kind: "mark" },
  nokia: { file: "/brands/nokia.svg", kind: "mark" },
  honor: { file: "/brands/honor.svg", kind: "mark" },
  fitbit: { file: "/brands/fitbit.svg", kind: "mark" },
};

const palettes: Record<string, { accent: string; tint: string }> = {
  xiaomi: { accent: "#b7470c", tint: "#fff0e5" },
  redmi: { accent: "#b51837", tint: "#fff0f3" },
  poco: { accent: "#6f5200", tint: "#fff6cc" },
  baseus: { accent: "#24344c", tint: "#edf2fa" },
  ugreen: { accent: "#087b45", tint: "#e7f8ef" },
  anker: { accent: "#1256ae", tint: "#eaf2ff" },
  soundcore: { accent: "#0d6696", tint: "#e8f6fd" },
  qcy: { accent: "#5936a5", tint: "#f0eaff" },
  edifier: { accent: "#34415e", tint: "#eef1f8" },
  "70mai": { accent: "#bb4b12", tint: "#fff0e4" },
  dreame: { accent: "#116875", tint: "#e6f7f7" },
  roborock: { accent: "#b51e39", tint: "#fff0f3" },
  amazfit: { accent: "#7543ad", tint: "#f3ecff" },
  reolink: { accent: "#075caa", tint: "#e9f3ff" },
  yeelight: { accent: "#1265ba", tint: "#e8f4ff" },
  naturehike: { accent: "#4b652d", tint: "#f0f6e8" },
  rockbros: { accent: "#455570", tint: "#edf1f8" },
  ulanzi: { accent: "#bb551a", tint: "#fff0e5" },
  creality: { accent: "#166a99", tint: "#e9f5fd" },
  anycubic: { accent: "#7e4698", tint: "#f8edff" },
  toocki: { accent: "#0a756d", tint: "#e7f8f5" },
  vention: { accent: "#1d4ed8", tint: "#eaf0ff" },
  haylou: { accent: "#1f2937", tint: "#eef1f5" },
  soundpeats: { accent: "#b45309", tint: "#fff3e3" },
  essager: { accent: "#0f766e", tint: "#e6f6f4" },
  moondrop: { accent: "#6d28d9", tint: "#f2ecff" },
  "1more": { accent: "#b91c1c", tint: "#fdecec" },
  nothing: { accent: "#111827", tint: "#eef0f3" },
};

export default function BrandLogo({ slug, name, compact = false, directory = false, balanced = false }: {
  slug: string;
  name: string;
  compact?: boolean;
  directory?: boolean;
  /** Logo walls: equal optical size for wordmarks, and a plain typographic name (no letter badge) for brands without a logo file. */
  balanced?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const [wordmarkHeight, setWordmarkHeight] = useState<number | null>(null);
  // A callback ref also catches images that finished loading before hydration.
  const measure = useCallback((img: HTMLImageElement | null) => {
    if (!img || !balanced) return;
    const apply = () => img.naturalWidth && setWordmarkHeight(balancedWordmarkHeight(img.naturalWidth, img.naturalHeight));
    if (img.complete) apply();
    else img.addEventListener("load", apply, { once: true });
  }, [balanced]);
  const logo = broken ? null : logos[slug];
  const palette = palettes[slug] ?? { accent: "#334155", tint: "#edf2f7" };
  const style = {
    "--dp-brand-accent": palette.accent,
    "--dp-brand-tint": palette.tint,
  } as CSSProperties;

  if (directory) {
    if (!logo) return <span className="fp-directory-logo is-monogram" aria-hidden="true" style={style}>{name.trim().slice(0, 1).toUpperCase()}</span>;
    // eslint-disable-next-line @next/next/no-img-element -- static local brand logo files with a broken-image fallback
    return <img src={logo.file} alt="" className={"fp-directory-logo is-" + logo.kind} decoding="async" onError={() => setBroken(true)} />;
  }

  if (logo?.kind === "wordmark")
    return (
      <span className={"dpb-logo dp-brand-lockup is-wordmark" + (compact ? " is-compact" : "")} style={wordmarkHeight ? { ...style, "--dp-wordmark-h": wordmarkHeight + "px" } as CSSProperties : style} dir="ltr">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={measure} className="dp-brand-wordmark" src={logo.file} alt={name} height={compact ? 14 : 30} decoding="async" onError={() => setBroken(true)} />
      </span>
    );

  if (balanced && !logo)
    return (
      <span className="dpb-logo dp-brand-lockup is-type" style={style} dir="ltr">
        <strong className="dp-brand-name">{name}</strong>
      </span>
    );

  return (
    <span className={"dpb-logo dp-brand-lockup" + (compact ? " is-compact" : "")} style={style} dir="ltr">
      <span className="dp-brand-mark" aria-hidden="true">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo.file} alt="" width={30} height={30} decoding="async" onError={() => setBroken(true)} />
        ) : (
          <span className="dp-brand-monogram">{name.slice(0, 1).toUpperCase()}</span>
        )}
      </span>
      <strong className="dp-brand-name">{name}</strong>
    </span>
  );
}
