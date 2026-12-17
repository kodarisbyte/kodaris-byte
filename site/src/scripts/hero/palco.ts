// ===================================================================
// Abertura em palco: um notebook 3D (WebGL2, sem biblioteca) na frente de "Kodaris Byte" gigante.
// A câmera dá a volta no notebook fechado, para de frente, a tampa abre e a tela acende: a tela é o
// próprio site (o DOM, projetado no display com matrix3d). Rolar, clicar ou tocar leva a câmera
// para dentro da tela em 3 s; no fim o display coincide com a janela e o site é solto, sem pulo.
// Roda uma vez por sessão, só na home, sem "reduzir movimento" (classe html.palco, posta no <head>).
// Mundo em "unidades de notebook" (largura da base = 1), y para cima, z na direção de quem olha.
// ===================================================================

type V3 = [number, number, number];
type M4 = number[];
type Malha = { vao: WebGLVertexArrayObject; n: number };

const DUR = 3000;
const FOV = (28 * Math.PI) / 180;
const ABERTA = (108 * Math.PI) / 180;
const T_VOLTA = 3.8;
const CHAVE = 'kb-palco';

const lim = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (a: number, b: number, x: number) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ---------- matrizes 4x4 em coluna, como o WebGL ----------
const mul = (a: M4, b: M4): M4 => {
  const o = new Array<number>(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0;
    for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
    o[c * 4 + r] = s;
  }
  return o;
};
const trans = (x: number, y: number, z: number): M4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const rotX = (a: number): M4 => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
const rotY = (a: number): M4 => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
const persp = (f: number, asp: number, n: number, l: number): M4 => {
  const t = 1 / Math.tan(f / 2);
  return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (l + n) / (n - l), -1, 0, 0, (2 * l * n) / (n - l), 0];
};
const olharPara = (e: V3, alvo: V3, cima: V3): M4 => {
  const z = norm(sub(e, alvo)), x = norm(cross(cima, z)), y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1];
};
const ponto = (m: M4, p: number[]) => [0, 1, 2, 3].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
const direcao = (m: M4, v: V3): V3 => [0, 1, 2].map((r) => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2]) as V3;

// ---------- geometria: placa de cantos arredondados e borda boleada ----------
const ALU = 0, TECLADO = 1, TELA = 2, SOMBRA = 3, COSTAS = 4, CHAO = 5;
/** Planta w (x) por d (z), espessura t em y (de 0 a t), cantos de raio R e borda boleada de raio b. */
function placa(w: number, d: number, t: number, R: number, b: number, matTopo: number, matFundo: number) {
  const out: number[] = [];
  const C: number[][] = [];
  [[w / 2 - R, d / 2 - R], [-(w / 2 - R), d / 2 - R], [-(w / 2 - R), -(d / 2 - R)], [w / 2 - R, -(d / 2 - R)]].forEach(([cx, cz], q) => {
    for (let k = 0; k <= 6; k++) { const a = ((q + k / 6) * Math.PI) / 2; C.push([cx + R * Math.cos(a), cz + R * Math.sin(a), Math.cos(a), Math.sin(a)]); }
  });
  const P: number[][] = [];
  for (let k = 0; k <= 4; k++) { const a = -Math.PI / 2 + (Math.PI / 2) * (k / 4); P.push([-b + b * Math.cos(a), b + b * Math.sin(a), Math.cos(a), Math.sin(a)]); }
  for (let k = 0; k <= 4; k++) { const a = (Math.PI / 2) * (k / 4); P.push([-b + b * Math.cos(a), t - b + b * Math.sin(a), Math.cos(a), Math.sin(a)]); }
  const uv = (x: number, z: number) => [x / w + 0.5, z / d + 0.5];
  const lado = (c: number[], p: number[]) => {
    const x = c[0] + c[2] * p[0], z = c[1] + c[3] * p[0];
    return [x, p[1], z, c[2] * p[2], p[3], c[3] * p[2], ...uv(x, z), ALU];
  };
  for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < C.length; i++) {
    const c0 = C[i], c1 = C[(i + 1) % C.length];
    const a = lado(c0, P[j]), e = lado(c1, P[j]), f = lado(c1, P[j + 1]), g = lado(c0, P[j + 1]);
    out.push(...a, ...e, ...f, ...a, ...f, ...g);
  }
  for (let i = 0; i < C.length; i++) {
    const c0 = C[i], c1 = C[(i + 1) % C.length];
    const p0 = [c0[0] - c0[2] * b, c0[1] - c0[3] * b], p1 = [c1[0] - c1[2] * b, c1[1] - c1[3] * b];
    for (const [y, ny, mat] of [[0, -1, matFundo], [t, 1, matTopo]]) {
      out.push(0, y, 0, 0, ny, 0, ...uv(0, 0), mat, p0[0], y, p0[1], 0, ny, 0, ...uv(p0[0], p0[1]), mat, p1[0], y, p1[1], 0, ny, 0, ...uv(p1[0], p1[1]), mat);
    }
  }
  return out;
}

