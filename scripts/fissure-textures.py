"""Textures de l'effet « fissuré » des titres de Bricky.

fissure-grain.png  : usure (piqûres, éclats, rayures, zones grisées), 512 × 512, se répète sans raccord.
fissure-lignes.svg : trois cassures (une par ligne de titre), étirées sur la largeur du titre.
Les deux servent de masque CSS : blanc opaque = encre visible, transparent = trou.
"""
import math
import random
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

out_dir = sys.argv[1]
rng = np.random.default_rng(7)
random.seed(11)
N = 512


def periodic_noise(sigma):
    """Bruit blanc filtré par une gaussienne dans l'espace de Fourier : périodique, donc sans raccord."""
    white = rng.standard_normal((N, N))
    f = np.fft.fftfreq(N)
    fx, fy = np.meshgrid(f, f)
    g = np.exp(-2 * (math.pi ** 2) * (sigma ** 2) * (fx ** 2 + fy ** 2))
    n = np.real(np.fft.ifft2(np.fft.fft2(white) * g))
    return (n - n.mean()) / n.std()


alpha = np.ones((N, N))
# Zones usées : légères variations de densité de l'encre (le gris de la référence).
worn = periodic_noise(22)
alpha *= np.clip(1 - 0.12 * np.clip(worn - 0.8, 0, None), 0.86, 1)
# Grain moyen : encre un peu plus claire par endroits.
mid = periodic_noise(3)
alpha *= np.where(mid > 2.3, 0.7, 1)
# Éclats : trous irréguliers de quelques pixels.
chips = periodic_noise(3.2) + 0.7 * periodic_noise(1.1)
alpha *= np.where(chips > 2.75, 0, 1)
# Piqûres fines.
fine = periodic_noise(0.75)
alpha *= np.where(fine > 2.35, 0, 1)

# Rayures : traits fins et courbes, tracés aussi décalés d'une tuile pour rester raccord.
scr = Image.new("L", (N, N), 255)
d = ImageDraw.Draw(scr)
for _ in range(46):
    x, y = random.uniform(0, N), random.uniform(0, N)
    ang = random.uniform(0, math.pi)
    length = random.uniform(8, 38)
    pts = []
    for k in range(7):
        t = k / 6
        ang += random.uniform(-0.35, 0.35)
        pts.append((x + math.cos(ang) * length * t, y + math.sin(ang) * length * t))
    w = 1
    for ox in (-N, 0, N):
        for oy in (-N, 0, N):
            d.line([(px + ox, py + oy) for px, py in pts], fill=0, width=w)
alpha *= np.asarray(scr, dtype=float) / 255

a8 = Image.fromarray(np.uint8(np.clip(alpha, 0, 1) * 255), "L").filter(ImageFilter.GaussianBlur(0.45))
img = Image.new("RGBA", (N, N), (255, 255, 255, 0))
img.putalpha(a8)
img.save(f"{out_dir}/fissure-grain.png", optimize=True)


# ---------- Cassures (SVG) ----------
W, BAND = 1000, 100


def jagged(points, jitter):
    """Ajoute des points intermédiaires légèrement décalés : bords cassés, pas lisses."""
    res = [points[0]]
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        steps = max(1, int(math.hypot(x1 - x0, y1 - y0) / 6))
        for s in range(1, steps + 1):
            t = s / steps
            jx = random.uniform(-jitter, jitter) if s < steps else 0
            jy = random.uniform(-jitter, jitter) if s < steps else 0
            res.append((x0 + (x1 - x0) * t + jx * 0.4, y0 + (y1 - y0) * t + jy))
    return res


