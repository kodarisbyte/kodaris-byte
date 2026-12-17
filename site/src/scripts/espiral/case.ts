import type { Caso } from './caso';
import { marcarTela } from './telas';

// ===================================================================
// Página de um case: a mesma história em 3D da janela de /projetos/, só que levada pela rolagem
// da página e com os módulos do sistema. A página chega pronta do servidor, com a capa no lugar;
// aqui o 3D assume. Sem 3D, tirar a classe .caso deixa tudo em texto corrido, com todas as telas.
// ===================================================================

/** Resolve quando já se sabe se a página fica em 3D ou plana. */
export async function iniciarCase() {
  const raiz = document.querySelector<HTMLElement>('.cp-caso');
  if (!raiz?.classList.contains('caso')) return; // movimento reduzido
  const janela = raiz.querySelector<HTMLElement>('.hist-janela')!;
  const partes = [...raiz.querySelectorAll<HTMLElement>('.caso-parte')];
  const fixa = (i: number) => partes[i].dataset.tela; // os módulos têm tela certa; as outras partes, qualquer uma
  let caso: Caso | null = null, tela = 0, pausa = 0, relogio = 0, coberta = false;

  const cobrir = (sim: boolean) => {
    if (sim === coberta) return;
    coberta = sim;
    window.dispatchEvent(new CustomEvent('kb:fundo', { detail: !sim }));
  };
  function ficarPlana() {
    window.clearInterval(relogio);
    caso?.parar();
    caso = null;
    raiz!.querySelector('canvas')?.remove();
    raiz!.classList.remove('caso', 'espera', 'apertado');
    partes.forEach((x) => x.removeAttribute('style'));
    cobrir(false);
    window.dispatchEvent(new Event('resize')); // a página mudou de altura
  }

  const mostrarTela = (n: number, calma = false) => { tela = marcarTela(raiz, n); caso?.virar(tela, calma ? 0.9 : undefined, calma); };
  /** Aba ou clique na tela: nos módulos, leva até o módulo dela; no resto, só troca a tela. */
  function escolher(n: number) {
    if (!caso) return;
    pausa = Date.now() + 12000;
    const total = raiz!.querySelectorAll('.hist-abas button').length, qual = (n + total) % total;
    if (fixa(caso.estacao)) caso.ir(partes.findIndex((x) => x.dataset.tela === String(qual)));
    else mostrarTela(qual);
  }

  try {
    const { criarCaso } = await import('./caso');
    caso = criarCaso({
      rolador: document.documentElement,
      aoVirar: () => escolher(tela + 1),
      aoFalhar: ficarPlana,
      aoChegar: (i) => { if (fixa(i)) mostrarTela(Number(fixa(i)), true); },
    });
  } catch (erro) { console.warn('Case em 3D indisponível:', erro); }
  if (!caso) return ficarPlana();
  caso.adotar(raiz, raiz.dataset.partida!);
  if (!caso.cabe()) return ficarPlana();

  raiz.querySelectorAll('.hist-abas button').forEach((b, i) => b.addEventListener('click', () => escolher(i)));
  const conferirFundo = () => cobrir(!!caso && window.scrollY <= raiz.offsetHeight - window.innerHeight);
  window.addEventListener('scroll', conferirFundo, { passive: true });

  // teclado: cada toque anda uma parte; depois da última, a página rola normalmente
  window.addEventListener('keydown', (e) => {
    if (!caso || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === ' ' && (e.target as Element).closest('a, button')) return;
    const sentido = e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey) ? 1
      : e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === ' ' ? -1 : 0;
    const fora = window.scrollY > raiz.offsetHeight - window.innerHeight + 8;
    if (!sentido || fora || (sentido > 0 && caso.estacao === partes.length - 1)) return;
    e.preventDefault();
    caso.ir(caso.estacao + sentido);
  });

  // só depois de a tela estar pronta na placa o canvas toma o lugar da imagem
  const esta = caso;
  const aberta = Math.min(partes.length - 1, Math.round(window.scrollY / (window.innerHeight * 0.7)));
  tela = marcarTela(raiz, Number(fixa(aberta) ?? 0));
  esta.carregar(tela).then(() => {
    if (caso !== esta) return;
    if (!esta.entrar(tela, true)) return ficarPlana();
    raiz.classList.remove('espera');
    janela.style.viewTransitionName = '';
    conferirFundo();
    pausa = Date.now() + 5000;
    relogio = window.setInterval(() => {
      if (Date.now() > pausa && !document.hidden && !janela.matches(':hover') && esta.parada && !fixa(esta.estacao)) mostrarTela(tela + 1);
    }, 4600);
  }).catch(() => { if (caso === esta) ficarPlana(); });
}
