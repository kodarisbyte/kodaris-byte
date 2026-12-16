// Cena 3D do card da equipe: mão mecânica, moeda com o K, blocos que montam o card e luzes.
// WebGL2 puro, sem biblioteca: a geometria é gerada aqui e não há modelo para baixar.
// O plano z = 0 coincide com os pixels da página, então x/y são px a partir do centro da tela.
import { CABECALHO, MALHA_VS, SOMBRA_FS, FAISCA_VS, FAISCA_FS, METAL_FS, MOEDA_FS, BLOCO_VS, BLOCO_FS, LUZ_VS, LUZ_FS } from './shaders-mao.js';

const { sin, cos, sqrt, PI, max, min, abs, hypot, atan2, random } = Math, RAD = PI / 180;
// matrizes 4x4 (coluna)
const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const mul = (a, b) => {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
};
const T = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1], S = (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
const Rx = (a) => {
  const c = cos(a * RAD), s = sin(a * RAD);
  return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
}, Ry = (a) => {
  const c = cos(a * RAD), s = sin(a * RAD);
  return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
}, Rz = (a) => {
  const c = cos(a * RAD), s = sin(a * RAD);
  return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
};
const m = (...l) => l.reduce(mul), pt = (M, p) => [0, 1, 2].map((i) => M[i] * p[0] + M[4 + i] * p[1] + M[8 + i] * p[2] + M[12 + i]), dir = (M, p) => [0, 1, 2].map((i) => M[i] * p[0] + M[4 + i] * p[1] + M[8 + i] * p[2]);
const norm = (v) => {
  const l = hypot(...v) || 1;
  return v.map((x) => x / l);
}, cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mix = (a, b, t) => a + (b - a) * t;
const base = (z, up) => {
  z = norm(z);
  const x = norm(cruz(up, z)), y = cruz(z, x);
  return [...x, 0, ...y, 0, ...z, 0, 0, 0, 0, 1];
};
const persp = (f, a, n, r) => {
  const t = 1 / Math.tan(f / 2), q = 1 / (n - r);
  return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) * q, -1, 0, 0, 2 * r * n * q, 0];
};
// esqueleto (mm; pulso na origem, dedos +Y, palma +Z, polegar +X)
const DEDOS = [
  // x, y da base, comprimentos, raio
  { x: 27, y: 88, L: [45, 28, 24], r: 7.6 },
  { x: 9, y: 92, L: [49, 31, 25], r: 7.9 },
  { x: -9.5, y: 87, L: [45, 29, 24], r: 7.5 },
  { x: -27, y: 78, L: [36, 22, 21], r: 6.6 }
];
const POL = { b: [21, 15, 13], L: [45, 35, 29], r: 8.6 };
// pose: [mcp,pip,dip,abre] x4 + polegar [a,b,giro,f1,f2]
const fk = (p) => {
  const o = [];
  DEDOS.forEach((d, i) => {
    const q2 = p.slice(i * 4, i * 4 + 4);
    let M2 = m(T(d.x, d.y, 0), Rz(q2[3]), Rx(q2[0]));
    const a2 = [M2];
    M2 = m(M2, T(0, d.L[0], 0), Rx(q2[1]));
    a2.push(M2);
    M2 = m(M2, T(0, d.L[1], 0), Rx(q2[2]));
    a2.push(M2);
    o.push(a2);
  });
  const q = p.slice(16);
  let M = m(T(...POL.b), Rz(-q[0]), Rx(q[1]), Ry(q[2]));
  const a = [M];
  M = m(M, T(0, POL.L[0], 0), Rx(q[3]));
  a.push(M);
  M = m(M, T(0, POL.L[1], 0), Rx(q[4]));
  a.push(M);
  o.push(a);
  return o;
};
// geometria
const TAU = PI * 2;
const suave = (p, n = 4) => {
  const o = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(p.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      o.push(b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
    }
  }
  o.push(p[p.length - 1]);
  return o;
};
// revolução em torno de Y; vivo = arestas marcadas
function torno(p, seg = 20, vivo = false, sx = 1, sz = 1, faceta = false) {
  const P = [], N = [], X = [];
  const fila = (r, y, nr, ny, q) => {
    for (let j = 0; j <= seg; j++) {
      const a = (j + (q || 0)) / seg * TAU;
      P.push([r * cos(a) * sx, y, r * sin(a) * sz]);
      const b = q !== void 0 ? a : a;
      N.push(norm([nr * cos(b) / sx, ny, nr * sin(b) / sz]));
    }
  };
  const liga = (a, b) => {
    for (let j = 0; j < seg; j++) X.push(a + j, b + j, a + j + 1, a + j + 1, b + j, b + j + 1);
  };
  if (vivo) for (let i = 0; i < p.length - 1; i++) {
    const [a, b] = [p[i], p[i + 1]], n = norm([b[1] - a[1], -(b[0] - a[0])]), k = P.length;
    fila(a[0], a[1], n[0], n[1]);
    fila(b[0], b[1], n[0], n[1]);
    liga(k, k + seg + 1);
  }
  else p.forEach((q, i) => {
    const a = p[max(0, i - 1)], b = p[min(p.length - 1, i + 1)], n = norm([b[1] - a[1], -(b[0] - a[0])]), k = P.length;
    fila(max(q[0], 0), q[1], n[0], n[1]);
    if (i) liga(k - seg - 1, k);
  });
  const g = { P, N, X };
  return faceta ? facetar(g) : g;
}
function facetar(g) {
  const P = [], N = [], X = [];
  for (let i = 0; i < g.X.length; i += 3) {
    const t = [0, 1, 2].map((j) => g.P[g.X[i + j]]);
    const u = t[1].map((v, j) => v - t[0][j]), w = t[2].map((v, j) => v - t[0][j]);
    let n = cruz(u, w);
    if (hypot(...n) < 1e-9) continue;
    n = norm(n);
    const r = g.N[g.X[i]];
    if (dot(n, r) < 0) n = n.map((v) => -v);
    t.forEach((q) => {
      X.push(P.length);
      P.push(q);
      N.push(n);
    });
  }
  return { P, N, X };
}
const cil = (r, h, seg = 20, c = r * 0.14) => torno([[0, -h / 2], [r - c, -h / 2], [r, -h / 2 + c], [r, h / 2 - c], [r - c, h / 2], [0, h / 2]], seg, true);
const hex = (r, h) => facetar(torno([[0, -h / 2], [r, -h / 2], [r, h / 2], [0, h / 2]], 6, true));
const toro = (R, r, s = 28, q = 8) => {
  const p = [];
  for (let i = 0; i <= q; i++) {
    const a = i / q * TAU;
    p.push([R + r * cos(a), r * sin(a)]);
  }
  const g = torno(p, s);
  let k = 0;
  for (let i = 0; i <= q; i++) for (let j = 0; j <= s; j++) {
    const a = i / q * TAU, b = j / s * TAU;
    g.N[k++] = [cos(a) * cos(b), sin(a), cos(a) * sin(b)];
  }
  return g;
};
const esfera = (r, s = 20) => {
  const p = [];
  for (let i = 0; i <= s / 2; i++) {
    const a = -PI / 2 + i / (s / 2) * PI;
    p.push([r * cos(a), r * sin(a)]);
  }
  const g = torno(p, s);
  g.N = g.P.map(norm);
  return g;
};
function caixa(w, h, d, r = 1.5, n = 3) {
  const P = [], N = [], X = [], H = [w / 2 - r, h / 2 - r, d / 2 - r];
  for (let e = 0; e < 3; e++) for (const s of [-1, 1]) {
    const k = P.length, q = 2 * n + 1;
    const gr = [];
    for (let i = 0; i <= n; i++) gr.push([-1, -PI / 4 + i / n * PI / 4]);
    for (let i = 0; i <= n; i++) gr.push([1, i / n * PI / 4]);
    const M = gr.length;
    for (const a of gr) for (const b of gr) {
      const v = [0, 0, 0];
      v[e] = s;
      v[(e + 1) % 3] = Math.tan(a[1]);
      v[(e + 2) % 3] = Math.tan(b[1]);
      const nn = norm(v), c = [0, 0, 0];
      c[e] = s * H[e];
      c[(e + 1) % 3] = a[0] * H[(e + 1) % 3];
      c[(e + 2) % 3] = b[0] * H[(e + 2) % 3];
      P.push(c.map((x, j) => x + nn[j] * r));
      N.push(nn);
    }
    for (let i = 0; i < M - 1; i++) for (let j = 0; j < M - 1; j++) {
      const a = k + i * M + j;
      X.push(a, a + M, a + 1, a + 1, a + M, a + M + 1);
    }
  }
  return { P, N, X };
}
function tubo(pts, r, seg = 8, n = 5) {
  const c = suave(pts, n), P = [], N = [], X = [];
  let up = [0.31, 0.2, 0.93];
  c.forEach((p, i) => {
    const t = norm(c[min(i + 1, c.length - 1)].map((v, j) => v - c[max(i - 1, 0)][j])), a = norm(cruz(up, t)), b = cruz(t, a);
    up = b;
    for (let j = 0; j <= seg; j++) {
      const q = j / seg * TAU, nn = a.map((v, k) => v * cos(q) + b[k] * sin(q));
      N.push(nn);
      P.push(p.map((v, k) => v + nn[k] * r));
    }
    if (i) for (let j = 0; j < seg; j++) {
      const k = (i - 1) * (seg + 1) + j;
      X.push(k, k + seg + 1, k + 1, k + 1, k + seg + 1, k + seg + 2);
    }
  });
  return { P, N, X };
}
// junta várias peças numa malha só: pos3 normal3 material ao
class Peca {
  constructor() {
    this.v = [];
    this.i = [];
    this.n = 0;
  }
  add(g, mat, M = null, ao = 1) {
    const b = this.n;
    g.P.forEach((p, i) => {
      const q = M ? pt(M, p) : p, n = M ? norm(dir(M, g.N[i])) : g.N[i];
      this.v.push(...q, ...n, mat, typeof ao === "function" ? ao(p) : ao);
      this.n++;
    });
    const V = (j) => this.v.slice(j * 8, j * 8 + 6);
    for (let i = 0; i < g.X.length; i += 3) {
      let [a, c, d] = [g.X[i] + b, g.X[i + 1] + b, g.X[i + 2] + b];
      const A = V(a), B = V(c), C = V(d), n = cruz([B[0] - A[0], B[1] - A[1], B[2] - A[2]], [C[0] - A[0], C[1] - A[1], C[2] - A[2]]);
      if (n[0] * (A[3] + B[3] + C[3]) + n[1] * (A[4] + B[4] + C[4]) + n[2] * (A[5] + B[5] + C[5]) < 0) [c, d] = [d, c];
      this.i.push(a, c, d);
    }
    return this;
  }
}
const CROMO = 0, GRAFITE = 1, LUZ = 2, BORRACHA = 3, COBRE = 4, X90 = Rz(90);
// junta em dobradiça no eixo X
function junta(p, r, larg = 1) {
  const w = r * 2.35 * larg;
  p.add(cil(r * 1.02, w * 0.8, 24), GRAFITE, X90);
  p.add(cil(r * 0.8, w, 22), CROMO, X90);
  for (const s of [-1, 1]) {
    p.add(toro(r * 0.58, r * 0.085, 24, 6), LUZ, m(T(s * w * 0.5, 0, 0), X90));
    p.add(hex(r * 0.34, r * 0.2), COBRE, m(T(s * w * 0.52, 0, 0), X90));
    p.add(toro(r * 1, r * 0.07, 26, 6), CROMO, m(T(s * w * 0.4, 0, 0), X90));
  }
}
function osso(p, L, r, fim = true) {
  const a = r * 0.75, b = fim ? L - r * 1 : L;
  const pr = suave([[r * 0.2, a - r * 0.35], [r * 0.86, a], [r * 0.82, a + (b - a) * 0.1], [r * 0.56, a + (b - a) * 0.3], [r * 0.49, a + (b - a) * 0.52], [r * 0.57, a + (b - a) * 0.75], [r * 0.8, a + (b - a) * 0.92], [r * 0.74, b], [r * 0.2, b + r * 0.1]], 4);
  p.add(torno(pr, 22, false, 1.05, 0.88), CROMO, null, (q) => {
    const t = (q[1] - a) / (b - a);
    return 0.45 + 0.55 * min(1, 4.2 * min(t, 1 - t) + 0.12);
  });
  // garfo que abraça a próxima junta
  if (fim) for (const s of [-1, 1]) {
    p.add(caixa(r * 0.34, r * 1.7, r * 1.15, r * 0.15), GRAFITE, T(s * r * 0.98, L - r * 0.85, 0));
    p.add(cil(r * 0.72, r * 0.34, 20), GRAFITE, m(T(s * r * 0.98, L, 0), X90));
  }
  // pistão na palma e cabo no dorso
  const z = r * 0.92, c = b - a;
  p.add(cil(r * 0.27, c * 0.5, 12), GRAFITE, T(0, a + c * 0.32, z));
  p.add(cil(r * 0.14, c * 0.42, 10), CROMO, T(0, a + c * 0.72, z));
  p.add(toro(r * 0.3, r * 0.07, 14, 6), COBRE, T(0, a + c * 0.57, z));
  for (const s of [-1, 1]) p.add(tubo([[s * r * 0.35, a - r * 0.1, -r * 0.85], [s * r * 0.5, a + c * 0.3, -r * 1.02], [s * r * 0.42, a + c * 0.7, -r * 0.98], [s * r * 0.3, b + r * 0.1, -r * 0.8]], r * 0.12, 7), BORRACHA);
  for (const t of [0.24, 0.8]) p.add(toro(r * 0.66, r * 0.1, 22, 6), GRAFITE, m(T(0, a + c * t, 0), S(1.05, 1, 0.9)));
  p.add(toro(r * 0.53, r * 0.06, 20, 6), LUZ, m(T(0, a + c * 0.52, 0), S(1.05, 1, 0.9)));
}
function pontaDedo(p, L, r) {
  const pr = suave([[r * 0.3, r * 0.45], [r * 0.86, r * 0.75], [r * 0.74, L * 0.45], [r * 0.72, L * 0.66], [r * 0.6, L * 0.84], [r * 0.34, L * 0.96], [0, L]], 4);
  p.add(torno(pr, 22, false, 1.02, 0.86), CROMO, null, (q) => 0.5 + 0.5 * min(1, q[1] / (L * 0.5)));
  p.add(esfera(1, 16), BORRACHA, m(T(0, L * 0.66, r * 0.36), S(r * 0.6, L * 0.24, r * 0.42)));
  for (const t of [0.54, 0.66, 0.78]) p.add(toro(r * 0.56, r * 0.05, 18, 5), GRAFITE, m(T(0, L * t, r * 0.2), S(1, 1, 1)));
  p.add(caixa(r * 0.95, L * 0.42, r * 0.2, r * 0.09), GRAFITE, m(T(0, L * 0.62, -r * 0.62), Rx(6)));
  p.add(toro(r * 0.74, r * 0.07, 22, 6), LUZ, m(T(0, L * 0.4, 0), S(1.04, 1, 0.9)));
}
// gerador: cada yield é um ponto onde dá para devolver o quadro ao navegador
function* montaMao() {
  const pal = new Peca(), bra = new Peca(), dedos = [];
  for (const d of [...DEDOS, POL]) {
    const r = d.r, [a, b, c] = d.L, A = new Peca(), B = new Peca(), C2 = new Peca();
    junta(A, r * 1.08);
    osso(A, a, r);
    junta(B, r * 0.97);
    osso(B, b, r * 0.92);
    junta(C2, r * 0.86);
    pontaDedo(C2, c, r * 0.9);
    dedos.push([A, B, C2]);
    yield;
  }
  // metacarpos
  const car = [[13, 14], [5, 16], [-5, 15], [-14, 12]];
  for (const [i, d] of DEDOS.entries()) {
    const [x, y] = car[i], dx = d.x - x, dy = d.y - y, L = hypot(dx, dy), M = m(T(x, y, -1), Rz(-atan2(dx, dy) / RAD));
    const r = 7.2;
    const pr = suave([[2, 0], [r * 0.95, 3], [r * 0.8, 10], [r * 0.5, L * 0.35], [r * 0.48, L * 0.6], [r * 0.72, L * 0.82], [r * 0.95, L * 0.93], [r * 0.5, L - 3]], 4);
    pal.add(torno(pr, 20, false, 1.05, 0.85), CROMO, M, (q) => 0.4 + 0.6 * min(1, 3.5 * min(q[1] / L, 1 - q[1] / L) + 0.1));
    pal.add(cil(1.7, L * 0.42, 10), GRAFITE, m(M, T(0, L * 0.36, 6.6)));
    pal.add(cil(0.95, L * 0.36, 8), CROMO, m(M, T(0, L * 0.7, 6.6)));
    pal.add(toro(4.6, 0.7, 18, 6), LUZ, m(M, T(0, L * 0.5, 0)));
    pal.add(caixa(4, 9, 9.5, 1.2), GRAFITE, T(d.x - d.r * 1.35, d.y - 4, 0));
    pal.add(caixa(4, 9, 9.5, 1.2), GRAFITE, T(d.x + d.r * 1.35, d.y - 4, 0));
    yield;
  }
  for (const [y, z, w] of [[70, -4.5, 60], [34, -5, 40]]) {
    pal.add(cil(1.9, w, 12), GRAFITE, m(T(0, y, z), X90));
    for (const x of [-0.5, 0.5]) pal.add(esfera(2.9, 12), COBRE, T(x * w, y, z));
  }
  yield;
  // carpo
  for (const [x, y, w, h] of [[13, 9, 11, 10], [2, 10, 11, 11], [-9, 9, 11, 10], [8, -1, 12, 9], [-4, -1, 12, 9]]) pal.add(caixa(w, h, 15, 2.6), (x + y) % 2 ? CROMO : GRAFITE, T(x, y, 0), 0.8);
  // núcleo na palma (e no dorso)
  for (const s of [1, -1]) {
    const M = m(T(0, 48, s * 5.5), Rx(90));
    pal.add(toro(14.5, 2, 36, 8), GRAFITE, M);
    pal.add(toro(11.2, 1.1, 34, 6), LUZ, M);
    pal.add(cil(10, 3, 30), GRAFITE, M, 0.6);
    pal.add(toro(6.4, 0.6, 26, 6), CROMO, m(T(0, 48, s * 7.2), Rx(90)));
    pal.add(esfera(3.6, 16), LUZ, T(0, 48, s * 6.2));
    for (let k = 0; k < 6; k++) pal.add(hex(1.1, 1), COBRE, m(T(8.7 * cos(k * 60 * RAD), 48 + 8.7 * sin(k * 60 * RAD), s * 7.1), Rx(90)));
  }
  yield;
  // base do polegar
  pal.add(caixa(13, 15, 14, 2.4), GRAFITE, m(T(17, 12, 7), Rz(-25)));
  pal.add(tubo([[10, 4, 9], [16, 24, 12], [24, 52, 8], [27, 78, 6]], 1.3, 7), BORRACHA);
  pal.add(tubo([[-12, 2, 9], [-14, 30, 9], [-20, 55, 7], [-26, 70, 6]], 1.3, 7), BORRACHA);
  yield;
  // pulso e antebraço
  bra.add(esfera(11.5, 24), GRAFITE, T(0, -9, 0));
  bra.add(toro(15.5, 2.2, 36, 8), CROMO, T(0, -13, 0));
  bra.add(toro(13.6, 0.9, 34, 6), LUZ, T(0, -10, 0));
  const C = 640;
  for (const [x, e] of [[12.5, 1], [-12.5, 0.85]]) {
    const pr = suave([[4, -16], [10 * e, -21], [8.5 * e, -32], [5.6 * e, -60], [5 * e, -110], [6.4 * e, -170], [8 * e, -230], [8 * e, -C]], 5);
    bra.add(torno(pr, 20, false, 1, 0.95), CROMO, T(x, 0, 0), (q) => 0.5 + 0.5 * min(1, (-q[1] - 16) / 26));
  }
  yield;
  for (const z of [9.5, -9.5]) {
    bra.add(cil(3.6, 70, 14), GRAFITE, T(0, -92, z));
    bra.add(cil(1.9, 64, 12), CROMO, T(0, -42, z));
    bra.add(toro(3.9, 0.8, 16, 6), COBRE, T(0, -57, z));
    bra.add(cil(3.6, 460, 14), GRAFITE, T(0, -390, z));
  }
  for (const [x, z] of [[5, 4], [-5, 4], [5, -4], [-5, -4]]) bra.add(tubo([[x * 0.6, -10, z], [x, -40, z * 1.3], [x * 1.3, -90, z], [x, -150, z * 1.2], [x, -C, z]], 1.6, 7, 7), BORRACHA);
  for (let y = -34, k = 0; y > -C; y -= 78, k++) {
    yield;
    bra.add(torno([[21, y - 6], [23.5, y - 4], [23.5, y + 4], [21, y + 6], [19.4, y + 6], [19.4, y - 6], [21, y - 6]], 34, true, 1, 0.74), k % 2 ? CROMO : GRAFITE);
    bra.add(toro(23.6, 0.75, 40, 6), LUZ, m(T(0, y, 0), S(1, 1, 0.74)));
    for (const a of [0, 180]) bra.add(hex(2, 1.4), COBRE, m(T(cos(a * RAD) * 23.8, y, 0), X90));
  }
  yield;
  return { pal, bra, dedos, moeda: montaMoeda() };
}