def tapered(spine, widths, jitter=0.9):
    """Polygone d'une fissure : bord haut puis bord bas, épaisseur variable le long de la ligne."""
    top, bot = [], []
    for i, (x, y) in enumerate(spine):
        if 0 < i < len(spine) - 1:
            (xa, ya), (xb, yb) = spine[i - 1], spine[i + 1]
        else:
            (xa, ya), (xb, yb) = spine[max(i - 1, 0)], spine[min(i + 1, len(spine) - 1)]
        dx, dy = xb - xa, yb - ya
        ln = math.hypot(dx, dy) or 1
        nx, ny = -dy / ln, dx / ln
        w = widths[i] / 2
        top.append((x + nx * (w + random.uniform(0, jitter)), y + ny * (w + random.uniform(0, jitter))))
        bot.append((x - nx * (w + random.uniform(0, jitter)), y - ny * (w + random.uniform(0, jitter))))
    pts = top + bot[::-1]
    return "M" + " L".join(f"{px:.1f} {py:.1f}" for px, py in pts) + " Z"


def walk(x0, y0, ang, length, step, turn):
    pts = [(x0, y0)]
    x, y = x0, y0
    travelled = 0
    while travelled < length:
        s = random.uniform(step * 0.6, step * 1.4)
        ang += random.uniform(-turn, turn)
        x, y = x + math.cos(ang) * s, y + math.sin(ang) * s
        pts.append((x, y))
        travelled += s
    return pts


paths = []
for band in range(3):
    top = band * BAND
    center = top + 49
    # Cassure principale : traverse toute la ligne, descend puis remonte comme sur la référence.
    spine = [(-30, center + random.uniform(-6, 6))]
    x = -30
    phase = random.uniform(0, math.pi * 2)
    while x < W + 30:
        x += random.uniform(26, 52)
        drift = 7 * math.sin(x / 160 + phase)
        y = center + drift + random.uniform(-5, 5)
        spine.append((x, max(top + 32, min(top + 66, y))))
    spine = jagged(spine, 2.2)
    n = len(spine)
    widths = []
    for i in range(n):
        t = i / (n - 1)
        swell = 4.2 + 5.2 * (0.5 + 0.5 * math.sin(t * 8 + phase)) + random.uniform(-0.8, 0.8)
        widths.append(max(2.2, swell))
    paths.append(tapered(spine, widths, 1.1))
    # Ramifications : partent de la cassure, s'affinent jusqu'à disparaître.
    for _ in range(random.randint(4, 6)):
        i = random.randint(int(n * 0.06), int(n * 0.94))
        bx, by = spine[i]
        up = random.random() < 0.5
        ang = (-1 if up else 1) * random.uniform(0.5, 1.3) + (0 if random.random() < 0.5 else math.pi)
        br = walk(bx, by, ang, random.uniform(14, 34), 5, 0.5)
        br = [(px, max(top + 4, min(top + 96, py))) for px, py in br]
        bw = [max(0.3, 3.4 * (1 - k / (len(br) - 1)) + 0.3) for k in range(len(br))]
        paths.append(tapered(br, bw, 0.4))
    # Fêlures fines isolées dans l'épaisseur des lettres.
    for _ in range(random.randint(7, 10)):
        hx, hy = random.uniform(20, W - 20), top + random.uniform(18, 82)
        hl = walk(hx, hy, random.uniform(0, math.pi * 2), random.uniform(10, 30), 4, 0.7)
        hw = [0.9 * math.sin(math.pi * k / (len(hl) - 1)) + 0.25 for k in range(len(hl))]
        paths.append(tapered(hl, hw, 0.2))
    # Éclats arrachés le long de la cassure.
    for _ in range(random.randint(3, 5)):
        i = random.randint(2, n - 3)
        cx, cy = spine[i]
        cy += random.choice([-1, 1]) * random.uniform(3, 7)
        r = random.uniform(2.2, 4.8)
        k = random.randint(5, 7)
        blob = [(cx + math.cos(2 * math.pi * j / k) * r * random.uniform(0.6, 1.3),
                 cy + math.sin(2 * math.pi * j / k) * r * random.uniform(0.5, 1.1)) for j in range(k)]
        paths.append("M" + " L".join(f"{px:.1f} {py:.1f}" for px, py in blob) + " Z")

