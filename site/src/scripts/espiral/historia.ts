import { gsap } from 'gsap';
import type { Caso } from './caso';
import type { CenaEspiral } from './cena';
import { marcarTela } from './telas';

// ===================================================================
// História de um projeto em tela cheia. Vindo da espiral, a carta voa até o lugar da imagem;
// vindo da lista, a janela só aparece. Com 3D, caso.ts assume a partir daí; sem 3D, com movimento
// reduzido ou em tela baixa demais, fica a versão plana: telas de um lado, texto do outro.
// O endereço ganha #slug: dá para mandar o link de um projeto, e o voltar do navegador fecha.
// ===================================================================

const reduz = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (classe: string) => { const d = document.createElement('div'); d.className = classe; return d; };
const esperar = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));

export function criarHistoria(itens: HTMLDetailsElement[], cena: () => CenaEspiral | null) {
  const veu = el('hist-veu'), palco = el('hist-palco'), corpo = el('hist-corpo');
  palco.setAttribute('role', 'dialog');
  palco.setAttribute('aria-modal', 'true');
  palco.setAttribute('data-lenis-prevent', '');
  palco.innerHTML = `
    <div class="hist-barra">
      <button type="button" class="hist-voltar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>Todos os projetos</button>
      <div>
        <button type="button" class="hist-seta" aria-label="Projeto anterior"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
        <button type="button" class="hist-seta" aria-label="Próximo projeto"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
      </div>
    </div>`;
  palco.append(corpo);
  document.body.append(veu, palco);
  const barra = palco.querySelector<HTMLElement>('.hist-barra')!;
  const voltar = palco.querySelector<HTMLButtonElement>('.hist-voltar')!;
  const [anterior, proximo] = palco.querySelectorAll<HTMLButtonElement>('.hist-seta');

  let atual = -1, tela = 0, origem: HTMLElement | null = null, empilhou = false, fechando = false;
  let relogio = 0, pausa = 0;
  let tl: gsap.core.Timeline | null = null;
  let caso: Caso | null = null, em3d = false;

  const no = (sel: string) => corpo.querySelector<HTMLElement>(sel)!;
  const slugDe = (i: number) => itens[i].id;
  const indiceDoEndereco = () => itens.findIndex((d) => d.id === decodeURIComponent(location.hash.slice(1)));

  // ---------- 3D ----------

  let preparo: Promise<void> | null = null;
  /** Baixa e monta o 3D da história uma vez só, antes de alguém precisar dele. */
  const preparar = () => preparo ??= reduz() ? Promise.resolve() : import('./caso').then(({ criarCaso }) => {
    caso = criarCaso({ rolador: palco, aoVirar: () => escolher(tela + 1), aoFalhar: voltarAoPlano });
  }).catch((erro) => { console.warn('História em 3D indisponível:', erro); });

  /** O 3D não deu (placa caiu, tela ficou baixa): mostra a versão plana no mesmo projeto. */
  function voltarAoPlano() {
    if (!em3d || atual < 0) return;
    caso!.parar();
    cena()?.descansar();
    tl?.progress(1);
    preencher(atual, tela, false);
  }

  // ---------- conteúdo ----------

  const mostrarTela = (n: number) => { tela = marcarTela(corpo, n); if (em3d) caso!.virar(tela); };
  const escolher = (n: number) => { pausa = Date.now() + 12000; mostrarTela(n); };

  function preencher(i: number, qualTela: number, quer3d: boolean, trocando = false) {
    const copiar = () => {
      const copia = itens[i].querySelector('.hist')!.cloneNode(true) as HTMLElement;
      copia.querySelectorAll('img').forEach((img) => { img.loading = 'eager'; });
      return copia;
    };
    atual = i;
    em3d = quer3d && !!caso;
    palco.classList.toggle('em-3d', em3d);
    corpo.replaceChildren(em3d ? caso!.montar(copiar(), itens[i].dataset.partida!, trocando) : copiar());
    if (em3d && !caso!.cabe()) {
      caso!.parar();
      em3d = false;
      palco.classList.remove('em-3d');
      corpo.replaceChildren(copiar());
    }
    palco.scrollTop = 0;
    const nome = no('.hist-nome');
    nome.id = 'hist-nome';
    palco.setAttribute('aria-labelledby', 'hist-nome');
    corpo.querySelectorAll('.hist-abas button').forEach((b, n) => b.addEventListener('click', () => escolher(n)));
    if (!em3d) no('.hist-janela').addEventListener('click', () => escolher(tela + 1));
    tela = marcarTela(corpo, qualTela);
    pausa = Date.now() + 5000;
  }

  function travar(sim: boolean) {
    document.documentElement.classList.toggle('hist-aberta', sim);
    for (const aviso of ['kb:rolagem', 'kb:fundo']) window.dispatchEvent(new CustomEvent(aviso, { detail: !sim }));
    document.querySelectorAll<HTMLElement>('.topo, main, .rodape').forEach((x) => { x.inert = sim; });
    window.clearInterval(relogio);
    if (sim && !reduz()) relogio = window.setInterval(() => {
      if (Date.now() > pausa && !document.hidden && !no('.hist-janela').matches(':hover') && (!em3d || caso!.parada)) mostrarTela(tela + 1);
    }, 4600);
  }

  const textos = () => [...corpo.querySelectorAll(em3d ? '.caso-capa > *' : '.hist-texto > :not(.hist-partes), .hist-partes > li')];
  const entorno = () => [barra, ...corpo.querySelectorAll('.hist-abas, .hist-nota, .caso-linha')];

  /** Passa a imagem para quem vai mostrá-la (3D ou a janela comum) quando ela estiver carregada. */
  function assumir(chegada: Promise<unknown>, voando: boolean) {
    const janela = no('.hist-janela');
    const valendo = () => atual >= 0 && !fechando && no('.hist-janela') === janela; // ninguém fechou nem trocou no caminho
    const pronta = em3d
      ? caso!.carregar(tela)
      : Promise.race([corpo.querySelector<HTMLImageElement>('.hist-janela img.ativa')!.decode().catch(() => {}), esperar(1500)]);
    if (!em3d && voando) janela.style.visibility = 'hidden';
    Promise.all([chegada, pronta]).then(() => {
      if (!valendo()) return;
      if (em3d) { if (!caso!.entrar(tela, voando)) return voltarAoPlano(); } else janela.style.visibility = '';
      if (voando) cena()?.descansar();
    }).catch(() => { if (valendo()) voltarAoPlano(); });
  }

  // ---------- abrir, fechar, trocar ----------

  function abrir(i: number, op: { tela?: number; voo?: boolean; de?: HTMLElement | null; registrar?: boolean } = {}) {
    if (atual >= 0 || i < 0) return;
    origem = op.de ?? null;
    fechando = false;
    palco.classList.add('visivel');
    veu.classList.add('visivel');
    preencher(i, op.tela ?? 0, !reduz());
    travar(true);
    if (op.registrar !== false) { history.pushState({ hist: slugDe(i) }, '', `#${slugDe(i)}`); empilhou = true; }
    voltar.focus({ preventScroll: true });
    window.dispatchEvent(new Event('kb:cursor'));
    tl?.kill();
    tl = gsap.timeline();
    if (reduz()) return;

    const c = op.voo ? cena() : null;
    tl.fromTo(veu, { opacity: 0 }, { opacity: 1, duration: c ? 0.45 : 0.35, ease: 'power2.out' }, c ? 0.4 : 0)
      .fromTo(entorno(), { opacity: 0 }, { opacity: 1, duration: 0.4, clearProps: 'opacity' }, c ? 0.75 : 0.1)
      .fromTo(textos(), { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.65, stagger: 0.055, ease: 'power3.out', clearProps: 'transform,opacity' }, c ? 0.45 : 0.08);
    const janela = no('.hist-janela');
    if (c) {
      const voo = c.voar(slugDe(i), janela.getBoundingClientRect());
      assumir(new Promise<void>((ok) => voo.then(() => ok())), true);
    } else if (em3d) assumir(Promise.resolve(), false);
    else tl.fromTo(janela, { opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1, duration: 0.55, ease: 'power3.out', clearProps: 'transform,opacity' }, 0);
  }

  function fechar() {
    if (atual < 0 || fechando) return;
    fechando = true;
    empilhou = false;
    tl?.kill();
    const slug = slugDe(atual), c = cena(), do3d = em3d && caso!.vivo;
    const fim = () => {
      palco.classList.remove('visivel', 'em-3d');
      veu.classList.remove('visivel');
      if (em3d) caso!.parar();
      em3d = false;
      corpo.replaceChildren();
      gsap.set([veu, barra, corpo], { clearProps: 'opacity' });
      atual = -1;
      fechando = false;
      window.dispatchEvent(new Event('kb:cursor'));
    };
    const foco = origem ?? itens[atual].querySelector('summary');
    const some = { opacity: 0, duration: 0.25 };
    const pousar = () => {
      tl = gsap.timeline({ onComplete: fim });
      if (!reduz() && c?.noLugar) {
        c.pousar(slug, tela, no('.hist-janela').getBoundingClientRect());
        // a carta da espiral já está desenhada embaixo, no mesmo lugar
        tl.set(corpo.querySelectorAll('.caso-tela, .hist-janela'), { visibility: 'hidden' }, do3d ? 0.06 : 0)
          .to([...textos(), ...entorno()], some, 0)
          .to(veu, { opacity: 0, duration: 0.45, ease: 'power2.inOut' }, 0);
      } else {
        c?.soltarTudo();
        tl.to([veu, corpo, barra], { opacity: 0, duration: reduz() ? 0 : 0.28 });
      }
    };
    if (do3d && c?.noLugar) tl = gsap.timeline().to(entorno(), some, 0).add(caso!.endireitar(), 0).call(pousar);
    else pousar();
    travar(false);
    foco?.focus({ preventScroll: true });
  }

  /** Fecha pelo botão ou pelo Esc: desfaz o #slug do endereço do jeito que ele entrou. */
  function pedirParaFechar() {
    if (empilhou) history.back(); // o popstate fecha
    else { history.replaceState(null, '', location.pathname + location.search); fechar(); }
  }

  function trocar(passo: number) {
    if (atual < 0 || fechando) return;
    const i = (atual + passo + itens.length) % itens.length;
    history.replaceState({ hist: slugDe(i) }, '', `#${slugDe(i)}`);
    tl?.progress(1);
    cena()?.descansar();
    if (reduz()) { preencher(i, 0, false); return; }
    if (em3d) {
      const vivo = caso!.vivo; // false: ainda estava chegando da espiral
      preencher(i, 0, true, vivo);
      if (em3d) {
        if (vivo) caso!.trocar().catch(voltarAoPlano);
        else assumir(Promise.resolve(), false);
        gsap.fromTo(corpo.querySelectorAll('.hist-abas, .hist-nota, .caso-linha'), { opacity: 0 }, { opacity: 1, duration: 0.5, delay: 0.3, clearProps: 'opacity' });
      }
      return;
    }
    gsap.to(corpo, { opacity: 0, x: -24 * passo, duration: 0.18, ease: 'power2.in', onComplete: () => {
      preencher(i, 0, false);
      gsap.fromTo(corpo, { opacity: 0, x: 24 * passo }, { opacity: 1, x: 0, duration: 0.4, ease: 'power3.out', clearProps: 'transform,opacity' });
    } });
  }

  voltar.addEventListener('click', pedirParaFechar);
  anterior.addEventListener('click', () => trocar(-1));
  proximo.addEventListener('click', () => trocar(1));
  window.addEventListener('keydown', (e) => {
    if (atual < 0) return;
    if (e.key === 'Escape') pedirParaFechar();
    else if (e.key === 'ArrowRight') trocar(1);
    else if (e.key === 'ArrowLeft') trocar(-1);
    else if (em3d && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); caso!.ir(caso!.estacao + (e.key === 'ArrowDown' ? 1 : -1)); }
    else if (e.key === 'Tab') { // o foco fica dentro da história
      const focaveis = [...palco.querySelectorAll<HTMLElement>('button, a[href]')];
      const ponta = e.shiftKey ? focaveis[0] : focaveis.at(-1);
      if (document.activeElement === ponta) { e.preventDefault(); (e.shiftKey ? focaveis.at(-1) : focaveis[0])?.focus(); }
    }
  });
  window.addEventListener('popstate', () => {
    const i = indiceDoEndereco();
    if (i < 0) fechar();
    else if (atual < 0) { abrir(i, { registrar: false }); empilhou = true; }
  });

  itens.forEach((d, i) => {
    const s = d.querySelector('summary')!;
    s.addEventListener('click', (e) => { e.preventDefault(); void Promise.race([preparar(), esperar(900)]).then(() => abrir(i, { de: s })); });
  });

  return {
    preparar,
    abrirPorSlug: (slug: string, tela: number) => abrir(itens.findIndex((d) => d.id === slug), { tela, voo: true }),
    abrirDoEndereco: () => { const i = indiceDoEndereco(); if (i >= 0) void preparar().then(() => abrir(i, { registrar: false })); },
  };
}
