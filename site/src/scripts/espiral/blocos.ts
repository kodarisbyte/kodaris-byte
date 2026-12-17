// ===================================================================
// A tela de um projeto feita de 840 cubos, em WebGL2 e sem biblioteca. Os mesmos cubos contam
// a história inteira: redemoinho (problema) → relevo (condução) → tela lisa (solução) → camadas (feito).
// Medidas em px de CSS, origem no centro da tela do projeto, y para baixo e z para quem olha.
// Montada, de frente e sem inclinação, a face da frente cai exatamente nos px pedidos.
// ===================================================================

const COLUNAS = 40, LINHAS = 21;

const VERT = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uPalco, uCentro, uTam, uGira;
uniform float uP, uEsc, uZ, uTempo, uCaos, uDesordem, uAlt, uRelevo, uVao, uNit, uVira, uTexW, uRaio;
uniform vec3 uMouse;
uniform sampler2D uDe, uPara;
out vec2 vUv, vPlaca, vQ;
out float vLuz;
flat out int vTipo;
flat out vec3 vMedia;
flat out float vNit, vSolto;
const vec2 G = vec2(${COLUNAS}., ${LINHAS}.);
const vec2 Q[6] = vec2[6](vec2(-.5, -.5), vec2(.5, -.5), vec2(-.5, .5), vec2(-.5, .5), vec2(.5, -.5), vec2(.5, .5));
vec4 sorte(float n) { return fract(sin(vec4(n, n + 17.3, n + 41.9, n + 73.1) * 12.9898) * 43758.5453); }
// cada cubo entra na sua vez: k vai de 0 a 1 e o atraso (0 a 1) espalha a onda
float vez(float k, float atraso, float onda) { return smoothstep(0., 1., clamp(k * (1. + onda) - atraso * onda, 0., 1.)); }
vec3 girar(vec3 p) {
  float cx = cos(uGira.x), sx = sin(uGira.x), cy = cos(uGira.y), sy = sin(uGira.y);
  p = vec3(cy * p.x + sy * p.z, p.y, cy * p.z - sy * p.x);
  return vec3(p.x, cx * p.y - sx * p.z, sx * p.y + cx * p.z);
}
vec3 virar(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }
vec3 tombar(vec3 p, vec3 e, float a) { float c = cos(a), s = sin(a); return p * c + cross(e, p) * s + e * dot(e, p) * (1. - c); }
void main() {
  vec2 cel = vec2(gl_InstanceID % ${COLUNAS}, gl_InstanceID / ${COLUNAS});
  vec4 h = sorte(float(gl_InstanceID) + 1.);
  vec2 f = (cel + .5) / G, lado = uTam / G;

  vec3 n, p;
  int face = gl_VertexID / 6;
  vec2 q = Q[gl_VertexID % 6];
  if (face == 0) { n = vec3(0., 0., 1.); p = vec3(q, .5); }
  else if (face == 1) { n = vec3(0., 0., -1.); p = vec3(q, -.5); }
  else if (face == 2) { n = vec3(1., 0., 0.); p = vec3(.5, q); }
  else if (face == 3) { n = vec3(-1., 0., 0.); p = vec3(-.5, q); }
  else if (face == 4) { n = vec3(0., 1., 0.); p = vec3(q.x, .5, q.y); }
  else { n = vec3(0., -1., 0.); p = vec3(q.x, -.5, q.y); }
  vQ = q * 2.;

  float vira = vez(uVira, f.x * .75 + f.y * .25, 1.6);
  float lod = log2(uTexW / G.x);
  vMedia = mix(textureLod(uDe, f, lod).rgb, textureLod(uPara, f, lod).rgb, step(.5, vira));
  float claro = pow(dot(vMedia, vec3(.3, .59, .11)), .7);

  // redemoinho: quem sai da tela sobe girando; uDesordem diz quantos cubos se soltam
  float c = h.w < uDesordem ? vez(uCaos, f.x * .55 + h.x * .45, 1.1) : 0.;
  float alto = fract(h.y + uTempo * .022 * (.6 + h.z));
  float raio = uTam.x * (.12 + .3 * alto) * (.55 + .75 * h.x);
  float ang = h.z * 6.2832 + uTempo * .32 + alto * 4.;
  vec3 solto = vec3(raio * sin(ang), (.5 - alto) * uAlt, raio * cos(ang) * .9);
  float some = smoothstep(0., .1, alto) * smoothstep(1., .9, alto);

  float vao = max(uVao, c);
  vec2 cabe = lado * (1. - .2 * vao) + .7 * (1. - smoothstep(0., .1, vao)); // montada, um cubo encosta no outro sem fresta
  float fundura = lado.x * .95;
  vec3 tam = vec3(cabe, fundura) * mix(1., (.5 + .9 * h.x * h.x) * some, c);

  // relevo: as partes claras da tela saltam, e alguns cubos ainda entram e saem do lugar
  float z = uRelevo * (claro * uTam.y * .27 + sin(uTempo * 1.1 + cel.x * .33 + cel.y * .21) * uTam.y * .012);
  z += uRelevo * step(.955, h.w) * (.5 + .5 * sin(uTempo * 1.2 + h.x * 6.2832)) * uTam.y * .42;
  z += uVao * (1. - uRelevo) * (h.x - .5) * lado.x * 1.6;
  vec2 casa = (f - .5) * uTam;
  vec2 dm = casa - uMouse.xy;
  float perto = uMouse.z * (1. - c) * exp(-dot(dm, dm) / (uTam.x * uTam.x * .009));
  z += perto * lado.x * 1.5 + sin(vira * 3.14159) * lado.x * 1.5;

  vec3 l = p * tam, meio = n * .5 * tam; // meio da face: decide de uma vez se a face inteira aparece
  // canto arredondado: o que passa do arco é puxado para ele (a placa continua fechada dos lados)
  float espelho = vira > .5 ? -1. : 1.;
  vec2 borda = casa + vec2(l.x * espelho, l.y), reto = uTam * .5 - uRaio, fora = max(abs(borda) - reto, 0.);
  if (uRaio > .5 && fora.x > 0. && fora.y > 0. && length(fora) > uRaio) {
    borda = sign(borda) * (reto + fora * uRaio / length(fora));
    l.xy = vec2((borda.x - casa.x) * espelho, borda.y - casa.y);
  }
  vPlaca = casa + vec2(face == 1 ? -l.x : l.x, l.y);
  if (vira > 0.) { l = virar(l, vira * 3.14159); n = virar(n, vira * 3.14159); meio = virar(meio, vira * 3.14159); }
  if (c > 0.) {
    vec3 e = normalize(h.xyz - .5 + vec3(.01));
    float t = c * (h.y * 6. + uTempo * (.25 + .5 * h.x));
    l = tombar(l, e, t);
    n = tombar(n, e, t);
    meio = tombar(meio, e, t);
  }
  vTipo = face == 1 && vira == 0. && c == 0. ? 3 : min(face, 2); // parada, a placa tem costas lisas
  vec3 centro = mix(vec3(casa, z - fundura * .5), solto, c);

  centro.z += uZ;
  vec3 pos = girar(centro + l) * uEsc;
  n = girar(n);
  if (dot(n, vec3(0., 0., uP) - girar(centro + meio) * uEsc) <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }

  const vec3 SOL = normalize(vec3(.25, -.5, 1.));
  vLuz = clamp(.46 + .54 * dot(n, SOL) / SOL.z, .2, 1.06) * mix(1., .5 + .5 * smoothstep(-uTam.x * .4, uTam.x * .25, pos.z), c) + perto * .12;
  vNit = vez(uNit, h.x * .6 + f.x * .4, .9);
  vSolto = c;
  vUv = vPlaca / uTam + .5;
  if (vTipo == 3) vPlaca.x = -(casa.x + l.x); // visto por trás, o lado direito é o esquerdo

  float w = (uP - pos.z) / uP;
  gl_Position = vec4((uCentro.x * w + pos.x) * 2. / uPalco.x, -(uCentro.y * w + pos.y) * 2. / uPalco.y, -pos.z / 4000. * w, w);
}`;

const FRAG = `#version 300 es
precision highp float;
precision highp int;
in vec2 vUv, vPlaca, vQ;
in float vLuz;
flat in int vTipo;
flat in vec3 vMedia;
flat in float vNit, vSolto;
uniform sampler2D uDe, uPara;
uniform vec2 uTam;
uniform float uTexW, uTom, uRaio, uAlfa, uVao, uFio;
out vec4 cor;
const vec2 G = vec2(${COLUNAS}., ${LINHAS}.);
// o K da marca (mesmos pontos de Nitidez.astro), nas costas da placa
const vec2 K[18] = vec2[18](vec2(328., 314.), vec2(421., 251.), vec2(421., 456.), vec2(345., 532.), vec2(345., 558.), vec2(354., 558.), vec2(602., 308.), vec2(736., 308.), vec2(484., 553.), vec2(509., 553.), vec2(542., 520.), vec2(549., 520.), vec2(750., 724.), vec2(618., 724.), vec2(427., 527.), vec2(421., 527.), vec2(421., 697.), vec2(328., 770.));
float distanciaK(vec2 p) {
  float d = dot(p - K[0], p - K[0]), s = 1.;
  for (int i = 0, j = 17; i < 18; j = i, i++) {
    vec2 e = K[j] - K[i], w = p - K[i], b = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.);
    d = min(d, dot(b, b));
    bvec3 c = bvec3(p.y >= K[i].y, p.y < K[j].y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) s = -s;
  }
  return s * sqrt(d);
}
vec3 ler(vec2 uv, float lod) { return vTipo == 0 ? textureLod(uDe, uv, lod).rgb : textureLod(uPara, uv, lod).rgb; }
void main() {
  vec2 q = abs(vPlaca) - uTam * .5 + uRaio;
  float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - uRaio, px = max(fwidth(d), .3);
  vec3 cheia = vTipo == 0 ? texture(uDe, vUv).rgb : texture(uPara, vUv).rgb;
  vec2 b = smoothstep(1. - fwidth(vQ) * 1.6, vec2(1.), abs(vQ));

  vec3 c = vMedia;
  if (vTipo < 2) {
    if (vNit > .97) c = cheia;
    else if (vNit > .3) {
      vec2 g = G * (vNit > .7 ? 6. : 2.);
      c = ler((floor(vUv * g) + .5) / g, log2(uTexW / g.x));
    }
  }
  // longe de pronto, tudo é roxo; a cor de verdade chega com a nitidez
  float l = pow(dot(c, vec3(.3, .59, .11)), .72);
  c = mix(c, mix(vec3(.23, .17, .41), vec3(.88, .82, .98), l), uTom);
  if (vTipo == 3) {
    float esc = uTam.y * .52 / 519.;
    c = mix(vec3(.74, .65, .92), vec3(.17, .13, .29), smoothstep(-px, px, distanciaK(vPlaca / esc + vec2(539., 510.)) * esc));
  }
  if (vTipo == 2) c = mix(c, vec3(.42, .33, .68), .68);
  c *= vLuz;
  c += vec3(.50, .40, .74) * max(b.x, b.y) * max(uVao, vSolto) * .42;
  if (vTipo != 2) c = mix(c, vec3(.78, .70, .95), smoothstep(-2.4, -.8, d / px) * uFio * (1. - vSolto)); // filete de luz no contorno
  cor = vec4(c, 1.) * uAlfa;
}`;

export interface Camada { z: number; alfa: number; de: string; para: string; vira: number }
export interface Pose {
  /** inclinação para cima e para o lado, em radianos */
  rx: number; ry: number; esc: number;
  caos: number; relevo: number; vao: number; nit: number; tom: number; camadas: number;
}
export interface Quadro extends Pose {
  cx: number; cy: number; w: number; h: number; P: number; alt: number; desordem: number; raio: number; fio: number; tempo: number;
  mouse: { x: number; y: number; forca: number };
  placas: Camada[];
}

export function criarBlocos(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, depth: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const p = gl.createProgram()!;
  const shaders = ([[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const).map(([tipo, fonte]) => {
    const s = gl.createShader(tipo)!;
    gl.shaderSource(s, fonte);
    gl.compileShader(s);
    gl.attachShader(p, s);
    return s;
  });
  gl.linkProgram(p); // compila em segundo plano; o resultado só é conferido no primeiro uso
  const vao = gl.createVertexArray();
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const u: Record<string, WebGLUniformLocation | null> = {};
  const texturas = new Map<string, { t: WebGLTexture; w: number }>();
  let W = 1, H = 1, pronto = false;

  const limpar = () => { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); };

  return {
    /** false se a placa não aceitou o desenho */
    conferir() {
      if (gl.isContextLost()) return false;
      if (pronto) return true;
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        console.warn('História em 3D:', gl.getProgramInfoLog(p), ...shaders.map((s) => gl.getShaderInfoLog(s)));
        return false;
      }
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
      for (let i = 0; i < n; i++) { const nome = gl.getActiveUniform(p, i)!.name; u[nome] = gl.getUniformLocation(p, nome); }
      gl.useProgram(p);
      gl.bindVertexArray(vao);
      gl.uniform1i(u.uDe, 0);
      gl.uniform1i(u.uPara, 1);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      return (pronto = true);
    },
    medir(w: number, h: number, dpr: number) {
      W = w; H = h;
      const lw = Math.round(w * dpr), lh = Math.round(h * dpr);
      if (canvas.width !== lw) canvas.width = lw;
      if (canvas.height !== lh) canvas.height = lh;
    },
    tem: (nome: string) => texturas.has(nome),
    enviar(nome: string, imagem: ImageBitmap | HTMLCanvasElement) {
      if (texturas.has(nome)) return;
      const t = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, imagem);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      texturas.set(nome, { t, w: imagem.width });
    },
    /** só as telas do projeto aberto ficam na memória da placa */
    manter(nomes: string[]) {
      for (const [nome, { t }] of texturas) if (!nomes.includes(nome)) { gl.deleteTexture(t); texturas.delete(nome); }
    },
    limpar,
    desenhar(q: Quadro) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      limpar();
      gl.uniform2f(u.uPalco, W, H);
      gl.uniform2f(u.uCentro, q.cx - W / 2, q.cy - H / 2);
      gl.uniform2f(u.uTam, q.w, q.h);
      gl.uniform2f(u.uGira, q.rx, q.ry);
      for (const [nome, v] of [
        ['uP', q.P], ['uEsc', q.esc], ['uTempo', q.tempo], ['uCaos', q.caos], ['uDesordem', q.desordem], ['uAlt', q.alt],
        ['uRelevo', q.relevo], ['uVao', q.vao], ['uNit', q.nit], ['uTom', q.tom], ['uRaio', q.raio], ['uFio', q.fio],
      ] as const) gl.uniform1f(u[nome], v);
      gl.uniform3f(u.uMouse, q.mouse.x, q.mouse.y, q.mouse.forca);
      for (const c of q.placas) {
        const de = texturas.get(c.de), para = texturas.get(c.para) ?? de;
        if (!de || !para || c.alfa < 0.01) continue;
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, de.t);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, para.t);
        gl.uniform1f(u.uTexW, de.w);
        gl.uniform1f(u.uZ, c.z);
        gl.uniform1f(u.uAlfa, c.alfa);
        gl.uniform1f(u.uVira, c.vira);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, COLUNAS * LINHAS);
      }
    },
  };
}
