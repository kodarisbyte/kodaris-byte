import { PADRAO, contornos, type Contorno } from './contornos';
import { forcado, mudarNivel, proximoQuadro } from './qualidade';
import { HOLOGRAMA_FS, HOLOGRAMA_VS } from './shaders-holograma';

// ===================================================================
// Rosto em bytes: cada foto vira um mapa (luz, recorte e relevo) e a placa de vídeo
// desenha uma grade de pontos que lê esse mapa. Trocar de pessoa espalha e junta os pontos.
// ===================================================================

/** pontos por lado da grade */
const GRADE = 176;
/** lado do mapa de cada pessoa, em px */
const MAPA = 256;
const DISTANCIA_CAMERA = 1500;

export interface Quadro {
  de: number; para: number;
  /** 0 = pessoa antiga, 1 = pessoa nova */
  troca: number;
  tempo: number;
  /** altura do rosto em px */
  tamanho: number;
  /** 0 = pontos dentro do projetor, 1 = rosto formado */
  entrada: number;
  giroY: number; giroX: number;
  /** projetor em relação ao centro do rosto, em px (negativo = abaixo) */
  projetorY: number;
  /** centro do rosto em relação ao centro do canvas, em px (positivo = acima) */
  centroY: number;
}

export interface Holograma {
  redimensionar(largura: number, altura: number, nivel: number): void;
  desenhar(q: Quadro, nivel: number): void;
}

const respiro = () => new Promise((r) => setTimeout(r));

/** Média móvel nas duas direções, repetida: aproxima um desfoque suave sem depender de ctx.filter (o Safari não tem). */
function desfocar(origem: Float32Array, raio: number, vezes: number, foraEhZero = false) {
  let a: Float32Array = origem, b: Float32Array = new Float32Array(origem.length);
  const passar = (passo: number, salto: number) => {
    for (let l = 0; l < MAPA; l++) {
      let soma = 0, n = 0;
      const i0 = l * salto;
      for (let k = 0; k <= raio; k++) { soma += a[i0 + k * passo]; n++; }
      for (let k = 0; k < MAPA; k++) {
        b[i0 + k * passo] = soma / (foraEhZero ? 2 * raio + 1 : n);
        if (k + raio + 1 < MAPA) { soma += a[i0 + (k + raio + 1) * passo]; n++; }
        if (k - raio >= 0) { soma -= a[i0 + (k - raio) * passo]; n--; }
      }
    }
    [a, b] = [b, a === origem ? new Float32Array(origem.length) : a];
  };
  for (let v = 0; v < vezes; v++) { passar(1, MAPA); passar(MAPA, 1); }
  return a;
}

/** Foto → três mapas: luz (com contraste local), recorte da pessoa e relevo do rosto. */
async function mapear(img: HTMLImageElement, c: Contorno) {
  await img.decode();
  const tela = document.createElement('canvas');
  tela.width = tela.height = MAPA;
  const ctx = tela.getContext('2d', { willReadFrequently: true })!;
  const total = MAPA * MAPA;
  const pixels = () => ctx.getImageData(0, 0, MAPA, MAPA).data;

  ctx.drawImage(img, 0, 0, MAPA, MAPA);
  const foto = pixels();
  const luz = new Float32Array(total);
  for (let i = 0; i < total; i++) luz[i] = (foto[i * 4] * 0.35 + foto[i * 4 + 1] * 0.5 + foto[i * 4 + 2] * 0.15) / 255;

  ctx.clearRect(0, 0, MAPA, MAPA);
  ctx.setTransform(MAPA / 480, 0, 0, MAPA / 480, 0, 0);
  ctx.fill(new Path2D(c.d));
  const forma = pixels();
  const recorte = new Float32Array(total);
  for (let i = 0; i < total; i++) recorte[i] = forma[i * 4 + 3] / 255;

  const borda = desfocar(recorte, 5, 3, true);
  const miolo = desfocar(recorte, 9, 3, true);
  const volume = desfocar(recorte, 26, 3, true);
  const fina = desfocar(luz, 1, 1), media = desfocar(luz, 5, 1), larga = desfocar(luz, 11, 1);

  // estica o contraste entre o ponto mais escuro e o mais claro da pessoa
  const tons: number[] = [];
  for (let i = 0; i < total; i += 7) if (borda[i] > 0.78) tons.push(fina[i]);
  tons.sort((x, y) => x - y);
  const escuro = tons[Math.floor(tons.length * 0.04)] ?? 0, claro = tons[Math.floor(tons.length * 0.985)] ?? 1;

  const saida = new Uint8ClampedArray(total * 4);
  for (let i = 0; i < total; i++) {
    const detalhe = (luz[i] * 0.5 + fina[i] * 0.5 - larga[i]) * 1.05;
    let v = (fina[i] - escuro) / Math.max(0.05, claro - escuro) + detalhe;
    v = Math.min(1, Math.max(0, v * c.ganho * 0.9)) ** (c.gama * 1.15);
    if (c.fundoClaro && i < total * 0.86) v *= 0.22 + 0.78 * Math.min(1, Math.max(0, (miolo[i] - 0.55) / 0.38));
    saida[i * 4] = v * 255;
    saida[i * 4 + 1] = borda[i] * 255;
    saida[i * 4 + 2] = Math.min(1, Math.max(0, 0.8 * Math.sqrt(volume[i]) + 0.1 * (media[i] - 0.3))) * 255;
    saida[i * 4 + 3] = 255;
  }
  return saida;
}

