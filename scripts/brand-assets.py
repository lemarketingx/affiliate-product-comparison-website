"""Builds the מה שווה brand files from Heebo (OFL, already in public/fonts/heebo).
Run by hand: python3 scripts/brand-assets.py  (needs fonttools, brotli, cairosvg, Pillow).
Text is drawn as outlines, so the files need no font. Hebrew is laid out right to left."""
import io, os, sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen

ROOT = sys.argv[1] if len(sys.argv) > 1 else "."
HE = os.path.join(ROOT, "public/fonts/heebo/heebo-hebrew-wght-normal.woff2")
LA = os.path.join(ROOT, "public/fonts/heebo/heebo-latin-wght-normal.woff2")

NAVY, NAVY_DEEP, CORAL, WHITE, MUTED = "#151b46", "#101337", "#ff936f", "#ffffff", "#c9ceeb"
_cache = {}
def font(path, wght):
    k = (path, wght)
    if k not in _cache:
        _cache[k] = instantiateVariableFont(TTFont(path), {"wght": wght})
        _cache[k]._wght = wght
    return _cache[k]

def pick(f, ch):
    """The Hebrew subset has no Latin punctuation: take . , from Heebo Latin at the same weight."""
    if ord(ch) in f.getBestCmap(): return f
    return font(LA, f._wght)

def shape(text, f, size, rtl=True, tracking=0):
    """Return (list of (svg path d, x offset)), advance width, in px units at `size`, baseline y=0."""
    chars = list(reversed(text)) if rtl else list(text)
    x = 0; out = []
    for ch in chars:
        ff = pick(f, ch); s = size / ff["head"].unitsPerEm
        g = ff.getBestCmap()[ord(ch)]; gs = ff.getGlyphSet()
        if ch != " ":
            pen = SVGPathPen(gs); gs[g].draw(pen)
            out.append((pen.getCommands(), x, s))
        x += ff["hmtx"][g][0] * s + tracking
    return out, x - (tracking if chars else 0), size / f["head"].unitsPerEm

def bounds(text, f, size, rtl=True, tracking=0):
    xmin=ymin=1e9; xmax=ymax=-1e9; x=0
    chars = [c for c in (reversed(text) if rtl else text)]
    for ch in chars:
        ff = pick(f, ch); s = size / ff["head"].unitsPerEm; gs = ff.getGlyphSet(); hm = ff["hmtx"]
        g = ff.getBestCmap()[ord(ch)]
        bp = BoundsPen(gs); gs[g].draw(bp)
        if bp.bounds:
            a,b,c,d = bp.bounds
            xmin=min(xmin,x+a*s); xmax=max(xmax,x+c*s); ymin=min(ymin,b*s); ymax=max(ymax,d*s)
        x += hm[g][0]*s + tracking
    return xmin, ymin, xmax, ymax  # font coords (y up)

def text_svg(text, f, size, x0, y0, fill, rtl=True, tracking=0, skew=0):
    """Glyphs with their left edge at x0 and baseline at y0."""
    parts, adv, _ = shape(text, f, size, rtl, tracking)
    g = "".join(f'<path d="{d}" transform="translate({x:.2f},0) scale({s:.5f},{-s:.5f})"/>' for d, x, s in parts)
    sk = f" skewX({skew})" if skew else ""
    return f'<g fill="{fill}" transform="translate({x0:.2f},{y0:.2f}){sk}">{g}</g>', adv

def wordmark(ink, accent, size=100, latin=None, latin_ink=None):
    """מה שווה with a short accent bar under שווה: the bottom line, checked."""
    fh = font(HE, 900)
    gap = size * 0.32
    b1 = bounds("מה", fh, size); b2 = bounds("שווה", fh, size)
    w1, w2 = b1[2]-b1[0], b2[2]-b2[0]
    pad = size * 0.14
    asc = max(b1[3], b2[3]); desc = min(b1[1], b2[1])
    bar_h = size * 0.10; bar_gap = size * 0.08
    H_he = asc - desc + bar_gap + bar_h
    width = pad*2 + w1 + gap + w2
    lat_h = 0
    if latin:
        fl = font(LA, 700); ls = size*0.21
        lb = bounds(latin, fl, ls, rtl=False, tracking=ls*0.42)
        lat_h = size*0.30 + (lb[3]-lb[1])
    height = pad*2 + H_he + lat_h
    base = pad + asc
    # RTL: "מה" sits on the right, "שווה" on the left.
    x_shva = pad - b2[0]
    x_ma = pad + w2 + gap - b1[0]
    svg = []
    t, _ = text_svg("שווה", fh, size, x_shva, base, ink); svg.append(t)
    t, _ = text_svg("מה", fh, size, x_ma, base, ink); svg.append(t)
    # accent bar under שווה, slightly shorter than the word, left-aligned with it
    bx = pad + w2*0.08; bw = w2*0.84; by = base - desc + bar_gap
    svg.append(f'<rect x="{bx:.2f}" y="{by:.2f}" width="{bw:.2f}" height="{bar_h:.2f}" rx="{bar_h/2:.2f}" fill="{accent}"/>')
    if latin:
        fl = font(LA, 700); ls = size*0.21; tr = ls*0.42
        lb = bounds(latin, fl, ls, rtl=False, tracking=tr)
        lw = lb[2]-lb[0]
        lx = (width - lw)/2 - lb[0]; ly = pad + H_he + size*0.30 + lb[3]
        t, _ = text_svg(latin, fl, ls, lx, ly, latin_ink or ink, rtl=False, tracking=tr); svg.append(t)
    return width, height, "".join(svg)