const VERT = `#version 300 es
layout(location = 0) in vec3 aP;
layout(location = 1) in vec3 aN;
layout(location = 2) in vec2 aUv;
layout(location = 3) in float aMat;
uniform mat4 uVP, uM;
uniform float uEspelho;
out vec3 vP, vN;
out vec2 vUv;
out float vAlt;
flat out int vMat;
void main() {
  vec4 w = uM * vec4(aP, 1.);
  vAlt = w.y;
  w.y *= uEspelho;
  vec3 n = mat3(uM) * aN;
  n.y *= uEspelho;
  vP = w.xyz; vN = n; vUv = aUv; vMat = int(aMat + .5);
  gl_Position = uVP * w;
}`;
const FRAG = `#version 300 es
precision highp float;
in vec3 vP, vN;
in vec2 vUv;
in float vAlt;
flat in int vMat;
uniform vec3 uOlho;
uniform sampler2D uTeclado, uLogo;
uniform vec4 uDisplay;
uniform float uEspelho, uLigada;
out vec4 cor;
// estúdio: chão escuro, parede lilás, uma luz grande em cima e dois recortes lilás nas laterais
vec3 estudio(vec3 r) {
  vec3 c = mix(vec3(.06, .05, .10), vec3(.34, .28, .48), smoothstep(-.25, .55, r.y));
  c += vec3(1., .97, 1.04) * 1.6 * smoothstep(.80, .96, dot(r, normalize(vec3(0., .75, .66))));
  c += vec3(.70, .58, 1.) * .9 * smoothstep(.86, .98, dot(r, normalize(vec3(-.95, .2, .25))));
  c += vec3(.70, .58, 1.) * .6 * smoothstep(.86, .98, dot(r, normalize(vec3(.95, .2, .25))));
  return c;
}
void main() {
  if (vMat == 3) { vec2 q = vUv * 2. - 1.; float a = (1. - smoothstep(.1, 1., length(q))) * .6; cor = vec4(0., 0., 0., a); return; }
  if (vMat == 5) { // chão: brilho lilás suave e um anel fino em volta do notebook (mostra que é a câmera que gira)
    float r = length(vUv * 2. - 1.);
    float a = (1. - smoothstep(.15, 1., r)) * .2 + (1. - smoothstep(0., .005, abs(r - .62))) * .22 + (1. - smoothstep(0., .003, abs(r - .66))) * .1;
    cor = vec4(vec3(.62, .52, .9) * a, a);
    return;
  }
  vec3 N = normalize(vN), V = normalize(uOlho - vP);
  vec3 R = reflect(-V, N);
  float fr = pow(1. - max(dot(N, V), 0.), 5.);
  float dif = max(dot(N, normalize(vec3(-.3, .9, .45))), 0.);
  vec3 c;
  if (vMat < 2) {
    vec3 base = vMat == 1 ? texture(uTeclado, vUv).rgb : vec3(.80, .76, .89);
    float metal = smoothstep(.3, .55, dot(base, vec3(.333)));
    vec3 env = estudio(R);
    vec3 m = base * (env * .78 + dif * .22) + env * fr * .35;
    vec3 f = base * (.16 + .6 * dif) + env * .03;
    c = mix(f, m, metal);
  } else if (vMat == 4) { // costas da tampa: alumínio com o K da marca espelhado
    float k = texture(uLogo, vUv).r;
    vec3 env = estudio(R), base = vec3(.80, .76, .89);
    vec3 alu = base * (env * .78 + dif * .22) + env * fr * .35;
    vec3 cromo = env * vec3(.95, .88, 1.08) * 1.15 + vec3(.05, .04, .09);
    c = mix(alu, cromo, k);
  } else {
    bool d = all(greaterThan(vUv, uDisplay.xy)) && all(lessThan(vUv, uDisplay.zw));
    vec3 vidro = vec3(.010, .010, .016) + estudio(R) * mix(.035, .45, fr);
    vec3 acesa = uEspelho < 0. ? vec3(.36, .30, .56) : vec3(.043, .043, .078); // no reflexo, a tela acesa brilha
    c = d ? mix(vidro, acesa, uLigada) : vidro;
  }
  if (uEspelho < 0.) { float a = (1. - smoothstep(0., .3, vAlt)) * .3; cor = vec4(c * a, a); return; }
  cor = vec4(c, 1.);
}`;