export function criarHolograma(canvas: HTMLCanvasElement, fotos: HTMLImageElement[]): Holograma | null {
  const opcoes = { alpha: true, antialias: false, premultipliedAlpha: true };
  let gl = canvas.getContext('webgl2', { ...opcoes, failIfMajorPerformanceCaveat: true });
  if (!gl) {
    // sem placa de vídeo o 3D roda no processador: fica o rosto, mais leve, e a mão nem é tentada
    if (!forcado) mudarNivel(0, null);
    gl = canvas.getContext('webgl2', opcoes) as WebGL2RenderingContext | null;
  }
  if (!gl) return null;

  const programa = gl.createProgram()!;
  for (const [tipo, fonte] of [[gl.VERTEX_SHADER, HOLOGRAMA_VS], [gl.FRAGMENT_SHADER, HOLOGRAMA_FS]] as const) {
    const s = gl.createShader(tipo)!;
    gl.shaderSource(s, fonte);
    gl.compileShader(s);
    gl.attachShader(programa, s);
  }
  gl.linkProgram(programa);
  // compila em segundo plano: perguntar antes da hora prenderia a página
  const paralelo = gl.getExtension('KHR_parallel_shader_compile');
  async function compilar() {
    while (paralelo && !gl!.getProgramParameter(programa, paralelo.COMPLETION_STATUS_KHR)) await proximoQuadro();
    if (!gl!.getProgramParameter(programa, gl!.LINK_STATUS)) throw new Error(gl!.getProgramInfoLog(programa) ?? 'shader');
  }
  const local: Record<string, WebGLUniformLocation | null> = {};
  const u = (nome: string) => (local[nome] ??= gl.getUniformLocation(programa, nome));

  // Pontos em ordem sorteada: desenhar só os primeiros N dá um rosto mais ralo, mas inteiro.
  const pontos: number[][] = [];
  for (let y = 0; y < GRADE; y++) for (let x = 0; x < GRADE; x++) {
    pontos.push([(x + 0.5 + (y % 2 ? 0.25 : -0.25)) / GRADE, (y + 0.5) / GRADE, Math.random(), Math.random(), Math.random(), Math.random()]);
  }
  for (let i = pontos.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pontos[i], pontos[j]] = [pontos[j], pontos[i]];
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pontos.flat()), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8);

  // Um mapa ao lado do outro na mesma textura; pronta quando todas as fotos forem lidas.
  const textura = gl.createTexture();
  let pronta = false;
  async function carregar(gl: WebGL2RenderingContext) {
    gl.bindTexture(gl.TEXTURE_2D, textura);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, MAPA * fotos.length, MAPA);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    for (const [i, img] of fotos.entries()) {
      const nome = img.currentSrc.split('/').pop() || img.src.split('/').pop() || '';
      const mapa = await mapear(img, contornos[nome] ?? PADRAO);
      gl.bindTexture(gl.TEXTURE_2D, textura);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, i * MAPA, 0, MAPA, MAPA, gl.RGBA, gl.UNSIGNED_BYTE, mapa);
      await respiro();
    }
    await compilar();
    pronta = true;
    api.desenhar({ de: 0, para: 0, troca: 1, tempo: 0, tamanho: 1, entrada: 0, giroY: 0, giroX: 0, projetorY: 0, centroY: 0 }, 1); // aquece a placa antes da entrada
  }

  let w = 1, h = 1, dpr = 1;
  const api: Holograma = {
    redimensionar(largura, altura, nivel) {
      w = largura;
      h = altura;
      dpr = Math.min(window.devicePixelRatio || 1, nivel > 1 ? 2 : 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    },
    desenhar(q, nivel) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!pronta) return;
      const parte = nivel > 2 ? 1 : nivel > 1 ? 0.7 : 0.45;
      gl.useProgram(programa);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindTexture(gl.TEXTURE_2D, textura);
      gl.uniform1f(u('uPessoas'), fotos.length);
      gl.uniform2f(u('uDePara'), q.de, q.para);
      gl.uniform1f(u('uTroca'), q.troca);
      gl.uniform1f(u('uTempo'), q.tempo);
      gl.uniform1f(u('uTamanho'), q.tamanho);
      gl.uniform1f(u('uPonto'), ((q.tamanho / GRADE) * 1.18 * dpr) / Math.sqrt(parte));
      gl.uniform1f(u('uCamera'), DISTANCIA_CAMERA);
      gl.uniform1f(u('uEntrada'), q.entrada);
      gl.uniform2f(u('uGiro'), q.giroY, q.giroX);
      gl.uniform2f(u('uTela'), w, h);
      gl.uniform2f(u('uCentro'), q.projetorY, q.centroY);
      gl.drawArrays(gl.POINTS, 0, Math.floor(pontos.length * parte));
    },
  };
  carregar(gl).catch((e) => console.warn('Holograma indisponível:', e));
  return api;
}
