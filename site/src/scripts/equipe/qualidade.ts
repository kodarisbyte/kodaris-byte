import type { Cena } from './tipos';

// ===================================================================
// Qualidade do 3D, escolhida pelo aparelho e lembrada por 1 dia
// (um momento ruim do computador não pode prender ninguém na versão leve).
// 3 = completo · 2 = sem sombra, shader leve · 1 = resolução baixa · 0 = sem a mão (moeda simples)
// Para testar à mão: ?nivel3d=2 no endereço.
// ===================================================================

const CHAVE = 'kb-3d';
const VALIDADE_MS = 24 * 60 * 60 * 1000;
/** tempo máximo de um quadro pesado, em ms, para ficar em cada nível */
const LIMITE: Record<number, number> = { 3: 8, 2: 10, 1: 15 };

const teste = new URLSearchParams(location.search).get('nivel3d');

function lembrado() {
  try {
    const [nivel, quando] = (localStorage.getItem(CHAVE) ?? '').split('|');
    return nivel && Date.now() - Number(quando) < VALIDADE_MS ? Number(nivel) : null;
  } catch { return null; }
}

function palpite() {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return 0;
  const memoria = nav.deviceMemory ?? 8;
  if (memoria <= 2) return 1;
  return memoria <= 4 || (navigator.hardwareConcurrency || 8) <= 4 ? 2 : 3;
}

export const forcado = teste !== null;
export const qualidade = { nivel: teste !== null ? Number(teste) : lembrado() ?? palpite() };

export function guardar(nivel: number) {
  if (forcado) return;
  try { localStorage.setItem(CHAVE, `${nivel}|${Date.now()}`); } catch {}
}

export function mudarNivel(nivel: number, cena: Cena | null) {
  qualidade.nivel = nivel;
  if (nivel > 0) cena?.nivel(nivel);
  document.documentElement.classList.toggle('equipe-leve', nivel < 2);
  guardar(nivel);
}

export const proximoQuadro = () => new Promise((r) => requestAnimationFrame(r));

/** Espera a placa terminar o que já foi pedido, sem prender a página. */
export async function placaLivre(gl: WebGL2RenderingContext) {
  const marco = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!marco) return;
  gl.flush();
  do await proximoQuadro();
  while (gl.clientWaitSync(marco, 0, 0) === gl.TIMEOUT_EXPIRED);
  gl.deleteSync(marco);
}

/** Desenha a cena pesada algumas vezes e devolve o melhor tempo em ms (null se foi interrompido). */
async function medir(cena: Cena, desenhar: () => void, limite: number, parar: () => boolean) {
  const px = new Uint8Array(4);
  let melhor = Infinity;
  for (let i = 0; i < 5; i++) {
    await proximoQuadro();
    if (parar()) return null;
    const inicio = performance.now();
    desenhar();
    cena.gl.readPixels(0, 0, 1, 1, cena.gl.RGBA, cena.gl.UNSIGNED_BYTE, px); // espera a placa terminar
    const ms = performance.now() - inicio;
    if (i > 0) melhor = Math.min(melhor, ms); // o primeiro quadro compila os shaders
    if ((i > 0 && ms < limite) || ms > limite * 8) return Math.min(melhor, ms);
  }
  return melhor;
}

/** Desce de nível até a cena caber no tempo. Devolve false se nem o mais leve coube. */
export async function calibrar(cena: Cena, desenhar: () => void, parar: () => boolean) {
  if (forcado || lembrado() !== null) return true;
  for (let n = qualidade.nivel; n > 0; n--) {
    cena.nivel(n);
    const ms = await medir(cena, desenhar, LIMITE[n], parar);
    if (ms === null) { cena.nivel(qualidade.nivel); return true; }
    if (ms <= LIMITE[n]) { mudarNivel(n, cena); return true; }
  }
  mudarNivel(0, cena);
  return false;
}