svg = (
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {BAND * 3}" preserveAspectRatio="none">'
    '<defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="300">'
    f'<rect width="{W}" height="{BAND * 3}" fill="#fff"/>'
    f'<path fill="#000" d="{" ".join(paths)}"/>'
    '</mask></defs>'
    f'<rect width="{W}" height="{BAND * 3}" fill="#fff" mask="url(#m)"/>'
    "</svg>"
)
open(f"{out_dir}/fissure-lignes.svg", "w").write(svg)
print("ok", len(svg) // 1024, "KB svg")


# ---------- Cassures par morceau de texte (ordinateur) ----------
# Sur ordinateur, le masque est posé sur chaque morceau de texte (« bien » reste hors effet).
# Le cadre d'un morceau est la boîte du texte de Bungee : les capitales vont de 23 % à 77 %
# de sa hauteur, d'où une cassure centrée à 50 %, qui ne sort jamais de cette zone.
def band_svg(seed):
    random.seed(seed)
    H, center, lo, hi = 100, 50, 27, 73
    parts = []
    spine = [(-30, center + random.uniform(-4, 4))]
    x = -30
    phase = random.uniform(0, math.pi * 2)
    while x < W + 30:
        x += random.uniform(26, 52)
        y = center + 7 * math.sin(x / 160 + phase) + random.uniform(-4, 4)
        spine.append((x, max(lo + 4, min(hi - 4, y))))
    spine = jagged(spine, 2.0)
    n = len(spine)
    widths = []
    for i in range(n):
        t = i / (n - 1)
        widths.append(max(1.8, 3.4 + 4.2 * (0.5 + 0.5 * math.sin(t * 8 + phase)) + random.uniform(-0.6, 0.6)))
    parts.append(tapered(spine, widths, 1.1))
    for _ in range(random.randint(4, 6)):
        i = random.randint(int(n * 0.06), int(n * 0.94))
        bx, by = spine[i]
        ang = (-1 if random.random() < 0.5 else 1) * random.uniform(0.5, 1.3) + (0 if random.random() < 0.5 else math.pi)
        br = walk(bx, by, ang, random.uniform(12, 28), 5, 0.5)
        br = [(px, max(lo, min(hi, py))) for px, py in br]
        bw = [max(0.3, 3.4 * (1 - k / (len(br) - 1)) + 0.3) for k in range(len(br))]
        parts.append(tapered(br, bw, 0.4))
    for _ in range(random.randint(7, 10)):
        hx, hy = random.uniform(20, W - 20), random.uniform(lo + 2, hi - 2)
        hl = walk(hx, hy, random.uniform(0, math.pi * 2), random.uniform(10, 26), 4, 0.7)
        hl = [(px, max(lo, min(hi, py))) for px, py in hl]
        hw = [0.9 * math.sin(math.pi * k / (len(hl) - 1)) + 0.25 for k in range(len(hl))]
        parts.append(tapered(hl, hw, 0.2))
    for _ in range(random.randint(3, 5)):
        i = random.randint(2, n - 3)
        cx, cy = spine[i]
        cy += random.choice([-1, 1]) * random.uniform(3, 6)
        r = random.uniform(2.2, 4.5)
        k = random.randint(5, 7)
        blob = [(cx + math.cos(2 * math.pi * j / k) * r * random.uniform(0.6, 1.3),
                 cy + math.sin(2 * math.pi * j / k) * r * random.uniform(0.5, 1.1)) for j in range(k)]
        parts.append("M" + " L".join(f"{px:.1f} {py:.1f}" for px, py in blob) + " Z")
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="none">'
        f'<defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="{W}" height="{H}">'
        f'<rect width="{W}" height="{H}" fill="#fff"/>'
        f'<path fill="#000" d="{" ".join(parts)}"/>'
        "</mask></defs>"
        f'<rect width="{W}" height="{H}" fill="#fff" mask="url(#m)"/>'
        "</svg>"
    )


for name, seed in (("a", 23), ("b", 41)):
    open(f"{out_dir}/fissure-ligne-{name}.svg", "w").write(band_svg(seed))
print("ok morceaux a et b")
