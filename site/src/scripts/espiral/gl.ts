// ===================================================================
// Desenho da espiral em WebGL2, sem biblioteca: cartas curvas com a tela de cada projeto
// e bytes soltos girando em volta. Medidas em px de CSS, com a origem no centro do palco,
// x para a direita, y para baixo e z na direção de quem olha.
// Uma carta de frente, em z = 0 e sem inclinação, cai exatamente nos px pedidos.
// ===================================================================

/** proporção da textura: tela do projeto (960x503) e, embaixo, a faixa com o nome */
export const LARGURA = 960, ALTURA = 620, TELA = 503;

const VERT = `#version 300 es
layout(location = 0) in vec2 aP;
uniform vec2 uPalco, uTam, uOlhar;
uniform vec3 uC;
uniform float uP, uRot, uCurva, uIncl, uDesl;
out vec2 vUv;
vec3 olhar(vec3 p) {
  float cx = cos(uOlhar.x), sx = sin(uOlhar.x), cy = cos(uOlhar.y), sy = sin(uOlhar.y);
  p = vec3(cy * p.x + sy * p.z, p.y, cy * p.z - sy * p.x);
  return vec3(p.x, cx * p.y - sx * p.z, sx * p.y + cx * p.z);
}
void main() {
  vec2 l = aP * uTam;
  float t = l.x * uCurva;
  vec3 p = uCurva > 1e-6 ? vec3(sin(t) / uCurva, l.y, (cos(t) - 1.) / uCurva) : vec3(l, 0.);
  p.y += l.x * uIncl;
  float c = cos(uRot), s = sin(uRot);
  p = olhar(vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x) + uC);
  float w = uP - p.z;
  gl_Position = vec4(p.x * uP * 2. / uPalco.x, -(p.y * uP + uDesl * w) * 2. / uPalco.y, 0., w);
  vUv = aP + .5;
}`;

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTam;
uniform float uTem, uNit, uLuz, uAlfa, uBorda, uCorte, uVira, uRaio, uTexW, uSemente;
out vec4 cor;
const float FIM_TELA = ${(TELA / ALTURA).toFixed(5)};
float sorte(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7)) + uSemente) * 43758.5453); }
vec3 ler(vec2 uv, float lod) {
  vec3 vazio = mix(vec3(.10, .09, .16), vec3(.30, .23, .46), sorte(floor(uv * 9.)) * .6);
  return uTem < .01 ? vazio : mix(vazio, textureLod(uTex, uv, lod).rgb, uTem);
}
// blocos de n colunas: devolve a cor média do bloco
vec3 bloco(vec2 uv, float n, out float s) {
  vec2 g = vec2(n, floor(n * uTam.y / uTam.x + .5));
  vec2 c = floor(uv * g);
  s = sorte(c + n);
  return ler((c + .5) / g, log2(uTexW / n));
}
void main() {
  vec2 uv = vUv;
  if (uVira > .5) uv.x = 1. - uv.x;
  // contorno arredondado; uCorte recolhe a faixa do nome quando a carta vira a tela da história
  float base = mix(1., FIM_TELA, uCorte);
  vec2 meio = vec2(.5, base * .5) * uTam;
  vec2 q = abs(vUv * uTam - meio) - meio + uRaio + 1.;
  float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - uRaio;
  float aa = max(fwidth(d), .6);
  float a = 1. - smoothstep(-aa, aa * .5, d);
  if (a * uAlfa < .003) discard;

  // nitidez: de blocos grandes até a imagem, bloco por bloco
  float fino = max(0., log2(max(length(dFdx(uv)), length(dFdy(uv))) * uTexW));
  vec3 c; float brilho = 0.;
  float p = uNit * 3.;
  float s0, s1, s2;
  vec3 c0 = bloco(uv, 9., s0), c1 = bloco(uv, 22., s1), c2 = bloco(uv, 56., s2);
  if (uNit > .995) c = uTem < .99 ? ler(uv, fino) : texture(uTex, uv).rgb;
  else if (s0 > p) c = c0;
  else if (s1 > p - 1.) { c = c1; brilho = smoothstep(.16, 0., p - s0); }
  else if (s2 > p - 2.) { c = c2; brilho = smoothstep(.16, 0., p - 1. - s1); }
  else { c = ler(uv, fino); brilho = smoothstep(.16, 0., p - 2. - s2); }
  c += vec3(.66, .53, .87) * brilho * .35;

  c = mix(vec3(.035, .033, .062), c * mix(vec3(.84, .74, 1.12), vec3(1.), smoothstep(.3, .95, uLuz)), uLuz); // ao longe, tudo puxa para o roxo
  float fio = smoothstep(-2.2, -1., d) ;
  c = mix(c, vec3(.78, .72, .91), fio * uBorda);
  cor = vec4(c, 1.) * a * uAlfa;
}`;

const VERT_BYTES = `#version 300 es
uniform vec2 uPalco, uOlhar;
uniform float uP, uGiro, uRaioC, uAlt, uLado, uDpr, uDesl, uForma;
out float vA;
float h(float n) { return fract(sin(n * 91.345) * 47453.5453); }
void main() {
  float i = float(gl_VertexID) + 1.;
  float r = uRaioC * (.35 + 1.15 * h(i)) * uForma;
  float a = h(i + .3) * 6.2832 + uGiro * (.5 + h(i + .7));
  float y = (fract(h(i + .5) + uGiro * .06 * (.4 + h(i + .9))) - .5) * uAlt;
  vec3 p = vec3(r * sin(a), -y, r * cos(a));
  vA = p.z * uLado > 0. ? 1. : 0.;
  float cx = cos(uOlhar.x), sx = sin(uOlhar.x), cy = cos(uOlhar.y), sy = sin(uOlhar.y);
  p = vec3(cy * p.x + sy * p.z, p.y, cy * p.z - sy * p.x);
  p = vec3(p.x, cx * p.y - sx * p.z, sx * p.y + cx * p.z);
  float w = uP - p.z, e = uP / w;
  gl_Position = vec4(p.x * uP * 2. / uPalco.x, -(p.y * uP + uDesl * w) * 2. / uPalco.y, 0., w);
  gl_PointSize = max(1., (1.4 + 3.2 * h(i + .1)) * e * uDpr);
  vA *= (.12 + .5 * h(i + .2)) * smoothstep(.45, 1.2, e) * uForma;
}`;
const FRAG_BYTES = `#version 300 es
precision mediump float;
in float vA; uniform float uAlfa; out vec4 cor;
void main() { if (vA < .01) discard; cor = vec4(.72, .6, .93, 1.) * vA * uAlfa; }`;

export interface Desenho {
  x: number; y: number; z: number; rot: number; w: number; h: number;
  curva: number; incl: number; nit: number; luz: number; alfa: number; borda: number; corte: number; raio: number;
  tex: number; semente: number;
}
export interface Olhar { px: number; x: number; y: number; desl: number }

type Uniformes = Record<string, WebGLUniformLocation | null>;

export function criarGl(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return null;

  const programa = (vs: string, fs: string) => {
    const p = gl.createProgram()!;
    for (const [tipo, fonte] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(tipo)!;
      gl.shaderSource(s, fonte);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const avisos = (gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s)).join('\n');
      throw new Error(`Shader da espiral: ${gl.getProgramInfoLog(p)} ${avisos}`);
    }
    const u: Uniformes = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) {
      const nome = gl.getActiveUniform(p, i)!.name;
      u[nome] = gl.getUniformLocation(p, nome);
    }
    return { p, u };
  };
  const carta = programa(VERT, FRAG);
  const bytes = programa(VERT_BYTES, FRAG_BYTES);

  // carta: uma tira de 20 gomos, o bastante para a curva
  const GOMOS = 20;
  const malha = new Float32Array((GOMOS + 1) * 4);
  for (let i = 0; i <= GOMOS; i++) malha.set([i / GOMOS - 0.5, -0.5, i / GOMOS - 0.5, 0.5], i * 4);
  const vaoCarta = gl.createVertexArray();
  gl.bindVertexArray(vaoCarta);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, malha, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const vaoVazio = gl.createVertexArray();

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');

  const texturas: { t: WebGLTexture; w: number; tem: number }[] = [];
  let W = 1, H = 1, dpr = 1;

  return {
    gl,
    texturas,
    medir(w: number, h: number, d: number) {
      W = w; H = h; dpr = d;
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
    },
    /** Manda a imagem pronta (tela + nome) para a placa. */
    enviar(i: number, imagem: HTMLCanvasElement) {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, imagem);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      texturas[i] = { t, w: imagem.width, tem: 0 };
    },
    /** `cartas` já vem ordenada de trás para a frente; os bytes de trás saem antes e os da frente depois. */
    desenhar(cartas: Desenho[], olhar: Olhar, b: { n: number; giro: number; raio: number; alt: number; forma: number; alfa: number }) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      const soltar = (lado: number) => {
        if (b.alfa < 0.01) return;
        const { p, u } = bytes;
        gl.useProgram(p);
        gl.bindVertexArray(vaoVazio);
        gl.uniform2f(u.uPalco, W, H);
        gl.uniform2f(u.uOlhar, olhar.x, olhar.y);
        gl.uniform1f(u.uP, olhar.px);
        gl.uniform1f(u.uDesl, olhar.desl);
        gl.uniform1f(u.uGiro, b.giro);
        gl.uniform1f(u.uRaioC, b.raio);
        gl.uniform1f(u.uAlt, b.alt);
        gl.uniform1f(u.uForma, b.forma);
        gl.uniform1f(u.uAlfa, b.alfa);
        gl.uniform1f(u.uLado, lado);
        gl.uniform1f(u.uDpr, dpr);
        gl.drawArrays(gl.POINTS, 0, b.n);
      };

      soltar(-1);
      const { p, u } = carta;
      gl.useProgram(p);
      gl.bindVertexArray(vaoCarta);
      gl.uniform2f(u.uPalco, W, H);
      gl.uniform2f(u.uOlhar, olhar.x, olhar.y);
      gl.uniform1f(u.uP, olhar.px);
      gl.uniform1f(u.uDesl, olhar.desl);
      for (const c of cartas) {
        if (c.alfa < 0.004) continue;
        const tex = texturas[c.tex];
        if (tex) gl.bindTexture(gl.TEXTURE_2D, tex.t);
        gl.uniform3f(u.uC, c.x, c.y, c.z);
        gl.uniform2f(u.uTam, c.w, c.h);
        gl.uniform1f(u.uRot, c.rot);
        gl.uniform1f(u.uCurva, c.curva);
        gl.uniform1f(u.uIncl, c.incl);
        gl.uniform1f(u.uTem, tex ? tex.tem : 0);
        gl.uniform1f(u.uTexW, tex ? tex.w : LARGURA);
        gl.uniform1f(u.uNit, c.nit);
        gl.uniform1f(u.uLuz, c.luz);
        gl.uniform1f(u.uAlfa, c.alfa);
        gl.uniform1f(u.uBorda, c.borda);
        gl.uniform1f(u.uCorte, c.corte);
        gl.uniform1f(u.uRaio, c.raio);
        gl.uniform1f(u.uSemente, c.semente);
        // de costas para quem olha: espelha a imagem, para o texto nunca sair ao contrário
        gl.uniform1f(u.uVira, -Math.sin(c.rot) * c.x + Math.cos(c.rot) * (olhar.px - c.z) < 0 ? 1 : 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, (GOMOS + 1) * 2);
      }
      soltar(1);
    },
    /** Cantos da carta na tela, em px a partir do centro do palco (para saber em qual o mouse está). */
    cantos(c: Desenho, olhar: Olhar) {
      const cr = Math.cos(c.rot), sr = Math.sin(c.rot);
      const cx = Math.cos(olhar.x), sx = Math.sin(olhar.x), cy = Math.cos(olhar.y), sy = Math.sin(olhar.y);
      return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => {
        const lx = (i * c.w) / 2, ly = (j * c.h) / 2;
        const t = lx * c.curva;
        const bx = c.curva > 1e-6 ? Math.sin(t) / c.curva : lx, bz = c.curva > 1e-6 ? (Math.cos(t) - 1) / c.curva : 0;
        let x = cr * bx + sr * bz + c.x, y = ly + lx * c.incl + c.y, z = cr * bz - sr * bx + c.z;
        [x, z] = [cy * x + sy * z, cy * z - sy * x];
        [y, z] = [cx * y - sx * z, sx * y + cx * z];
        const e = olhar.px / (olhar.px - z);
        return [x * e, y * e] as const;
      });
    },
  };
}
export type Gl = NonNullable<ReturnType<typeof criarGl>>;
