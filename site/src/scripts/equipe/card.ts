import { gsap } from 'gsap';
import { criarCenaMao, dir, norm, prepararMalhas, RAD } from './cena-mao.js';
import { calibrar, forcado, guardar, mudarNivel, placaLivre, proximoQuadro, qualidade } from './qualidade';
import type { Cena } from './tipos';

// ===================================================================
// Card da pessoa. Abrir: a mão mecânica pega a moeda (a foto), joga com o dedão, a moeda
// explode em blocos que montam o card e crava no lugar do retrato. Fechar: o card se recolhe
// até virar a moeda; a mão vai até ela, pega e guarda de volta na órbita. Sem 3D, ela volta sozinha.
// ===================================================================

const K_SVG = `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}media/logo-k.svg`;
const FACE_K = `<div class="ficha-k"><img src="${K_SVG}" alt=""></div>`;

/** instantes da abertura, em s */
const PEGA = 0.8, JOGA = 1.8, EXPLODE = 2.32, CRAVA = 3.46;
/** instantes do fechamento, em s: o card já é só a moeda, a mão a pega, começa a levar e a encaixa na órbita */
const RECOLHIDO = 1.2, AGARRA = 1.6, LEVA = 1.67, GUARDA = 2.56;

// Poses da mão: 4 dedos × [base, meio, ponta, abertura] + polegar [a, b, giro, meio, ponta], em graus.
const PUNHO = [64, 84, 44, 0, 74, 90, 50, 1, 78, 92, 52, 2, 80, 92, 52, 4];
const POSES: Record<string, number[]> = {
  aberta: [-36, 50, 20, 2, 34, 40, 24, 3, 44, 48, 28, 4, 52, 54, 32, 7, -14, 46, 159, 20, 16],
  pega: [-19.5, 69.6, 44.4, 0, 48, 58, 35, 2, 60, 68, 40, 3, 68, 74, 45, 5, -8.2, 59.5, 159.2, 39.5, 39.1],
  arma: [...PUNHO, 31.9, 53.1, 210, 56.6, 21.2],
  aperta: [...PUNHO, 33.2, 55.4, 215, 41.7, 59.5],
  joga: [...PUNHO, 54.2, 12.1, 285, -2, 10.2],
  solta: [18, 24, 14, -4, 14, 20, 12, 0, 18, 24, 14, 3, 24, 28, 18, 9, 40, 18, 285, 8, 10],
};

const reduzMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const criar = (classe: string, html = '') => {
  const el = document.createElement('div');
  el.className = classe;
  el.innerHTML = html;
  return el;
};

/** Cena cheia de efeitos, usada para medir o aparelho e para preparar os shaders antes do primeiro clique. */
function cenaPesada(t: number) {
  const anel = (frente: number) => ({ i: 1, frente, x: 0, y: 0, z: 0, r: 300, w: 0.1 });
  return {
    t, cam: { y: 0, p: 0 }, luz: 0.5, carga: 0.5, tremor: 0,
    mao: { on: 1, x: 0, y: 0, z: 0, phi: -27, yaw: -24, roll: 30, k: innerWidth < 760 ? 2.2 : 4, cx: 53, cy: 104, cz: 38, pose: POSES.arma },
    moeda: { on: 1, op: 1, x: 0, y: 100, z: 0, r: 90, presa: 0, a: t * 90, vel: t > 0.5 ? 30 : 0 },
    orbe: { i: 1, r: 150 }, feixe: { i: 1, x: 0, y: -100 }, aneis: [anel(1), anel(0)],
    clarao: [{ i: 0.5, x: 0, y: 0, z: 0, r: 700 }],
    faiscas: [{ t: 0.1, x: 0, y: 0, z: 0, d: [0, 1, 0], v: 900, ab: 0.5, g: 100, s: 4, n: 120 }],
    bl: { b: 0.2 + t, r: t > 0.8 ? 0 : t, card: [0, 0, 900, 600], o: [0, 0, 0], p: [-300, 200], raio: 400 },
  };
}

/** A mesma cena em partes, uma por shader: a placa prepara cada um no primeiro uso. */
function cenasDeAquecimento() {
  const cheia = cenaPesada(0.3);
  const vazia = {
    ...cheia, mao: { ...cheia.mao, on: 0 }, moeda: { ...cheia.moeda, on: 0 }, orbe: { i: 0, r: 1 }, feixe: { i: 0, x: 0, y: 0 },
    aneis: [], clarao: [], faiscas: [], bl: { ...cheia.bl, b: -1 },
  };
  const { mao, moeda, orbe, feixe, aneis, clarao, faiscas, bl } = cheia;
  return [{ mao }, { moeda }, { orbe, feixe, aneis, clarao }, { faiscas }, { bl }].map((parte) => ({ ...vazia, ...parte }));
}

