import { gsap } from 'gsap';
import { cenas, passos, placar, sinais } from '../../data/sinais';
import { criarLuz } from './luz';
import { criarPecas } from './pecas';

// ===================================================================
// O teste dos sinais. Lado 0 do celular = o problema (vídeo dos 5 sinais);
// lado 1 = a solução (como nasce um site). O vídeo é o relógio de tudo:
// a lista, as peças e os selos seguem o segundo em que ele está.
// ===================================================================

const PARTES: { em: number }[][] = [sinais, passos];
/** segundo em que o site "entra no ar" e os selos marcados ficam verdes */
const SITE_NO_AR = 38.4;

/** parte da lista que o vídeo mostra neste segundo (-1 = abertura ou encerramento) */
function parteEm(lado: number, segundo: number) {
  if (segundo > cenas[lado].ultima) return -1;
  return PARTES[lado].findLastIndex((parte) => segundo >= parte.em - 0.05);
}

/** quanto da parte já passou, de 0 a 1 */
function andamento(lado: number, segundo: number, i: number) {
  const inicio = PARTES[lado][i].em, fim = PARTES[lado][i + 1]?.em ?? cenas[lado].ultima;
  return Math.min(1, Math.max(0, (segundo - inicio) / (fim - inicio)));
}

export function montarSinais(secao: HTMLElement) {
  const parado = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const empilhado = window.matchMedia('(max-width: 899.98px)'); // mesmo corte de sinais.css
  const temMouse = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const poupar = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData ?? false;
  const um = <T extends HTMLElement = HTMLElement>(sel: string) => secao.querySelector<T>(sel)!;
  const todos = <T extends HTMLElement = HTMLElement>(sel: string, em: ParentNode = secao) => Array.from(em.querySelectorAll<T>(sel));

  const cena = um('.sn-cena'), mundo = um('.sn-mundo'), giro = um('.sn-giro'), caixaSelos = um('.sn-selos');
  const faces = todos('.sn-face'), selos = todos('.sn-selo'), videos = todos<HTMLVideoElement>('video');
  const itens = [todos('.sn-sinais li'), todos('.sn-passos li')];
  const nota = um('.sn-nota'), leva = um('.sn-leva'), verSolucao = um('.sn-face .btn.sn-virar');
  const botaoSom = um<HTMLButtonElement>('.sn-som'), botaoPausa = um<HTMLButtonElement>('.sn-pausa');
  const volume = um<HTMLInputElement>('.sn-volume'), insta = um<HTMLAnchorElement>('.sn-insta');

  const marcados = sinais.map(() => false);
  const total = () => marcados.filter(Boolean).length;
  let lado = 0;                // lado do celular virado para a frente
  let u = 300;                 // largura do celular, em px
  let parte = -2;              // parte acesa na lista (-2 = ainda nenhuma conta feita)
  let girando = false, resolvido = false;
  let visivel = false, entrou = false;
  let solto = false;           // terminou de entrar: já pode seguir o mouse
  let pausado = parado;        // com movimento reduzido, o vídeo só toca quando a pessoa pede
  let mouseX = 0, mouseY = 0, inclinaX = 0, inclinaY = 0;

  // o celular usa element.animate() pelo mesmo motivo das peças (ver pecas.ts)
  const bater = () => { mundo.animate({ translate: ['-9px', '6px', '-3px', '0px'] }, { duration: 420, easing: 'ease-out' }); };
  const pecas = criarPecas(um('.sn-pecas'), parado, bater);
  const iluminar = criarLuz(um<HTMLCanvasElement>('.sn-luz'));

  // ---------- vídeo e som ----------

  const video = () => videos[lado];
  const tocar = () => {
    if (visivel && !pausado && !document.hidden) video().play().catch(() => {});
    mostrarPausa();
  };
  function mostrarPausa() {
    botaoPausa.classList.toggle('sn-tocando', !pausado);
    botaoPausa.setAttribute('aria-label', pausado ? 'Tocar vídeo' : 'Pausar vídeo');
  }
  function irPara(segundo: number) {
    video().currentTime = segundo;
    pausado = false;
    tocar();
  }
  /** baixa o segundo vídeo antes de a pessoa virar o celular */
  const adiantarSolucao = () => { if (!poupar && videos[1].preload !== 'auto') videos[1].preload = 'auto'; };

  function som(ligado: boolean) {
    videos.forEach((v, i) => { v.muted = !ligado || i !== lado; v.volume = Number(volume.value); });
    volume.hidden = !ligado;
    botaoSom.setAttribute('aria-pressed', String(ligado));
    botaoSom.setAttribute('aria-label', `${ligado ? 'Desativar' : 'Ativar'} som do vídeo`);
  }
  const comSom = () => botaoSom.getAttribute('aria-pressed') === 'true';

  botaoSom.addEventListener('click', () => {
    som(!comSom());
    if (comSom()) { pausado = false; tocar(); }
  });
  volume.addEventListener('input', () => videos.forEach((v) => { v.volume = Number(volume.value); }));
  botaoPausa.addEventListener('click', () => {
    pausado = !pausado;
    if (pausado) video().pause();
    tocar();
  });
  giro.addEventListener('click', () => botaoSom.click());
  document.addEventListener('visibilitychange', () => { if (document.hidden) video().pause(); else tocar(); });

  // ---------- marcar sinais ----------

  function contar() {
    const n = total();
    secao.style.setProperty('--marcados', String(n / sinais.length));
    nota.textContent = placar[n];
    verSolucao.classList.toggle('btn-primario', n > 0);
    verSolucao.classList.toggle('btn-linha', n === 0);
    leva.textContent = n === 0 ? '' : `${n === 1 ? 'O sinal que você marcou já vai escrito' : `Os ${n} sinais que você marcou já vão escritos`} na mensagem.`;
  }

  function pregarSelo(i: number) {
    selos[i].classList.toggle('sn-marcado', marcados[i]);
    if (!marcados[i] || parado) return;
    gsap.fromTo(selos[i], { scale: 2.1 }, { scale: 1, duration: 0.45, ease: 'back.out(2.4)' });
    bater();
  }

  /** o selo sai da lista, faz um arco e gruda no celular */
  function lancarSelo(i: number, origem: Element) {
    const base = secao.getBoundingClientRect();
    const centro = (el: Element) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2 - base.left, y: r.top + r.height / 2 - base.top }; };
    const de = centro(origem), para = centro(selos[i]);
    const voador = document.createElement('b');
    voador.className = 'sn-selo sn-marcado sn-voando';
    voador.setAttribute('aria-hidden', 'true');
    voador.innerHTML = `<span>${i + 1}</span>`;
    secao.append(voador);
    gsap.set(voador, { xPercent: -50, yPercent: -50, x: de.x, y: de.y, scale: 0.7 });
    gsap.timeline({ onComplete: () => { voador.remove(); pregarSelo(i); } })
      .to(voador, { x: para.x, duration: 0.55, ease: 'power1.in' }, 0)
      .to(voador, { y: Math.min(de.y, para.y) - 70, duration: 0.24, ease: 'power2.out' }, 0)
      .to(voador, { y: para.y, duration: 0.31, ease: 'power2.in' }, 0.24)
      .to(voador, { rotation: 360, scale: 1.25, duration: 0.55, ease: 'none' }, 0);
  }

  itens[0].forEach((li, i) => {
    const botao = li.querySelector('button')!;
    botao.addEventListener('click', () => {
      marcados[i] = !marcados[i];
      botao.setAttribute('aria-pressed', String(marcados[i]));
      contar();
      adiantarSolucao();
      if (marcados[i] && parteEm(0, video().currentTime) !== i) irPara(sinais[i].em + 0.15);
      if (marcados[i] && !parado) lancarSelo(i, botao.querySelector('i')!);
      else pregarSelo(i);
    });
  });
  itens[1].forEach((li, i) => li.querySelector('button')!.addEventListener('click', () => irPara(passos[i].em + 0.1)));

  // ---------- o giro ----------

  const animaveis = (face: HTMLElement) => todos('.sn-titulo, .sn-frase, li, .sn-fecho', face);

  function virar() {
    if (girando) return;
    girando = true;
    gsap.delayedCall(parado ? 0 : 1.15, () => { girando = false; });

    const sai = faces[lado], inicio = lado * 180;
    video().pause();
    lado = 1 - lado;
    const entra = faces[lado];
    parte = -2;
    resolvido = false;
    selos.forEach((selo) => selo.classList.remove('sn-resolvido'));
    video().currentTime = cenas[lado].volta;
    som(comSom());
    tocar();
    insta.href = cenas[lado].link;
    secao.classList.toggle('sn-solucao', lado === 1);
    sai.inert = true;
    entra.inert = false;
    mostrarCelular();
    giro.getAnimations().forEach((a) => a.cancel());
    giro.style.transform = `rotateY(${lado * 180}deg)`;

    const focar = () => entra.querySelector<HTMLElement>('.sn-titulo')!.focus({ preventScroll: true });
    if (parado) {
      gsap.set(sai, { visibility: 'hidden' });
      gsap.set(entra, { visibility: 'visible' });
      focar();
      return;
    }
    const volta = (z: number, graus: number) => `translateZ(${z}px) rotateY(${inicio + graus}deg)`;
    giro.animate({ transform: [volta(0, 0), volta(-60, 270), volta(0, 540)] }, { duration: 1350, easing: 'cubic-bezier(.65, 0, .35, 1)' });
    // os selos avançam para o celular não atravessá-los enquanto está de perfil
    caixaSelos.animate({ transform: [0, 0.55, 0.55, 0].map((z) => `translateZ(${z * u}px)`), offset: [0, 0.25, 0.75, 1] }, { duration: 1350 });
    gsap.delayedCall(0.55, pecas.estourar);
    const saem = animaveis(sai), entram = animaveis(entra);
    gsap.killTweensOf([...saem, ...entram]);
    gsap.to(saem, { opacity: 0, x: -36, duration: 0.3, stagger: 0.025, ease: 'power2.in', onComplete: () => { gsap.set(sai, { visibility: 'hidden' }); } });
    gsap.set(entra, { visibility: 'visible' });
    gsap.fromTo(entram, { opacity: 0, x: 50, y: 0 }, { opacity: 1, x: 0, duration: 0.6, stagger: 0.05, delay: 0.5, ease: 'power3.out' });
    focar();
  }

  /** no celular o botão fica abaixo da dobra: sobe a página para o giro ser visto */
  function mostrarCelular() {
    if (cena.getBoundingClientRect().top >= 0) return;
    const pedido = new CustomEvent('kb:ir', { detail: secao, cancelable: true });
    if (window.dispatchEvent(pedido)) secao.scrollIntoView({ behavior: 'instant' }); // sem a rolagem suave da página
  }

  function resolver() {
    resolvido = true;
    selos.filter((_, i) => marcados[i]).forEach((selo, ordem) => {
      gsap.delayedCall(parado ? 0 : 0.18 * ordem, () => {
        if (!resolvido) return;
        selo.classList.add('sn-resolvido');
        if (!parado) gsap.fromTo(selo, { rotationY: 0, scale: 1.5 }, { rotationY: 360, scale: 1, duration: 0.7, ease: 'back.out(1.6)' });
      });
    });
  }

  faces.forEach((face) => { face.querySelector<HTMLElement>('.sn-titulo')!.tabIndex = -1; });
  faces[1].inert = true;
  todos('.sn-virar').forEach((botao) => botao.addEventListener('click', virar));
  verSolucao.addEventListener('pointerenter', adiantarSolucao);
  verSolucao.addEventListener('focus', adiantarSolucao);

  // ---------- os sinais vão para o formulário de contato ----------

  let levado = '';
  um('.sn-conversar').addEventListener('click', () => {
    const campo = document.querySelector<HTMLTextAreaElement>('[data-orcamento] textarea[name="descricao"]');
    if (!campo) return;
    const texto = total() ? `Marquei no site:\n${sinais.filter((_, i) => marcados[i]).map((s) => `- ${s.mensagem}`).join('\n')}\n\n` : '';
    // troca só o trecho que esta seção escreveu; se a pessoa mexeu nele, fica como ela deixou
    if (campo.value.includes(levado)) {
      campo.value = texto + campo.value.replace(levado, '');
      levado = texto;
    }
    // o link para #contato tira o foco da página, por isso só depois dele; no celular não, para não abrir o teclado
    if (temMouse) setTimeout(() => campo.form!.querySelector<HTMLElement>('input:not([type="hidden"])')?.focus({ preventScroll: true }));
  });

  // ---------- medidas, entrada e quadro a quadro ----------

  function medir() {
    const largura = cena.clientWidth, altura = cena.clientHeight, celular = empilhado.matches;
    u = celular ? Math.min(largura * 0.46, (altura - 30) / 1.8) : Math.min((altura * 0.77) / 1.8, 660 / 1.8, largura * 0.42);
    secao.style.setProperty('--u', `${u}px`);
    pecas.medir({ u, meia: largura / 2, meiaAltura: altura / 2, celular });
  }
  medir();
  document.fonts?.ready.then(medir);
  new ResizeObserver(medir).observe(cena);

  if (temMouse && !parado) {
    secao.addEventListener('pointermove', (e) => {
      const r = secao.getBoundingClientRect();
      mouseX = e.clientX / r.width - 0.5;
      mouseY = (e.clientY - r.top) / r.height - 0.5;
    });
  }

  const daEntrada = [...animaveis(faces[0]), um('.sn-pe')];
  if (!parado) {
    gsap.set(daEntrada, { opacity: 0, y: 26 });
    gsap.set(selos, { scale: 0 });
    cena.style.opacity = '0';
  }
  function entrar() {
    entrou = true;
    video().currentTime = 0;
    tocar();
    if (parado) return;
    cena.style.opacity = '';
    cena.animate({ opacity: [0, 1] }, { duration: 600, easing: 'ease-out' });
    mundo.animate({ transform: [`translateY(${u * 1.5}px) rotateX(60deg)`, 'none'] }, { duration: 1500, easing: 'cubic-bezier(.16, 1, .3, 1)' })
      .onfinish = () => { solto = true; };
    gsap.to(daEntrada, { opacity: 1, y: 0, duration: 0.7, stagger: 0.06, ease: 'power3.out' });
    gsap.to(selos, { scale: 1, duration: 0.5, stagger: 0.07, delay: 0.8, ease: 'back.out(2)' });
  }

  /** o celular acompanha o mouse; parado, não gasta nada (o balanço é do CSS) */
  function inclinar(passou: number) {
    const faltaX = -mouseY * 11 - inclinaX, faltaY = mouseX * 20 - inclinaY;
    if (!solto || Math.abs(faltaX) + Math.abs(faltaY) < 0.05) return;
    const acompanha = Math.min(passou, 60) / 250;
    inclinaX += faltaX * acompanha;
    inclinaY += faltaY * acompanha;
    mundo.style.transform = `rotateX(${inclinaX.toFixed(2)}deg) rotateY(${inclinaY.toFixed(2)}deg)`;
  }

  let medidoEm = 0;
  function quadro(tempo: number, passou: number) {
    const v = video(), segundo = v.currentTime;
    if (segundo > cenas[lado].fim) v.currentTime = cenas[lado].volta;

    inclinar(passou);
    iluminar(v, tempo);
    if (!entrou) return;

    pecas.quadro(girando && !parado ? -1 : lado, segundo);
    if (lado === 1 && !resolvido && segundo >= SITE_NO_AR) resolver();
    if (lado === 0 && segundo > 14) adiantarSolucao();

    const atual = parteEm(lado, segundo);
    if (atual !== parte) {
      parte = atual;
      itens[lado].forEach((li, i) => {
        li.classList.toggle('sn-agora', i === atual);
        li.classList.toggle('sn-foi', i < atual);
      });
    }
    // dez vezes por segundo bastam: o CSS suaviza o caminho
    if (atual >= 0 && Math.abs(tempo - medidoEm) > 0.1) {
      medidoEm = tempo;
      itens[lado][atual].style.setProperty('--p', andamento(lado, segundo, atual).toFixed(3));
    }
  }

  // perto: começa a baixar o vídeo · visível: liga os quadros · no meio da tela: toca e entra
  const perto = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    perto.disconnect();
    if (!poupar) videos[0].preload = 'auto';
  }, { rootMargin: '350px 0px' });
  perto.observe(secao);

  new IntersectionObserver(([e]) => {
    if (e.isIntersecting === visivel) return;
    visivel = e.isIntersecting;
    secao.classList.toggle('sn-visivel', visivel);
    if (visivel) {
      gsap.ticker.add(quadro);
      if (entrou) tocar();
    } else {
      gsap.ticker.remove(quadro);
      videos.forEach((v) => v.pause());
      som(false);
      pecas.limpar();
    }
  }).observe(secao);

  const chegada = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    chegada.disconnect();
    entrar();
  }, { rootMargin: '-38% 0px -38% 0px' });
  chegada.observe(secao);

  contar();
  som(false);
  mostrarPausa();
}
