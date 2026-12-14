/* ==========================================================================
   Kingsley: "A book is born", a scroll-driven Three.js film.
   Three.js loads only when the section is near, and only on desktop.
   Phones and reduced-motion visitors get the five acts as plain text.
   ========================================================================== */
(function () {
  'use strict';
  var film = document.getElementById('how-it-works');
  if (!film || !film.classList.contains('film')) return;
  var gl = document.createElement('canvas').getContext('webgl');
  if (innerWidth < 760 || matchMedia('(prefers-reduced-motion: reduce)').matches || !gl) { film.classList.add('film--static'); return; }
  var BASE = 'https://cdn.jsdelivr.net/npm/three@0.147.0/';
  var LIBS = ["build/three.min.js", "examples/js/shaders/CopyShader.js", "examples/js/shaders/LuminosityHighPassShader.js", "examples/js/postprocessing/Pass.js", "examples/js/postprocessing/EffectComposer.js", "examples/js/postprocessing/RenderPass.js", "examples/js/postprocessing/ShaderPass.js", "examples/js/postprocessing/UnrealBloomPass.js"];
  function load(i, done) {
    if (i >= LIBS.length) return done();
    var s = document.createElement('script'); s.src = BASE + LIBS[i];
    s.onload = s.onerror = function () { load(i + 1, done); };
    document.head.appendChild(s);
  }
  var started = false;
  var near = new IntersectionObserver(function (es) {
    if (!es[0].isIntersecting || started) return;
    started = true; near.disconnect();
    load(0, function () {
      if (!window.THREE) { film.classList.add('film--static'); return; }
      film.classList.add('film--live');
      init();
    });
  }, { rootMargin: '150% 0px' });
  near.observe(film);

  function init() {
const T = THREE;
const cv = document.getElementById('filmCanvas');
const R = new T.WebGLRenderer({ canvas: cv, antialias: true });
R.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
R.outputEncoding = T.sRGBEncoding;
R.toneMapping = T.ACESFilmicToneMapping;
R.toneMappingExposure = 0.92;
R.shadowMap.enabled = true;
R.shadowMap.type = T.PCFSoftShadowMap;

const S = new T.Scene();
S.background = new T.Color('#0b0810');
S.fog = new T.Fog('#0b0810', 9, 26);
const C = new T.PerspectiveCamera(36, 1, 0.1, 100);

/* ---------- light ---------- */
S.add(new T.AmbientLight('#ffffff', 0.18));
const key = new T.SpotLight('#fff1dc', 2.2, 40, 0.55, 0.6, 1.2);
key.position.set(3, 9, 6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004;
S.add(key); S.add(key.target);
const rimA = new T.PointLight('#8f6bff', 2.4, 18); rimA.position.set(-5, 2, -3); S.add(rimA);
const rimB = new T.PointLight('#3fb6ff', 1.6, 18); rimB.position.set(5, -1, -4); S.add(rimB);
const glow = new T.PointLight('#ffcf7a', 0, 8); glow.position.set(0, 1, 2.5); S.add(glow);

/* floor that catches light and shadow */
const floor = new T.Mesh(new T.CircleGeometry(14, 64), new T.MeshStandardMaterial({ color: '#120d17', roughness: 0.55, metalness: 0.2 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -1.6; floor.receiveShadow = true; S.add(floor);

/* ---------- canvas textures ---------- */
function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
}
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const pageTex = tex(512, 724, (g, w, h) => {
  g.fillStyle = '#f6efe2'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#5b5148';
  for (let y = 70; y < h - 60; y += 22) { if (rnd() < 0.08) continue; g.fillRect(56, y, (w - 112) * (0.55 + rnd() * 0.45), 5); }
});
/* ink canvas is rewritten as act three plays */
const inkC = document.createElement('canvas'); inkC.width = 512; inkC.height = 724;
const inkG = inkC.getContext('2d');
const inkTex = new T.CanvasTexture(inkC); inkTex.encoding = T.sRGBEncoding;
const inkLines = []; for (let y = 120; y < 660; y += 24) inkLines.push([y, 0.5 + rnd() * 0.5]);
let inkShown = -1;
function drawInk(f) {
  const n = Math.floor(f * inkLines.length * 10);
  if (n === inkShown) return; inkShown = n;
  inkG.fillStyle = '#000'; inkG.fillRect(0, 0, 512, 724);
  inkG.fillStyle = '#ffd27a';
  inkG.font = '600 30px Georgia,serif'; if (f > 0.02) inkG.fillText('Chapter One', 56, 86);
  for (let i = 0; i < inkLines.length; i++) {
    const part = Math.min(1, Math.max(0, f * inkLines.length - i));
    if (part <= 0) break;
    inkG.fillRect(56, inkLines[i][0], (400 * inkLines[i][1]) * part, 4);
  }
  inkTex.needsUpdate = true;
}
drawInk(0);
const coverTex = tex(600, 828, (g, w, h) => {
  let gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2b1640'); gr.addColorStop(0.42, '#b44a3c'); gr.addColorStop(0.6, '#f0a85a'); gr.addColorStop(1, '#2a1012');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const sg = g.createRadialGradient(390, 470, 10, 390, 470, 170); sg.addColorStop(0, '#fff4cf'); sg.addColorStop(0.25, '#ffd27acc'); sg.addColorStop(1, '#ffb04a00');
  g.fillStyle = sg; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff1c9'; g.beginPath(); g.arc(390, 470, 46, 0, 7); g.fill();
  const hill = (y, a, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 20) g.lineTo(x, y + Math.sin(x / 90 + a) * 26 + Math.sin(x / 37 + a) * 8); g.lineTo(w, h); g.lineTo(0, h); g.fill(); };
  hill(500, 0, '#7a3a33'); hill(545, 2, '#4d2423'); hill(600, 4, '#2a1416');
  g.fillStyle = '#e9a75c88'; g.beginPath(); g.moveTo(370, 540); g.bezierCurveTo(330, 620, 210, 690, 160, h); g.lineTo(290, h); g.bezierCurveTo(320, 700, 380, 620, 392, 540); g.fill();
  g.fillStyle = '#ffffffcc'; g.font = '600 20px Helvetica,Arial,sans-serif'; g.fillText('A  M E M O I R', 60, 80);
  g.fillStyle = '#00000059'; g.fillRect(0, 0, 26, h);
});
const foilTex = tex(600, 828, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffd27a'; g.font = '600 64px Georgia,serif';
  g.fillText('The Story', 60, 200); g.fillText('Only You', 60, 270); g.fillText('Can Tell', 60, 340);
  g.fillRect(60, 372, 90, 5);
  g.font = '600 24px Helvetica,Arial,sans-serif'; g.fillText('Y O U R   N A M E', 60, 420);
  g.font = 'italic 26px Georgia,serif'; g.fillText('Kingsley', 60, 780);
});

/* ---------- loose pages: real bending sheets ---------- */
const PW = 2.1, PH = 2.97, N = 34;
const pageMat = new T.MeshStandardMaterial({ map: pageTex, roughness: 0.78, side: T.DoubleSide });
const pages = [];
for (let i = 0; i < N; i++) {
  const geo = new T.PlaneGeometry(PW, PH, 18, 1);
  const m = new T.Mesh(geo, pageMat); m.castShadow = true;
  const base = geo.attributes.position.array.slice();
  const a = i / N * Math.PI * 2;
  m.userData = { base, a, r: 2.6 + rnd() * 2.6, y: (rnd() - 0.5) * 3.4, ph: rnd() * 6.28, sp: 0.4 + rnd() * 0.6, tilt: (rnd() - 0.5) * 1.4 };
  S.add(m); pages.push(m);
}
function bend(m, curl, flutter, t) {
  const pos = m.geometry.attributes.position, b = m.userData.base;
  for (let k = 0; k < pos.count; k++) {
    const x = b[k * 3], u = (x + PW / 2) / PW;
    pos.array[k * 3 + 2] = curl * u * u * 1.1 + Math.sin(u * 3.2 + t * 2.2 + m.userData.ph) * flutter;
  }
  pos.needsUpdate = true; m.geometry.computeVertexNormals();
}

/* ---------- the book ---------- */
const book = new T.Group(); S.add(book);
const BW = 2.26, BD = 3.1, BT = 0.05;
const boardMat = new T.MeshStandardMaterial({ color: '#5a1022', roughness: 0.55 });
const coverFace = new T.MeshStandardMaterial({ map: coverTex, emissiveMap: foilTex, emissive: new T.Color('#ffc864'), emissiveIntensity: 0, roughness: 0.5, metalness: 0.05 });
const block = new T.Mesh(new T.BoxGeometry(PW, 0.42, PH), [
  new T.MeshStandardMaterial({ color: '#efe6d6', roughness: 0.9 }), new T.MeshStandardMaterial({ color: '#efe6d6', roughness: 0.9 }),
  new T.MeshStandardMaterial({ map: pageTex, emissiveMap: inkTex, emissive: new T.Color('#ffb347'), emissiveIntensity: 0, roughness: 0.8 }),
  new T.MeshStandardMaterial({ color: '#efe6d6' }), new T.MeshStandardMaterial({ color: '#efe6d6', roughness: 0.9 }), new T.MeshStandardMaterial({ color: '#efe6d6', roughness: 0.9 })
]);
block.castShadow = true; block.position.y = 0.21; book.add(block);
const back = new T.Mesh(new T.BoxGeometry(BW, BT, BD), boardMat); back.position.y = -BT / 2; back.castShadow = true; book.add(back);
const spine = new T.Mesh(new T.BoxGeometry(BT * 2, 0.52, BD), boardMat); spine.position.set(-BW / 2, 0.21, 0); book.add(spine);
const hinge = new T.Group(); hinge.position.set(-BW / 2, 0.42 + BT / 2, 0); book.add(hinge);
const front = new T.Mesh(new T.BoxGeometry(BW, BT, BD), [boardMat, boardMat, coverFace, boardMat, boardMat, boardMat]);
front.position.x = BW / 2; front.castShadow = true; hinge.add(front);

/* ---------- gold dust ---------- */
const DN = 1400, dPos = new Float32Array(DN * 3), dSeed = [];
for (let i = 0; i < DN; i++) { dSeed.push([rnd() * 6.28, 1 + rnd() * 7, (rnd() - 0.5) * 7, 0.1 + rnd() * 0.4]); }
const dGeo = new T.BufferGeometry(); dGeo.setAttribute('position', new T.BufferAttribute(dPos, 3));
const dot = tex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.3, '#ffffffaa'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const dMat = new T.PointsMaterial({ size: 0.07, map: dot, transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: '#ffd9a0' });
S.add(new T.Points(dGeo, dMat));

/* ---------- post: bloom ---------- */
let comp = null, bloom = null;
if (T.EffectComposer && T.UnrealBloomPass) {
  comp = new T.EffectComposer(R);
  comp.addPass(new T.RenderPass(S, C));
  bloom = new T.UnrealBloomPass(new T.Vector2(1, 1), 0.45, 0.4, 0.88);
  comp.addPass(bloom);
}

/* ---------- timeline helpers ---------- */
const cl = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
const seg = (p, a, b) => cl((p - a) / (b - a));
const ez = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const lerp = (a, b, t) => a + (b - a) * t;
const V = (x, y, z) => new T.Vector3(x, y, z);
/* camera keyframes [progress, eye, look] */
const KF = [
  [0.00, V(0, 1.2, 11), V(0, 0, 0)],
  [0.20, V(4.5, 2.4, 7.5), V(0, 0, 0)],
  [0.38, V(0.8, 7.2, 3.4), V(0, 0, 0)],
  [0.55, V(0.4, 3.4, 1.25), V(0.1, 0.3, 0)],
  [0.72, V(-4.2, 3.4, 4.6), V(0, 0.3, 0)],
  [0.86, V(2.6, 1.6, 6.4), V(0, 1.2, 0)],
  [1.00, V(0, 1.4, 6.1), V(0, 1.45, 0)]
];
const eye = V(0, 0, 0), look = V(0, 0, 0);
function camAt(p) {
  let i = 0; while (i < KF.length - 2 && p > KF[i + 1][0]) i++;
  const a = KF[i], b = KF[i + 1], t = ez(seg(p, a[0], b[0]));
  eye.lerpVectors(a[1], b[1], t); look.lerpVectors(a[2], b[2], t);
}
/* one colour per act */
const PAL = ['#8f6bff', '#3fd6c8', '#4f8bff', '#ff4f7a', '#ffb347'].map((c) => new T.Color(c));
const PAL2 = ['#3fb6ff', '#6b5bff', '#ffcf7a', '#a64dff', '#ff7a50'].map((c) => new T.Color(c));
const tmpA = new T.Color(), tmpB = new T.Color();
function palAt(arr, p, out) { const f = p * 4, i = Math.min(3, Math.floor(f)), u = f - i; return out.copy(arr[i]).lerp(arr[i + 1], u * u * (3 - 2 * u)); }

/* ---------- scroll ---------- */
const caps = [...film.querySelectorAll('.film-cap')], prog = document.getElementById('filmProg'), hint = document.getElementById('filmHint');
let target = 0, p = 0;
function measure() { const r = film.getBoundingClientRect(); const span = r.height - innerHeight; target = span > 0 ? cl(-r.top / span) : 0; }
addEventListener('scroll', measure, { passive: true });
function size() {
  const w = cv.clientWidth, h = cv.clientHeight;
  R.setSize(w, h, false); C.aspect = w / h; C.fov = w < 700 ? 48 : 36; C.updateProjectionMatrix();
  if (comp) { comp.setSize(w, h); comp.setPixelRatio && comp.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6)); }
}
addEventListener('resize', size); size(); measure();

const clock = new T.Clock();
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let running = false;
function frame() {
  if (!running) return;
  requestAnimationFrame(frame);
  const t = reduce ? 0 : clock.getElapsedTime();
  p += (target - p) * 0.06;

  const gather = ez(seg(p, 0.12, 0.40));   /* pages fly into a stack */
  const write  = seg(p, 0.44, 0.62);       /* ink writes across the top page */
  const bindT  = ez(seg(p, 0.62, 0.76));   /* cover closes */
  const stand  = ez(seg(p, 0.78, 0.96));   /* book stands up */

  /* pages */
  for (let i = 0; i < N; i++) {
    const m = pages[i], d = m.userData;
    const lag = i / N * 0.35, g = ez(cl((gather - lag * 0.4) / (1 - lag * 0.4)));
    const ang = d.a + t * 0.12 * d.sp + p * 5.5;
    const ox = Math.cos(ang) * d.r, oz = Math.sin(ang) * d.r * 0.8, oy = d.y + Math.sin(t * 0.6 + d.ph) * 0.3;
    m.position.set(lerp(ox, 0, g), lerp(oy, 0.02 + i * 0.012, g), lerp(oz, 0, g));
    m.rotation.set(lerp(d.tilt + Math.sin(t * 0.5 + d.ph) * 0.3, -Math.PI / 2, g), lerp(ang + 1.2, 0, g), lerp(Math.cos(t * 0.4 + d.ph) * 0.4, 0, g));
    bend(m, (1 - g) * Math.sin(d.ph + t * 0.7) * 0.9, (1 - g) * 0.08, t);
    m.visible = bindT < 0.02;
  }

  /* book appears once pages are stacked */
  const showBook = gather > 0.98;
  book.visible = showBook;
  block.material[2].emissiveIntensity = write * 1.0 * (1 - bindT);
  drawInk(write);
  hinge.rotation.z = lerp(Math.PI * 0.94, 0, bindT);
  front.visible = bindT > 0.001; spine.visible = back.visible = bindT > 0.001;
  coverFace.emissiveIntensity = stand > 0.4 ? (0.25 + Math.max(0, Math.sin((stand - 0.4) * 9)) * 0.35) * cl((stand - 0.4) * 3) : 0;
  book.position.set(0, lerp(0, 1.45, stand), 0);
  book.rotation.set(lerp(0, Math.PI / 2, stand), stand * (Math.sin(t * 0.45) * 0.35), 0);
  glow.intensity = stand * 0.6 + write * 0.8;

  /* dust swirls, rises at the end */
  for (let i = 0; i < DN; i++) {
    const s = dSeed[i], a = s[0] + t * s[3] + p * 3;
    dPos[i * 3] = Math.cos(a) * s[1]; dPos[i * 3 + 1] = s[2] + Math.sin(t * s[3] + s[0]) * 0.4 + stand * 1.2; dPos[i * 3 + 2] = Math.sin(a) * s[1] - 1;
  }
  dGeo.attributes.position.needsUpdate = true;
  dMat.size = 0.05 + stand * 0.01; dMat.opacity = 1 - stand * 0.4;

  /* colour grade */
  palAt(PAL, p, tmpA); palAt(PAL2, p, tmpB);
  rimA.color.copy(tmpA); rimB.color.copy(tmpB);
  S.fog.color.copy(tmpA).multiplyScalar(0.07).add(new T.Color('#05030a'));
  S.background.copy(S.fog.color);
  if (bloom) bloom.strength = 0.4 + write * 0.25 + stand * 0.1;

  camAt(p);
  C.position.copy(eye); C.position.x += Math.sin(t * 0.2) * 0.15; C.position.y += Math.cos(t * 0.17) * 0.1;
  C.lookAt(look); key.target.position.copy(look);

  /* captions */
  const act = [0.0, 0.22, 0.48, 0.69, 0.9];
  caps.forEach((el, i) => {
    const d = Math.abs(p - act[i]) / 0.09, o = cl(1.4 - d);
    el.style.opacity = o.toFixed(3); el.classList.toggle('on', o > 0.6); el.style.transform = 'translateY(' + ((p - act[i]) * -160).toFixed(1) + 'px)';
  });
  prog.style.transform = 'scaleX(' + p.toFixed(4) + ')';
  hint.style.opacity = p > 0.03 ? 0 : 1;

  if (comp) comp.render(); else R.render(S, C);
}
new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting && !running) { running = true; size(); measure(); frame(); } else if (!e.isIntersecting) running = false; }); }).observe(film);
  }
})();