const obra = montaMao();
let malhas = null;
/** Monta a geometria por até `ms` milissegundos. Devolve true quando terminou. */
function avancarMalhas(ms) {
  const inicio = performance.now();
  while (!malhas && performance.now() - inicio < ms) {
    const passo = obra.next();
    if (passo.done) malhas = passo.value;
  }
  return malhas !== null;
}
/** Adianta a geometria aos poucos, sem prender a página. Opcional: criarCenaMao termina o que faltar. */
export async function prepararMalhas() {
  while (!avancarMalhas(5)) await new Promise((r) => requestAnimationFrame(r));
}

function montaMoeda() {
  const p = new Peca(), e = 0.06;
  p.add(torno([[0, e * 0.72], [0.93, e * 0.72], [0.955, e], [0.988, e], [1, e * 0.78], [1, -e * 0.78], [0.988, -e], [0.955, -e], [0.93, -e * 0.72], [0, -e * 0.72]], 96, true), 0, Rx(90));
  return p;
}
// cena
/**
 * Prepara a cena no canvas. Devolve null se o aparelho não tiver WebGL2 com placa de vídeo
 * (forca = true ignora a placa; serve para testes). Os shaders compilam em paralelo: enquanto
 * pronta() for false, desenhar funciona, mas prende a página até a compilação acabar.
 * Níveis de qualidade: 3 completo, 2 sem sombra e com shader leve, 1 resolução baixa.
 */
