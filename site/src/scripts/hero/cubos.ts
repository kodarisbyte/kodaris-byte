// ===================================================================
// Hero: "a frase acontecendo". As letras do título são blocos com profundidade que levantam em 3D;
// a palavra "ideias" se desfaz em cubos (WebGL2, sem biblioteca) que montam o K da marca, e em
// "software." o K vira a tela de um projeto de verdade, em ciclo.
// Medidas em px de CSS; origem no centro do hero, y para baixo, z na direção de quem olha.
// Na home com palco, tudo espera a tela do notebook acender (evento kb:hero).
// ===================================================================

type Tela = { nome: string; tipo: string; src: string };

const lim = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (a: number, b: number, x: number) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const vez = (k: number, atraso: number, onda: number) => suave(0, 1, k * (1 + onda) - atraso * onda); // cada cubo na sua vez
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const sorte = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// linha do tempo do texto (s)
const T = { l1: 0.15, l2: 0.6, emite: 1.55, k: 1.7, volta: 3.1, dig: 3.3 };
const CICLO = { forma: 1.6, fica: 4.4, desfaz: 1.1, pausa: 1.4 };
const DUR_CICLO = CICLO.forma + CICLO.fica + CICLO.desfaz + CICLO.pausa;
const SIMBOLOS = '01<>/{}#$%&*';
const FUNDO = 6;
const CORES = [['#5d4a90', '#15111f'], ['#5d4a90', '#15111f'], ['#7a5fb0', '#1d1633']];