export function criarCard() {
  const palco = criar('card-palco');
  palco.setAttribute('role', 'dialog');
  palco.setAttribute('aria-modal', 'true');
  const veu = criar('card-veu');
  const card = criar('card');
  palco.append(veu, card);
  const tela = document.createElement('canvas');
  tela.className = 'card-cena';
  tela.setAttribute('aria-hidden', 'true');
  document.body.append(palco, tela);

  const no = (sel: string) => card.querySelector<HTMLElement>(sel)!;
  const nos = (sel: string) => Array.from(card.querySelectorAll<HTMLElement>(sel));

  let cena: Cena | null | undefined;
  let origem: HTMLElement | null = null;
  let tl: gsap.core.Timeline | null = null;
  let ensaio: gsap.core.Timeline | null = null;
  let extras: HTMLElement[] = [];
  let fechando = false;
  let jaAbriu = false;
  let aoPararEnsaio = () => {};
  let relogio = 0;

  function pegarCena() {
    if (cena !== undefined) return qualidade.nivel > 0 ? cena : null;
    cena = null;
    if (reduzMovimento() || qualidade.nivel === 0) return null;
    try {
      cena = criarCenaMao(tela, forcado, qualidade.nivel) as Cena | null;
    } catch (e) {
      console.warn('3D indisponível:', e);
    }
    if (!cena) mudarNivel(0, null);
    return cena;
  }

  // ---------- conteúdo ----------

  function preencher(ficha: HTMLElement) {
    const copia = ficha.cloneNode(true) as HTMLElement;
    copia.removeAttribute('id');
    copia.querySelectorAll<HTMLImageElement>('img').forEach((img) => {
      img.loading = 'eager';
      if (img.matches('.ativa, .ficha-foto img')) img.decode().catch(() => {}); // pronta antes de o card aparecer
    });
    const rola = criar('card-rola');
    rola.setAttribute('data-lenis-prevent', ''); // a rolagem suave da página não mexe aqui dentro
    rola.append(copia);
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'card-x';
    x.setAttribute('aria-label', 'Fechar');
    x.textContent = '×';
    x.addEventListener('click', fechar);
    card.replaceChildren(x, rola);
    palco.setAttribute('aria-label', copia.querySelector('.ficha-nome')?.textContent ?? '');
  }

  /** Notebooks dos projetos: trocam de tela sozinhos, pelas abas ou clicando na tela. */
  function ligarNotebooks() {
    const itens = nos('.ficha-notebook').map((el) => {
      const imgs = Array.from(el.querySelectorAll('img'));
      const abas = Array.from(el.querySelectorAll<HTMLButtonElement>('.ficha-abas button'));
      const item = { el, atual: 0, pausa: 0, mostrar: (_: number) => {} };
      item.mostrar = (n) => {
        item.atual = n % imgs.length;
        imgs.forEach((img, i) => img.classList.toggle('ativa', i === item.atual));
        abas.forEach((aba, i) => aba.classList.toggle('ativa', i === item.atual));
      };
      const escolher = (n: number) => { item.pausa = Date.now() + 8000; item.mostrar(n); };
      abas.forEach((aba, i) => aba.addEventListener('click', () => escolher(i)));
      el.querySelector('.ficha-tampa')?.addEventListener('click', () => escolher(item.atual + 1));
      return item;
    });
    if (reduzMovimento()) return;
    relogio = window.setInterval(() => itens.forEach((i) => {
      if (Date.now() > i.pausa && !i.el.matches(':hover')) i.mostrar(i.atual + 1);
    }), 3200);
  }

  function entrarTexto(t: gsap.core.Timeline, quando: number) {
    t.from(nos('.ficha-nome, .ficha-papel'), { y: 26, opacity: 0, duration: 0.55, stagger: 0.08, ease: 'power3.out' }, quando)
      .from(nos('.ficha-areas li'), { scale: 0.4, opacity: 0, duration: 0.45, stagger: 0.05, ease: 'back.out(2.4)' }, quando + 0.15)
      .from(nos('.ficha-links a'), { y: 14, opacity: 0, duration: 0.4, stagger: 0.07, ease: 'power2.out' }, quando + 0.4);
    if (no('.ficha-projetos')) t.from(no('.ficha-projetos'), { y: 50, opacity: 0, duration: 0.6, ease: 'power3.out' }, quando + 0.2);
  }

  /** O K da moeda dá lugar à foto. */
  function entrarFoto(t: gsap.core.Timeline, quando: number) {
    t.fromTo(no('.ficha-foto'), { scale: 0 }, { scale: 1, duration: 0.65, ease: 'power3.inOut' }, quando)
      .from(no('.ficha-foto img'), { scale: 2, duration: 0.8, ease: 'power3.out' }, quando + 0.04)
      .fromTo(no('.ficha-aro'), { opacity: 0.9, scale: 1 }, { opacity: 0, scale: 1.35, duration: 0.7, ease: 'power2.out', immediateRender: false }, quando + 0.44);
  }

  // ---------- abrir e limpar ----------

  function travarPagina(travar: boolean) {
    document.documentElement.classList.toggle('card-aberto', travar);
    window.dispatchEvent(new CustomEvent('kb:rolagem', { detail: !travar }));
    document.querySelectorAll<HTMLElement>('.topo, main, .rodape').forEach((el) => { el.inert = travar; });
  }

  function limpar() {
    tela.style.visibility = 'hidden';
    cena?.limpa();
    tl?.kill();
    tl = null;
    fechando = false;
    clearInterval(relogio);
    extras.forEach((e) => e.remove());
    extras = [];
    palco.style.display = 'none';
    card.replaceChildren();
    gsap.set([card, veu], { clearProps: 'all' });
    travarPagina(false);
    const botao = origem;
    origem = null;
    if (botao) {
      botao.style.visibility = '';
      botao.focus({ preventScroll: true });
    }
  }

  function aoAbrir() {
    tela.style.visibility = 'hidden';
    cena?.limpa();
    no('.card-x')?.focus({ preventScroll: true });
  }

  function abrir(botao: HTMLElement, ficha: HTMLElement) {
    if (origem) return;
    jaAbriu = true;
    pararEnsaio();
    const c3 = pegarCena();
    origem = botao;
    const de = botao.getBoundingClientRect();
    travarPagina(true);
    palco.style.display = 'grid';
    preencher(ficha);
    ligarNotebooks();

    const moeda = criar('card-moeda', FACE_K + FACE_K), onda = criar('card-onda');
    document.body.append(moeda, onda);
    extras = [moeda, onda];
    gsap.set(moeda.lastElementChild, { rotationY: 180 });
    const para = no('.ficha-retrato').getBoundingClientRect(), caixa = card.getBoundingClientRect();
    gsap.set(moeda, { width: para.width, height: para.height, transformPerspective: 1100 });

    if (reduzMovimento()) {
      gsap.set(moeda, { visibility: 'hidden' });
      tl = gsap.timeline({ onComplete: aoAbrir }).from([veu, card], { opacity: 0, duration: 0.25 });
    } else if (c3) abrirComMao(c3, botao, moeda, de, para, caixa);
    else abrirSimples(botao, moeda, onda, de, para, caixa);
  }

  /** Sem 3D: a moeda gira até o lugar do retrato e o card se abre a partir dela. */
  function abrirSimples(botao: HTMLElement, moeda: HTMLElement, onda: HTMLElement, de: DOMRect, para: DOMRect, caixa: DOMRect) {
    const x0 = de.left + de.width / 2 - para.width / 2, y0 = de.top + de.height / 2 - para.height / 2, s0 = de.width / para.width;
    const cx = para.left + para.width / 2 - caixa.left, cy = para.top + para.height / 2 - caixa.top;
    gsap.set(moeda, { x: x0, y: y0, scale: s0, opacity: 0 });
    gsap.set(onda, { left: para.left, top: para.top, width: para.width, height: para.height });
    gsap.set(card, { visibility: 'hidden', clipPath: `circle(${para.width / 2 - 1}px at ${cx}px ${cy}px)` });
    tl = gsap.timeline({ onReverseComplete: limpar, onComplete: aoAbrir });
    tl.to(moeda, { opacity: 1, duration: 0.2 }, 0)
      .set(botao, { visibility: 'hidden' }, 0.2)
      .from(veu, { opacity: 0, duration: 0.5 }, 0.1)
      .to(moeda, { x: para.left, duration: 0.95, ease: 'power2.inOut' }, 0.2)
      .to(moeda, { keyframes: { y: [y0, Math.min(y0, para.top) - 60, para.top], easeEach: 'sine.inOut' }, duration: 0.95 }, 0.2)
      .to(moeda, { keyframes: { scale: [s0, 1.3, 1] }, duration: 0.95, ease: 'none' }, 0.2)
      .to(moeda, { rotationY: 1080, duration: 1.05, ease: 'power2.out' }, 0.2)
      .set(card, { visibility: 'visible' }, 1.25)
      .set(moeda, { visibility: 'hidden' }, 1.27)
      .fromTo(onda, { opacity: 0.9, scale: 1 }, { opacity: 0, scale: 2.6, duration: 0.8, ease: 'power2.out', immediateRender: false }, 1.25)
      .to(card, { clipPath: `circle(${Math.hypot(caixa.width, caixa.height) + 20}px at ${cx}px ${cy}px)`, duration: 0.8, ease: 'power3.inOut' }, 1.25);
    entrarTexto(tl, 1.55);
    entrarFoto(tl, 2);
  }

  /** Pontos do trajeto, mão e moeda: iguais na abertura e no fechamento. */
  function montarCena(c3: Cena, de: DOMRect, para: DOMRect) {
    tela.style.cssText = 'visibility:visible';
    const W = tela.clientWidth, H = tela.clientHeight, celular = W < 760;
    const X = (x: number) => x - W / 2, Y = (y: number) => H / 2 - y; // px da página → px da cena
    c3.tam(W, H);
    const foto = { x: X(de.left + de.width / 2), y: Y(de.top + de.height / 2) };
    const retrato = { x: X(para.left + para.width / 2), y: Y(para.top + para.height / 2) };
    const ancora = { x: foto.x + W * 0.3 + 620, y: foto.y - H * 0.3 - 300, z: 160 };
    const mao = { on: true, x: 0, y: 0, z: 0, phi: celular ? -52 : -40, yaw: -34, roll: 62, k: de.width / 49, cx: 27, cy: 122, cz: 42, pose: POSES.aberta.slice() };
    const moeda = { on: true, frente: false, op: 0, x: foto.x, y: foto.y, z: 0, r: de.width / 2, presa: 0, pulo: 0, a: 0, ly: 0, vel: 0, quente: 0 };
    return { W, H, X, Y, celular, foto, retrato, ancora, mao, moeda };
  }

  /** A mão chega, aberta, até a moeda. */
  function chegarMao(t: gsap.core.Timeline, { celular, ancora, mao }: ReturnType<typeof montarCena>, alvo: { x: number; y: number }, quando: number) {
    t.to(ancora, { ...alvo, z: 0, duration: 0.66, ease: 'power3.out' }, quando)
      .to(mao, { roll: 90, yaw: -12, phi: celular ? -34 : -24, duration: 0.66, ease: 'power2.out' }, quando);
  }

  const posar = (t: gsap.core.Timeline, mao: { pose: number[] }) => (nome: string, duration: number, ease: string, quando: number) => t.to(mao.pose, { endArray: POSES[nome], duration, ease }, quando);
  const partirDe = (t: gsap.core.Timeline) => (alvo: object, a: object, b: object, quando: number) => t.fromTo(alvo, a, { ...b, immediateRender: false }, quando);

  /** Engasgou vários quadros seguidos: baixa um nível já nesta animação. */
  function criarVigia(c3: Cena) {
    let ultimo = 0, lentos = 0;
    return (ativo: boolean) => {
      const agora = performance.now(), passou = agora - ultimo;
      ultimo = agora;
      lentos = ativo && passou > 30 && passou < 400 ? lentos + 1 : 0;
      if (lentos < 7 || forcado) return;
      lentos = 0;
      if (qualidade.nivel > 1) mudarNivel(qualidade.nivel - 1, c3);
      else guardar(0);
    };
  }

  function abrirComMao(c3: Cena, botao: HTMLElement, moedaDom: HTMLElement, de: DOMRect, para: DOMRect, caixa: DOMRect) {
    gsap.set(moedaDom, { visibility: 'hidden' }); // só aparece no fechamento sem 3D
    const base = montarCena(c3, de, para);
    const { W, H, X, Y, celular, foto, retrato, ancora, mao, moeda } = base;
    const lance = { x: celular ? -W * 0.1 : -W * 0.03, y: celular ? -H * 0.05 : -H * 0.07, z: 60 };
    const escalaLance = Math.min(4, Math.max(2.15, 1.35 + W * 0.0024)), phi = celular ? -44 : -27;

    // para onde a moeda está virada quando sai do dedão, para soltar sem tranco
    const n = norm(dir(c3.matMao({ x: 0, y: 0, z: 0, phi, yaw: -24, roll: 30, k: 1, cx: 0, cy: 0, cz: 0 }), [1, 0, 0]));
    const giroSaida = -Math.asin(n[1]) / RAD, viradaSaida = Math.atan2(n[0], n[2]) / RAD;

    const lado = celular ? 46 : 62;
    c3.grade(Math.round(caixa.width / lado), Math.round(caixa.height / lado));
    const alto = { x: 0, y: celular ? H * 0.16 : H * 0.17, z: 260 };
    const maior = Math.max(W, H), raio = Math.min(W * 0.62, H * 0.62);

    const e = {
      t: 0, cam: { y: 0, p: 0 }, luz: 0.25, carga: 0, tremor: 0, mao, moeda,
      orbe: { i: 0, r: 100 }, feixe: { i: 0, x: lance.x, y: lance.y },
      aneis: [
        { i: 0, frente: 1, x: foto.x, y: foto.y, z: 20, r: de.width * 0.5, w: 0.1 },
        { i: 0, x: lance.x, y: lance.y - 10, z: 60, r: 30, rx: 74, rz: 8, w: 0.14 },
        { i: 0, frente: 1, x: alto.x, y: alto.y, z: 120, r: 60, w: 0.07 },
        { i: 0, x: alto.x, y: alto.y, z: 120, r: 60, rx: 70, rz: -18, w: 0.06 },
        { i: 0, frente: 1, x: retrato.x, y: retrato.y, z: 10, r: para.width * 0.5, w: 0.08 },
      ],
      clarao: [
        { i: 0, x: lance.x, y: lance.y, z: 80, r: 300 },
        { i: 0, x: alto.x, y: alto.y, z: 150, r: maior * 0.75 },
        { i: 0, x: retrato.x, y: retrato.y, z: 20, r: para.width * 1.5 },
      ],
      faiscas: [
        { t: 0, x: foto.x - de.width * 0.3, y: foto.y + de.width * 0.42, z: 20, d: [-0.4, 0.6, 0.6], v: 620, ab: 0.65, g: 260, s: 3.2, n: 46 },
        { t: 0, x: lance.x, y: lance.y, z: 70, d: [0, 1, 0.25], v: 1900, ab: 0.42, g: 420, s: 4.2, n: 190 },
        { t: 0, x: alto.x, y: alto.y, z: 160, d: [0, 0, 1], v: 2300, ab: 0.96, g: 120, s: 5, n: 220 },
        { t: 0, x: retrato.x, y: retrato.y, z: 20, d: [0, 0, 1], v: 1100, ab: 0.9, g: 260, s: 3.6, n: 90 },
      ],
      bl: { b: 0, r: 0, card: [X(caixa.left + caixa.width / 2), Y(caixa.top + caixa.height / 2), caixa.width, caixa.height], o: [alto.x, alto.y, alto.z * 0.6], p: [retrato.x, retrato.y], raio },
    };

    const vigiar = criarVigia(c3);
    const desenhar = () => {
      const t = (e.t = tl!.time());
      vigiar(t > 0.25 && t < CRAVA);
      if (t < PEGA) Object.assign(moeda, { x: foto.x, y: foto.y, z: 0, r: de.width / 2 });
      else if (t < JOGA) Object.assign(moeda, { x: ancora.x, y: ancora.y, z: ancora.z, r: 24.5 * mao.k });
      Object.assign(mao, ancora);
      mao.on = t < EXPLODE + 0.55;
      moeda.on = moeda.op > 0.002;
      moeda.frente = t >= CRAVA - 0.03;
      e.bl.b = t - EXPLODE;
      [PEGA - 0.03, JOGA, EXPLODE, CRAVA].forEach((inicio, i) => { e.faiscas[i].t = t - inicio; });
      c3.desenha(e);
    };

    gsap.set(card, { visibility: 'hidden' });
    gsap.set(no('.ficha-retrato .ficha-k'), { opacity: 0 });
    const t = (tl = gsap.timeline({ onUpdate: desenhar, onReverseComplete: limpar, onComplete: aoAbrir }));
    const pose = posar(t, mao), ir = partirDe(t);

    // 1) a foto vira moeda e a mão chega
    t.to(moeda, { op: 1, duration: 0.2, ease: 'none' }, 0)
      .set(botao, { visibility: 'hidden' }, 0.2)
      .from(veu, { opacity: 0, duration: 0.6 }, 0.05);
    chegarMao(t, base, foto, 0.06);
    pose('pega', 0.17, 'power3.in', PEGA - 0.17);

    // 2) fecha os dedos na borda
    ir(e.aneis[0], { i: 0.9, r: de.width * 0.5 }, { i: 0, r: de.width * 1.15, duration: 0.5, ease: 'power2.out' }, PEGA);
    ir(e, { tremor: 0.35 }, { tremor: 0, duration: 0.22 }, PEGA);
    t.to(e, { luz: 0.5, duration: 0.2 }, PEGA);

    // 3) puxa, gira o punho e apoia a moeda no dedão
    t.to(ancora, { ...lance, duration: 0.66, ease: 'power2.inOut' }, PEGA + 0.06)
      .to(mao, { phi, yaw: -24, roll: 30, k: escalaLance, duration: 0.66, ease: 'power2.inOut' }, PEGA + 0.06)
      .to(mao, { cx: 53, cy: 104, cz: 38, duration: 0.5, ease: 'power2.inOut' }, PEGA + 0.18)
      .to(moeda, { presa: 1, duration: 0.5, ease: 'power1.inOut' }, PEGA + 0.06)
      .to(moeda, { keyframes: { pulo: [0, 46, 0], easeEach: 'sine.inOut' }, duration: 0.42 }, PEGA + 0.22)
      .to(e.cam, { y: -13, p: 7, duration: 0.9, ease: 'power2.inOut' }, PEGA + 0.05);
    pose('arma', 0.52, 'power2.inOut', PEGA + 0.16);

    // 4) carrega
    pose('aperta', 0.26, 'power2.in', JOGA - 0.27);
    t.to(ancora, { y: lance.y - 34, duration: 0.27, ease: 'power2.in' }, JOGA - 0.28)
      .to(e, { carga: 1, luz: 1.1, duration: 0.27, ease: 'power2.in' }, JOGA - 0.28)
      .to(e, { tremor: 0.22, duration: 0.2 }, JOGA - 0.2);

    // 5) o dedão joga a moeda
    pose('joga', 0.1, 'expo.out', JOGA);
    ir(e, { tremor: 1.1 }, { tremor: 0, duration: 0.45, ease: 'power2.out' }, JOGA);
    ir(ancora, { y: lance.y - 34 }, { y: lance.y + 26, duration: 0.12, ease: 'power3.out' }, JOGA);
    ir(e.clarao[0], { i: 1.1 }, { i: 0, duration: 0.35, ease: 'power2.out' }, JOGA);
    ir(e.aneis[1], { i: 1.2, r: 24 }, { i: 0, r: celular ? 210 : 330, duration: 0.5, ease: 'power3.out' }, JOGA);
    ir(e.feixe, { i: 1 }, { i: 0, duration: 0.6, ease: 'power1.in' }, JOGA);
    ir(moeda, { x: lance.x, y: lance.y - 34, z: lance.z }, { ...alto, duration: EXPLODE - JOGA + 0.12, ease: 'power3.out' }, JOGA);
    ir(moeda, { ly: viradaSaida }, { ly: 0, duration: 0.35 }, JOGA);
    t.set(moeda, { presa: 0 }, JOGA);
    ir(moeda, { a: giroSaida }, { a: -1620, duration: 1.02, ease: 'none' }, JOGA);
    ir(moeda, { vel: 0 }, { vel: 40, duration: 0.12 }, JOGA);
    ir(moeda, { quente: 0 }, { quente: 0.45, duration: EXPLODE - JOGA, ease: 'power2.in' }, JOGA);
    t.to(ancora, { x: lance.x + W * 0.22, y: -H * 0.5 - 520, duration: 0.62, ease: 'power2.in' }, JOGA + 0.2)
      .to(mao, { phi: phi - 26, roll: 6, duration: 0.6, ease: 'power1.in' }, JOGA + 0.2)
      .to(e, { carga: 0.15, duration: 0.5 }, JOGA + 0.1);
    pose('solta', 0.5, 'power2.inOut', JOGA + 0.2);

    // 6) a moeda vira uma esfera de plasma e explode em blocos, que montam o card
    const r = 24.5 * escalaLance * 1.5;
    ir(e.orbe, { i: 0, r: r * 0.7 }, { i: 1, r, duration: EXPLODE - JOGA - 0.16, ease: 'power2.in' }, JOGA + 0.16);
    t.to(e.orbe, { i: 0, r: r * 3, duration: 0.34, ease: 'power2.out' }, EXPLODE);
    ir(e.clarao[1], { i: 0 }, { i: 0.62, duration: 0.07, ease: 'none' }, EXPLODE - 0.03);
    t.to(e.clarao[1], { i: 0, duration: 0.65, ease: 'power2.out' }, EXPLODE + 0.04);
    ir(e.aneis[2], { i: 1.5, r: 60 }, { i: 0, r: maior * 0.72, duration: 0.8, ease: 'power2.out' }, EXPLODE);
    ir(e.aneis[3], { i: 1.3, r: 40 }, { i: 0, r: maior * 0.62, duration: 0.95, ease: 'power2.out' }, EXPLODE + 0.05);
    ir(e, { tremor: 1.5 }, { tremor: 0, duration: 0.6, ease: 'power2.out' }, EXPLODE);
    t.to(moeda, { quente: 0, duration: 0.5 }, EXPLODE + 0.1)
      .to(e.cam, { y: 0, p: 0, duration: 0.8, ease: 'power2.inOut' }, EXPLODE)
      .to(e, { luz: 0, duration: 0.5 }, CRAVA - 0.3);

    // 7) a moeda crava no retrato e a onda vira os blocos, revelando o card
    ir(moeda, { a: -1620 }, { a: -2160, duration: CRAVA - JOGA - 1.02, ease: 'power1.out' }, JOGA + 1.02);
    t.to(moeda, { vel: 0, duration: 0.35, ease: 'power2.in' }, CRAVA - 0.4)
      .to(moeda, { ...retrato, z: 0, r: para.width / 2, duration: 0.52, ease: 'power3.in' }, CRAVA - 0.52);
    ir(e, { tremor: 0.7 }, { tremor: 0, duration: 0.25 }, CRAVA);
    ir(e.clarao[2], { i: 1.1 }, { i: 0, duration: 0.45, ease: 'power2.out' }, CRAVA);
    ir(e.aneis[4], { i: 1.2, r: para.width * 0.5 }, { i: 0, r: para.width * 2.3, duration: 0.65, ease: 'power2.out' }, CRAVA);
    t.set(card, { visibility: 'visible' }, CRAVA - 0.02)
      .to(e.bl, { r: 1.21, duration: 0.95, ease: 'none' }, CRAVA + 0.02)
      .set(no('.ficha-retrato .ficha-k'), { opacity: 1 }, CRAVA + 0.28)
      .to(moeda, { op: 0, duration: 0.14, ease: 'none' }, CRAVA + 0.3);
    entrarTexto(t, CRAVA + 0.22);
    entrarFoto(t, CRAVA + 0.46);
  }

  // ---------- fechar ----------

  function fechar() {
    if (!tl || !origem) return;
    if (fechando) { // de novo: está com pressa
      if (!tl.reversed()) tl.timeScale(2.2);
      return;
    }
    fechando = true;
    if (tl.progress() < 1) { tl.timeScale(1.5).reverse(); return; } // ainda abrindo: volta
    tl.kill();
    if (reduzMovimento()) {
      tl = gsap.timeline({ onComplete: limpar }).to([veu, card], { opacity: 0, duration: 0.2 });
      return;
    }
    const rola = no('.card-rola');
    gsap.to(rola, { scrollTop: 0, duration: rola.scrollTop ? 0.45 : 0, ease: 'power2.inOut', onComplete: recolher });
  }

  function recolher() {
    const [moeda, onda] = extras, botao = origem;
    if (!moeda || !onda || !botao) return;
    const de = botao.getBoundingClientRect(), para = no('.ficha-retrato').getBoundingClientRect(), caixa = card.getBoundingClientRect();
    const cx = para.left + para.width / 2 - caixa.left, cy = para.top + para.height / 2 - caixa.top;
    tl = gsap.timeline({ onComplete: limpar });
    // a foto volta para dentro da moeda, o conteúdo sai e o card se recolhe até virar a moeda
    tl.to(no('.ficha-foto'), { scale: 0, duration: 0.6, ease: 'power3.inOut' }, 0)
      .to(nos('.ficha-links a, .ficha-areas li, .ficha-papel, .ficha-nome').reverse(), { y: -12, opacity: 0, duration: 0.4, stagger: 0.025, ease: 'power2.inOut' }, 0.05)
      .to(no('.card-x'), { opacity: 0, duration: 0.3 }, 0);
    if (no('.ficha-projetos')) tl.to(no('.ficha-projetos'), { y: 40, opacity: 0, duration: 0.5, ease: 'power2.inOut' }, 0);
    tl.fromTo(card, { clipPath: `circle(${Math.hypot(caixa.width, caixa.height) + 20}px at ${cx}px ${cy}px)` }, { clipPath: `circle(${para.width / 2 - 1}px at ${cx}px ${cy}px)`, duration: 0.9, ease: 'power3.inOut' }, 0.3)
      .set(card, { visibility: 'hidden' }, RECOLHIDO);
    const c3 = pegarCena();
    if (c3) devolverComMao(c3, botao, de, para);
    else voltarSozinha(botao, moeda, onda, de, para);
  }

  /** Sem 3D: a moeda volta girando e pousa devagar no lugar; o K se dissolve na foto. */
  function voltarSozinha(botao: HTMLElement, moeda: HTMLElement, onda: HTMLElement, de: DOMRect, para: DOMRect) {
    const x1 = de.left + de.width / 2 - para.width / 2, y1 = de.top + de.height / 2 - para.height / 2, s1 = de.width / para.width;
    gsap.set(moeda, { x: para.left, y: para.top, scale: 1, rotationY: 0, opacity: 1, visibility: 'hidden' });
    gsap.set(onda, { left: de.left, top: de.top, width: de.width, height: de.height, scale: 1, opacity: 0 });
    tl!.set(moeda, { visibility: 'visible' }, RECOLHIDO - 0.02)
      .to(moeda, { x: x1, duration: 1.35, ease: 'power2.inOut' }, 1.2)
      .to(moeda, { keyframes: { y: [para.top, Math.min(y1, para.top) - 60, y1], easeEach: 'sine.inOut' }, duration: 1.35 }, 1.2)
      .to(moeda, { keyframes: { scale: [1, 1.22, s1], easeEach: 'sine.inOut' }, duration: 1.35 }, 1.2)
      .to(moeda, { rotationY: -1080, duration: 1.6, ease: 'power2.inOut' }, 1.1)
      .to(veu, { opacity: 0, duration: 1, ease: 'sine.inOut' }, 1.6)
      .set(botao, { visibility: 'visible' }, 2.62)
      .fromTo(onda, { opacity: 0.7, scale: 1 }, { opacity: 0, scale: 1.5, duration: 0.8, ease: 'power2.out', immediateRender: false }, 2.55)
      .to(moeda, { opacity: 0, duration: 0.5, ease: 'sine.inOut' }, 2.7);
  }

  /** Com 3D: a mão vai até a moeda que sobrou do card, pega, leva para a órbita e solta no lugar. */
  function devolverComMao(c3: Cena, botao: HTMLElement, de: DOMRect, para: DOMRect) {
    const base = montarCena(c3, de, para);
    const { W, H, celular, foto, retrato, ancora, mao, moeda } = base;
    const D = de.width, r0 = para.width / 2;
    const longe = { ...ancora }, virada = { phi: mao.phi, yaw: mao.yaw, roll: mao.roll }; // por onde ela vai embora
    const escala = Math.min(para.width / 49, celular ? 2.5 : 3.6), punho = celular ? -34 : -24;
    const alvo = { x: retrato.x, y: Math.min(retrato.y, H / 2 - 78 * escala) }; // onde a mão a pega: com folga para o indicador caber na tela
    // entra sempre por fora da tela, mesmo com a moeda do outro lado
    Object.assign(ancora, { x: Math.max(retrato.x + W * 0.3 + 620, W / 2 + 110 * escala), y: Math.min(retrato.y - H * 0.5 - 300, -H * 0.25) });
    mao.k = escala;

    const e = {
      t: 0, cam: { y: 0, p: 0 }, luz: 0.25, carga: 0, tremor: 0, mao, moeda, orbe: { i: 0, r: 1 }, feixe: { i: 0, x: 0, y: 0 },
      aneis: [
        { i: 0, frente: 1, ...alvo, z: 20, r: r0, w: 0.1 },
        { i: 0, frente: 1, x: foto.x, y: foto.y, z: 20, r: D / 2, w: 0.1 },
      ],
      clarao: [],
      faiscas: [{ t: 0, x: alvo.x - 24 * escala * 0.6, y: alvo.y + 24 * escala * 0.84, z: 20, d: [-0.4, 0.6, 0.6], v: 620, ab: 0.65, g: 260, s: 3.2, n: 46 }],
      bl: { b: -1, r: 0, card: [0, 0, 1, 1], o: [0, 0, 0], p: [0, 0], raio: 1 },
    };
    const solta = { ...retrato, r: r0 }; // a moeda enquanto ninguém a segura

    const vigiar = criarVigia(c3);
    const desenhar = () => {
      const t = (e.t = tl!.time());
      if (t < AGARRA - 0.8) return;
      vigiar(true);
      Object.assign(mao, ancora);
      if (t < AGARRA) Object.assign(moeda, solta, { z: 0, lz: 0 });
      else if (t < GUARDA) Object.assign(moeda, { ...ancora, r: 24.5 * mao.k, lz: mao.phi - punho }); // vai junto com a mão
      else Object.assign(moeda, { ...foto, z: 0, r: D / 2, lz: 0 });
      moeda.on = moeda.op > 0.002;
      e.faiscas[0].t = t - AGARRA;
      c3.desenha(e);
    };
    const t = tl!.eventCallback('onUpdate', desenhar), pose = posar(t, mao), ir = partirDe(t);

    // 1) o card termina de virar moeda e a mão vem buscá-la
    t.set(moeda, { op: 1 }, AGARRA - 0.76) // já em 3D quando a mão aparece, para os dedos passarem por trás dela
      .to(solta, { ...alvo, r: 24.5 * escala, duration: 0.34, ease: 'power2.inOut' }, RECOLHIDO);
    chegarMao(t, base, alvo, AGARRA - 0.74);

    // 2) pega pela borda
    pose('pega', 0.17, 'power3.in', AGARRA - 0.17);
    ir(e, { tremor: 0.35 }, { tremor: 0, duration: 0.22 }, AGARRA);
    ir(e, { luz: 0.7 }, { luz: 0.4, duration: 0.5 }, AGARRA);
    ir(e.aneis[0], { i: 0.9, r: 24.5 * escala }, { i: 0, r: 58 * escala, duration: 0.5, ease: 'power2.out' }, AGARRA);

    // 3) leva até o lugar dela na órbita; a página reaparece no caminho
    const leva = GUARDA - LEVA;
    t.to(ancora, { x: foto.x, duration: leva, ease: 'power2.inOut' }, LEVA)
      .to(ancora, { y: foto.y, duration: leva, ease: 'back.inOut(0.8)' }, LEVA) // ergue um pouco antes de ir
      .to(ancora, { keyframes: { z: [0, 90, 0], easeEach: 'sine.inOut' }, duration: leva }, LEVA)
      .to(mao, { k: D / 49, duration: leva, ease: 'power2.inOut' }, LEVA)
      .to(mao, { keyframes: { phi: [punho, punho + 10, punho], easeEach: 'sine.inOut' }, duration: leva }, LEVA)
      .to(veu, { opacity: 0, duration: 0.75, ease: 'sine.inOut' }, LEVA);

    // 4) encaixa, abre os dedos, o K vira a foto e a mão vai embora
    ir(e.aneis[1], { i: 0.9, r: D / 2 }, { i: 0, r: D * 1.2, duration: 0.55, ease: 'power2.out' }, GUARDA);
    pose('aberta', 0.28, 'power2.out', GUARDA + 0.08);
    t.set(botao, { visibility: 'visible' }, GUARDA + 0.1)
      .to(moeda, { op: 0, duration: 0.35, ease: 'sine.inOut' }, GUARDA + 0.14)
      .to(ancora, { ...longe, duration: 0.72, ease: 'power3.in' }, GUARDA + 0.2)
      .to(mao, { ...virada, duration: 0.72, ease: 'power2.in' }, GUARDA + 0.2);
  }

  // ---------- ensaio: prepara o 3D e o card, invisíveis, para a estreia não engasgar ----------

  function pararEnsaio() {
    if (!ensaio) return;
    ensaio.kill();
    ensaio = null;
    palco.style.cssText = '';
    palco.inert = false;
    tela.style.cssText = '';
    cena?.limpa();
    gsap.set(card, { clearProps: 'all' });
    card.replaceChildren();
    aoPararEnsaio();
  }

  /** `parada` resolve quando a página está quieta há tantos ms; cada passo pesado espera por ela. */
  async function ensaiar(ficha: HTMLElement, parada: (ms?: number) => Promise<void>) {
    if (origem || ensaio || reduzMovimento() || qualidade.nivel === 0) return;
    await parada();
    await prepararMalhas();
    const c3 = pegarCena();
    if (!c3) return;
    while (!c3.pronta()) await proximoQuadro();
    await placaLivre(c3.gl);
    await parada();
    if (jaAbriu) return;
    tela.style.cssText = 'visibility:visible;opacity:.004';
    c3.tam(tela.clientWidth, tela.clientHeight);
    c3.grade(16, 11);
    for (const parte of cenasDeAquecimento()) {
      c3.desenha(parte);
      await placaLivre(c3.gl);
      await parada();
      if (jaAbriu) return;
    }
    await calibrar(c3, () => c3.desenha(cenaPesada(0.9)), () => jaAbriu);
    if (jaAbriu) return;
    tela.style.cssText = '';
    c3.limpa();
    if (!pegarCena()) return; // a calibração mostrou que o aparelho não aguenta
    // interrompido também adianta parte do trabalho: insistir sem fim só pesaria na página
    for (let tentativa = 0; tentativa < 2; tentativa++) {
      await parada(900);
      if (jaAbriu || await ensaiarAbertura(c3, ficha)) return;
    }
  }

  /** Passa a abertura inteira invisível. Devolve false se foi interrompida (rolagem ou clique). */
  function ensaiarAbertura(c3: Cena, ficha: HTMLElement) {
    tela.style.cssText = 'visibility:visible;opacity:.004';
    palco.style.cssText = 'display:grid;opacity:.004;pointer-events:none';
    palco.inert = true;
    preencher(ficha);
    card.querySelectorAll('.ficha-projetos img').forEach((img) => img.remove()); // sem baixar as telas à toa
    const passo = { t: 0 };
    let completo = false;
    const fim = new Promise<boolean>((resolver) => { aoPararEnsaio = () => resolver(completo); });
    ensaio = gsap.timeline({ onComplete: () => { completo = true; pararEnsaio(); } });
    ensaio.to(passo, { t: 1, duration: 0.5, ease: 'none', onUpdate: () => c3.desenha(cenaPesada(passo.t)) }, 0);
    entrarTexto(ensaio, 0.1);
    entrarFoto(ensaio, 0.2);
    ensaio.fromTo(card, { clipPath: 'circle(900px at 160px 160px)' }, { clipPath: 'circle(120px at 160px 160px)', duration: 0.4 }, 1.1);
    return fim;
  }

  // clicar fora fecha; durante a abertura, acelera
  palco.addEventListener('click', (ev) => {
    if (ev.target !== veu && ev.target !== palco) return;
    if (tl && tl.progress() < 1 && !fechando) tl.timeScale(3.2);
    else fechar();
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && origem) fechar(); });
  let largura = innerWidth;
  window.addEventListener('resize', () => {
    if (innerWidth === largura) return; // no celular, a barra de endereço só muda a altura
    largura = innerWidth;
    pararEnsaio();
    if (origem) limpar();
  });

  return {
    abrir, fechar, ensaiar, pararEnsaio,
    get aberto() { return origem !== null; },
    /** true quando o card já cobre a seção: ela pode parar de desenhar */
    get cobrindo() { return origem !== null && !fechando && (tl?.time() ?? 0) > 1.6; },
  };
}