export function criarCenaMao(cv, forca = false, nivel = 3) {
  const gl = cv.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: !forca });
  if (!gl) return null;
  const paralelo = gl.getExtension("KHR_parallel_shader_compile");
  const prog = (v, f) => {
    const p = gl.createProgram(), partes = [];
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const h = gl.createShader(t);
      gl.shaderSource(h, s);
      gl.compileShader(h);
      gl.attachShader(p, h);
      partes.push(h);
    }
    gl.linkProgram(p);
    let u = null;
    // perguntar qualquer coisa ao programa espera a compilação: só no primeiro uso
    const ler = () => {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) + partes.map((h) => gl.getShaderInfoLog(h)).join(""));
      u = {};
      for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
        const q = gl.getActiveUniform(p, i);
        u[q.name] = [gl.getUniformLocation(p, q.name), q.type];
      }
    };
    return { p, pronto: () => !paralelo || gl.getProgramParameter(p, paralelo.COMPLETION_STATUS_KHR), usa(o) {
      gl.useProgram(p);
      this.u(o);
    }, u(o) {
      if (!u) ler();
      for (const k in o) {
        const q = u[k];
        if (!q) continue;
        const [l, t] = q, x = o[k];
        t === gl.FLOAT_MAT4 ? gl.uniformMatrix4fv(l, false, x) : t === gl.FLOAT_VEC4 ? gl.uniform4fv(l, x) : t === gl.FLOAT_VEC3 ? gl.uniform3fv(l, x) : t === gl.FLOAT_VEC2 ? gl.uniform2fv(l, x) : t === gl.FLOAT ? gl.uniform1f(l, x) : gl.uniform1i(l, x);
      }
    } };
  };
  const buf = (d, t = gl.ARRAY_BUFFER) => {
    const b = gl.createBuffer();
    gl.bindBuffer(t, b);
    gl.bufferData(t, d, gl.STATIC_DRAW);
    return b;
  };
  const malha = (p) => {
    const a = gl.createVertexArray();
    gl.bindVertexArray(a);
    buf(new Float32Array(p.v));
    [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([l, n, o]) => {
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, n, gl.FLOAT, false, 32, o);
    });
    buf(new Uint32Array(p.i), gl.ELEMENT_ARRAY_BUFFER);
    gl.bindVertexArray(null);
    return { a, n: p.i.length };
  };
  const lv = (s) => s.replace(CABECALHO, CABECALHO + "#define LEVE\n"), sombraP = prog(MALHA_VS, SOMBRA_FS), faiscaP = prog(FAISCA_VS, FAISCA_FS), monta = (l) => ({ metal: prog(MALHA_VS, l(METAL_FS)), sombra: sombraP, moeda: prog(MALHA_VS, l(MOEDA_FS)), bloco: prog(BLOCO_VS, l(BLOCO_FS)), fx: prog(LUZ_VS, l(LUZ_FS)), faisca: faiscaP }), conj = {};
  const escolher = () => nivel === 3 ? conj.cheio ||= monta((x) => x) : conj.leve ||= monta(lv);
  let P = escolher();
  avancarMalhas(Infinity);
  const g = malhas, G = { pal: malha(g.pal), bra: malha(g.bra), dedos: g.dedos.map((d) => d.map(malha)), moeda: malha(g.moeda) };
  // quadrado
  const quad = gl.createVertexArray();
  gl.bindVertexArray(quad);
  const qb = buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  // faíscas
  const NF = 220, fa = gl.createVertexArray();
  gl.bindVertexArray(fa);
  gl.bindBuffer(gl.ARRAY_BUFFER, qb);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  buf(new Float32Array(NF * 8).map(random));
  [1, 2].forEach((l, i) => {
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, i * 16);
    gl.vertexAttribDivisor(l, 1);
  });
  // blocos
  const cb = caixaSimples(), bl = gl.createVertexArray();
  gl.bindVertexArray(bl);
  buf(new Float32Array(cb));
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  const ib = buf(new Float32Array(1));
  [[3, 2, 0], [4, 4, 8]].forEach(([l, n, o]) => {
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, n, gl.FLOAT, false, 24, o);
    gl.vertexAttribDivisor(l, 1);
  });
  gl.bindVertexArray(null);
  function caixaSimples() {
    const o = [];
    for (let e = 0; e < 3; e++) for (const s of [-1, 1]) {
      const q = [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]];
      for (const [a, b] of q) {
        const v = [0, 0, 0], n = [0, 0, 0];
        v[e] = s * 0.5;
        v[(e + 1) % 3] = a * 0.5;
        v[(e + 2) % 3] = b * 0.5;
        n[e] = s;
        o.push(...v, ...n);
      }
    }
    return o;
  }
  let grade = [0, 0];
  const poeGrade = (c, l) => {
    if (grade[0] === c && grade[1] === l) return;
    grade = [c, l];
    const d = [];
    for (let y = 0; y < l; y++) for (let x = 0; x < c; x++) d.push(x, y, random(), random(), random(), random());
    gl.bindBuffer(gl.ARRAY_BUFFER, ib);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW);
  };
  // relevo do K
  const tk = gl.createTexture();
  {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const x = c.getContext("2d");
    x.fillStyle = "#000";
    x.fillRect(0, 0, 512, 512);
    x.translate(256, 256);
    const e = 512 * 0.46 / 442 * 0.957;
    x.scale(e, e);
    x.translate(-539, -510.5);
    x.fillStyle = "#fff";
    x.fill(new Path2D("M328 314 421 251 421 456 345 532 345 558 354 558 602 308 736 308 484 553 509 553 542 520 549 520 750 724 618 724 427 527 421 527 421 697 328 770Z"));
    gl.bindTexture(gl.TEXTURE_2D, tk);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const an = gl.getExtension("EXT_texture_filter_anisotropic");
    if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }
  // mapa de sombra
  const SM = 1024, ts = gl.createTexture(), fs = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, ts);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SM, SM);
  for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fs);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, ts, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  let W = 1, H = 1, D = 1;
  const FOV = 34 * RAD;
  const api = {
    gl,
    tam(w, h) {
      W = w;
      H = h;
      const [lim, mp] = nivel === 3 ? [w < 760 ? 2 : 1.75, 32e5] : nivel === 2 ? [1.5, 105e4] : [1.1, 42e4], d = min(devicePixelRatio || 1, lim, sqrt(mp / (w * h)));
      const cw = Math.round(w * d), ch = Math.round(h * d);
      if (cv.width !== cw || cv.height !== ch) { // redimensionar apaga e recria tudo: só quando muda
        cv.width = cw;
        cv.height = ch;
      }
      D = h / 2 / Math.tan(FOV / 2);
    },
    nivel(n) {
      if (n === nivel) return;
      nivel = n;
      P = escolher();
      if (W > 1) api.tam(W, H);
    },
    pronta: () => Object.values(P).every((p) => p.pronto()),
    limpa() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    },
    // matriz da mão: a moeda (cl, em mm) fica ancorada no ponto (x,y,z)
    matMao: (h) => m(T(h.x, h.y, h.z), Rz(h.phi), Ry(h.yaw), Rx(h.roll), Rz(90), S(h.k), T(-h.cx, -h.cy, -h.cz)),
    desenha(e) {
      const h = e.mao, c = e.moeda, t = e.t, tr = e.tremor || 0, sx = tr * sin(t * 97) * 9, sy = tr * cos(t * 83) * 9;
      const V = m(T(sx, sy, -D), Rx(e.cam.p), Ry(e.cam.y)), VP = mul(persp(FOV, W / H, D * 0.12, D * 3.2), V);
      const inv = m(Ry(-e.cam.y), Rx(-e.cam.p)), cam = pt(inv, [0, 0, D]);
      let Mh = null, n = [0, 0, 1];
      if (h.on) Mh = api.matMao(h);
      // moeda
      let Mc = null;
      const R = c.r;
      if (c.on) {
        if (c.presa > 0 && Mh) {
          const nx = norm(dir(Mh, [1, 0, 0]));
          n = norm([0, 0, 1].map((v, i) => mix(v, nx[i], c.presa)));
          Mc = m(T(c.x + nx[0] * (c.pulo || 0), c.y + nx[1] * (c.pulo || 0), c.z + nx[2] * (c.pulo || 0)), base(n, [0, 1, 0]), S(R));
        } else Mc = m(T(c.x, c.y, c.z), Ry(c.ly || 0), Rz(c.lz || 0), Rx(c.a), S(R));
      }
      api.ultN = n;
      // sombra
      const dl = norm([-0.42, 0.74, 0.55]);
      let VS = I();
      if (h.on && nivel === 3) {
        const ct = pt(Mh, [0, 50, 20]), q = 200 * h.k, vis = base(dl, [0, 1, 0.01]), iv = [vis[0], vis[4], vis[8], 0, vis[1], vis[5], vis[9], 0, vis[2], vis[6], vis[10], 0, 0, 0, 0, 1];
        VS = m([1 / q, 0, 0, 0, 0, 1 / q, 0, 0, 0, 0, -1 / (q * 2), 0, 0, 0, 0, 1], iv, T(-ct[0], -ct[1], -ct[2]));
        gl.bindFramebuffer(gl.FRAMEBUFFER, fs);
        gl.viewport(0, 0, SM, SM);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(2, 3);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        P.sombra.usa({ uVP: VS, uS: VS });
        pecas(P.sombra, Mh, h.pose);
        if (Mc && c.vel < 0.2) {
          P.sombra.u({ uM: Mc });
          des(G.moeda);
        }
        gl.disable(gl.POLYGON_OFFSET_FILL);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, cv.width, cv.height);
      gl.depthMask(true);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      if (h.on) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, ts);
        P.metal.usa({ uVP: VP, uS: VS, uCam: cam, uL: [c.x, c.y, c.z + 20], uLi: e.luz, uCarga: e.carga, uT: t, uSM: 0 });
        pecas(P.metal, Mh, h.pose);
      }
      if (e.bl.b > 0 && e.bl.r < 1.2) {
        P.bloco.usa({ uVP: VP, uCam: cam, uCard: e.bl.card, uG: grade, uO: e.bl.o, uPr: e.bl.p, uB: e.bl.b, uR: e.bl.r, uRaio: e.bl.raio });
        gl.bindVertexArray(bl);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, grade[0] * grade[1]);
      }
      if (Mc) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tk);
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.BACK);
        const bo = c.vel > 0.2 && !(c.presa > 0), N = bo ? [0, 4, 6, 9][nivel] : 1;
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        if (c.frente) gl.disable(gl.DEPTH_TEST);
        P.moeda.usa({ uVP: VP, uCam: cam, uK: 0, uQ: c.quente || 0, uS: VS });
        gl.depthMask(!bo);
        for (let i = 0; i < N; i++) {
          const M = bo ? m(T(c.x, c.y, c.z), Ry(c.ly || 0), Rz(c.lz || 0), Rx(c.a - c.vel * (N - 1 - i) / N), S(R)) : Mc;
          P.moeda.u({ uM: M, uA: (c.op ?? 1) * (bo ? i === N - 1 ? 0.5 : nivel === 3 ? 0.26 : 0.4 : 1) });
          des(G.moeda);
        }
        gl.disable(gl.CULL_FACE);
      }
      // luzes aditivas
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.depthMask(false);
      gl.bindVertexArray(quad);
      const fx = (tipo, M, i, w = 0.1) => {
        if (i <= 3e-3) return;
        P.fx.usa({ uVP: VP, uM: M, uTipo: tipo, uI: i, uT: t, uW: w });
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }, bill = (p, s, sy2 = s) => m(T(...p), inv, S(s, sy2, 1));
      gl.bindVertexArray(quad);
      if (e.luz > 0) fx(4, bill([c.x, c.y, c.z], R * 3.4), min(e.luz, 1.6) * 0.3);
      gl.disable(gl.DEPTH_TEST);
      if (e.feixe.i > 0) {
        const y0 = e.feixe.y, y1 = c.y;
        fx(3, m(T(mix(e.feixe.x, c.x, 0.5), (y0 + y1) / 2, c.z * 0.6), S(R * 0.75, max(abs(y1 - y0) / 2, 1), 1)), e.feixe.i);
      }
      if (e.orbe.i > 0) fx(0, bill([c.x, c.y, c.z], e.orbe.r / 0.62), e.orbe.i);
      for (const a of e.aneis) if (a.i > 0) fx(1, m(T(a.x, a.y, a.z), a.frente ? inv : m(Rz(a.rz || 0), Rx(a.rx ?? 72)), S(a.r)), a.i, a.w);
      for (const f of e.clarao) if (f.i > 0) fx(2, bill([f.x, f.y, f.z], f.r), f.i);
      gl.bindVertexArray(fa);
      for (const f of e.faiscas) if (f.t > 0 && f.t < 1.3) {
        P.faisca.usa({ uVP: VP, uO: [f.x, f.y, f.z], uD: f.d, uT: f.t, uV: f.v, uAb: f.ab, uG: f.g, uTam: f.s });
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nivel === 3 ? f.n : Math.ceil(f.n * (nivel === 2 ? 0.6 : 0.35)));
      }
      gl.depthMask(true);
      gl.bindVertexArray(null);
    },
    grade: poeGrade,
    dims: () => ({ W, H, D })
  };
  function des(q) {
    gl.bindVertexArray(q.a);
    gl.drawElements(gl.TRIANGLES, q.n, gl.UNSIGNED_INT, 0);
  }
  function pecas(p, M, pose) {
    p.u({ uM: M });
    des(G.pal);
    des(G.bra);
    fk(pose).forEach((d, i) => d.forEach((q, j) => {
      p.u({ uM: mul(M, q) });
      des(G.dedos[i][j]);
    }));
  }
  return api;
}

export { RAD, dir, norm };