// o K da marca (mesmo polígono de assets/brand/logo-k.svg)
const K = [
  [328, 314], [421, 251], [421, 456], [345, 532], [345, 558], [354, 558], [602, 308], [736, 308],
  [484, 553], [509, 553], [542, 520], [549, 520], [750, 724], [618, 724], [427, 527], [421, 527],
  [421, 697], [328, 770],
];
const K_X = 328, K_Y = 251, K_W = 422, K_H = 519;
function dentroDoK(x: number, y: number) {
  let dentro = false;
  for (let i = 0, j = K.length - 1; i < K.length; j = i++) {
    const [xi, yi] = K[i], [xj, yj] = K[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}
const COL = 40, LIN = 21, N = COL * LIN, CAMADAS = 3, PROP = LIN / COL;

const VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aPos;
layout(location = 1) in vec4 aRot;
layout(location = 2) in vec4 aUv;
layout(location = 3) in vec4 aEx;
uniform vec2 uPalco, uCel;
uniform float uP, uCamZ;
uniform mat3 uG;
out vec2 vUv, vQ;
out float vLuz, vTex, vAlfa, vBrilho, vCor;
flat out int vFace;
const vec2 Q[6] = vec2[6](vec2(-.5, -.5), vec2(.5, -.5), vec2(-.5, .5), vec2(-.5, .5), vec2(.5, -.5), vec2(.5, .5));
vec3 rodar(vec3 p, vec3 e, float a) { float c = cos(a), s = sin(a); return p * c + cross(e, p) * s + e * dot(e, p) * (1. - c); }
void main() {
  int face = gl_VertexID / 6;
  vec2 q = Q[gl_VertexID % 6];
  vec3 n, p;
  if (face == 0) { n = vec3(0., 0., 1.); p = vec3(q, .5); }
  else if (face == 1) { n = vec3(0., 0., -1.); p = vec3(q, -.5); }
  else if (face == 2) { n = vec3(1., 0., 0.); p = vec3(.5, q); }
  else if (face == 3) { n = vec3(-1., 0., 0.); p = vec3(-.5, q); }
  else if (face == 4) { n = vec3(0., 1., 0.); p = vec3(q.x, .5, q.y); }
  else { n = vec3(0., -1., 0.); p = vec3(q.x, -.5, q.y); }
  vec3 l = uG * rodar(p * vec3(aPos.w, aPos.w, aPos.w * aEx.z), aRot.xyz, aRot.w);
  n = uG * rodar(n, aRot.xyz, aRot.w);
  vec3 w = aPos.xyz + l;
  float d = uCamZ - w.z;
  gl_Position = vec4(w.x * uP * 2. / uPalco.x, -w.y * uP * 2. / uPalco.y, ((d - 8.) / 9000. * 2. - 1.) * d, d);
  const vec3 SOL = normalize(vec3(-.35, -.6, 1.));
  vLuz = .34 + .66 * max(dot(n, SOL), 0.);
  vQ = q * 2.;
  vUv = aUv.xy + q * uCel;
  vTex = face == 0 ? aUv.z : 0.;
  vAlfa = aUv.w; vBrilho = aEx.x; vCor = aEx.y; vFace = face;
}`;
const FRAG = `#version 300 es
precision highp float;
in vec2 vUv, vQ;
in float vLuz, vTex, vAlfa, vBrilho, vCor;
flat in int vFace;
uniform sampler2D uTex;
out vec4 cor;
void main() {
  if (vAlfa < .004) discard;
  vec3 c = mix(vec3(.20, .15, .36), vec3(.82, .75, .97), vCor);
  if (vFace > 1) c *= .8;
  float luz = vLuz;
  if (vTex > 0.) { c = mix(c, texture(uTex, vUv).rgb, vTex); luz = mix(luz, 1., vTex * .8); }
  c *= luz;
  vec2 b = smoothstep(1. - fwidth(vQ) * 1.8, vec2(1.), abs(vQ));
  c += vec3(.62, .52, .9) * max(b.x, b.y) * mix(.32, .05, vTex);
  c += vec3(.78, .68, 1.) * vBrilho;
  cor = vec4(c * vAlfa, vAlfa);
}`;

const corEntre = (a: string, b: string, t: number) => {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  const c = (s: number) => Math.round(mix((x >> s) & 255, (y >> s) & 255, t));
  return `rgb(${c(16)} ${c(8)} ${c(0)})`;
};

/** Roda quando o hero pode começar: logo, ou quando a tela do notebook do palco acende. */
function quandoComecar(fn: () => void) {
  const w = window as unknown as { kbHeroLigado?: boolean };
  if (document.documentElement.classList.contains('palco') && !w.kbHeroLigado) window.addEventListener('kb:hero', fn, { once: true });
  else fn();
}

export function iniciarHero3d() {
  const hero = document.querySelector<HTMLElement>('.hero');
  const canvas = document.querySelector<HTMLCanvasElement>('.hero-3d');
  const h1 = document.querySelector<HTMLElement>('.titulo3d');
  const pe = document.querySelector<HTMLElement>('.hero-pe');
  const legenda = document.querySelector<HTMLElement>('.legenda');
  if (!hero || !canvas || !h1 || !pe || !legenda) return;
  const parado = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const telas: Tela[] = JSON.parse(canvas.dataset.telas || '[]');

  // ===================================================================
  // Título: cada letra vira um bloco com face e 6 camadas de profundidade (só com animação)
  // ===================================================================
  const linhas = [...h1.querySelectorAll<HTMLElement>('.linha')];
  // sem movimento o texto fica como está, só dentro de um span (para medir onde cada linha termina)
  if (parado) linhas.forEach((linha) => { const s = document.createElement('span'); s.textContent = (linha.textContent || '').trim(); linha.replaceChildren(s); });
  const letras: HTMLElement[][] = parado ? [] : linhas.map((linha, n) => {
    const texto = (linha.textContent || '').trim();
    linha.textContent = '';
    return [...texto].map((ch) => {
      const l = document.createElement('span');
      l.className = 'l3';
      l.dataset.ch = ch;
      if (ch === ' ') { l.classList.add('espaco'); linha.append(l); return l; }
      const f = document.createElement('span');
      f.className = 'f';
      f.textContent = ch;
      l.append(f);
      for (let k = 1; k <= FUNDO; k++) {
        const c = document.createElement('span');
        c.className = 'c';
        c.textContent = ch;
        c.style.setProperty('--k', String(k));
        c.style.color = corEntre(CORES[n][0], CORES[n][1], (k - 1) / (FUNDO - 1));
        l.append(c);
      }
      linha.append(l);
      return l;
    });
  });
  h1.classList.add('montado');
  if (!parado) hero.classList.add('hero-animado');
  const ideias = parado ? [] : letras[1].slice(0, 6);
  const trocarLetra = (l: HTMLElement, ch: string) => { for (const s of l.children) s.textContent = ch; };
  const mostrar = (l: HTMLElement, atraso = 0, dur = 1.05) => {
    l.style.transitionDelay = atraso + 's';
    l.style.transitionDuration = dur + 's';
    l.classList.remove('some');
    l.classList.add('vista');
  };
  function decodificar(l: HTMLElement) {
    const real = l.dataset.ch || '';
    l.style.width = l.offsetWidth + 'px';
    let n = 0;
    const passo = () => {
      if (n++ < 5) { trocarLetra(l, SIMBOLOS[(Math.random() * SIMBOLOS.length) | 0]); window.setTimeout(passo, 55); }
      else { trocarLetra(l, real); l.style.width = ''; }
    };
    passo();
  }
  function animarTexto(comCubos: boolean) {
    letras[0].forEach((l, i) => mostrar(l, T.l1 + i * 0.035));
    letras[1].forEach((l, i) => mostrar(l, T.l2 + i * 0.045));
    const cursor = document.createElement('span');
    cursor.className = 'cursor-digitar';
    cursor.setAttribute('aria-hidden', 'true');
    window.setTimeout(() => letras[2][0].before(cursor), (T.dig - 0.35) * 1000);
    letras[2].forEach((l, i) => window.setTimeout(() => {
      mostrar(l, 0, 0.5);
      l.after(cursor);
      decodificar(l);
      // pisca mais um pouco e some
      if (i === letras[2].length - 1) window.setTimeout(() => cursor.remove(), 3200);
    }, (T.dig + i * 0.085) * 1000));
    window.setTimeout(() => pe!.classList.add('vista'), (T.dig + 1) * 1000);
    if (comCubos) {
      // a palavra some no instante em que os cubos aparecem no lugar dela, e volta depois que o K se forma
      window.setTimeout(() => ideias.forEach((l) => { l.classList.remove('vista'); l.classList.add('some'); }), T.emite * 1000);
      window.setTimeout(() => ideias.forEach((l, i) => mostrar(l, i * 0.05)), T.volta * 1000);
    }
  }

  /** Posição de um elemento dentro do hero, sem contar transformações (as letras podem estar deitadas). */
  function noHero(el: HTMLElement) {
    let x = 0, y = 0;
    for (let e: HTMLElement | null = el; e && e !== hero; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; }
    return [x, y];
  }

  // ===================================================================
  // Cubos: K em 3 camadas + tela 40x21
  // ===================================================================
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) {
    canvas.remove();
    if (!parado) quandoComecar(() => requestAnimationFrame(() => animarTexto(false)));
    return;
  }

  function celulasK(maximo: number) {
    let melhor = { cel: [] as number[][], passo: 1 / 14 };
    for (let n = 14; n <= 48; n++) {
      const passo = K_H / n, cel: number[][] = [];
      for (let r = 0; r < n; r++) for (let c = 0; (c + 0.5) * passo < K_W; c++) {
        const x = K_X + (c + 0.5) * passo, y = K_Y + (r + 0.5) * passo;
        if (dentroDoK(x, y)) cel.push([(x - K_X - K_W / 2) / K_H, (y - K_Y - K_H / 2) / K_H]);
      }
      if (cel.length * CAMADAS > maximo) break;
      melhor = { cel, passo: 1 / n };
    }
    return melhor;
  }
  const { cel, passo: PASSO } = celulasK(N - 70);
  const noK: number[][] = [];
  for (const [x, y] of cel) for (let l = 0; l < CAMADAS; l++) noK.push([x, y, (l - (CAMADAS - 1) / 2) * PASSO]);
  noK.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  const naTela: number[][] = [];
  for (let r = 0; r < LIN; r++) for (let c = 0; c < COL; c++) naTela.push([(c + 0.5) / COL - 0.5, ((r + 0.5) / LIN - 0.5) * PROP, (c + 0.5) / COL, (r + 0.5) / LIN]);
  naTela.sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  const f32 = () => new Float32Array(N);
  const kx = f32(), ky = f32(), kz = f32(), sx = f32(), sy = f32(), su = f32(), sv = f32();
  const h1s = f32(), h2 = f32(), h3 = f32(), h4 = f32(), ex = f32(), ey = f32(), ez = f32();
  const px = f32(), py = f32(), pz = f32(), vx = f32(), vy = f32(), vz = f32();
  const wx0 = f32(), wy0 = f32(); // onde cada cubo nasce, dentro de "ideias"
  const poeira = new Uint8Array(N);
  const extras = N - noK.length;
  for (let i = 0, j = 0, e = 0; i < N; i++) {
    [sx[i], sy[i], su[i], sv[i]] = naTela[i];
    if (Math.floor(((i + 1) * extras) / N) > e) { e++; poeira[i] = 1; } else [kx[i], ky[i], kz[i]] = noK[j++];
    h1s[i] = sorte(i + 1); h2[i] = sorte(i + 1.37); h3[i] = sorte(i + 2.71); h4[i] = sorte(i + 3.97);
    const a = h2[i] - 0.5, b = h3[i] - 0.5, c = h1s[i] - 0.5, m = Math.hypot(a, b, c) || 1;
    ex[i] = a / m; ey[i] = b / m; ez[i] = c / m;
  }

  // ---------- WebGL2 ----------
  const prog = gl.createProgram()!;
  for (const [tipo, fonte] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as [number, string][]) {
    const s = gl.createShader(tipo)!;
    gl.shaderSource(s, fonte);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const u: Record<string, WebGLUniformLocation | null> = {};
  for (const nome of ['uPalco', 'uCel', 'uP', 'uCamZ', 'uG', 'uTex']) u[nome] = gl.getUniformLocation(prog, nome);
  const buf = new Float32Array(N * 16);
  gl.bindVertexArray(gl.createVertexArray());
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
  for (let a = 0; a < 4; a++) {
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 64, a * 16);
    gl.vertexAttribDivisor(a, 1);
  }
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform1i(u.uTex, 0);
  gl.uniform2f(u.uCel, 1 / COL, 1 / LIN);
  const novaTextura = (fonte: HTMLImageElement | null) => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (fonte) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, fonte);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([60, 45, 100, 255]));
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const vazia = novaTextura(null);
  const texturas: (WebGLTexture | null)[] = telas.map(() => null);
  if (!parado) telas.forEach((p, i) => {
    const img = new Image();
    img.src = p.src;
    img.decode().then(() => { texturas[i] = novaTextura(img); }, () => {});
  });

  // ---------- medidas ----------
  let W = 1, H = 1, P = 1000, Hk = 300, K0x = 0, K0y = 0, Ws = 400;
  let amostra: { pts: number[][]; passo: number } | null = null;
  function montar() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = hero!.clientWidth;
    H = hero!.clientHeight;
    canvas!.width = Math.round(W * dpr);
    canvas!.height = Math.round(H * dpr);
    P = Math.max(W, H) * 1.15;
    lugarDaTela();
  }
  /** O K e a tela ficam no espaço livre à direita de "ideias em / software.", sem cobrir o texto; no celular, acima do título. */
  function lugarDaTela() {
    const fimDe = (el: HTMLElement | undefined) => (el ? noHero(el)[0] + el.offsetWidth : 0);
    const fim = linhas.map((linha) => fimDe((linha.lastElementChild as HTMLElement) || linha));
    const topo1 = noHero(linhas[0])[1], base1 = topo1 + linhas[0].offsetHeight;
    const direita = Math.max(fim[1], fim[2], fimDe(pe!.querySelector<HTMLElement>('.hero-sub')!), fimDe(pe!.querySelector<HTMLElement>('.hero-acoes')!));
    const topoLivre = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 76) + 24;
    let x0 = direita + 56, x1 = W - Math.max(24, W * 0.05);
    let y0 = fim[0] + 24 < x0 ? topoLivre + 16 : base1 + 16, y1 = H - 64;
    Ws = Math.min(x1 - x0, (y1 - y0) / PROP, 760);
    if (Ws < 300) { // celular: a tela vai para cima do título
      x0 = 20; x1 = W - 20; y0 = topoLivre; y1 = topo1 - 40;
      Ws = Math.min(x1 - x0, (y1 - y0) / PROP);
    }
    K0x = (x0 + x1) / 2;
    K0y = (y0 + y1) / 2;
    Hk = Ws * PROP * 1.15;
  }

  /** Pontos dentro das letras de "ideias", na posição em que estão no hero. */
  function amostrarIdeias() {
    const cs = getComputedStyle(h1!);
    const fs = parseFloat(cs.fontSize), lh = parseFloat(cs.lineHeight) || fs * 0.98;
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const fonte = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
    ctx.font = fonte;
    const m = ctx.measureText('ideias');
    const asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
    const meio = (lh - (asc + desc)) / 2;
    const [x0, y0] = noHero(ideias[0]), ult = ideias[5];
    const w = Math.ceil(noHero(ult)[0] + ult.offsetWidth - x0 + fs * 0.1), h = Math.ceil(fs * 1.05);
    ctx.canvas.width = w;
    ctx.canvas.height = h;
    ctx.font = fonte;
    ctx.fillStyle = '#fff';
    for (const l of ideias) ctx.fillText(l.dataset.ch || '', noHero(l)[0] - x0, meio + asc);
    const d = ctx.getImageData(0, 0, w, h).data;
    let cheios = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 127) cheios++;
    const passo = Math.max(2, Math.sqrt(cheios / N));
    const pts: number[][] = [];
    for (let y = passo / 2; y < h; y += passo) for (let x = passo / 2; x < w; x += passo) {
      if (d[((y | 0) * w + (x | 0)) * 4 + 3] > 127) pts.push([x0 + x, y0 + y]);
    }
    if (!pts.length) pts.push([x0 + w / 2, y0 + h / 2]);
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    return { pts, passo };
  }

  // ---------- mouse ----------
  const mouse = { x: -9999, y: -9999, nx: 0, ny: 0, sx: 0, sy: 0, f: 0, alvo: 0 };
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
    mouse.nx = (mouse.x / W) * 2 - 1;
    mouse.ny = (mouse.y / H) * 2 - 1;
    mouse.alvo = 1;
  });
  hero.addEventListener('pointerleave', () => { mouse.alvo = 0; mouse.nx = mouse.ny = 0; });

  // ---------- roteiro ----------
  let projeto = -1, legendaVisivel = false;
  function cena(t: number) {
    const g = { k: parado ? 1 : lim((t - T.k) / 1.7), s: 0, proj: 0, onda: ((t * 0.45) % 2.8) - 1.4, yaw: 0, pitch: 0 };
    const uc = t - T.dig;
    if (uc > 0 && !parado && telas.length) {
      const r = uc % DUR_CICLO;
      g.proj = Math.floor(uc / DUR_CICLO) % telas.length;
      g.s = r < CICLO.forma ? r / CICLO.forma
        : r < CICLO.forma + CICLO.fica ? 1
        : r < CICLO.forma + CICLO.fica + CICLO.desfaz ? 1 - (r - CICLO.forma - CICLO.fica) / CICLO.desfaz : 0;
    }
    const s = suave(0, 1, g.s);
    const giraJa = suave(0, 0.6, g.k); // enquanto os cubos ainda são a palavra, nada gira
    g.yaw = parado ? -0.25 : (mix(Math.sin(t * 0.5) * 0.3, -0.14, s) + mouse.sx * mix(0.25, 0.08, s)) * giraJa;
    g.pitch = parado ? 0.04 : (-mouse.sy * mix(0.15, 0.06, s) + mix(Math.sin(t * 0.33) * 0.05, 0.02, s)) * giraJa;
    return g;
  }

  // ---------- quadro ----------
  let t0 = 0, ultimo = 0, rodando = false, visivel = true, pronto = false, iniciado = false;
  const RIG = 70, AMO = 11;

  function quadro(agora: number) {
    if (!rodando) return;
    if (!parado) requestAnimationFrame(quadro);
    if (!t0) t0 = ultimo = agora;
    const dt = Math.min(0.033, (agora - ultimo) / 1000);
    ultimo = agora;
    const t = (agora - t0) / 1000;
    const se = 1 - Math.exp(-dt * 4);
    mouse.sx += (mouse.nx - mouse.sx) * se;
    mouse.sy += (mouse.ny - mouse.sy) * se;
    mouse.f += (mouse.alvo - mouse.f) * (1 - Math.exp(-dt * 6));

    const g = cena(t);
    const cy = Math.cos(g.yaw), syw = Math.sin(g.yaw), cx = Math.cos(g.pitch), sxw = Math.sin(g.pitch);
    const m = [cy, 0, syw, sxw * syw, cx, -sxw * cy, -cx * syw, sxw, cx * cy];

    const tamK = PASSO * Hk * 0.84, tamT = (Ws / COL) * 0.985, tamP = PASSO * Hk * 0.42;
    const mxo = mouse.x - K0x, myo = mouse.y - K0y, R2 = (Hk * 0.2) ** 2;
    const offX = K0x - W / 2, offY = K0y - H / 2;
    const temTex = texturas[g.proj] ? 1 : 0;
    const emitiu = parado ? 99 : t - T.emite;
    const flash = Math.max(0, 1 - emitiu / 0.7) * (emitiu > 0 ? 0.55 : 0);

    for (let i = 0; i < N; i++) {
      const xn = i / N;
      let qx, qy, qz;
      if (poeira[i]) {
        const a = h1s[i] * 6.2832 + t * (0.22 + 0.3 * h2[i]), r = Hk * (0.5 + 0.4 * h3[i]);
        qx = Math.cos(a) * r; qy = (h4[i] - 0.5) * Hk * 1.05; qz = Math.sin(a) * r * 0.8;
      } else {
        qx = kx[i] * Hk; qy = ky[i] * Hk; qz = kz[i] * Hk + Math.sin(t * 1.3 + h1s[i] * 6.28) * Hk * 0.006;
      }
      // nasce dentro da palavra "ideias"
      const lx = wx0[i] - K0x, ly = wy0[i] - K0y, lz = 0, tamL = (amostra?.passo ?? 4) * 0.92;
      const ki = vez(g.k, h1s[i] * 0.3 + (1 - xn) * 0.7, 1.1);
      if (!pronto) { px[i] = lx; py[i] = ly; pz[i] = lz; }

      let tx = mix(lx, qx, ki), ty = mix(ly, qy, ki), tz = mix(lz, qz, ki);
      tz += Math.sin(Math.PI * ki) * Hk * 0.6 * h2[i]; // no caminho, saltam na direção de quem olha
      let tam = mix(tamL, poeira[i] ? tamP : tamK, ki);
      let si = 0, brilho = 0;
      if (g.s > 0) { // o K vira a tela, da esquerda para a direita, no ritmo da digitação
        si = vez(g.s, xn, 1.25);
        tx = mix(tx, sx[i] * Ws, si);
        ty = mix(ty, sy[i] * Ws, si);
        tz = mix(tz, 0, si) + Math.sin(Math.PI * si) * Hk * 0.35 * (0.4 + h2[i]);
        tam = mix(tam, tamT, si);
        brilho = Math.sin(Math.PI * si) * 0.45;
      }
      if (mouse.f > 0.01 && ki > 0.5) {
        const dx = tx - mxo, dy = ty - myo, d2 = dx * dx + dy * dy;
        if (d2 < R2 * 9) {
          const e = Math.exp(-d2 / R2) * mouse.f * (1 - 0.75 * si), d = Math.sqrt(d2) || 1; // na tela pronta, só um relevo leve
          tz += e * Hk * 0.2; tx += (dx / d) * e * Hk * 0.04; ty += (dy / d) * e * Hk * 0.04;
        }
      }
      if (si < 0.01 && !poeira[i]) { const dd = (kx[i] + ky[i] - g.onda) * 7; brilho += Math.exp(-dd * dd) * 0.3 * ki; }
      brilho += flash * (1 - ki);

      if (parado) { px[i] = tx; py[i] = ty; pz[i] = tz; }
      else {
        vx[i] += ((tx - px[i]) * RIG - vx[i] * AMO) * dt; px[i] += vx[i] * dt;
        vy[i] += ((ty - py[i]) * RIG - vy[i] * AMO) * dt; py[i] += vy[i] * dt;
        vz[i] += ((tz - pz[i]) * RIG - vz[i] * AMO) * dt; pz[i] += vz[i] * dt;
      }

      const ox = px[i], oy = py[i], oz = pz[i];
      const b = i * 16;
      buf[b] = m[0] * ox + m[1] * oy + m[2] * oz + offX;
      buf[b + 1] = m[3] * ox + m[4] * oy + m[5] * oz + offY;
      buf[b + 2] = m[6] * ox + m[7] * oy + m[8] * oz;
      buf[b + 3] = tam;
      buf[b + 4] = ex[i]; buf[b + 5] = ey[i]; buf[b + 6] = ez[i];
      buf[b + 7] = (1 - ki) * Math.sin(Math.PI * ki) * h1s[i] * 9 + si * 6.2832;
      buf[b + 8] = su[i]; buf[b + 9] = sv[i]; buf[b + 10] = suave(0.55, 1, si) * temTex; buf[b + 11] = lim(emitiu / 0.12);
      buf[b + 12] = brilho; buf[b + 13] = 0.12 + 0.88 * h4[i] ** 1.5; buf[b + 14] = 1; buf[b + 15] = 0;
    }
    pronto = true;

    gl!.viewport(0, 0, canvas!.width, canvas!.height);
    gl!.clearColor(0, 0, 0, 0);
    gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
    gl!.uniform2f(u.uPalco, W, H);
    gl!.uniform1f(u.uP, P);
    gl!.uniform1f(u.uCamZ, P);
    gl!.uniformMatrix3fv(u.uG, false, [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]);
    gl!.activeTexture(gl!.TEXTURE0);
    gl!.bindTexture(gl!.TEXTURE_2D, texturas[g.proj] || vazia);
    gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, buf);
    gl!.drawArraysInstanced(gl!.TRIANGLES, 0, 36, N);

    legendaDaTela(g, m);
    if (!parado) {
      // o título acompanha o mouse junto com os cubos
      const tr = `rotateX(${(mouse.sy * 6).toFixed(2)}deg) rotateY(${(mouse.sx * 9).toFixed(2)}deg)`;
      if (tr !== ultimoTitulo) { h1!.style.transform = tr; ultimoTitulo = tr; }
    }
  }
  let ultimoTitulo = '';

  function legendaDaTela(g: ReturnType<typeof cena>, m: number[]) {
    const mostrarJa = g.s > 0.97;
    if (g.proj !== projeto && telas[g.proj]) {
      projeto = g.proj;
      legenda!.innerHTML = '';
      const b = document.createElement('b');
      b.textContent = telas[projeto].nome;
      legenda!.append(b, ` · ${telas[projeto].tipo}`);
    }
    if (mostrarJa) {
      const x = -Ws / 2, y = (Ws * PROP) / 2 + 12;
      const wx = m[0] * x + m[1] * y + K0x - W / 2, wy = m[3] * x + m[4] * y + K0y - H / 2, wz = m[6] * x + m[7] * y;
      const e = P / (P - wz);
      legenda!.style.transform = `translate(${wx * e + W / 2}px, ${wy * e + H / 2}px)`;
    }
    if (mostrarJa !== legendaVisivel) { legendaVisivel = mostrarJa; legenda!.style.opacity = mostrarJa ? '1' : '0'; }
  }

  // ---------- liga e desliga ----------
  const ligar = () => {
    if (!iniciado || rodando || !visivel || document.hidden) return;
    rodando = true;
    ultimo = performance.now();
    requestAnimationFrame(quadro);
  };
  const desligar = () => { rodando = false; };
  new IntersectionObserver(([e]) => { visivel = e.isIntersecting; if (visivel) ligar(); else desligar(); }).observe(hero);
  document.addEventListener('visibilitychange', () => (document.hidden ? desligar() : ligar()));
  let tRes = 0;
  window.addEventListener('resize', () => {
    clearTimeout(tRes);
    tRes = window.setTimeout(() => { montar(); if (parado) { rodando = false; ligar(); } }, 150);
  });

  document.fonts.ready.then(() => {
    montar();
    if (parado) {
      // sem movimento: o K montado, parado, ao lado do texto
      for (let i = 0; i < N; i++) { wx0[i] = K0x; wy0[i] = K0y; }
    } else {
      amostra = amostrarIdeias();
      const M = amostra.pts.length;
      for (let i = 0; i < N; i++) { const [x, y] = amostra.pts[Math.floor((i * M) / N)]; wx0[i] = x; wy0[i] = y; }
    }
    quandoComecar(() => {
      iniciado = true;
      requestAnimationFrame(() => { if (!parado) animarTexto(true); ligar(); });
    });
  });
}
