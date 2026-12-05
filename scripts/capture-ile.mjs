// Enregistre la boucle vidéo de l'île de l'accueil affichée sur téléphone (voir components/BrickyIsland.tsx).
//
// La vraie scène 3D (lib/islandScene.ts) est rendue dans Chromium sans écran, image par image sur un
// temps simulé : un tour complet en LOOP secondes, sans flottement (fait en CSS) pour une boucle sans
// raccord. Produit, pour les thèmes clair et sombre :
//   public/video/ile-{light,dark}.mp4  — H.264 640×(2×688), couleur (prémultipliée) en haut, transparence en bas
//   public/img/ile/ile-{light,dark}-800.webp — première image (affichée avant la vidéo)
//   lib/islandLoop.ts                  — position des badges au fil du tour
//
// Usage : npm install, puis `node scripts/capture-ile.mjs` (demande ffmpeg avec libx264 et libwebp).
// TEST=1 rend seulement quelques images (vérification rapide, rien n'est écrit dans le projet).
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ROOT = resolve(new URL("..", import.meta.url).pathname);
const LOOP = 40; // secondes par tour (la cascade avance de 0,9/s : 36 cycles entiers)
const FPS = 24;
const FRAMES = LOOP * FPS;
const WARMUP = 3; // secondes : le temps que les bâtiments finissent de pousser
const W = 400; // cadre CSS de l'image fixe (aspect 400×430)
const H = 430;
const DPR = 2;
const VIDEO_W = 640; // vidéo un peu plus petite que l'image fixe : ≈ 1,7 Mo au lieu de 12
const VIDEO_H = 688;
const BADGE_RATE = 6; // positions de badges enregistrées par seconde
const COUNTS = { villa: 1, appartement: 2, immeuble: 3 };
const KINDS = ["appartement", "immeuble", "villa"];
const work = join(tmpdir(), "bricky-capture-ile");

rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });

// 1. la scène en un seul fichier pour le navigateur
execFileSync("npx", ["-y", "esbuild@0.25", join(ROOT, "lib/islandScene.ts"), "--bundle", "--format=iife", "--global-name=IslandScene", `--outfile=${join(work, "scene.js")}`, "--log-level=warning"], { cwd: ROOT, stdio: "inherit" });

const page = `<!doctype html><html><head><style>
html,body{margin:0;background:transparent}#wrap{position:relative;width:${W}px;height:${H}px}
canvas{display:block;width:100%;height:100%}#ov{position:absolute;inset:0}
</style><script>
// temps simulé : la boucle de la scène n'avance que quand le script le demande
let vt = 0, q = [];
performance.now = () => vt;
window.requestAnimationFrame = (cb) => { q.push(cb); return q.length; };
window.cancelAnimationFrame = () => {};
window.tick = (ms) => { vt += ms; const run = q; q = []; run.forEach((cb) => cb(vt)); };
</script><script src="/scene.js"></script></head>
<body><div id="wrap"><canvas id="c"></canvas><div id="ov"></div></div></body></html>`;

