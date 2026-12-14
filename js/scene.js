/* ==========================================================================
   Kingsley — "The Manuscript Becomes a Book"
   A scroll-driven WebGL stage, hand-written: no library, no CDN request.
   Loose pages gather, square up, take a cover, and stand as a finished book.
   The concept is the service itself.
   ========================================================================== */
(function () {
  'use strict';

  var host = document.getElementById('stage');
  if (!host) return;

  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || innerWidth < 760) { host.classList.add('stage--static'); return; }

  var cv = document.createElement('canvas');
  var gl = cv.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: false });
  if (!gl) { host.classList.add('stage--static'); return; }
  host.appendChild(cv);

  /* ---------------- tiny mat4 ---------------- */
  function m4() { return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]); }
  function persp(o, fov, a, n, f) {
    var t = 1 / Math.tan(fov / 2), d = 1 / (n - f);
    o[0]=t/a;o[1]=0;o[2]=0;o[3]=0; o[4]=0;o[5]=t;o[6]=0;o[7]=0;
    o[8]=0;o[9]=0;o[10]=(f+n)*d;o[11]=-1; o[12]=0;o[13]=0;o[14]=2*f*n*d;o[15]=0; return o;
  }
  function lookAt(o, e, c, up) {
    var zx=e[0]-c[0], zy=e[1]-c[1], zz=e[2]-c[2];
    var l=1/Math.hypot(zx,zy,zz); zx*=l; zy*=l; zz*=l;
    var xx=up[1]*zz-up[2]*zy, xy=up[2]*zx-up[0]*zz, xz=up[0]*zy-up[1]*zx;
    l=Math.hypot(xx,xy,xz); if(l){l=1/l;xx*=l;xy*=l;xz*=l;}
    var yx=zy*xz-zz*xy, yy=zz*xx-zx*xz, yz=zx*xy-zy*xx;
    o[0]=xx;o[1]=yx;o[2]=zx;o[3]=0; o[4]=xy;o[5]=yy;o[6]=zy;o[7]=0;
    o[8]=xz;o[9]=yz;o[10]=zz;o[11]=0;
    o[12]=-(xx*e[0]+xy*e[1]+xz*e[2]); o[13]=-(yx*e[0]+yy*e[1]+yz*e[2]);
    o[14]=-(zx*e[0]+zy*e[1]+zz*e[2]); o[15]=1; return o;
  }

  /* ---------------- shaders ---------------- */
  var VS =
    'attribute vec3 aPos; attribute vec3 aNorm; attribute vec3 aCol; attribute vec4 aLoc;' +
    'uniform mat4 uProj, uView;' +
    'varying vec3 vN, vW, vC; varying vec4 vL;' +
    'void main(){ vN = aNorm; vW = aPos; vC = aCol; vL = aLoc;' +
    '  gl_Position = uProj * uView * vec4(aPos,1.0); }';

  var FS =
    'precision mediump float;' +
    'varying vec3 vN, vW, vC; varying vec4 vL; uniform vec3 uRim, uKeyCol, uFogCol; uniform sampler2D uTex; uniform float uTexOn;' +
    'uniform vec3 uKeyDir, uClaret, uBrass, uEye;' +
    'uniform float uClaretI, uBrassI, uFogN, uFogF;' +
    'void main(){' +
    '  vec3 N = normalize(vN);' +
    '  vec3 V = normalize(uEye - vW);' +
    /* key light, warm */
    '  float kd = max(dot(N, normalize(uKeyDir)), 0.0);' +
    '  vec3 base = vC;' +'  if (vL.w > 0.5 && abs(vL.y) > 0.45) {' +'    float inX = step(-0.38, vL.x) * step(vL.x, 0.38) * step(-0.42, vL.z) * step(vL.z, 0.40);' +'    float ln = step(0.62, fract((vL.z + 0.5) * 30.0));' +'    float rag = step(vL.x, 0.38 - 0.28 * fract(sin(floor((vL.z + 0.5) * 30.0) * 91.7) * 43758.5));' +'    base *= 1.0 - inX * ln * rag * 0.34;' +'  }' +'  if (vL.w > 1.5 && abs(vL.y) > 0.45 && uTexOn > 0.5) { vec2 tuv = vL.w > 2.5 ? vec2(vL.x + 0.5, 0.5 - vL.z) : vec2(vL.x + 0.5, vL.z + 0.5); base = texture2D(uTex, tuv).rgb * 1.15; }' +'  vec3 col = base * (0.30 + 0.80 * kd * uKeyCol);' +
    /* specular sheen so the cover reads as cloth-over-board */
    '  vec3 H = normalize(normalize(uKeyDir) + V);' +
    '  col += vec3(1.0,0.96,0.90) * pow(max(dot(N,H),0.0), 26.0) * 0.20;' +
    /* claret key from the left */
    '  vec3 Lc = normalize(vec3(-7.5,2.5,4.0) - vW);' +
    '  col += uClaret * max(dot(N,Lc),0.0) * uClaretI;' +
    /* brass bounce from below right */
    '  vec3 Lb = normalize(vec3(6.0,-3.5,3.0) - vW);' +
    '  col += uBrass * max(dot(N,Lb),0.0) * uBrassI;' +
    /* rim */
    '  col += uRim * pow(1.0 - max(dot(N,V),0.0), 2.4) * 0.95;' +
    /* depth fade into the dark */
    '  float d = length(uEye - vW);' +
    '  float fog = clamp((d - uFogN) / (uFogF - uFogN), 0.0, 1.0);' +
    '  col = mix(col, uFogCol, fog);' +
    '  gl_FragColor = vec4(col, 1.0);' +
    '}';

  function sh(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
    return s;
  }
  var prog = gl.createProgram();
  var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) { host.classList.add('stage--static'); return; }
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  gl.useProgram(prog);

  var aPos = gl.getAttribLocation(prog, 'aPos'),
      aNorm = gl.getAttribLocation(prog, 'aNorm'),
      aCol = gl.getAttribLocation(prog, 'aCol'), aLoc = gl.getAttribLocation(prog, 'aLoc');
  var uRim = gl.getUniformLocation(prog, 'uRim'), uKeyCol = gl.getUniformLocation(prog, 'uKeyCol'), uFogCol = gl.getUniformLocation(prog, 'uFogCol');
  var uProj = gl.getUniformLocation(prog, 'uProj'),
      uView = gl.getUniformLocation(prog, 'uView'),
      uKeyDir = gl.getUniformLocation(prog, 'uKeyDir'),
      uClaret = gl.getUniformLocation(prog, 'uClaret'),
      uBrass = gl.getUniformLocation(prog, 'uBrass'),
      uEye = gl.getUniformLocation(prog, 'uEye'),
      uClaretI = gl.getUniformLocation(prog, 'uClaretI'),
      uBrassI = gl.getUniformLocation(prog, 'uBrassI'),
      uFogN = gl.getUniformLocation(prog, 'uFogN'),
      uFogF = gl.getUniformLocation(prog, 'uFogF');

  /* ---------------- unit box ---------------- */
  var BOX = (function () {
    var p = [], n = [];
    function face(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, nx, ny, nz) {
      p.push(ax,ay,az, bx,by,bz, cx,cy,cz,  ax,ay,az, cx,cy,cz, dx,dy,dz);
      for (var i = 0; i < 6; i++) n.push(nx, ny, nz);
    }
    var h = 0.5;
    face(-h,-h, h,  h,-h, h,  h, h, h, -h, h, h,  0,0,1);
    face( h,-h,-h, -h,-h,-h, -h, h,-h,  h, h,-h,  0,0,-1);
    face(-h, h, h,  h, h, h,  h, h,-h, -h, h,-h,  0,1,0);
    face(-h,-h,-h,  h,-h,-h,  h,-h, h, -h,-h, h,  0,-1,0);
    face( h,-h, h,  h,-h,-h,  h, h,-h,  h, h, h,  1,0,0);
    face(-h,-h,-h, -h,-h, h, -h, h, h, -h, h,-h, -1,0,0);
    return { pos: new Float32Array(p), norm: new Float32Array(n), count: p.length / 3 };
  })();

  /* ---------------- objects ---------------- */
  var PAGES = 40;
  var objs = [];

  function obj(sx, sy, sz, col) {
    return { s: [sx, sy, sz], col: col, pos: [0,0,0], rot: [0,0,0], vis: 1 };
  }

  var PAPER = [0.97, 0.95, 0.91], PAPER_D = [0.90, 0.86, 0.80];
  var CLARET = [0.56, 0.12, 0.18], CLARET_D = [0.37, 0.08, 0.13], BRASS = [0.74, 0.55, 0.20];

  var pages = [];
  for (var i = 0; i < PAGES; i++) {
    var o = obj(2.5, 0.02, 3.5, i % 4 === 0 ? PAPER_D : PAPER);
    var a = (i / PAGES) * Math.PI * 2;
    o.start = {
      x: 3.1 + Math.cos(a) * (1.4 + (i % 6) * 0.42),
      y: Math.sin(a * 1.7) * 1.7 + (i % 7 - 3) * 0.3,
      z: Math.sin(a) * 2.2 - (i % 4) * 0.5,
      rx: (i % 9 - 4) * 0.2, ry: a * 0.85, rz: (i % 6 - 2.5) * 0.24
    };
    o.end = { x: 0, y: (i - PAGES / 2) * 0.019, z: 0, rx: 0, ry: 0, rz: 0 };
    o.ph = (i * 2.399) % 6.283;
    o.i = i;
    pages.push(o); objs.push(o);
  }

  var front = obj(2.68, 0.1, 3.7, CLARET);
  var back  = obj(2.68, 0.1, 3.7, CLARET);
  var spine = obj(0.11, 0.6, 3.7, CLARET_D);
  var foil1 = obj(1.24, 0.035, 0.09, BRASS);
  var foil2 = obj(1.24, 0.035, 0.04, BRASS);
  [front, back, spine, foil1, foil2].forEach(function (o) { o.vis = 0; objs.push(o); });

  /* ---------------- buffers ---------------- */
  var V = objs.length * BOX.count;
  var posArr = new Float32Array(V * 3);
  var normArr = new Float32Array(V * 3);
  var colArr = new Float32Array(V * 3);

  var posBuf = gl.createBuffer(), normBuf = gl.createBuffer(), colBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
  (function () {
    var k = 0;
    for (var o = 0; o < objs.length; o++)
      for (var v = 0; v < BOX.count; v++) {
        colArr[k++] = objs[o].col[0]; colArr[k++] = objs[o].col[1]; colArr[k++] = objs[o].col[2];
      }
    gl.bufferData(gl.ARRAY_BUFFER, colArr, gl.STATIC_DRAW);
  })();

  var locArr = new Float32Array(V * 4), locBuf = gl.createBuffer();
  (function () {
    var k = 0;
    for (var o = 0; o < objs.length; o++) {
      var isPage = o < PAGES ? 1 : (objs[o] === front ? 2 : objs[o] === back ? 3 : 0);
      for (var v = 0; v < BOX.count; v++) {
        locArr[k++] = BOX.pos[v*3]; locArr[k++] = BOX.pos[v*3+1]; locArr[k++] = BOX.pos[v*3+2]; locArr[k++] = isPage;
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, locBuf);
    gl.bufferData(gl.ARRAY_BUFFER, locArr, gl.STATIC_DRAW);
  })();

  /* colour script: violet -> teal -> rose -> gold, one mood per stage */
  var PAL = [
    { key:[0.78,0.70,1.00], rim:[0.55,0.40,1.00], fill:[0.42,0.30,0.95], bounce:[0.20,0.55,1.00], fog:[0.05,0.04,0.10], c1:[86,42,160], c2:[20,80,140] },
    { key:[0.85,1.15,1.10], rim:[0.20,0.95,0.90], fill:[0.10,0.60,0.70], bounce:[0.35,0.40,1.00], fog:[0.02,0.07,0.08], c1:[14,110,120], c2:[40,50,150] },
    { key:[1.00,0.78,0.82], rim:[1.00,0.32,0.48], fill:[0.85,0.15,0.30], bounce:[0.55,0.25,0.85], fog:[0.09,0.03,0.05], c1:[160,30,70], c2:[90,30,140] },
    { key:[1.25,1.05,0.85], rim:[1.00,0.72,0.30], fill:[1.00,0.35,0.40], bounce:[0.95,0.75,0.30], fog:[0.08,0.05,0.03], c1:[170,110,25], c2:[140,35,50] }
  ];
  function palAt(p, k) {
    var f = p * 3, i = Math.min(2, Math.floor(f)), u = f - i; u = u * u * (3 - 2 * u);
    var a = PAL[i][k], b = PAL[i + 1][k];
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  }

  var dust = document.createElement('div'); dust.className = 'stage-dust';
  for (var di = 0; di < 34; di++) {
    var m = document.createElement('i');
    m.style.left = (Math.random() * 100) + '%'; m.style.top = (Math.random() * 100) + '%';
    m.style.setProperty('--s', (2 + Math.random() * 5).toFixed(1) + 'px');
    m.style.animationDuration = (9 + Math.random() * 14).toFixed(1) + 's';
    m.style.animationDelay = (-Math.random() * 20).toFixed(1) + 's';
    dust.appendChild(m);
  }
  host.appendChild(dust);
  var uTex = gl.getUniformLocation(prog, 'uTex'), uTexOn = gl.getUniformLocation(prog, 'uTexOn'), texOn = 0;
  var tex = gl.createTexture(), cimg = new Image();
  cimg.onload = function () {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, cimg);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    texOn = 1;
  };
  cimg.src = 'images/covers/long-road-home.webp';
  var lastC = '', words = host.querySelectorAll('.stage-words span'), groups = host.querySelectorAll('.sp-g'), panels = document.querySelectorAll('.stage-panel');

  gl.enable(gl.DEPTH_TEST);

  /* ---------------- per-frame CPU transform ---------------- */
  function build() {
    var k = 0, c, s;
    for (var o = 0; o < objs.length; o++) {
      var ob = objs[o];
      var cx = Math.cos(ob.rot[0]), sx = Math.sin(ob.rot[0]);
      var cy = Math.cos(ob.rot[1]), sy = Math.sin(ob.rot[1]);
      var cz = Math.cos(ob.rot[2]), sz = Math.sin(ob.rot[2]);
      var sc = ob.vis;
      for (var v = 0; v < BOX.count; v++) {
        var j = v * 3;
        var x = BOX.pos[j] * ob.s[0] * sc, y = BOX.pos[j+1] * ob.s[1] * sc, z = BOX.pos[j+2] * ob.s[2] * sc;
        var nx = BOX.norm[j], ny = BOX.norm[j+1], nz = BOX.norm[j+2];
        /* rotate X then Y then Z */
        var y1 = y*cx - z*sx, z1 = y*sx + z*cx;
        var x2 = x*cy + z1*sy, z2 = -x*sy + z1*cy;
        var x3 = x2*cz - y1*sz, y3 = x2*sz + y1*cz;
        posArr[k]   = x3 + ob.pos[0];
        posArr[k+1] = y3 + ob.pos[1];
        posArr[k+2] = z2 + ob.pos[2];
        var ny1 = ny*cx - nz*sx, nz1 = ny*sx + nz*cx;
        var nx2 = nx*cy + nz1*sy, nz2 = -nx*sy + nz1*cy;
        normArr[k]   = nx2*cz - ny1*sz;
        normArr[k+1] = nx2*sz + ny1*cz;
        normArr[k+2] = nz2;
        k += 3;
      }
    }
  }

  /* ---------------- scroll ---------------- */
  var prog01 = 0, target = 0;
  function measure() {
    var r = host.parentNode.getBoundingClientRect();
    var span = r.height - innerHeight;
    target = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
  }

  var W = 0, H = 0, quality = 1.0, lowPower = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  function resize() {
    var dpr = Math.min(devicePixelRatio || 1, lowPower ? 1.25 : 1.6) * quality;
    W = host.clientWidth; H = host.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    gl.viewport(0, 0, cv.width, cv.height);
  }

  var ease = function (t) { return t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t+2, 3)/2; };
  var cl01 = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var seg  = function (p, a, b) { return cl01((p - a) / (b - a)); };

  var proj = m4(), view = m4(), t0 = performance.now(), running = false;

  /* Adaptive quality: a weak GPU gets fewer pixels, not a stuttering page. */
  var last = performance.now(), slow = 0, checked = 0;
  function watch(now) {
    var dt = now - last; last = now;
    if (dt > 34) slow++; else if (slow > 0) slow--;
    if (++checked > 90) {
      checked = 0;
      if (slow > 45 && quality > 0.55) { quality -= 0.22; slow = 0; resize(); }
      else if (slow < 6 && quality < 1.0) { quality = Math.min(1, quality + 0.2); slow = 0; resize(); }
    }
  }

  var lastDraw = 0;
  function frame() {
    if (!running || document.hidden) { running = false; return; }
    requestAnimationFrame(frame);
    var now = performance.now();
    var moving = Math.abs(target - prog01) > 0.0008;
    if (!moving && now - lastDraw < 32) return;   /* idle drift needs only ~30fps */
    lastDraw = now;
    watch(now);
    var t = (now - t0) / 1000;

    prog01 += (target - prog01) * 0.07;
    var p = prog01;

    var gather = ease(seg(p, 0.00, 0.36));
    var square = ease(seg(p, 0.32, 0.54));
    var bind   = ease(seg(p, 0.50, 0.74));
    var stand  = ease(seg(p, 0.72, 1.00));

    for (var i = 0; i < pages.length; i++) {
      var m = pages[i], st = m.start, en = m.end;
      var lag = (m.i / PAGES) * 0.32;
      var g = ease(cl01((gather - lag * 0.5) / (1 - lag * 0.5)));
      var idle = 1 - g;

      /* vortex: loose pages orbit the book-to-be, the orbit tightens as they gather */
      var sw = idle * (p * 7.0 + t * 0.12), csw = Math.cos(sw), ssw = Math.sin(sw);
      var ox = st.x - 1.2, oz = st.z;
      var vx = 1.2 + ox * csw - oz * ssw, vz = ox * ssw + oz * csw;
      m.pos[0] = vx + (en.x - vx) * g + Math.sin(t * 0.33 + m.ph) * 0.34 * idle;
      m.pos[1] = (st.y + (en.y - st.y) * g) * (g > 0.9 ? 1 - square * 0.4 : 1)
                 + Math.cos(t * 0.27 + m.ph) * 0.3 * idle;
      m.pos[2] = vz + (en.z - vz) * g + Math.sin(t * 0.21 + m.ph * 1.3) * 0.26 * idle;
      m.rot[0] = st.rx + (en.rx - st.rx) * g + idle * Math.sin(t * 0.4 + i) * 0.13;
      m.rot[1] = st.ry + sw + (en.ry - st.ry - sw) * g;
      m.rot[2] = st.rz + (en.rz - st.rz) * g + idle * Math.cos(t * 0.35 + i) * 0.11;
    }

    front.vis = back.vis = spine.vis = bind;
    foil1.vis = foil2.vis = bind * cl01((bind - 0.45) / 0.55);
    front.pos[1] = 0.28 - bind * 0.05;  back.pos[1] = -(0.28 - bind * 0.05);
    spine.pos[0] = -1.33;
    foil1.pos[0] = foil2.pos[0] = 0.1;
    foil1.pos[1] = foil2.pos[1] = 0.34;
    foil1.pos[2] = -0.55; foil2.pos[2] = 0.82;

    /* the whole book rises and turns to face the reader */
    /* pages lie in the XZ plane, so standing the book up is a rotation of
       about -85 degrees on X. It starts tilted and ends facing the reader. */
    var side = 0.5 - 0.5 * Math.cos(p * Math.PI * 3);
    var bx = 2.7 - side * 5.0;
    var by = -0.35 + stand * 0.25 + Math.sin(t * 0.22) * 0.06;
    var rx = -0.5 - stand * 1.0 + Math.sin(t * 0.18) * 0.02;
    var ry = 0.52 - gather * 0.22 + stand * 0.2 + Math.sin(t * 0.13) * 0.035 + Math.sin(t * 0.45) * 0.28 * stand;
    var rz = stand * 0.05;
    var sc = 1 + square * 0.12 + stand * 0.16;

    /* apply the book transform on top of each object */
    var cbx = Math.cos(rx), sbx = Math.sin(rx), cby = Math.cos(ry), sby = Math.sin(ry);
    for (var o = 0; o < objs.length; o++) {
      var ob = objs[o];
      if (ob.lx === undefined) { ob.lx = 0; }
      var X = ob.pos[0] * sc, Y = ob.pos[1] * sc, Z = ob.pos[2] * sc;
      var Y1 = Y * cbx - Z * sbx, Z1 = Y * sbx + Z * cbx;
      var X2 = X * cby + Z1 * sby, Z2 = -X * sby + Z1 * cby;
      ob.wpos = [X2 + bx, Y1 + by, Z2];
      ob.wrot = [ob.rot[0] + rx, ob.rot[1] + ry, ob.rot[2] + rz];
      ob.ws = sc;
    }
    /* swap world values in for the build pass */
    for (o = 0; o < objs.length; o++) {
      var q = objs[o];
      q._p = q.pos; q._r = q.rot;
      q.pos = q.wpos; q.rot = q.wrot;
      q.s = [q.s[0], q.s[1], q.s[2]];
    }
    build();
    for (o = 0; o < objs.length; o++) { objs[o].pos = objs[o]._p; objs[o].rot = objs[o]._r; }

    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, posArr, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, normArr, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(aNorm); gl.vertexAttribPointer(aNorm, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
    gl.enableVertexAttribArray(aCol); gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, locBuf);
    gl.enableVertexAttribArray(aLoc); gl.vertexAttribPointer(aLoc, 4, gl.FLOAT, false, 0, 0);

    var ez = 13.2 - p * 2.6, ey = 0.55 + p * 0.3;
    persp(proj, 34 * Math.PI / 180, W / H, 0.1, 120);
    var ex = 0.2 + Math.sin(p * Math.PI * 1.5) * 1.6 + Math.sin(t * 0.1) * 0.25;
    lookAt(view, [ex, ey, ez], [0.3, by * 0.6, 0], [0, 1, 0]);

    gl.uniformMatrix4fv(uProj, false, proj);
    gl.uniformMatrix4fv(uView, false, view);
    gl.uniform3f(uKeyDir, 0.5, 0.78, 0.62);
    var kc = palAt(p,'key'), rc = palAt(p,'rim'), fc = palAt(p,'fill'), bc = palAt(p,'bounce'), oc = palAt(p,'fog');
    gl.uniform1f(uTexOn, texOn); gl.uniform1i(uTex, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform3fv(uKeyCol, kc); gl.uniform3fv(uRim, rc); gl.uniform3fv(uFogCol, oc);
    gl.uniform3fv(uClaret, fc); gl.uniform3fv(uBrass, bc);
    var c1 = palAt(p,'c1'), c2 = palAt(p,'c2');
    var cs = c1.map(Math.round).join(',') + '|' + c2.map(Math.round).join(',');
    host.style.setProperty('--p', p.toFixed(3));
    for (var gi = 0; gi < groups.length; gi++) {
      var pr = panels[gi] ? panels[gi].getBoundingClientRect() : null;
      var dd = pr ? ((pr.top + pr.height / 2) - innerHeight / 2) / innerHeight : 9;
      var gd = Math.abs(dd), go = Math.max(0, 1 - gd * 2.2);
      groups[gi].style.opacity = go.toFixed(3);
      groups[gi].classList.toggle('on', go > 0.35);
      groups[gi].style.transform = 'translateY(' + (dd * 120).toFixed(1) + 'px)';
    }
    for (var wi = 0; wi < words.length; wi++) {
      var d = p * 3 - wi;
      words[wi].style.opacity = Math.max(0, 1 - Math.abs(d) * 1.5).toFixed(3);
      words[wi].style.transform = 'translateX(' + (-d * 45).toFixed(2) + 'vw) scale(' + (1 + Math.abs(d) * 0.25).toFixed(3) + ')';
    } host.style.setProperty('--flash', Math.max(0, 1 - Math.abs(p - 0.64) * 9).toFixed(3));
    if (cs !== lastC) { lastC = cs; var sp = cs.split('|'); host.style.setProperty('--c1', sp[0]); host.style.setProperty('--c2', sp[1]); }
    gl.uniform3f(uEye, ex, ey, ez);
    gl.uniform1f(uClaretI, 0.42 + bind * 0.18 + Math.sin(t * 0.6) * 0.05);
    gl.uniform1f(uBrassI, 0.30 + stand * 0.20);
    gl.uniform1f(uFogN, 12.0);
    gl.uniform1f(uFogF, 30.0);

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, V);
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting && !running) { running = true; frame(); }
        else if (!e.isIntersecting) running = false;
      });
    }, { threshold: 0 }).observe(host);
  } else { running = true; frame(); }

  addEventListener('scroll', measure, { passive: true });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && !running && host.getBoundingClientRect().bottom > 0 && host.getBoundingClientRect().top < innerHeight) { running = true; frame(); }
  });
  addEventListener('resize', function () { resize(); measure(); });

  resize(); measure();
  addEventListener('load', function () { resize(); measure(); });
  requestAnimationFrame(function () { resize(); measure(); });
  setTimeout(function () { resize(); measure(); }, 400);
  host.classList.add('stage--live');
  running = true; frame();
})();
/* HUD dots light up as each stage is reached */
(function(){var h=document.getElementById('stage');if(!h)return;var b=h.querySelectorAll('.hud-bar b');if(!b.length)return;
 new MutationObserver(function(){var p=parseFloat(h.style.getPropertyValue('--p'))||0;
  for(var i=0;i<b.length;i++){var on=p>=i/3-0.02;b[i].style.background=on?'#fff':'';b[i].style.borderColor=on?'#fff':'';b[i].style.boxShadow=on?'0 0 12px rgba('+h.style.getPropertyValue('--c1')+',1)':'';}
 }).observe(h,{attributes:true,attributeFilter:['style']});})();
