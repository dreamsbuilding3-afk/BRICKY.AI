// Île de l'accueil sur téléphone : boucle vidéo pré-enregistrée de la scène 3D (scripts/capture-ile.mjs).
//
// La 3D en direct faisait ramer le défilement sur mobile. Ici le téléphone ne fait que décoder une
// vidéo (puce dédiée) et la dessiner avec un shader minuscule : la vidéo porte la couleur en haut et
// la transparence en bas (le H.264 n'a pas de canal alpha et marche partout, iPhone compris).
// Les badges suivent les bâtiments grâce aux positions relevées pendant l'enregistrement.
import { BADGE_RATE, LOOP_BADGES } from "./islandLoop";

export type LoopHandle = {
  setActive(active: boolean): void;
  setDark(dark: boolean): void;
  dispose(): void;
};

type Opts = {
  stage: HTMLElement; // reçoit la classe is-looping dès la première image dessinée
  frame: HTMLElement; // cadre 400×430 de l'image fixe : canvas, vidéo et badges y sont placés
  canvas: HTMLCanvasElement;
  dark: boolean;
};

const VERT = `attribute vec2 p; varying vec2 uv;
void main() { uv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }`;
// couleur prémultipliée en haut, transparence (niveaux de gris) en bas
const FRAG = `precision mediump float; uniform sampler2D t; varying vec2 uv;
void main() {
  vec3 c = texture2D(t, vec2(uv.x, uv.y * 0.5)).rgb;
  float a = clamp((texture2D(t, vec2(uv.x, 0.5 + uv.y * 0.5)).r - 0.03) / 0.94, 0.0, 1.0);
  gl_FragColor = vec4(min(c, vec3(a)), a);
}`;

export function createLoop({ stage, frame, canvas, dark }: Opts): LoopHandle | null {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) return null;
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.clearColor(0, 0, 0, 0);

  // La vidéo reste dans la page (invisible) : Safari ne décode pas toujours une vidéo détachée.
  const video = document.createElement("video");
  video.className = "island-loop-video";
  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = "auto";
  video.setAttribute("muted", "");
  video.setAttribute("playsinline", "");
  video.setAttribute("aria-hidden", "true");
  video.disablePictureInPicture = true;
  frame.appendChild(video);

  const badges = [...frame.querySelectorAll<HTMLElement>(".island-badge[data-kind]")]
    .map((el) => ({ el, pts: LOOP_BADGES[el.dataset.kind || ""], behind: false, left: el.style.left, top: el.style.top }))
    .filter((b) => b.pts);
  // badges posés à la main (image fixe) ou guidés par la vidéo
  function followVideo(on: boolean) {
    for (const b of badges) {
      b.el.style.left = on ? "0" : b.left;
      b.el.style.top = on ? "0" : b.top;
      if (!on) {
        b.el.style.transform = "";
        b.el.classList.remove("is-behind");
        b.behind = false;
      }
    }
  }

  let w = 0;
  let h = 0;
  const fit = () => {
    w = frame.clientWidth;
    h = frame.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  fit();
  const ro = new ResizeObserver(() => {
    fit();
    if (shown) draw(video.currentTime);
  });
  ro.observe(frame);

  let active = false;
  let shown = false;
  let disposed = false;
  let lastTime = -1;
  let raf = 0;
  let vfc = 0;
  const hasVfc = "requestVideoFrameCallback" in HTMLVideoElement.prototype;

  function placeBadges(t: number) {
    for (const b of badges) {
      const n = b.pts.length / 3;
      const f = (((t * BADGE_RATE) % n) + n) % n;
      const i = Math.floor(f);
      const j = (i + 1) % n;
      const k = f - i;
      const x = b.pts[i * 3] + (b.pts[j * 3] - b.pts[i * 3]) * k;
      const y = b.pts[i * 3 + 1] + (b.pts[j * 3 + 1] - b.pts[i * 3 + 1]) * k;
      const behind = b.pts[(k < 0.5 ? i : j) * 3 + 2] === 1;
      b.el.style.transform = `translate3d(${((x * w) / 100).toFixed(1)}px, ${((y * h) / 100).toFixed(1)}px, 0) translate(-50%, -100%) scale(${behind ? 0.86 : 1})`;
      if (behind !== b.behind) {
        b.behind = behind;
        b.el.classList.toggle("is-behind", behind);
      }
    }
  }

  function draw(t: number) {
    if (video.readyState < 2) return;
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGB, gl!.RGB, gl!.UNSIGNED_BYTE, video);
    gl!.clear(gl!.COLOR_BUFFER_BIT);
    gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
    if (!shown) {
      shown = true;
      followVideo(true);
      stage.classList.add("is-looping");
    }
    placeBadges(t);
  }

  function onFrame(_now: number, meta: { mediaTime: number }) {
    vfc = 0;
    if (disposed) return;
    draw(meta.mediaTime);
    if (active) vfc = video.requestVideoFrameCallback(onFrame);
  }
  function onRaf() {
    raf = 0;
    if (disposed || !active) return;
    const t = video.currentTime;
    if (t !== lastTime) {
      lastTime = t;
      draw(t);
    }
    raf = requestAnimationFrame(onRaf);
  }

  function run() {
    if (!active || disposed) return;
    video.play().then(
      () => {
        if (!active || disposed) return;
        if (hasVfc) {
          if (!vfc) vfc = video.requestVideoFrameCallback(onFrame);
        } else if (!raf) raf = requestAnimationFrame(onRaf);
      },
      // lecture refusée (ex. mode économie d'énergie sur iPhone) : l'image fixe reste affichée
      () => {},
    );
  }
  function halt() {
    video.pause();
    if (vfc) video.cancelVideoFrameCallback(vfc);
    vfc = 0;
    cancelAnimationFrame(raf);
    raf = 0;
  }

  function load(darkTheme: boolean, at = 0) {
    shown = false;
    stage.classList.remove("is-looping"); // l'image fixe du bon thème le temps de charger
    followVideo(false);
    video.src = `/video/ile-${darkTheme ? "dark" : "light"}.mp4`;
    if (at > 0) video.addEventListener("loadedmetadata", () => { video.currentTime = at; }, { once: true });
    video.load();
    run();
  }

  // contexte graphique perdu ou vidéo illisible : retour à l'image fixe
  const giveUp = () => {
    halt();
    disposed = true;
    stage.classList.remove("is-looping");
    followVideo(false);
  };
  const onLost = (e: Event) => {
    e.preventDefault();
    giveUp();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  video.addEventListener("error", giveUp);

  let isDark = dark;
  load(isDark);

  return {
    setActive(next) {
      if (next === active) return;
      active = next;
      if (active) run();
      else halt();
    },
    setDark(next) {
      if (next === isDark) return;
      isDark = next;
      halt();
      load(isDark, video.currentTime);
    },
    dispose() {
      disposed = true;
      halt();
      ro.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      video.removeEventListener("error", giveUp);
      stage.classList.remove("is-looping");
      followVideo(false);
      video.removeAttribute("src");
      video.load();
      video.remove();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