const MIME = { ".js": "text/javascript", ".html": "text/html", ".png": "image/png", ".webp": "image/webp" };
const server = createServer((req, res) => {
  const url = decodeURIComponent((req.url || "/").split("?")[0]);
  if (url === "/") return res.writeHead(200, { "content-type": "text/html" }).end(page);
  const file = url === "/scene.js" ? join(work, "scene.js") : join(ROOT, "public", url);
  if (!file.startsWith(ROOT) && !file.startsWith(work)) return res.writeHead(403).end();
  if (!existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream" }).end(readFileSync(file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/`;

const { chromium } = require("playwright");
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const badges = {};

for (const theme of ["light", "dark"]) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => console.error(e));
  await p.goto(base);
  await p.evaluate(async ({ dark, counts, loop }) => {
    const labels = Object.fromEntries(["appartement", "immeuble", "maison", "villa", "commerce", "terrain"].map((k) => [k, { one: k, many: k }]));
    window.h = await window.IslandScene.createIsland(document.getElementById("c"), document.getElementById("ov"), {
      counts, mode: "demo", dark, reducedMotion: false, compact: false, labels, mascotUrl: "/mascot-icon.png", loopSeconds: loop,
    });
  }, { dark: theme === "dark", counts: COUNTS, loop: LOOP });
  await p.waitForTimeout(2500); // nuages et mascotte (images) chargés
  await p.evaluate(() => window.h.setActive(true));
  const step = 1000 / FPS;
  for (let i = 0; i < WARMUP * FPS; i++) await p.evaluate((ms) => window.tick(ms), step);

  const dir = join(work, theme);
  mkdirSync(dir);
  const track = [];
  const t0 = Date.now();
  for (let i = 0; i < (process.env.TEST ? 3 : FRAMES); i++) {
    const { png, marks } = await p.evaluate((ms) => {
      window.tick(ms);
      const png = document.getElementById("c").toDataURL("image/png");
      const marks = [...document.querySelectorAll(".island-badge")].map((b) => {
        const m = /translate3d\(([-\d.]+)px, ([-\d.]+)px/.exec(b.style.transform);
        return { kind: b.querySelector("span")?.textContent, x: m ? +m[1] : 0, y: m ? +m[2] : 0, behind: b.classList.contains("is-behind") };
      });
      return { png, marks };
    }, step);
    writeFileSync(join(dir, `f${String(i).padStart(4, "0")}.png`), Buffer.from(png.split(",")[1], "base64"));
    track.push(marks);
    if (i % 48 === 0) console.log(`${theme} ${i}/${FRAMES} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  }
  await ctx.close();
  if (process.env.TEST) { console.log(dir, JSON.stringify(track[0])); process.exit(0); }

  // L'image d'indice k a été rendue après (WARMUP*FPS + k + 1) pas. On décale la boucle pour que la
  // vidéo commence exactement à l'angle de départ de la scène (celui de l'image fixe).
  const shift = (FRAMES - ((WARMUP * FPS + 1) % FRAMES)) % FRAMES;
  const order = Array.from({ length: FRAMES }, (_, k) => (k + shift) % FRAMES);
  const seq = join(work, `${theme}-seq`);
  mkdirSync(seq);
  order.forEach((src, k) => {
    writeFileSync(join(seq, `f${String(k).padStart(4, "0")}.png`), readFileSync(join(dir, `f${String(src).padStart(4, "0")}.png`)));
  });

  mkdirSync(join(ROOT, "public/video"), { recursive: true });
  execFileSync("ffmpeg", [
    "-y", "-loglevel", "error", "-framerate", String(FPS), "-i", join(seq, "f%04d.png"),
    "-filter_complex",
    `[0:v]format=rgba,scale=${VIDEO_W}:${VIDEO_H}:flags=lanczos,format=rgba,split[a][b];[a]premultiply=inplace=1,format=rgb24[c];[b]alphaextract,format=rgb24[m];[c][m]vstack,format=yuv420p[v]`,
    "-map", "[v]", "-c:v", "libx264", "-preset", "veryslow", "-crf", "32", "-g", String(FPS * 10), "-bf", "8",
    "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", join(ROOT, `public/video/ile-${theme}.mp4`),
  ], { stdio: "inherit" });
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", join(seq, "f0000.png"), "-c:v", "libwebp", "-quality", "82", "-compression_level", "6", join(ROOT, `public/img/ile/ile-${theme}-800.webp`)], { stdio: "inherit" });

  if (theme === "light") {
    // badges : un point tous les 1/BADGE_RATE s, en % du cadre ; 1 = de l'autre côté de l'île
    for (const kind of KINDS) {
      const pts = [];
      for (let k = 0; k < FRAMES; k += FPS / BADGE_RATE) {
        const m = track[order[k]].find((b) => b.kind === kind);
        pts.push(+((m.x / W) * 100).toFixed(2), +((m.y / H) * 100).toFixed(2), m.behind ? 1 : 0);
      }
      badges[kind] = pts;
    }
  }
}

await browser.close();
server.close();

const out = `// Généré par scripts/capture-ile.mjs : ne pas modifier à la main.
// Boucle vidéo de l'île sur téléphone : durée d'un tour et position des badges
// (x %, y % du cadre ${W}×${H}, 1 si le bien est de l'autre côté de l'île), ${BADGE_RATE} points par seconde.
export const LOOP_SECONDS = ${LOOP};
export const BADGE_RATE = ${BADGE_RATE};
export const LOOP_BADGES: Record<string, number[]> = {
${KINDS.map((k) => `  ${k}: [${badges[k].join(",")}],`).join("\n")}
};
`;
writeFileSync(join(ROOT, "lib/islandLoop.ts"), out);
console.log("ok");
