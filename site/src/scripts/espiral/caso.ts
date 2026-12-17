import { gsap } from 'gsap';
import { qualidade } from '../equipe/qualidade';
import { criarBlocos, type Pose, type Quadro } from './blocos';

// ===================================================================
// A história de um projeto em 3D. A rolagem leva por estações: a capa e as partes da história.
// Em cada uma, os cubos da tela tomam uma forma (blocos.ts) e o texto gira num tambor ao lado.
// Parado, o texto fica reto e sem efeito: quem veio ler lê.
// Vive em dois lugares: na janela de /projetos/ (historia.ts) e na página do case (case.ts).
// ===================================================================

const { min, max, abs, exp, round, sin, cos } = Math;
const mistura = (a: number, b: number, k: number) => a + (b - a) * k;
const suave = (a: number, b: number, x: number) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const prende = (x: number, a: number, b: number) => min(b, max(a, x));

const RETA: Pose = { rx: 0, ry: 0, esc: 1, caos: 0, relevo: 0, vao: 0, nit: 1, tom: 0, camadas: 0 };
const CAPA: Pose = { ...RETA, rx: 0.1, ry: 0.4, esc: 0.95 };
/** a forma dos cubos em cada parte da história */
const FORMAS: Record<string, Pose> = {
  capa: CAPA,
  1: { rx: 0.12, ry: 0.2, esc: 0.92, caos: 1, relevo: 0, vao: 1, nit: 0, tom: 0.72, camadas: 0 },
  2: { rx: 0.46, ry: -0.5, esc: 0.9, caos: 0, relevo: 1, vao: 1, nit: 0.42, tom: 0.5, camadas: 0 },
  3: { ...RETA, rx: 0.05, ry: 0.2, esc: 1.02 },
  4: { ...RETA, rx: 0.2, ry: 0.72, esc: 0.8, camadas: 1 },
  // página do case: um módulo para cada lado, e os que não têm tela própria
  a: { ...RETA, rx: 0.07, ry: -0.24, esc: 1.02 },
  b: { ...RETA, rx: 0.05, ry: 0.22, esc: 1.02 },
  e: { ...RETA, rx: 0.16, ry: -0.62, esc: 0.8, camadas: 1 },
  f: { ...RETA, rx: 0.4, ry: -0.36, esc: 0.72, camadas: 1 },
};
/** quantos cubos se soltam no redemoinho: quem chega com o pedido pronto tem menos coisa fora do lugar */
const DESORDEM: Record<string, number> = { zero: 1, ideia: 0.8, pedido: 0.5 };
/** quanto rolar, em alturas de tela, para ir de uma estação à outra */
const PASSO = 0.7;

interface PalcoCaso {
  /** quem rola: a janela da história ou a página inteira (document.documentElement) */
  rolador: HTMLElement;
  aoVirar(): void;
  aoFalhar(): void;
  /** a rolagem chegou perto de outra estação */
  aoChegar?(estacao: number): void;
}

