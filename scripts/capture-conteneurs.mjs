// Image fixe des conteneurs affichée sur téléphone (voir components/ContainerShowcase.tsx).
//
// La vraie scène 3D (lib/containerScene.ts, option `still`) est rendue dans Chromium sans écran :
// les 13 conteneurs en pyramide, sans la pince, sur fond transparent. Rendu en grand puis réduit
// (bords nets), recadré au plus près de la pile. Produit, pour les thèmes clair et sombre :
//   public/img/conteneurs-{light,dark}-{780,1170}.webp
//
// Usage : `next build` (ou `next dev`) une fois pour la police, puis `node scripts/capture-conteneurs.mjs`.
// Demande python3 avec Pillow et numpy (recadrage et WebP).
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ROOT = resolve(new URL("..", import.meta.url).pathname);
const W = 2400; // cadre de rendu (px) : ≈ 2 × la plus grande image produite
const H = 1800;
const SIZES = [780, 1170];
const work = join(tmpdir(), "bricky-capture-conteneurs");
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });

// Police des étiquettes : le fichier latin de Bricolage Grotesque que next/font a mis dans .next.
function findFont() {
  const files = [];
  const walk = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith(".css") && files.push(p); });
  walk(join(ROOT, ".next/static/css"));
  for (const f of files) {
    for (const m of readFileSync(f, "utf8").matchAll(/@font-face\s*{[^}]*}/g)) {
      if (/Bricolage Grotesque[;'"]/.test(m[0]) && /u\+00\?\?/.test(m[0])) {
        const url = m[0].match(/url\(([^)]+)\)/)[1].replace(/^\/_next\//, "");
        return join(ROOT, ".next", url);
      }
    }
  }
  throw new Error("Police introuvable : lancer `next build` d'abord.");
}
const font = findFont();

execFileSync("npx", ["-y", "esbuild@0.25", join(ROOT, "lib/containerScene.ts"), "--bundle", "--format=iife", "--global-name=CtScene", `--outfile=${join(work, "scene.js")}`, "--log-level=warning"], { cwd: ROOT, stdio: "inherit" });

const page = `<!doctype html><html><head><style>
@font-face{font-family:"Bricolage Grotesque";font-weight:200 800;src:url(/font.woff2) format("woff2");}
html,body{margin:0;background:transparent}canvas{display:block;width:${W}px;height:${H}px}
</style><script src="/scene.js"></script></head><body><canvas id="c"></canvas></body></html>`;
const server = createServer((req, res) => {
  const u = (req.url || "/").split("?")[0];
  if (u === "/") return res.writeHead(200, { "content-type": "text/html" }).end(page);
  if (u === "/scene.js") return res.writeHead(200, { "content-type": "text/javascript" }).end(readFileSync(join(work, "scene.js")));
  if (u === "/font.woff2") return res.writeHead(200, { "content-type": "font/woff2" }).end(readFileSync(font));
  res.writeHead(404).end();
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/`;

// Libellés courts français (lib/i18n/translations.ts, ptype.short.*), dans l'ordre de ContainerShowcase.
const tr = readFileSync(join(ROOT, "lib/i18n/translations.ts"), "utf8");
const CODES = ["hotel", "chateau", "immeuble", "penthouse", "loft", "duplex", "chalet", "local_commercial", "terrain", "parking", "studio", "maison", "appartement"];
const items = CODES.map((code) => ({ code, label: tr.match(new RegExp(`"ptype\\.short\\.${code}": "([^"]+)"`))[1] }));

const { chromium } = require("playwright");
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
for (const theme of ["light", "dark"]) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => console.error(e));
  await p.goto(base);
  await p.evaluate(async ({ items, dark }) => {
    await document.fonts.load('800 96px "Bricolage Grotesque"');
    const h = await window.CtScene.createContainers(document.getElementById("c"), { items, active: 0, reducedMotion: true, compact: false, dark, onPick() {}, still: true });
    h.setActive(true);
  }, { items, dark: theme === "dark" });
  await p.waitForTimeout(300);
  await p.locator("canvas").screenshot({ path: join(work, `${theme}.png`), omitBackground: true });
  await ctx.close();
}
await browser.close();
server.close();

// Recadrage commun aux deux thèmes (ombre comprise), réduction, WebP avec transparence.
execFileSync("python3", ["-c", `
import sys, numpy as np
from PIL import Image
work, out, sizes = sys.argv[1], sys.argv[2], [int(s) for s in sys.argv[3].split(',')]
ims = {t: Image.open(f"{work}/{t}.png").convert("RGBA") for t in ("light", "dark")}
a = np.maximum(*[np.array(i)[:, :, 3] for i in ims.values()])
ys, xs = np.where(a > 6)
x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
pad = int((x1 - x0) * 0.03)
box = (max(0, x0 - pad), max(0, y0 - pad), x1 + pad, y1 + pad)
for t, im in ims.items():
    c = im.crop(box)
    for w in sizes:
        r = c.resize((w, round(c.height * w / c.width)), Image.LANCZOS)
        r.save(f"{out}/conteneurs-{t}-{w}.webp", quality=86, alpha_quality=90, method=6)
        print(t, w, r.size)
`, work, join(ROOT, "public/img"), SIZES.join(",")], { stdio: "inherit" });
