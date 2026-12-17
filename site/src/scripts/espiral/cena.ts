import { gsap } from 'gsap';
import { qualidade } from '../equipe/qualidade';
import { ALTURA, criarGl, LARGURA, TELA, type Desenho, type Olhar } from './gl';

// ===================================================================
// A espiral de projetos. As cartas andam sempre pela mesma curva no espaço, então o vão do
// centro (onde fica a pergunta) nunca é tapado. Cada carta mistura até três poses:
// na espiral → na fila da resposta escolhida (k) → voando até a tela da história (f).
// Nitidez conta a ideia da página: em blocos = ideia vaga, nítida = software pronto.
// ===================================================================

export interface DadosCarta { slug: string; nome: string; tipo: string; partida: string; telas: string[] }
export interface Retangulo { left: number; top: number; width: number; height: number }
interface Carta { proj: number; tela: number; tex: number; i: number; nit: number; k: number; vaga: number; f: number; pairar: number; semente: number }
interface Opcoes {
  palco: HTMLElement;
  canvas: HTMLCanvasElement;
  centro: HTMLElement;
  dados: DadosCarta[];
  aoEscolher: (slug: string, tela: number) => void;
  aoPairar: (d: DadosCarta | null) => void;
}

const { PI, sin, cos, abs, min, max, round } = Math;
const VOLTA = PI * 2;
const prende = (v: number, a: number, b: number) => min(b, max(a, v));
const mistura = (a: number, b: number, t: number) => a + (b - a) * t;
const suave = (a: number, b: number, v: number) => { const t = prende((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const resto = (v: number, n: number) => ((v % n) + n) % n;
/** cartas por segundo, sozinha */
const CRUZEIRO = 0.32;
/** a câmera olha um pouco de cima, em radianos */
const INCLINA = -0.065;

export function criarCena({ palco, canvas, centro, dados, aoEscolher, aoPairar }: Opcoes) {
  const cena = criarGl(canvas);
  if (!cena) return null;

  const nTelas = dados[0].telas.length;
  let W = 0, H = 0, A = 0, cabeca = 0, dprMax = qualidade.nivel >= 3 ? 2 : qualidade.nivel === 2 ? 1.5 : 1;
  let R = 1, P = 1, w = 1, h = 1, passo = 1, dy = 1, N = 0;
  const fila = { w: 1, h: 1, y: 0, vao: 24, foco: 0, alvo: 0, n: 0 };
  let cartas: Carta[] = [];

  const est = { forma: 0.2, filtro: 0, abre: 0 };
  const olhar: Olhar = { px: 1, x: 0, y: 0, desl: 0 };
  const mouse = { x: 0, y: 0, dentro: false };
  let andar = 0, vel = 5;            // posição e velocidade ao longo da curva, em cartas
  let sobre: Carta | null = null;
  let visivel = false, rodando = false, dormindo = false, acabou = false;
  let alturaFixa = 0;                // canvas solto por cima da página: onde estava o topo do palco
  let solto = false;
  let alvo: Retangulo | null = null;

  // ---------- medidas ----------

  function medir() {
    W = palco.clientWidth;
    H = palco.clientHeight;
    cabeca = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 76;
    A = (H - cabeca) / 2;
    const estreito = W < 760;
    const escala = min(window.devicePixelRatio || 1, dprMax);
    cena!.medir(W, H, escala);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;

    R = prende(W * 0.36, 215, 780);
    P = R * 2.4;
    const perto = P / (P - R), longe = P / (P + R);
    const vao = blocoParado() / 2 + (estreito ? 16 : 34);
    const hPerto = prende((A - vao) * (estreito ? 0.86 : 1), 120, 430);
    h = hPerto / perto;
    w = (h * LARGURA) / ALTURA;
    const wMax = (estreito ? W * 0.74 : W * 0.33) / perto;
    if (w > wMax) { w = wMax; h = (w * ALTURA) / LARGURA; }
    passo = (w * 1.16) / R;
    const entre = (2 * (vao + (h * perto) / 2)) / perto; // altura de uma volta: a frente passa acima e abaixo da pergunta
    dy = (entre * passo) / VOLTA;
    const n = prende(Math.ceil((2 * (A / longe + h)) / dy), 27, 120);
    if (n !== N) montar(n);

    // fila da resposta escolhida: entre o texto, que sobe, e a dica no pé do palco
    const topo = cabeca + 18 + centro.offsetHeight + 14, base = H - (estreito ? 40 : 52);
    fila.h = prende(min(base - topo, estreito ? 300 : 380), 120, 380);
    fila.w = min((fila.h * LARGURA) / ALTURA, estreito ? W * 0.76 : W * 0.34);
    fila.h = (fila.w * ALTURA) / LARGURA;
    fila.y = topo + (base - topo) / 2 - (H / 2 + cabeca / 2);
    fila.vao = estreito ? 14 : 30;
  }

  /** altura do texto do centro sem a resposta (é ela que define o vão da espiral) */
  let parado = 0;
  function blocoParado() {
    if (!centro.classList.contains('respondida') || !parado) parado = centro.offsetHeight;
    return parado;
  }

  function montar(n: number) {
    N = n;
    const antes = cartas;
    cartas = Array.from({ length: N }, (_, i) => {
      const proj = i % dados.length, tela = Math.floor(i / dados.length) % nTelas;
      return antes[i] ?? { proj, tela, tex: proj * nTelas + tela, i, nit: 0, k: 0, vaga: 0, f: 0, pairar: 0, semente: i * 1.37 };
    });
  }

  // ---------- poses ----------

  const naCurva = (c: Carta) => resto(c.i + andar + N / 2, N) - N / 2;
  /** quão longe da frente a carta está, em radianos */
  const longeDaFrente = (c: Carta) => { const a = resto(naCurva(c) * passo + PI, VOLTA); return min(a, VOLTA - a) + abs(naCurva(c) * dy) / H; };

  function pose(c: Carta, t: number): Desenho {
    const u = naCurva(c);
    let a = resto(u * passo + PI, VOLTA);
    if (a > PI) a -= VOLTA;
    const raio = R * est.forma * (1 + 0.1 * est.filtro + 0.04 * c.pairar);
    const z = raio * cos(a);
    const frente = suave(-R, R * 0.8, z);
    const borda = suave(N / 2, N / 2 - 1.5, abs(u));
    const d: Desenho = {
      x: raio * sin(a), y: (-u * dy + R * INCLINA) * mistura(0.6, 1, est.forma), z, // a câmera inclinada abaixa a frente: compensa
      rot: a, w, h,
      curva: 1 / R, incl: prende(-vel * 0.006, -0.16, 0.16),
      nit: c.nit, luz: min(1.06, mistura(0.2, 1, frente) + 0.3 * c.pairar), alfa: borda * suave(0.2, 0.6, est.forma),
      borda: 0.14 + 0.5 * c.pairar, corte: 0, raio: 12, tex: c.tex, semente: c.semente,
    };
    d.w *= 1 + 0.06 * c.pairar;
    d.h *= 1 + 0.06 * c.pairar;

    if (est.filtro > 0 && c.k < 1) {
      // quem não é da resposta vira fundo: perde a nitidez e sai da frente
      const q = est.filtro * (1 - c.k);
      d.alfa *= 1 - q * suave(-R * 0.25, R * 0.35, z);
      d.nit = mistura(d.nit, min(d.nit, 0.2), q);
      d.luz *= 1 - 0.45 * q;
    }
    if (c.k > 0) {
      const k = c.k, v = c.vaga - fila.foco, e = fila.w / w, g = abs(v);
      d.x = mistura(d.x, v * (fila.w + fila.vao), k);
      d.y = mistura(d.y, fila.y + sin(t * 0.9 + c.vaga * 1.7) * 5 + g * g * 5, k);
      d.z = mistura(d.z, -g * 46, k) + sin(k * PI) * R * 0.25;
      d.rot = mistura(d.rot, -v * 0.13, k);
      d.w *= mistura(1, e, k);
      d.h *= mistura(1, e, k);
      d.curva = mistura(d.curva, 0, k);
      d.incl *= 1 - k;
      d.luz = mistura(d.luz, 1 + 0.06 * c.pairar, k);
      d.alfa = mistura(d.alfa, 1, k);
      d.raio = mistura(d.raio, 16, k);
    }
    if (est.abre > 0 && c !== escolhida) {
      // as outras se desfazem em blocos enquanto a escolhida voa
      d.nit *= 1 - suave(0, 0.6, est.abre);
      d.alfa *= 1 - suave(0.25, 0.85, est.abre);
    }
    if (c.f > 0 && alvo) {
      const f = c.f, cheia = (alvo.height * ALTURA) / TELA;
      d.x = mistura(d.x, alvo.left + alvo.width / 2 - W / 2, f);
      d.y = mistura(d.y, alvo.top + cheia / 2 - (H / 2 + olhar.desl), f);
      d.z = mistura(d.z, 0, f) + sin(f * PI) * R * 0.12;
      d.rot = mistura(d.rot, 0, f);
      d.w = mistura(d.w, alvo.width, f);
      d.h = mistura(d.h, cheia, f);
      d.curva = mistura(d.curva, 0, f);
      d.incl *= 1 - f;
      d.luz = mistura(d.luz, 1, f);
      d.alfa = mistura(d.alfa, 1, f);
      d.nit = mistura(d.nit, 1, f);
      d.borda = mistura(d.borda, 0, f);
      d.corte = suave(0.45, 1, f);
      d.raio = mistura(d.raio, 16, f);
    }
    return d;
  }

  const ordem = (c: Carta, d: Desenho) => d.z + (c.k > 0.02 ? 1e4 * c.k - abs(c.vaga - fila.foco) : 0) + (c.f > 0 ? 1e6 : 0);

  // ---------- quadro a quadro ----------

  let desenhos: { c: Carta; d: Desenho }[] = [];
  let antes = 0, lentos = 0;

  function quadro(agora: number) {
    if (!rodando) return;
    requestAnimationFrame(quadro);
    const bruto = (agora - antes) / 1000;
    antes = agora;
    const dt = min(bruto, 0.05), t = agora / 1000;

    // aparelho sofrendo: baixa a resolução uma vez, depois outra
    if (bruto > 0.026 && bruto < 0.2) { if (++lentos > 50 && dprMax > 1) { dprMax = dprMax > 1.5 ? 1.5 : 1; lentos = 0; medir(); } }
    else lentos = max(0, lentos - 1);

    if (!arrasto) {
      const rumo = sobre && !est.filtro ? 0 : CRUZEIRO;
      vel += (rumo - vel) * min(1, dt * (abs(vel) > 1 ? 1.5 : 3));
      andar += vel * dt;
      if (est.filtro) fila.foco += (fila.alvo - fila.foco) * min(1, dt * 7);
    }
    const r = palco.getBoundingClientRect();
    const rolou = solto ? 0 : lerRolagem();
    andar += rolou;
    olhar.px = P;
    olhar.desl = cabeca / 2 + (solto ? alturaFixa : 0);
    const livre = 1 - est.abre;
    olhar.x += ((INCLINA + mouse.y * 0.04) * livre * (1 - 0.5 * est.filtro) - olhar.x) * min(1, dt * 5);
    olhar.y += (mouse.x * 0.07 * livre - olhar.y) * min(1, dt * 5);
    if (est.abre > 0) { olhar.x *= livre; olhar.y *= livre; }

    for (const c of cartas) {
      const tex = cena!.texturas[c.tex];
      if (tex && est.forma > 0.5) c.nit = min(1, c.nit + dt / (0.9 + (c.i % 5) * 0.16));
      c.pairar += ((c === sobre ? 1 : 0) - c.pairar) * min(1, dt * 10);
    }
    for (const tex of cena!.texturas) if (tex && tex.tem < 1) tex.tem = min(1, tex.tem + dt * 4);

    desenhos = cartas.map((c) => ({ c, d: pose(c, t) })).sort((a, b) => ordem(a.c, a.d) - ordem(b.c, b.d));
    if (!arrasto && !est.abre) pairar(r);
    cena!.desenhar(desenhos.map((x) => x.d), olhar, {
      n: W < 760 ? 110 : 240, giro: andar * passo, raio: R, alt: (2 * A * (P + R)) / P, forma: est.forma, alfa: livre,
    });
  }

  let ultimaRolagem = window.scrollY;
  /** rolar a página também gira a espiral */
  function lerRolagem() {
    const d = window.scrollY - ultimaRolagem;
    ultimaRolagem = window.scrollY;
    return est.filtro ? 0 : (d / H) * 7;
  }

  function ligar() {
    if (rodando || acabou || dormindo || document.hidden || !(visivel || solto)) return;
    rodando = true;
    antes = performance.now();
    ultimaRolagem = window.scrollY;
    requestAnimationFrame(quadro);
  }
  const desligar = () => { rodando = false; };

  // ---------- mouse e toque ----------

  let arrasto: { id: number; x: number; andou: number; quando: number; ult: number; foco: number } | null = null;

  function acharCarta(px: number, py: number) {
    for (let i = desenhos.length - 1; i >= 0; i--) {
      const { c, d } = desenhos[i];
      if (d.alfa < 0.4 || (est.filtro > 0.5 && c.k < 0.5)) continue;
      const q = cena!.cantos(d, olhar);
      let lado = 0, dentro = true;
      for (let j = 0; j < 4 && dentro; j++) {
        const [ax, ay] = q[j], [bx, by] = q[(j + 1) % 4];
        const s = Math.sign((bx - ax) * (py - ay) - (by - ay) * (px - ax));
        if (lado && s && s !== lado) dentro = false;
        lado ||= s;
      }
      if (dentro) return c;
    }
    return null;
  }

  const ponteiro = { x: 0, y: 0 };
  function pairar(r: DOMRect) {
    const c = mouse.dentro ? acharCarta(ponteiro.x - r.left - W / 2, ponteiro.y - r.top - H / 2 - cabeca / 2) : null;
    if (c === sobre) return;
    sobre = c;
    canvas.classList.toggle('sobre-carta', !!c);
    aoPairar(c ? dados[c.proj] : null);
  }

  palco.addEventListener('pointermove', (e) => {
    const r = palco.getBoundingClientRect();
    if (e.pointerType === 'mouse') {
      mouse.x = (e.clientX - r.left) / W * 2 - 1;
      mouse.y = (e.clientY - r.top) / H * 2 - 1;
      mouse.dentro = e.target === canvas;
      ponteiro.x = e.clientX;
      ponteiro.y = e.clientY;
    }
    if (!arrasto || e.pointerId !== arrasto.id) return;
    const dx = e.clientX - arrasto.x, agora = performance.now();
    arrasto.x = e.clientX;
    arrasto.andou += abs(dx);
    if (est.filtro) {
      fila.foco = prende(fila.foco - dx / (fila.w + fila.vao), -0.35, fila.n - 0.65);
    } else {
      const cartasAndadas = dx / (passo * R * (P / (P - R)));
      andar += cartasAndadas;
      const dt = max(8, agora - arrasto.ult) / 1000;
      vel = mistura(vel, prende(cartasAndadas / dt, -26, 26), 0.35);
    }
    arrasto.ult = agora;
  });
  palco.addEventListener('pointerleave', () => { mouse.dentro = false; mouse.x = mouse.y = 0; });

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button || est.abre) return;
    arrasto = { id: e.pointerId, x: e.clientX, andou: 0, quando: performance.now(), ult: performance.now(), foco: fila.foco };
    vel = 0;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('arrastando');
  });
  const soltar = (e: PointerEvent) => {
    if (!arrasto || e.pointerId !== arrasto.id) return;
    const { andou, quando, ult, foco } = arrasto;
    arrasto = null;
    canvas.classList.remove('arrastando');
    if (performance.now() - ult > 90) vel = 0; // parou antes de soltar
    if (est.filtro) {
      const rumo = fila.foco - foco;
      fila.alvo = prende(round(fila.foco + Math.sign(rumo) * (abs(rumo) > 0.12 ? 0.35 : 0)), 0, max(0, fila.n - 1));
      if (cabeFila()) fila.alvo = (fila.n - 1) / 2;
    }
    if (e.type === 'pointerup' && andou < 7 && performance.now() - quando < 600) {
      const r = palco.getBoundingClientRect();
      const c = acharCarta(e.clientX - r.left - W / 2, e.clientY - r.top - H / 2 - cabeca / 2);
      if (c) { escolhida = c; aoEscolher(dados[c.proj].slug, c.tela); }
    }
  };
  canvas.addEventListener('pointerup', soltar);
  canvas.addEventListener('pointercancel', soltar);

  // ---------- resposta escolhida ----------

  const cabeFila = () => fila.n * (fila.w + fila.vao) <= W - 40;

  function filtrar(partida: string | null) {
    medir(); // o texto do centro mudou de altura
    const ida = cartas.filter((c) => c.k > 0);
    ida.forEach((c) => gsap.to(c, { k: 0, duration: 0.8, ease: 'power3.inOut', overwrite: true }));
    gsap.to(est, { filtro: partida ? 1 : 0, duration: 0.9, ease: 'power2.inOut', overwrite: 'auto' });
    fila.n = 0;
    if (!partida) return;
    const escolhidas = dados.flatMap((d, proj) => {
      if (d.partida !== partida) return [];
      // a primeira tela de cada projeto, na cópia que está mais perto da frente
      return [cartas.filter((c) => c.proj === proj && c.tela === 0).sort((a, b) => longeDaFrente(a) - longeDaFrente(b))[0]];
    });
    fila.n = escolhidas.length;
    fila.foco = fila.alvo = cabeFila() ? (fila.n - 1) / 2 : W < 760 ? 0 : 1; // sobrou projeto: começa mostrando vizinho dos dois lados
    escolhidas.forEach((c, i) => {
      c.vaga = i;
      gsap.to(c, { k: 1, duration: 1.25, delay: 0.1 + i * 0.09, ease: 'power3.inOut', overwrite: true });
    });
  }

  // ---------- voo até a história ----------

  let escolhida: Carta | null = null;
  let viagem: gsap.core.Timeline | null = null;

  /** Solta o canvas do palco, para a carta passar por cima do véu da história. */
  function erguer(sim: boolean) {
    if (sim === solto) return;
    if (sim) {
      alturaFixa = palco.getBoundingClientRect().top;
      solto = true;
      canvas.classList.add('esp-solta');
      document.body.append(canvas);
    } else {
      solto = false;
      canvas.classList.remove('esp-solta');
      palco.prepend(canvas);
      ultimaRolagem = window.scrollY;
    }
  }

  const acharPorProjeto = (slug: string, tela: number) => {
    const proj = dados.findIndex((d) => d.slug === slug);
    const deste = cartas.filter((c) => c.proj === proj);
    return deste.find((c) => c.k > 0.5)
      ?? deste.filter((c) => c.tela === tela).sort((a, b) => longeDaFrente(a) - longeDaFrente(b))[0];
  };

  return {
    get noLugar() { return visivel; },
    get filaSobra() { return fila.n > 0 && !cabeFila(); },
    filtrar,
    /** A carta escolhida voa até `rect` (px da janela) e vira a tela da história. */
    voar(slug: string, rect: Retangulo) {
      const c = escolhida && dados[escolhida.proj].slug === slug ? escolhida : acharPorProjeto(slug, 0);
      escolhida = c;
      alvo = rect;
      sobre = null;
      mouse.dentro = false;
      canvas.classList.remove('sobre-carta');
      aoPairar(null);
      dormindo = false;
      ligar();
      viagem?.kill();
      // a pergunta e as outras cartas somem antes de o canvas subir, para nada passar por cima do texto
      viagem = gsap.timeline()
        .to(centro, { opacity: 0, duration: 0.3 }, 0)
        .to(est, { abre: 1, duration: 0.6, ease: 'power2.out' }, 0)
        .to(c, { f: 1, duration: 0.95, ease: 'power3.inOut' }, 0)
        .call(() => erguer(true), undefined, 0.4);
      return viagem;
    },
    /** Pausa com a história aberta: a imagem de verdade já está no lugar da carta. */
    descansar() { canvas.style.visibility = 'hidden'; dormindo = true; desligar(); },
    /** Volta da história: a carta do projeto que estava aberto sai de `rect` e retoma o lugar dela. */
    pousar(slug: string, tela: number, rect: Retangulo) {
      viagem?.kill();
      const aterrissando = cartas.find((c) => c.f > 0 && c.f < 1)?.f ?? 1; // fechou no meio da ida
      cartas.forEach((c) => { c.f = 0; });
      const c = escolhida && dados[escolhida.proj].slug === slug && escolhida.tela === tela ? escolhida : acharPorProjeto(slug, tela);
      escolhida = c;
      // a carta volta para um lugar à vista: a curva anda até ela ficar perto da frente
      if (c.k < 0.5 && longeDaFrente(c) > 1.2) andar += ((VOLTA / passo) * 0.5 + 1) - naCurva(c);
      c.f = aterrissando;
      c.nit = 1;
      est.abre = 1;
      gsap.set(centro, { opacity: 0 });
      alvo = rect;
      dormindo = false;
      canvas.style.visibility = '';
      vel = 1.5;
      erguer(true);
      ligar();
      viagem = gsap.timeline({ onComplete: () => { alvo = null; escolhida = null; } })
        .to(c, { f: 0, duration: 0.95, ease: 'power3.inOut' }, 0)
        .call(() => erguer(false), undefined, 0.46)
        .to(est, { abre: 0, duration: 0.8, ease: 'power2.out' }, 0.46)
        .to(centro, { opacity: 1, duration: 0.45, clearProps: 'opacity' }, 0.5);
    },
    /** Fecha sem voo (a espiral não está à vista). */
    soltarTudo() {
      viagem?.kill();
      gsap.set(centro, { clearProps: 'opacity' });
      cartas.forEach((c) => { c.f = 0; });
      est.abre = 0;
      escolhida = alvo = null;
      dormindo = false;
      canvas.style.visibility = '';
      erguer(false);
      ligar();
    },
    iniciar() {
      medir();
      new ResizeObserver(() => { medir(); if (est.filtro && !arrasto) fila.alvo = cabeFila() ? (fila.n - 1) / 2 : min(fila.alvo, fila.n - 1); }).observe(palco);
      new IntersectionObserver(([e]) => { visivel = e.isIntersecting; if (visivel) ligar(); else if (!solto) desligar(); }).observe(palco);
      document.addEventListener('visibilitychange', () => (document.hidden ? desligar() : ligar()));
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); acabou = true; desligar(); viagem?.kill(); erguer(false); gsap.set(centro, { clearProps: 'opacity' }); palco.dispatchEvent(new Event('kb:sem3d')); });
      gsap.to(est, { forma: 1, duration: 1.9, ease: 'power3.out' });
      carregar();
    },
  };

  // ---------- telas dos projetos ----------

  /** Tela do projeto com a faixa do nome embaixo, pronta para virar textura. */
  function pintar(img: HTMLImageElement, d: DadosCarta, largura: number) {
    const tela = document.createElement('canvas');
    const e = largura / LARGURA;
    tela.width = largura;
    tela.height = round(ALTURA * e);
    const x = tela.getContext('2d')!;
    x.scale(e, e);
    x.fillStyle = '#191626';
    x.fillRect(0, 0, LARGURA, ALTURA);
    x.drawImage(img, 0, 0, LARGURA, TELA);
    const meio = TELA + (ALTURA - TELA) / 2 + 2;
    x.textBaseline = 'middle';
    x.fillStyle = '#ece8f5';
    x.font = '400 38px "Unbounded Variable", system-ui, sans-serif';
    x.fillText(d.nome, 36, meio);
    x.textAlign = 'right';
    x.fillStyle = '#b3a6d0';
    x.font = '500 29px "Instrument Sans Variable", system-ui, sans-serif';
    x.fillText(d.tipo, LARGURA - 36, meio);
    return tela;
  }

  async function carregar() {
    await Promise.all(['400 38px "Unbounded Variable"', '500 29px "Instrument Sans Variable"'].map((f) => document.fonts.load(f, 'Ação')))
      .catch(() => {});
    const px = max((w * P) / (P - R), fila.w) * min(window.devicePixelRatio || 1, dprMax);
    const largura = px > 760 ? 960 : px > 500 ? 768 : 512;
    // primeiro as cartas que já estão na frente
    const pedidos = [...new Set([...cartas].sort((a, b) => longeDaFrente(a) - longeDaFrente(b)).map((c) => c.tex))];
    const baixar = async () => {
      for (let tex = pedidos.shift(); tex !== undefined; tex = pedidos.shift()) {
        const d = dados[Math.floor(tex / nTelas)];
        const img = new Image();
        img.src = d.telas[tex % nTelas];
        try { await img.decode(); } catch { continue; } // sem a imagem, a carta segue em blocos
        await new Promise((ok) => requestAnimationFrame(ok));
        if (acabou) return;
        cena!.enviar(tex, pintar(img, d, largura));
      }
    };
    await Promise.all([baixar(), baixar(), baixar(), baixar()]);
  }
}
export type CenaEspiral = NonNullable<ReturnType<typeof criarCena>>;