export function criarCaso({ rolador, aoVirar, aoFalhar, aoChegar }: PalcoCaso) {
  if (qualidade.nivel < 1) return null;
  const canvas = document.createElement('canvas');
  canvas.className = 'caso-tela';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = criarBlocos(canvas);
  if (!gl) return null;

  let dprMax = qualidade.nivel >= 3 ? 2 : qualidade.nivel === 2 ? 1.5 : 1;
  let raiz: HTMLElement | null = null, janela: HTMLElement, linha: HTMLElement, tambor: HTMLElement, visual: HTMLElement;
  const pagina = rolador === document.documentElement;
  let partes: HTMLElement[] = [], botoes: HTMLButtonElement[] = [];
  let marcos: number[] = []; // a estação em que começa cada parte da linha de baixo
  let poses: Pose[] = [CAPA], desordem = 1, telas: string[] = [];
  let W = 1, H = 1, estreito = false, larguraTela = 0, alturaTela = 1;
  const caixa = { cx: 0, cy: 0, w: 1, h: 1 };
  let vivo = false, antes = 0, tempo = 0, lentos = 0, montagem = 0;
  let p = 0, estacao = 0, mostrada = -1;
  const est = { reta: 1, troca: 1, vira: 0, texto: 1 };
  let poseAntiga: Pose = RETA, poseAgora: Pose = RETA;
  let de = 0, para = 0;
  let saindo: string | null = null; // tela do projeto anterior, enquanto os cubos viram para o novo
  let virada: gsap.core.Tween | null = null, pedida = 0;
  const giro = { x: 0, y: 0, vx: 0, vy: 0 };
  const mouse = { x: 0, y: 0, dentro: false, sx: 0, sy: 0, forca: 0, lx: 0, ly: 0 };
  let arrasto: { id: number; x: number; y: number; andou: number; toque: boolean } | null = null;

  // ---------- montagem ----------

  const faz = (tag: string, classe: string, ...filhos: (Node | null)[]) => {
    const e = document.createElement(tag);
    e.className = classe;
    e.append(...filhos.filter((f): f is Node => !!f));
    return e;
  };

  /** Reorganiza a cópia da história (Historia.astro) em estações. */
  function montar(hist: HTMLElement, partida: string, trocando: boolean) {
    if (trocando) {
      concluir();
      poseAntiga = { ...poseAgora };
      saindo = telas[para];
    }
    const pega = (sel: string) => hist.querySelector<HTMLElement>(sel);
    const itens = [...hist.querySelectorAll<HTMLElement>('.hist-partes > li')];
    const abas = pega('.hist-abas')!, nota = pega('.hist-nota'), aviso = pega('.notebook-aviso'), tec = pega('.hist-tec'), acoes = pega('.hist-acoes');
    const convite = faz('p', 'caso-convite');
    convite.textContent = 'Role para ver como chegamos aqui';
    const linha = faz('nav', 'caso-linha');
    linha.setAttribute('aria-label', 'Partes da história');
    const capa = faz('section', 'caso-parte caso-capa', pega('.case-meta'), pega('.hist-nome'), pega('.hist-selo'), convite);
    capa.dataset.forma = 'capa';
    const secoes = itens.map((li) => {
      const titulo = li.querySelector('h4')!, rotulo = document.createElement('span');
      rotulo.textContent = titulo.textContent;
      const b = faz('button', '', li.querySelector('svg'), rotulo) as HTMLButtonElement;
      b.type = 'button';
      const secao = faz('section', 'caso-parte', titulo, li.querySelector('p'));
      b.dataset.forma = secao.dataset.forma = li.dataset.n;
      linha.append(b);
      return secao;
    });
    if (tec) secoes.at(-1)!.append(tec);
    if (acoes) secoes.at(-1)!.append(acoes);
    if (aviso) abas.append(aviso);
    const visual = faz('div', 'caso-visual', pega('.hist-janela'), faz('div', 'caso-pe', abas, nota));
    return adotar(faz('section', 'caso', faz('div', 'caso-palco', visual, faz('div', 'caso-partes', capa, ...secoes), linha)), partida);
  }

  /** Assume uma história já organizada em estações (a página do case chega pronta assim). */
  function adotar(nova: HTMLElement, partida: string) {
    montagem++;
    raiz = nova;
    raiz.querySelector('.caso-palco')!.prepend(canvas);
    canvas.style.visibility = ''; // a volta para a espiral esconde o canvas
    janela = raiz.querySelector('.hist-janela')!;
    visual = raiz.querySelector('.caso-visual')!;
    tambor = raiz.querySelector('.caso-partes')!;
    linha = raiz.querySelector('.caso-linha')!;
    partes = [...tambor.querySelectorAll<HTMLElement>('.caso-parte')];
    botoes = [...linha.querySelectorAll('button')];
    poses = partes.map((x) => FORMAS[x.dataset.forma!]);
    marcos = botoes.map((b) => partes.findIndex((x) => x.dataset.forma === b.dataset.forma));
    partes.forEach((x, i) => x.addEventListener('focusin', () => { if (i !== estacao) ir(i); }));
    botoes.forEach((b, i) => b.addEventListener('click', () => ir(marcos[i])));
    abasOp = '';
    desordem = DESORDEM[partida] ?? 1;
    telas = [...janela.querySelectorAll('img')].map((i) => i.currentSrc || i.src);
    p = estacao = 0;
    mostrada = -1;
    ligarPonteiro();
    return raiz;
  }

  /** Manda a tela `i` do projeto montado para a placa. */
  async function trazer(i: number) {
    const esta = montagem, nome = telas[i], img = janela.querySelectorAll('img')[i];
    if (gl!.tem(nome)) return;
    await img.decode();
    // mesmo corte do object-fit: cover com a imagem presa no topo
    const nw = img.naturalWidth, nh = min(img.naturalHeight, round(nw * 629 / 1200));
    const w = min(qualidade.nivel >= 2 ? 1600 : 1024, nw), h = round(w * 629 / 1200);
    let pronta: ImageBitmap | HTMLCanvasElement;
    try {
      pronta = await createImageBitmap(img, 0, 0, nw, nh, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
    } catch {
      pronta = document.createElement('canvas');
      pronta.width = w;
      pronta.height = h;
      pronta.getContext('2d')!.drawImage(img, 0, 0, nw, nh, 0, 0, w, h);
    }
    if (esta === montagem) gl!.enviar(nome, pronta);
  }

  /** Resolve com a tela `qual` na placa; as outras chegam uma a uma, depois da entrada. */
  async function carregar(qual: number) {
    const esta = montagem;
    await trazer(qual);
    void (async () => {
      for (let i = 0; i < telas.length; i++) {
        await new Promise((ok) => setTimeout(ok, i ? 160 : 1400));
        if (esta !== montagem) return;
        await trazer(i).catch(() => {});
      }
    })();
  }

  function medir() {
    if (!raiz) return;
    const palco = raiz.querySelector<HTMLElement>('.caso-palco')!;
    W = palco.clientWidth;
    H = palco.clientHeight;
    estreito = W < 1000;
    const a = palco.getBoundingClientRect(), r = janela.getBoundingClientRect();
    caixa.w = r.width;
    caixa.h = r.height;
    caixa.cx = r.left - a.left + r.width / 2;
    caixa.cy = r.top - a.top + r.height / 2;
    gl!.medir(W, H, min(window.devicePixelRatio || 1, dprMax));
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
  }

  /** Acerta a altura das estações e diz se o texto mais comprido cabe na tela. */
  function cabe() {
    if (!raiz) return false;
    larguraTela = rolador.clientWidth;
    alturaTela = rolador.clientHeight;
    raiz.style.setProperty('--h', `${alturaTela}px`);
    raiz.style.setProperty('--passos', String((partes.length - 1) * PASSO));
    if (alturaTela < 560) return false;
    const passa = () => partes.every((x) => x.offsetHeight <= tambor.clientHeight + 1);
    raiz.classList.remove('apertado');
    if (passa()) return true;
    raiz.classList.add('apertado');
    return passa();
  }

  // ---------- rolagem ----------

  const passo = () => alturaTela * PASSO;
  let parou = 0, tocando = false, indo = false;

  function ir(n: number) {
    estacao = prende(n, 0, partes.length - 1);
    indo = true;
    rolador.scrollTo({ top: estacao * passo(), behavior: 'smooth' });
  }

  /** Ninguém fica no meio do caminho: ao parar de rolar, vai até a estação do sentido da rolagem. */
  function assentar() {
    if (!vivo || tocando || indo && abs(rolador.scrollTop / passo() - p) > 0.01) return;
    indo = false;
    const onde = rolador.scrollTop / passo();
    if (onde > partes.length - 0.98) { estacao = partes.length - 1; return; } // já saiu da história, para o resto da página
    if (abs(onde - round(onde)) < 0.015) { estacao = round(onde); return; }
    ir(onde > estacao ? Math.ceil(onde - 0.1) : Math.floor(onde + 0.1));
  }
  const esperar = () => { window.clearTimeout(parou); parou = window.setTimeout(assentar, 130); };
  (pagina ? window : rolador).addEventListener('scroll', esperar, { passive: true });
  rolador.addEventListener('wheel', () => { indo = false; }, { passive: true });
  rolador.addEventListener('touchstart', () => { tocando = true; indo = false; }, { passive: true });
  for (const fim of ['touchend', 'touchcancel']) rolador.addEventListener(fim, () => { tocando = false; esperar(); }, { passive: true });

  // ---------- mouse e toque ----------

  function ligarPonteiro() {
    janela.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      arrasto = { id: e.pointerId, x: e.clientX, y: e.clientY, andou: 0, toque: e.pointerType !== 'mouse' };
      janela.setPointerCapture(e.pointerId);
    });
    janela.addEventListener('pointermove', (e) => {
      const r = janela.getBoundingClientRect();
      mouse.x = e.clientX - r.left - r.width / 2;
      mouse.y = e.clientY - r.top - r.height / 2;
      mouse.dentro = e.pointerType === 'mouse';
      if (!arrasto || e.pointerId !== arrasto.id) return;
      const dx = e.clientX - arrasto.x, dy = arrasto.toque ? 0 : e.clientY - arrasto.y;
      arrasto.x = e.clientX;
      arrasto.y = e.clientY;
      arrasto.andou += abs(dx) + abs(dy);
      giro.vy = dx * 0.0062;
      giro.vx = dy * 0.0045;
      giro.y = prende(giro.y + giro.vy, -2.4, 2.4);
      giro.x = prende(giro.x + giro.vx, -0.9, 0.9);
    });
    janela.addEventListener('pointerleave', () => { mouse.dentro = false; });
    janela.addEventListener('pointerup', () => { if (arrasto && arrasto.andou < 6) aoVirar(); arrasto = null; });
    janela.addEventListener('pointercancel', () => { arrasto = null; });
  }

  /** Onde o mouse toca a tela inclinada, em px dela. */
  function tocar(q: Pose, P: number) {
    const cx = cos(q.rx), sx = sin(q.rx), cy = cos(q.ry), sy = sin(q.ry);
    const desfazer = (x: number, y: number, z: number) => { const c = cx * z - sx * y; return [cy * x - sy * c, cx * y + sx * z, sy * x + cy * c]; };
    const o = desfazer(0, 0, P / q.esc), d = desfazer(mouse.x, mouse.y, -P);
    const t = -o[2] / d[2];
    mouse.lx = o[0] + d[0] * t;
    mouse.ly = o[1] + d[1] * t;
  }

  // ---------- quadro a quadro ----------

  function quadro(agora: number) {
    if (!vivo) return;
    requestAnimationFrame(quadro);
    if (pagina && rolador.scrollTop > raiz!.offsetHeight) { p = poses.length - 1; return; } // já saiu da tela: quem voltar encontra a última parte
    const bruto = max(0, agora - antes) / 1000;
    antes = agora;
    // aparelho sofrendo: baixa a resolução uma vez, depois outra
    if (bruto > 0.026 && bruto < 0.2) { if (++lentos > 40 && dprMax > 1) { dprMax = dprMax > 1.5 ? 1.5 : 1; lentos = 0; medir(); } }
    else lentos = max(0, lentos - 1);
    passar(min(bruto, 0.05));
  }

  function passar(dt: number) {
    tempo += dt;
    const ultima = poses.length - 1, alvo = min(ultima, rolador.scrollTop / passo());
    p += (alvo - p) * (1 - exp(-dt * 7));
    if (abs(alvo - p) < 0.0006) p = alvo;
    const i = prende(Math.floor(p), 0, ultima), j = min(ultima, i + 1), k = suave(0.06, 0.94, p - i);

    const q = {} as Pose;
    for (const c of Object.keys(RETA) as (keyof Pose)[]) {
      let v = mistura(poses[i][c], poses[j][c], k);
      if (est.troca < 1) v = mistura(poseAntiga[c], v, est.troca);
      q[c] = mistura(v, RETA[c], est.reta);
    }
    poseAgora = { ...q };

    // giro da mão: solta, desliza um pouco e volta sozinho
    if (!arrasto) {
      const freio = exp(-dt * 5), volta = exp(-dt * 1.9);
      giro.y = (giro.y + giro.vy) * volta;
      giro.x = (giro.x + giro.vx) * volta;
      giro.vy *= freio;
      giro.vx *= freio;
    }
    const solta = 1 - est.reta, mola = 1 - exp(-dt * 5);
    mouse.sx += ((mouse.dentro ? mouse.x / caixa.w : 0) - mouse.sx) * mola;
    mouse.sy += ((mouse.dentro ? mouse.y / caixa.h : 0) - mouse.sy) * mola;
    q.ry += solta * (giro.y + mouse.sx * 0.22 + sin(tempo * 0.55) * 0.045);
    q.rx += solta * (giro.x - mouse.sy * 0.16 + sin(tempo * 0.43 + 1) * 0.02);

    const P = max(900, caixa.w * 2.1);
    const pega = mouse.dentro && !arrasto && est.reta < 0.01 && q.camadas < 0.02;
    mouse.forca += ((pega ? 1 : 0) - mouse.forca) * mola;
    if (pega) tocar(q, P);

    const montada = 1 - suave(0, 0.12, max(q.vao, q.caos));
    // as outras telas saem de trás da principal quando a história se abre em camadas
    const nT = telas.length, abre = caixa.w * max(0.54 / max(1, nT - 1), 0.12) * q.camadas;
    const placas: Quadro['placas'] = [];
    for (let n = nT - 1; n >= 0; n--) placas.push({
      z: ((nT - 1) / 2 - n) * abre, alfa: n ? suave(0.02, 0.4, q.camadas) : 1,
      de: !n && saindo ? saindo : telas[(de + n) % nT], para: telas[(para + n) % nT], vira: est.vira,
    });
    gl!.desenhar({
      ...q, ...caixa, P, tempo, desordem, placas,
      alt: caixa.h * (estreito ? 1.25 : 1.5),
      raio: 16 * montada,
      fio: 0.5 * montada * solta,
      mouse: { x: mouse.lx, y: mouse.ly, forca: mouse.forca },
    });
    textos();
    // no redemoinho não há tela para escolher
    const some = suave(0.5, 0.1, q.caos).toFixed(2);
    if (some !== abasOp) { abasOp = some; visual.style.setProperty('--abas', some); }
  }

  /** O tambor de textos: a parte da vez fica reta; as vizinhas giram para cima e para baixo. */
  let pTexto = -1, opTexto = -1, abasOp = '';
  function textos() {
    if (p === pTexto && est.texto === opTexto) return;
    pTexto = p;
    opTexto = est.texto;
    partes.forEach((x, i) => {
      const d = i - p, opaco = max(0, 1 - abs(d) * 1.9) * est.texto;
      x.style.visibility = opaco > 0 ? 'visible' : 'hidden';
      if (!opaco) return;
      x.style.opacity = opaco.toFixed(3);
      x.style.transform = abs(d) < 0.002 ? 'none' : `translateZ(-320px) rotateX(${(-d * 64).toFixed(2)}deg) translateZ(320px)`;
    });
    const trechos = marcos.length - 1, t = max(0, marcos.findLastIndex((m) => m <= p));
    const andou = t < trechos ? t + prende((p - marcos[t]) / (marcos[t + 1] - marcos[t]), 0, 1) : t;
    linha.style.setProperty('--andou', (andou / max(1, trechos)).toFixed(4));
    const perto = round(p);
    if (perto === mostrada) return;
    mostrada = perto;
    partes.forEach((x, i) => x.classList.toggle('vez', i === perto));
    const vez = marcos.findLastIndex((m) => m <= perto);
    botoes.forEach((b, i) => {
      b.classList.toggle('foi', i < vez);
      if (i === vez) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });
    aoChegar?.(perto);
  }

  const falhar = () => { if (raiz) { vivo = false; aoFalhar(); } };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); falhar(); });
  const mudou = () => {
    if (!vivo) return;
    // no celular, a barra do navegador some e volta enquanto a página rola: isso não é mudar de tamanho
    if (pagina && rolador.clientWidth === larguraTela && abs(rolador.clientHeight - alturaTela) < 130 && matchMedia('(hover: none)').matches) return;
    const dentro = rolador.scrollTop / passo() < partes.length - 0.98;
    if (!cabe()) return falhar();
    medir();
    if (dentro) rolador.scrollTop = estacao * passo();
  };
  if (pagina) window.addEventListener('resize', mudou);
  else new ResizeObserver(mudou).observe(rolador);
  document.addEventListener('visibilitychange', () => { antes = performance.now(); });

  /** Termina já a virada em curso. */
  function concluir() { pedida = para; virada?.progress(1); }

  /** Vira os cubos para a tela `n`. Com `calma`, espera a virada em curso terminar. */
  function virar(n: number, duracao = 1.15, calma = false) {
    if (!vivo) { de = para = n; return; }
    pedida = n;
    if (n === para && !saindo) return;
    if (!gl!.tem(telas[n])) { // ainda não chegou: vira assim que chegar, se ninguém mudar de ideia
      const esta = montagem;
      void trazer(n).then(() => { if (esta === montagem && pedida === n) virar(n, duracao, calma); }).catch(() => {});
      return;
    }
    if (virada?.isActive()) {
      if (calma) return; // o fim dela busca a pedida
      concluir();
      pedida = n;
    }
    para = n;
    virada = gsap.fromTo(est, { vira: 0 }, { vira: 1, duration: duracao, ease: 'sine.inOut', onComplete: () => {
      de = para;
      est.vira = 0;
      if (saindo) { saindo = null; gl!.manter(telas); }
      if (pedida !== para) virar(pedida, duracao);
    } });
  }

  return {
    montar, adotar, carregar, cabe, ir, virar,
    get estacao() { return estacao; },
    get vivo() { return vivo; },
    /** trocar de tela sozinha só combina com a tela montada e ninguém mexendo */
    get parada() { const q = poses[estacao]; return vivo && !arrasto && !saindo && abs(giro.y) < 0.1 && abs(p - estacao) < 0.01 && !q.caos && !q.relevo; },
    /** A tela aparece reta, exatamente no lugar da janela, e só então ganha profundidade. */
    entrar(tela: number, voando: boolean) {
      if (!gl.conferir()) return false;
      gsap.killTweensOf(est);
      Object.assign(est, { reta: 1, troca: 1, vira: 0, texto: 1 });
      Object.assign(giro, { x: 0, y: 0, vx: 0, vy: 0 });
      de = para = pedida = tela;
      saindo = null;
      estacao = round(p = min(poses.length - 1, rolador.scrollTop / passo())); // a página pode abrir já rolada
      gl.manter(telas);
      vivo = true;
      antes = performance.now();
      pTexto = -1;
      medir();
      passar(0);
      requestAnimationFrame(quadro);
      if (!voando) gsap.fromTo(canvas, { opacity: 0 }, { opacity: 1, duration: 0.4, clearProps: 'opacity' });
      gsap.to(est, { reta: 0, duration: 1.25, ease: 'power3.inOut' });
      return true;
    },
    /** Outro projeto: os cubos viram um a um e mostram a tela dele. */
    trocar() {
      const esta = montagem;
      gsap.killTweensOf(est);
      Object.assign(est, { reta: 0, troca: 0, vira: 0, texto: 0 });
      de = para = 0;
      pTexto = -1;
      medir();
      passar(0);
      gsap.to(est, { troca: 1, duration: 1, ease: 'power3.inOut' });
      gsap.to(est, { texto: 1, duration: 0.6, delay: 0.25, ease: 'power2.out' });
      return carregar(0).then(() => { if (esta === montagem && vivo) virar(0, 1.2); });
    },
    /** Monta a tela de volta, de frente, no lugar da janela. */
    endireitar() {
      concluir();
      gsap.killTweensOf(est, 'reta,texto');
      const longe = poseAgora.caos + poseAgora.relevo + poseAgora.camadas > 0.1;
      return gsap.timeline()
        .to(est, { texto: 0, duration: 0.25 }, 0)
        .to(est, { reta: 1, duration: longe ? 0.75 : 0.45, ease: 'power3.inOut' }, 0);
    },
    parar() {
      vivo = false;
      montagem++;
      raiz = saindo = null;
      virada?.kill();
      gl.limpar();
    },
  };
}
export type Caso = NonNullable<ReturnType<typeof criarCaso>>;