def svg_doc(w, h, body, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" width="{w:.0f}" height="{h:.0f}" role="img" aria-label="{title}">'
            f'<title>{title}</title>{body}</svg>')

def icon(size=192, bg=NAVY, ink=WHITE, accent=CORAL):
    fh = font(HE, 900)
    gsz = size*0.62
    b = bounds("ש", fh, gsz)
    gw, gh = b[2]-b[0], b[3]-b[1]
    bar_h = size*0.075; bar_gap = size*0.06
    total = gh + bar_gap + bar_h
    top = (size - total)/2
    x = (size - gw)/2 - b[0]; base = top + b[3]
    t, _ = text_svg("ש", fh, gsz, x, base, ink)
    bw = gw*0.72; bx = (size-bw)/2; by = top + gh + bar_gap
    body = (f'<rect width="{size}" height="{size}" rx="{size*0.225:.1f}" fill="{bg}"/>' + t +
            f'<rect x="{bx:.2f}" y="{by:.2f}" width="{bw:.2f}" height="{bar_h:.2f}" rx="{bar_h/2:.2f}" fill="{accent}"/>')
    return body

def write(path, data, mode="w"):
    full = os.path.join(ROOT, path)
    with open(full, mode) as fh: fh.write(data)
    print("wrote", path)

def main():
    import cairosvg
    from PIL import Image
    # Wordmarks (header uses logo-hebrew*; logo.svg carries the Latin name too)
    for name, ink, acc, lat in [("logo-hebrew", NAVY, CORAL, None), ("logo-hebrew-reverse", WHITE, CORAL, None),
                                ("logo", NAVY, CORAL, "MASHAVE"), ("logo-reverse", WHITE, CORAL, "MASHAVE")]:
        w, h, body = wordmark(ink, acc, latin=lat)
        write(f"public/brand/{name}.svg", svg_doc(w, h, body, "מה שווה"))
    ic = svg_doc(192, 192, icon(), "מה שווה")
    write("public/brand/icon.svg", ic); write("app/icon.svg", ic)
    png = cairosvg.svg2png(bytestring=ic.encode(), output_width=180, output_height=180)
    write("app/apple-icon.png", png, "wb")
    im = Image.open(io.BytesIO(cairosvg.svg2png(bytestring=ic.encode(), output_width=256, output_height=256)))
    im.save(os.path.join(ROOT, "app/favicon.ico"), sizes=[(16,16),(32,32),(48,48)]); print("wrote app/favicon.ico")
    # Share image 1200x630
    W, H = 1200, 630
    body = [f'<rect width="{W}" height="{H}" fill="{NAVY_DEEP}"/>']
    ww, wh, wbody = wordmark(WHITE, CORAL, size=118)
    right = W - 96
    body.append(f'<g transform="translate({right-ww:.1f},120)">{wbody}</g>')
    fb = font(HE, 800)
    for i, (line, fill) in enumerate([("פחות לחפש.", WHITE), ("יותר לחסוך.", CORAL)]):
        b = bounds(line, fb, 66)
        x = right - b[2]; y = 120 + wh + 92 + i*84
        t, _ = text_svg(line, fb, 66, x, y, fill); body.append(t)
    fr = font(HE, 400)
    small = "מוצרים מחנויות בישראל ומחו״ל, עם מחיר ומועד בדיקה."
    b = bounds(small, fr, 30)
    t, _ = text_svg(small, fr, 30, right - b[2], 120 + wh + 92 + 84 + 76, MUTED); body.append(t)
    # icon tile on the left
    body.append(f'<g transform="translate(110,175) scale(1.45)">{icon(192, NAVY, WHITE, CORAL)}</g>')
    og = svg_doc(W, H, "".join(body), "מה שווה: פחות לחפש. יותר לחסוך.")
    write("public/og.png", cairosvg.svg2png(bytestring=og.encode(), output_width=W, output_height=H), "wb")

if __name__ == "__main__":
    main()