const K_MARCA = [[328, 314], [421, 251], [421, 456], [345, 532], [345, 558], [354, 558], [602, 308], [736, 308], [484, 553], [509, 553], [542, 520], [549, 520], [750, 724], [618, 724], [427, 527], [421, 527], [421, 697], [328, 770]];

/** Largura da barra de rolagem que volta quando o palco sai (0 nos celulares e nas barras sobrepostas). */
function medirBarra() {
  const d = document.createElement('div');
  d.style.cssText = 'position:absolute;top:-200px;width:100px;height:100px;overflow:scroll';
  document.body.append(d);
  const b = d.offsetWidth - d.clientWidth;
  d.remove();
  return b;
}

const avisarHero = () => {
  (window as unknown as { kbHeroLigado?: boolean }).kbHeroLigado = true;
  window.dispatchEvent(new Event('kb:hero'));
};

export function iniciarPalco() {
  const raiz = document.documentElement;
  if (!raiz.classList.contains('palco')) return;
  const canvas = document.querySelector<HTMLCanvasElement>('.palco-3d');
  const nome = document.querySelector<HTMLElement>('.palco-nome');
  const tela = document.querySelector<HTMLElement>('.palco-tela');
  const site = document.querySelector<HTMLElement>('.palco-site');
  const ui = document.querySelector<HTMLElement>('.palco-ui');
  const botao = document.querySelector<HTMLButtonElement>('.palco-entrar');
  const gl = canvas?.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });

  const ouvintes = new AbortController();
  let liberado = false;
  /** Solta o site: a página volta ao normal e as animações que dependem da rolagem se recalculam. */
  const liberar = () => {
    if (liberado) return;
    liberado = true;
    ouvintes.abort();
    raiz.classList.remove('palco');
    if (tela) { tela.removeAttribute('style'); tela.inert = false; }
    if (site) site.removeAttribute('style');
    try { sessionStorage.setItem(CHAVE, '1'); } catch {}
    if (!(window as unknown as { kbHeroLigado?: boolean }).kbHeroLigado) avisarHero();
    window.dispatchEvent(new Event('kb:palco-fim'));
    // o notebook sumiu de baixo do mouse parado: o cursor confere o que está ali agora
    window.dispatchEvent(new Event('kb:cursor'));
  };
  if (!canvas || !nome || !tela || !site || !ui || !botao || !gl) { liberar(); return; }
  tela.inert = true; // enquanto o site está dentro do notebook, o foco fica no botão "Entrar no site"

  // ---------- programa ----------
  const prog = gl.createProgram()!;
  for (const [tipo, fonte] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as [number, string][]) {
    const s = gl.createShader(tipo)!;
    gl.shaderSource(s, fonte);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { liberar(); return; }
  gl.useProgram(prog);
  const u: Record<string, WebGLUniformLocation | null> = {};
  for (const n of ['uVP', 'uM', 'uEspelho', 'uOlho', 'uTeclado', 'uLogo', 'uDisplay', 'uLigada']) u[n] = gl.getUniformLocation(prog, n);

  const malha = (dados: number[]): Malha => {
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dados), gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 1, 32]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 36, o); });
    return { vao, n: dados.length / 9 };
  };
  const quadradoNoChao = (rx: number, rz: number, y: number, mat: number) => malha([[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]
    .flatMap(([a, b]) => [a * rx, y, b * rz, 0, 1, 0, (a + 1) / 2, (b + 1) / 2, mat]));
  const sombra = quadradoNoChao(0.75, 0.52, 0.001, SOMBRA);
  const chao = quadradoNoChao(1.6, 1.6, 0.0005, CHAO);

  // ---------- medidas do notebook ----------
  const BASE = { w: 1, d: 0.7, t: 0.03 };
  const TAMPA = { t: 0.011, borda: 0.02, cima: 0.024, baixo: 0.044 };
  const DOBRA: V3 = [0, BASE.t, 0]; // eixo da dobradiça
  const dw = 1 - 2 * TAMPA.borda;
  let Hl = 0.6, dh = 0.53, aspecto = 1.78;
  let base: Malha | null = null, tampa: Malha | null = null, texLogo: WebGLTexture | null = null;

  const textura = (fonte: HTMLCanvasElement, unidade: number) => {
    const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0 + unidade);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, fonte);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const an = gl.getExtension('EXT_texture_filter_anisotropic');
    if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.activeTexture(gl.TEXTURE0);
    return t;
  };

  /** O display tem a proporção da janela: a tampa (e a base, do mesmo tamanho) se refazem quando ela muda. */
  function montarNotebook() {
    dh = dw / aspecto;
    Hl = dh + TAMPA.cima + TAMPA.baixo;
    BASE.d = Hl + 0.02;
    DOBRA[2] = -BASE.d / 2 + 0.016;
    base = malha(placa(BASE.w, BASE.d, BASE.t, 0.04, 0.009, TECLADO, ALU));
    // o lado y=0 da tampa é o da tela (de frente para o teclado quando fechada)
    tampa = malha(placa(1, Hl, TAMPA.t, 0.04, 0.004, COSTAS, TELA));
    gl.uniform4f(u.uDisplay, 0.5 - dw / 2, TAMPA.baixo / Hl, 0.5 + dw / 2, 1 - TAMPA.cima / Hl);
    // o K nas costas da tampa: de pé para quem olha por trás com ela aberta (a textura fica girada 180°)
    const c = document.createElement('canvas');
    c.width = 1024; c.height = Math.round(1024 * Hl);
    const x = c.getContext('2d')!;
    const esc = (c.height * 0.3) / 519;
    x.fillStyle = '#000';
    x.fillRect(0, 0, c.width, c.height);
    x.translate(c.width / 2, c.height / 2);
    x.rotate(Math.PI);
    x.scale(esc, esc);
    x.translate(-539, -510);
    x.fillStyle = '#fff';
    x.beginPath();
    K_MARCA.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
    x.fill();
    if (texLogo) gl.deleteTexture(texLogo);
    texLogo = textura(c, 1);
  }

  // teclado e trackpad desenhados numa textura do tampo da base
  (() => {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = Math.round(1024 * BASE.d);
    const x = c.getContext('2d')!, W = c.width, H = c.height;
    const ret = (a: number, b: number, w: number, h: number, r: number, cor: string) => { x.fillStyle = cor; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); };
    ret(0, 0, W, H, 0, 'rgb(205 196 226)');
    ret(W * 0.075, H * 0.07, W * 0.85, H * 0.43, 14, 'rgb(150 142 172)');
    const linhas = 6, colunas = 14, x0 = W * 0.085, y0 = H * 0.085, lw = W * 0.83, lh = H * 0.4;
    const kh = lh / linhas;
    for (let r = 0; r < linhas; r++) {
      const larg = r === linhas - 1 ? [1.2, 1.2, 1.2, 1.4, 6.4, 1.4, 1.2, 1.2, 1.2] : Array<number>(colunas).fill(1);
      const soma = larg.reduce((a, b) => a + b, 0);
      let px = x0;
      for (const l of larg) {
        const kw = (lw * l) / soma;
        ret(px + 3, y0 + r * kh + 3, kw - 6, kh - 6, 6, 'rgb(27 25 37)');
        px += kw;
      }
    }
    ret(W * 0.33, H * 0.57, W * 0.34, H * 0.36, 16, 'rgb(176 166 200)');
    ret(W * 0.333, H * 0.574, W * 0.334, H * 0.352, 14, 'rgb(198 189 220)');
    textura(c, 0);
  })();
  gl.uniform1i(u.uTeclado, 0);
  gl.uniform1i(u.uLogo, 1);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  // ---------- medidas da janela e da "tela" do site ----------
  // W é a largura que a página terá depois de solta (sem a barra de rolagem): no fim, o display cobre 0..W.
  const barra = medirBarra();
  let W = 1, H = 1, Sw = 1, Sh = 1;
  function montar() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth - barra;
    H = window.innerHeight;
    canvas!.style.width = W + 'px';
    canvas!.style.height = H + 'px';
    canvas!.width = Math.round(W * dpr);
    canvas!.height = Math.round(H * dpr);
    aspecto = lim(W / H, 1.45, 1.9);
    montarNotebook();
    // o site (W x H) cabe inteiro no display; no fim da entrada, o site coincide com a janela
    if (W / H <= aspecto) { Sh = H; Sw = H * aspecto; } else { Sw = W; Sh = W / aspecto; }
    tela!.style.width = Sw + 'px';
    tela!.style.height = Sh + 'px';
    site!.style.width = W + 'px';
    site!.style.height = H + 'px';
    site!.style.transform = `translate(${(Sw - W) / 2}px, ${(Sh - H) / 2}px)`;
    // o nome ocupa ~80% da largura (92% no celular)
    nome!.style.left = W / 2 + 'px';
    nome!.style.fontSize = '100px';
    nome!.style.fontSize = (100 * (W < 760 ? 0.92 : 0.8) * W) / nome!.scrollWidth + 'px';
  }

  /** Matriz CSS que leva o retângulo (0,0)-(w,h) do elemento para o quadrilátero q (TL, TR, BR, BL), em px. */
  function quadrilatero(w: number, h: number, q: number[][]) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    const den = dx1 * dy2 - dx2 * dy1;
    const g = (dx3 * dy2 - dx2 * dy3) / den, hh = (dx1 * dy3 - dx3 * dy1) / den;
    const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3;
    return `matrix3d(${a / w},${d / w},0,${g / w},${b / h},${e / h},0,${hh / h},0,0,1,0,${x0},${y0},0,1)`;
  }

  // ---------- mouse e gestos (só valem depois que a tela acende) ----------
  let mx = 0, my = 0, smx = 0, smy = 0;
  let entrada = 0, ligou = false, toqueY = 0;
  const sinal = { signal: ouvintes.signal };
  const entrar = () => { if (ligou && !entrada) entrada = performance.now(); };
  window.addEventListener('pointermove', (e) => { mx = (e.clientX / W) * 2 - 1; my = (e.clientY / H) * 2 - 1; }, sinal);
  window.addEventListener('wheel', (e) => { e.preventDefault(); if (e.deltaY > 0) entrar(); }, { passive: false, signal: ouvintes.signal });
  window.addEventListener('touchstart', (e) => { toqueY = e.touches[0].clientY; }, { passive: true, signal: ouvintes.signal });
  window.addEventListener('touchmove', (e) => { e.preventDefault(); if (toqueY - e.touches[0].clientY > 12) entrar(); }, { passive: false, signal: ouvintes.signal });
  window.addEventListener('keydown', (e) => {
    if (['ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key) && e.target === document.body) { e.preventDefault(); entrar(); }
    else if (['ArrowUp', 'PageUp', 'Home', 'End'].includes(e.key)) e.preventDefault();
  }, sinal);
  botao.addEventListener('click', entrar, sinal);
  canvas.addEventListener('click', entrar, sinal);
  let tRes = 0;
  window.addEventListener('resize', () => { clearTimeout(tRes); tRes = window.setTimeout(montar, 120); }, sinal);

  // ---------- quadro ----------
  let t0 = 0; // o relógio começa no primeiro quadro, para a câmera girar na frente de quem chegou
  function quadro(agora: number) {
    if (liberado) return;
    requestAnimationFrame(quadro);
    if (!t0) t0 = agora;
    const t = (agora - t0) / 1000;
    smx += (mx - smx) * 0.06;
    smy += (my - smy) * 0.06;
    const k = entrada ? lim((agora - entrada) / DUR) : 0, e = ease(k);

    // 1º a câmera dá a volta no notebook fechado e para de frente; 2º a tampa abre; 3º a tela acende
    const ko = lim(t / T_VOLTA), eo = 1 - (1 - ko) ** 3; // começa rápido e vai parando de frente
    const solto = suave(T_VOLTA + 1.6, T_VOLTA + 2.6, t); // o mouse só mexe depois que tudo abriu
    const alfa = ABERTA * (1 - (1 - lim((t - T_VOLTA - 0.15) / 1.6)) ** 3);
    const ligada = suave(0.78, 1, alfa / ABERTA);
    if (ligada > 0 && !ligou) {
      ligou = true;
      avisarHero();
      // daqui em diante o clique entra: o cursor passa a mostrar "Entrar"
      canvas!.classList.add('pronto');
      window.dispatchEvent(new Event('kb:cursor'));
    }
    nome!.classList.toggle('vista', t > T_VOLTA - 0.9);
    ui!.classList.toggle('vista', t > T_VOLTA + 2 && !entrada);
    canvas!.style.opacity = String(lim(t / 0.6));

    // o notebook gira um pouco com o mouse (só em torno do eixo vertical, para o chão continuar certo)
    const modelo = rotY((smx * 0.22 + Math.sin(t * 0.35) * 0.025) * (1 - e) * solto);
    const mTampa = mul(modelo, mul(trans(...DOBRA), mul(rotX(-alfa), trans(0, 0, Hl / 2))));

    // câmera: dá a volta, para de frente e, na entrada, vai até o display cobrir a janela
    const asp = W / H, tanF = Math.tan(FOV / 2);
    const L0 = 1 / ((W < 760 ? 0.84 : 0.46) * 2 * tanF * asp);
    const az = -1.75 * Math.PI * (1 - eo);
    const el = 0.5 + (0.1 - smy * 0.05 * solto - 0.5) * eo;
    const L = L0 * (1 + 0.3 * (1 - eo));
    const alvo0 = lerp3([0, 0.08, -0.05], [0, 0.25, 0.02], suave(0.5, 1, ko));
    const olho0: V3 = [alvo0[0] + L * Math.sin(az) * Math.cos(el), alvo0[1] + L * Math.sin(el), alvo0[2] + L * Math.cos(az) * Math.cos(el)];
    const zc = -Hl / 2 + TAMPA.baixo + dh / 2;
    const Cd = ponto(mTampa, [0, -0.001, zc]).slice(0, 3) as V3;
    const Nd = norm(direcao(mTampa, [0, -1, 0])), Ud = norm(direcao(mTampa, [0, 0, 1]));
    const L1 = (dh * H) / (Sh * 2 * tanF);
    const olho = lerp3(olho0, [Cd[0] + Nd[0] * L1, Cd[1] + Nd[1] * L1, Cd[2] + Nd[2] * L1], e);
    const alvo = lerp3(alvo0, Cd, e);
    const cima = norm(lerp3([0, 1, 0], Ud, e));
    const VP = mul(persp(FOV, asp, 0.01, 50), olharPara(olho, alvo, cima));

    gl!.viewport(0, 0, canvas!.width, canvas!.height);
    gl!.clearColor(0, 0, 0, 0);
    gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
    gl!.uniformMatrix4fv(u.uVP, false, VP);
    gl!.uniform3f(u.uOlho, ...olho);
    gl!.uniform1f(u.uLigada, ligada);
    const desenhar = (m: Malha | null, M: M4) => {
      if (!m) return;
      gl!.uniformMatrix4fv(u.uM, false, M);
      gl!.bindVertexArray(m.vao);
      gl!.drawArrays(gl!.TRIANGLES, 0, m.n);
    };
    // 1) reflexo no chão  2) chão e sombra de contato  3) o notebook
    gl!.uniform1f(u.uEspelho, -1);
    desenhar(base, modelo);
    desenhar(tampa, mTampa);
    gl!.clear(gl!.DEPTH_BUFFER_BIT);
    gl!.uniform1f(u.uEspelho, 1);
    gl!.depthMask(false);
    desenhar(chao, trans(0, 0, 0));
    desenhar(sombra, modelo);
    gl!.depthMask(true);
    desenhar(base, modelo);
    desenhar(tampa, mTampa);

    // o site vai para o display
    tela!.style.opacity = String(ligada);
    if (ligada > 0) {
      const z0 = -Hl / 2 + TAMPA.baixo, z1 = z0 + dh;
      const q = [[-dw / 2, z1], [dw / 2, z1], [dw / 2, z0], [-dw / 2, z0]].map(([x, z]) => {
        const c = ponto(VP, ponto(mTampa, [x, -0.001, z]));
        return [((c[0] / c[3]) * 0.5 + 0.5) * W, (0.5 - (c[1] / c[3]) * 0.5) * H];
      });
      tela!.style.transform = quadrilatero(Sw, Sh, q);
      tela!.style.setProperty('--brilho', String(1 - e));
    }
    nome!.style.transform = `translate(-50%, -50%) scale(${1 + e * 1.1})`;
    if (entrada) nome!.style.opacity = String(1 - suave(0.05, 0.45, e));
    if (k >= 1) liberar();
  }

  window.scrollTo(0, 0);
  document.fonts.ready.then(() => { montar(); requestAnimationFrame(quadro); });
}
