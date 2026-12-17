import { gsap } from 'gsap';
import type { CenaEspiral, DadosCarta } from './cena';
import { criarHistoria } from './historia';

/**
 * /projetos/: a pergunta do centro filtra a espiral e a lista, e cada projeto abre a sua história.
 * A lista funciona sempre; o 3D só entra com WebGL2 e sem "reduzir movimento".
 */
export function iniciarEspiral() {
  const secao = document.querySelector<HTMLElement>('.esp');
  if (!secao) return;
  const no = <T extends HTMLElement>(sel: string) => secao.querySelector<T>(sel)!;
  const centro = no('.esp-centro'), fala = no('.esp-fala'), dica = no('.esp-dica'), palco = no('.esp-palco');
  const botoes = [...secao.querySelectorAll<HTMLButtonElement>('.esp-respostas button')];
  const itens = [...document.querySelectorAll<HTMLDetailsElement>('.lista-itens details')];
  const reduz = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const toque = window.matchMedia('(hover: none)').matches;

  let cena: CenaEspiral | null = null;
  let resposta: string | null = null;
  const historia = criarHistoria(itens, () => cena);

  // ---------- resposta ----------

  const todos = document.createElement('button');
  todos.type = 'button';
  todos.className = 'esp-todos';
  todos.textContent = 'Ver todos';
  no('.esp-respostas').append(todos);

  const dicaPadrao = () => {
    if (toque) return cena?.filaSobra || !resposta ? 'Deslize para os lados. Toque para abrir.' : 'Toque para abrir.';
    const abrir = 'Clique em um projeto para abrir a história.';
    if (cena?.filaSobra) return `Arraste para ver os outros. ${abrir}`;
    return resposta ? abrir : `Arraste para girar. ${abrir}`;
  };

  function responder(nova: string | null) {
    resposta = nova === resposta ? null : nova;
    const antes = centro.getBoundingClientRect().top;
    botoes.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.partida === resposta)));
    centro.classList.toggle('respondida', !!resposta);
    fala.textContent = botoes.find((b) => b.dataset.partida === resposta)?.dataset.fala ?? '';
    itens.forEach((d) => d.classList.toggle('fora', !!resposta && d.dataset.partida !== resposta));
    if (!cena) return;
    cena.filtrar(resposta);
    dica.textContent = dicaPadrao();
    gsap.killTweensOf(centro, 'y');
    gsap.set(centro, { y: 0 });
    gsap.fromTo(centro, { y: antes - centro.getBoundingClientRect().top }, { y: 0, duration: 0.95, ease: 'power3.inOut' });
    if (resposta) gsap.fromTo(fala, { opacity: 0 }, { opacity: 1, duration: 0.5, delay: 0.5 });
  }
  botoes.forEach((b) => b.addEventListener('click', () => responder(b.dataset.partida!)));
  todos.addEventListener('click', () => { responder(null); botoes[0].focus({ preventScroll: true }); });

  // ---------- 3D ----------

  const semCena = () => { cena = null; secao.classList.add('sem-3d'); gsap.set(centro, { clearProps: 'transform' }); };
  dica.textContent = dicaPadrao();
  if (reduz) secao.classList.add('sem-3d');
  else {
    palco.addEventListener('kb:sem3d', semCena);
    import('./cena').then(({ criarCena }) => {
      cena = criarCena({
        palco, centro,
        canvas: no<HTMLCanvasElement>('.esp-tela'),
        dados: JSON.parse(secao.dataset.cartas!) as DadosCarta[],
        aoEscolher: (slug, tela) => historia.abrirPorSlug(slug, tela),
        aoPairar: (d) => { dica.textContent = d ? `${d.nome}, ${d.tipo.toLowerCase()}` : dicaPadrao(); },
      });
      if (!cena) return semCena();
      cena.iniciar();
      // com a espiral já girando, prepara o 3D da história para a primeira abertura não engasgar
      const ocioso = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 300));
      window.setTimeout(() => ocioso(() => void historia.preparar()), 1800);
    }).catch((erro) => { console.warn('Espiral indisponível:', erro); semCena(); });
  }
  historia.abrirDoEndereco();
}
