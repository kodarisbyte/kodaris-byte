import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

gsap.registerPlugin(ScrollTrigger, SplitText);

const reduzMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const temMouse = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

export function iniciarAnimacoes() {
  iniciarRolagemSuave();
  iniciarBytes();
  iniciarAura();
  iniciarDigitacao();
  iniciarTitulos();
  iniciarProcesso();
  iniciarServicos();
  iniciarNotebook();
  iniciarVideos();
  iniciarEquipe();
  iniciarRevelar();
  iniciarMoedaHover();
  iniciarBotoesMagneticos();
}

/** Roda quando o hero aparece: depois da intro (evento kb:hero) ou logo, sem intro. */
function quandoHeroAparecer(fn: () => void) {
  if (document.documentElement.classList.contains('com-intro')) window.addEventListener('kb:hero', fn, { once: true });
  else window.setTimeout(fn, 150);
}

// ===================================================================
// Hero: "bytes" (quadradinhos) que se juntam formando o K e fogem do mouse
// ===================================================================

// Mesmo contorno do K da marca (public/media/logo-k.svg), em coordenadas do desenho original.
const K: [number, number][] = [
  [328, 314], [421, 251], [421, 456], [345, 532], [345, 558], [354, 558], [602, 308], [736, 308],
  [484, 553], [509, 553], [542, 520], [549, 520], [750, 724], [618, 724], [427, 527], [421, 527],
  [421, 697], [328, 770],
];
const K_X = 328, K_Y = 251, K_W = 422, K_H = 519;

function dentroDoK(x: number, y: number) {
  let dentro = false;
  for (let i = 0, j = K.length - 1; i < K.length; j = i++) {
    const [xi, yi] = K[i], [xj, yj] = K[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

interface Byte {
  hx: number; hy: number; // lugar no K
  x: number; y: number;
  vx: number; vy: number;
  t: number;              // tamanho
  a: number;              // brilho (0..1)
  atraso: number;         // quando começa a ir para o K (s)
  fase: number;
}

function iniciarBytes() {
  const hero = document.querySelector<HTMLElement>('.hero');
  const canvas = document.querySelector<HTMLCanvasElement>('.hero-bytes');
  const ctx = canvas?.getContext('2d');
  if (!hero || !canvas || !ctx) return;

  const parado = reduzMovimento();
  let bytes: Byte[] = [];
  let w = 0, h = 0, dpr = 1;
  let inicio = 0;           // ms em que a montagem começou (0 = ainda não)
  let rodando = false;
  let visivel = true;
  const mouse = { x: -9999, y: -9999 };

  /** Posiciona o K: à direita no desktop, no alto e mais discreto no celular. */
  const montar = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = hero.clientWidth;
    h = hero.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;

    const estreito = w < 760;
    const altura = estreito ? Math.min(h * 0.34, w * 0.62) : Math.min(h * 0.6, w * 0.34);
    const escala = altura / K_H;
    const cx = estreito ? w * 0.62 : w * 0.76;
    const cy = estreito ? h * 0.3 : h * 0.41;
    const ox = cx - (K_W * escala) / 2;
    const oy = cy - altura / 2;

    // grade de pontos dentro do K; o passo cresce em telas pequenas para manter o número de bytes baixo
    const passo = Math.max(7, altura / (estreito ? 34 : 48));
    const antigos = bytes;
    bytes = [];
    let i = 0;
    for (let y = oy; y < oy + altura; y += passo) {
      for (let x = ox; x < ox + K_W * escala; x += passo) {
        if (!dentroDoK(K_X + (x - ox) / escala, K_Y + (y - oy) / escala)) continue;
        const velho = antigos[i++];
        bytes.push({
          hx: x, hy: y,
          x: velho ? velho.x : Math.random() * w,
          y: velho ? velho.y : Math.random() * h,
          vx: 0, vy: 0,
          t: passo * (0.32 + Math.random() * 0.22),
          a: 0.35 + Math.random() * 0.65,
          atraso: Math.random() * 0.9 + ((x - ox) / (K_W * escala)) * 0.5,
          fase: Math.random() * Math.PI * 2,
        });
      }
    }
    if (parado) bytes.forEach((b) => { b.x = b.hx; b.y = b.hy; });
  };

  const desenhar = (agora: number) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const s = inicio ? (agora - inicio) / 1000 : -1;
    for (const b of bytes) {
      if (!parado) {
        if (s >= b.atraso) {
          // mola até o lugar no K + leve respiração
          const respira = Math.sin(agora / 900 + b.fase) * 0.6;
          b.vx += (b.hx + respira - b.x) * 0.045;
          b.vy += (b.hy - respira - b.y) * 0.045;
        } else {
          // antes de montar: flutua devagar
          b.vx += Math.sin(agora / 1300 + b.fase) * 0.02;
          b.vy += Math.cos(agora / 1500 + b.fase) * 0.02;
        }
        // foge do mouse
        const dx = b.x - mouse.x, dy = b.y - mouse.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 110 * 110) {
          const d = Math.sqrt(d2) || 1;
          const f = (1 - d / 110) * 3.2;
          b.vx += (dx / d) * f;
          b.vy += (dy / d) * f;
        }
        b.vx *= 0.84;
        b.vy *= 0.84;
        b.x += b.vx;
        b.y += b.vy;
      }
      const surgir = parado ? 1 : Math.min(1, Math.max(0, (s - b.atraso * 0.5) / 0.6));
      const pisca = parado ? 1 : 0.8 + Math.sin(agora / 700 + b.fase * 3) * 0.2;
      ctx.globalAlpha = b.a * surgir * pisca * (s < 0 ? 0 : 1);
      ctx.fillStyle = b.a > 0.85 ? '#d9ccf5' : '#aa88dd';
      ctx.fillRect(b.x - b.t / 2, b.y - b.t / 2, b.t, b.t);
    }
    ctx.globalAlpha = 1;
  };

  const quadro = (agora: number) => {
    if (!rodando) return;
    desenhar(agora);
    requestAnimationFrame(quadro);
  };
  const ligar = () => {
    if (rodando || parado || !visivel || document.hidden) return;
    rodando = true;
    requestAnimationFrame(quadro);
  };
  const desligar = () => { rodando = false; };

  const comecarMontagem = () => {
    if (inicio) return;
    inicio = performance.now();
    if (parado) desenhar(inicio);
    else ligar();
  };

  montar();
  let tResize = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(tResize);
    tResize = window.setTimeout(() => { montar(); if (parado && inicio) desenhar(performance.now()); }, 150);
  });

  if (!parado) {
    hero.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    });
    hero.addEventListener('pointerleave', () => { mouse.x = mouse.y = -9999; });
    new IntersectionObserver(([e]) => {
      visivel = e.isIntersecting;
      if (visivel && inicio) ligar(); else desligar();
    }).observe(hero);
    document.addEventListener('visibilitychange', () => (document.hidden ? desligar() : inicio && ligar()));
  }

  quandoHeroAparecer(comecarMontagem);
}

// ===================================================================
// "Como trabalhamos": linha que se preenche etapa por etapa ao rolar
// ===================================================================

function iniciarProcesso() {
  const secao = document.querySelector<HTMLElement>('#processo');
  const lista = document.querySelector<HTMLElement>('.etapas');
  if (!secao || !lista || reduzMovimento()) return; // sem animação: o CSS já mostra tudo preenchido
  const etapas = gsap.utils.toArray<HTMLElement>('.etapa', lista);

  const revelar = (etapa: HTMLElement) => {
    const tl = gsap.timeline({ paused: true });
    tl.fromTo(etapa.querySelector('.etapa-linha'), { scaleX: 0 }, { scaleX: 1, duration: 1, ease: 'none' }, 0)
      .fromTo(etapa.querySelector('.etapa-n'), { color: '#3a3352', scale: 0.85 }, { color: '#c8b8e8', scale: 1, duration: 0.35, ease: 'power2.out' }, 0.15)
      .fromTo(etapa.querySelectorAll('h3, p'), { opacity: 0.25, y: 10 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out', stagger: 0.1 }, 0.2);
    return tl;
  };

  const mm = gsap.matchMedia();

  // Desktop: a seção fica presa e as etapas deslizam na horizontal
  mm.add('(min-width: 1000px) and (min-height: 600px)', () => {
    secao.classList.add('processo-horizontal');
    lista.classList.add('animada');
    const wrap = lista.parentElement!;
    const distancia = () => {
      const cs = getComputedStyle(wrap);
      return Math.max(0, lista.scrollWidth - (wrap.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)));
    };
    const mover = gsap.to(lista, {
      x: () => -distancia(),
      ease: 'none',
      scrollTrigger: { trigger: secao, start: 'top top', end: () => `+=${distancia() * 1.2}`, pin: true, scrub: 0.8, invalidateOnRefresh: true },
    });
    etapas.forEach((etapa) => {
      const tl = revelar(etapa);
      ScrollTrigger.create({
        trigger: etapa,
        containerAnimation: mover,
        start: 'left 92%',
        end: 'left 40%',
        scrub: true,
        animation: tl,
      });
    });
    return () => {
      secao.classList.remove('processo-horizontal');
      lista.classList.remove('animada');
    };
  });

  // Celular/telas baixas: linha do processo preenchendo na vertical, como antes
  mm.add('(max-width: 999.98px), (max-height: 599.98px)', () => {
    lista.classList.add('animada');
    const tl = gsap.timeline({ scrollTrigger: { trigger: lista, start: 'top 82%', end: 'bottom 55%', scrub: 0.6 } });
    etapas.forEach((etapa, i) => tl.add(revelar(etapa).play(), i));
    return () => lista.classList.remove('animada');
  });
}

// ===================================================================
// Serviços: ícones que se desenham ao aparecer + brilho que segue o cursor
// ===================================================================

function iniciarServicos() {
  const linhas = gsap.utils.toArray<HTMLElement>('.servico');
  if (!linhas.length) return;

  if (!reduzMovimento()) {
    linhas.forEach((linha) => {
      const tracos = linha.querySelectorAll<SVGGeometryElement>('.servico-icone [data-traco]');
      tracos.forEach((t) => {
        const n = t.getTotalLength();
        gsap.set(t, { strokeDasharray: n, strokeDashoffset: n });
      });
      gsap.to(tracos, {
        strokeDashoffset: 0,
        duration: 1.1,
        ease: 'power2.inOut',
        stagger: 0.15,
        scrollTrigger: { trigger: linha, start: 'top 80%', once: true },
      });
    });
  }

  if (!temMouse() || reduzMovimento()) return;
  linhas.forEach((linha) => {
    const nome = linha.querySelector<HTMLElement>('.servico-nome');
    const moverNome = nome ? gsap.quickTo(nome, 'x', { duration: 0.6, ease: 'power3.out' }) : null;
    linha.addEventListener('pointermove', (e) => {
      const r = linha.getBoundingClientRect();
      const x = e.clientX - r.left;
      linha.style.setProperty('--mx', `${x}px`);
      linha.style.setProperty('--my', `${e.clientY - r.top}px`);
      moverNome?.((x / r.width - 0.5) * 12);
    });
    linha.addEventListener('pointerleave', () => moverNome?.(0));
  });
}

// ===================================================================
// Rolagem suave (Lenis) ligada ao relógio do GSAP, para o ScrollTrigger acompanhar
// ===================================================================

function iniciarRolagemSuave() {
  if (reduzMovimento()) return;
  // âncoras: o Lenis já respeita o scroll-padding-top do CSS (altura do topo)
  const lenis = new Lenis({ autoRaf: false, lerp: 0.1, anchors: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

// ===================================================================
// Aura do hero segue o mouse devagar
// ===================================================================

function iniciarAura() {
  const hero = document.querySelector<HTMLElement>('.hero');
  const aura = document.querySelector<HTMLElement>('.hero-aura');
  if (!hero || !aura || !temMouse() || reduzMovimento()) return;
  const irX = gsap.quickTo(aura, 'x', { duration: 2.2, ease: 'power3.out' });
  const irY = gsap.quickTo(aura, 'y', { duration: 2.2, ease: 'power3.out' });
  hero.addEventListener('pointermove', (e) => {
    const r = aura.getBoundingClientRect();
    // centro atual da aura sem o deslocamento já aplicado
    const cx = r.left + r.width / 2 - Number(gsap.getProperty(aura, 'x'));
    const cy = r.top + r.height / 2 - Number(gsap.getProperty(aura, 'y'));
    irX((e.clientX - cx) * 0.35);
    irY((e.clientY - cy) * 0.35);
  });
  hero.addEventListener('pointerleave', () => { irX(0); irY(0); });
}

// ===================================================================
// "software." aparece letra por letra, como num terminal
// ===================================================================

function iniciarDigitacao() {
  const alvo = document.querySelector<HTMLElement>('.digitar');
  if (!alvo || reduzMovimento()) return;
  const letras = Array.from(alvo.querySelectorAll<HTMLElement>('.letra'));
  const cursor = document.createElement('span');
  cursor.className = 'cursor-digitar';
  cursor.setAttribute('aria-hidden', 'true');

  quandoHeroAparecer(() => {
    const atraso = document.documentElement.classList.contains('com-intro') ? 450 : 250;
    window.setTimeout(() => {
      alvo.prepend(cursor);
      letras.forEach((letra, i) => {
        window.setTimeout(() => {
          letra.classList.add('vista');
          letra.after(cursor);
          if (i === letras.length - 1) {
            // pisca mais um pouco e some
            window.setTimeout(() => gsap.to(cursor, { opacity: 0, duration: 0.4, onComplete: () => cursor.remove() }), 2600);
          }
        }, i * 85 + Math.random() * 40);
      });
    }, atraso);
  });
}

// ===================================================================
// Títulos das seções sobem palavra por palavra ao entrar na tela
// ===================================================================

function iniciarTitulos() {
  if (reduzMovimento()) return;
  gsap.utils.toArray<HTMLElement>('.secao-titulo, .contato-titulo').forEach((titulo) => {
    SplitText.create(titulo, {
      type: 'words',
      mask: 'words',
      autoSplit: true,
      onSplit: (self) =>
        gsap.from(self.words, {
          yPercent: 110,
          duration: 0.9,
          ease: 'power4.out',
          stagger: 0.06,
          scrollTrigger: { trigger: titulo, start: 'top 88%', once: true },
        }),
    });
  });
}

// ===================================================================
// K do topo dá uma girada (moeda) quando o mouse passa
// ===================================================================

function iniciarMoedaHover() {
  const marca = document.querySelector<HTMLElement>('.marca');
  const moeda = document.querySelector<HTMLElement>('.marca-moeda');
  if (!marca || !moeda || !temMouse() || reduzMovimento()) return;
  marca.addEventListener('pointerenter', () => {
    if (document.documentElement.classList.contains('com-intro') || gsap.isTweening(moeda)) return;
    gsap.fromTo(
      moeda,
      { rotationY: 180, transformPerspective: 260 },
      { rotationY: 540, duration: 1, ease: 'power3.out', onComplete: () => { gsap.set(moeda, { clearProps: "transform" }); } }
    );
  });
}

// ===================================================================
// Botões puxam de leve na direção do cursor
// ===================================================================

function iniciarBotoesMagneticos() {
  if (!temMouse() || reduzMovimento()) return;
  gsap.utils.toArray<HTMLElement>('.btn').forEach((btn) => {
    // O retorno elástico usa overwrite e mata os quickTo; por isso eles são recriados
    // a cada entrada do mouse (antes, o efeito só funcionava na primeira vez).
    let irX: (v: number) => void = () => {};
    let irY: (v: number) => void = () => {};
    btn.addEventListener('pointerenter', () => {
      gsap.killTweensOf(btn, 'x,y');
      irX = gsap.quickTo(btn, 'x', { duration: 0.4, ease: 'power3.out' });
      irY = gsap.quickTo(btn, 'y', { duration: 0.4, ease: 'power3.out' });
    });
    btn.addEventListener('pointermove', (e) => {
      const r = btn.getBoundingClientRect();
      const x = Number(gsap.getProperty(btn, 'x'));
      const y = Number(gsap.getProperty(btn, 'y'));
      irX((e.clientX - (r.left - x + r.width / 2)) * 0.3);
      irY((e.clientY - (r.top - y + r.height / 2)) * 0.4);
    });
    btn.addEventListener('pointerleave', () => {
      gsap.to(btn, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)', overwrite: true });
    });
  });
}

// ===================================================================
// Projetos: notebook abre ao entrar na tela e as telas do sistema se alternam
// ===================================================================

function iniciarNotebook() {
  gsap.utils.toArray<HTMLElement>('.notebook').forEach((note) => {
    const tampa = note.querySelector<HTMLElement>('.notebook-tampa');
    const imgs = gsap.utils.toArray<HTMLElement>('.notebook-img', note);
    const abas = gsap.utils.toArray<HTMLElement>('.notebook-aba', note);
    if (!tampa || imgs.length < 2) return;

    let atual = 0;
    const mostrar = (i: number) => {
      if (i === atual) return;
      const antes = imgs[atual];
      atual = i;
      imgs.forEach((img) => img.classList.toggle('ativa', img === imgs[i]));
      abas.forEach((aba, k) => aba.classList.toggle('ativa', k === i));
      if (reduzMovimento()) return;
      gsap.fromTo(imgs[i], { opacity: 0, scale: 1.04 }, { opacity: 1, scale: 1, duration: 0.9, ease: 'power2.out', overwrite: true });
      gsap.to(antes, { opacity: 0, duration: 0.9, ease: 'power2.out', overwrite: true });
    };

    // abas clicáveis (também param a troca automática por um tempo)
    let relogio = 0;
    let pausadoAte = 0;
    abas.forEach((aba, i) => {
      aba.setAttribute('role', 'button');
      aba.tabIndex = 0;
      const escolher = () => { pausadoAte = Date.now() + 8000; mostrar(i); };
      aba.addEventListener('click', escolher);
      aba.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); escolher(); } });
    });

    tampa.addEventListener('click', () => { pausadoAte = Date.now() + 8000; mostrar((atual + 1) % imgs.length); });

    if (reduzMovimento()) return;
    const ligar = () => {
      if (relogio) return;
      relogio = window.setInterval(() => { if (Date.now() > pausadoAte) mostrar((atual + 1) % imgs.length); }, 3400);
    };
    const desligar = () => { window.clearInterval(relogio); relogio = 0; };
    ScrollTrigger.create({ trigger: note, start: 'top 85%', end: 'bottom 10%', onToggle: (st) => (st.isActive ? ligar() : desligar()) });

    // tampa "abre" ao entrar e o notebook sobe um pouco mais devagar que a página
    gsap.set(note, { perspective: 1400 });
    gsap.fromTo(tampa, { rotationX: -28, transformOrigin: '50% 100%', opacity: 0.4 }, {
      rotationX: 0, opacity: 1, ease: 'power2.out',
      scrollTrigger: { trigger: note, start: 'top 95%', end: 'top 45%', scrub: 0.6 },
    });
    gsap.fromTo(note, { y: 50 }, { y: -30, ease: 'none', scrollTrigger: { trigger: note, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
}

// ===================================================================
// Vídeos: tocam sem som quando aparecem e pausam quando saem da tela;
// o botão liga o áudio de um vídeo por vez (e o toca mesmo com movimento reduzido)
// ===================================================================

function iniciarVideos() {
  const figuras = gsap.utils.toArray<HTMLElement>('.celular');
  if (!figuras.length) return;
  const autoplay = !reduzMovimento();

  const itens = figuras.flatMap((fig) => {
    const video = fig.querySelector<HTMLVideoElement>('video');
    const botao = fig.querySelector<HTMLButtonElement>('.celular-som');
    const volume = fig.querySelector<HTMLInputElement>('.celular-volume');
    return video && botao && volume ? [{ video, botao, volume, visivel: false }] : [];
  });

  const tocar = (v: HTMLVideoElement) => { v.play().catch(() => {}); };
  const setSom = (item: (typeof itens)[number], ligado: boolean) => {
    item.video.muted = !ligado;
    item.volume.hidden = !ligado;
    item.botao.setAttribute('aria-pressed', String(ligado));
    const titulo = item.video.getAttribute('aria-label') ?? '';
    item.botao.setAttribute('aria-label', `${ligado ? 'Desativar' : 'Ativar'} som: ${titulo}`);
  };

  const obs = new IntersectionObserver((entradas) => {
    for (const e of entradas) {
      const item = itens.find((i) => i.video === e.target);
      if (!item) continue;
      item.visivel = e.isIntersecting;
      if (!e.isIntersecting) {
        item.video.pause();
        setSom(item, false);
      } else if (autoplay) {
        tocar(item.video);
      }
    }
  }, { threshold: 0.5 });

  for (const item of itens) {
    obs.observe(item.video);
    // trilhas são altas: começa em 35% e o usuário ajusta no controle
    item.video.volume = Number(item.volume.value);
    item.video.addEventListener('click', () => item.botao.click());
    item.volume.addEventListener('input', () => { item.video.volume = Number(item.volume.value); });
    item.botao.addEventListener('click', () => {
      const ligar = item.video.muted;
      if (ligar) for (const outro of itens) if (outro !== item) setSom(outro, false);
      setSom(item, ligar);
      if (ligar) tocar(item.video);
      else if (!autoplay) item.video.pause();
    });
  }

  document.addEventListener('visibilitychange', () => {
    for (const item of itens) {
      if (document.hidden) item.video.pause();
      else if (item.visivel && (autoplay || !item.video.muted)) tocar(item.video);
    }
  });
}

// ===================================================================
// Elementos .revelar sobem e aparecem ao entrar na tela (páginas de case)
// ===================================================================

function iniciarRevelar() {
  if (reduzMovimento()) return;
  gsap.utils.toArray<HTMLElement>('.revelar').forEach((el) => {
    gsap.from(el, { y: 40, opacity: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
  });
}

// ===================================================================
// "Quem faz": cards sobem, a foto se monta a partir de bytes (como o K do hero),
// etiquetas pulam uma a uma; no mouse, brilho + leve inclinação 3D; K da marca ao fundo
// ===================================================================

/** Grade de "bytes" sobre a foto que some em ordem aleatória conforme p vai de 0 a 1. */
function bytesDaFoto(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  const n = 11;
  const ordem = Array.from({ length: n * n }, () => Math.random());
  const cores = Array.from({ length: n * n }, () => (Math.random() > 0.7 ? '#d9ccf5' : Math.random() > 0.5 ? '#aa88dd' : '#6c4bd1'));
  const montar = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
  };
  const desenhar = (p: number) => {
    if (!ctx) return;
    const w = canvas.width, h = canvas.height, lado = w / n;
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < n * n; i++) {
      // cada byte some numa janela de 25% a partir do seu sorteio
      const v = 1 - Math.min(1, Math.max(0, (p - ordem[i] * 0.75) / 0.25));
      if (v <= 0) continue;
      const t = lado * (0.55 + 0.45 * v);
      const x = (i % n) * lado + (lado - t) / 2, y = Math.floor(i / n) * lado + (lado - t) / 2;
      ctx.globalAlpha = v;
      ctx.fillStyle = cores[i];
      ctx.fillRect(x, y, t, t);
    }
  };
  montar();
  desenhar(0);
  return { desenhar };
}

function iniciarEquipe() {
  const secao = document.querySelector<HTMLElement>('#equipe');
  const lista = secao?.querySelector<HTMLElement>('.equipe');
  if (!secao || !lista) return;
  const cards = gsap.utils.toArray<HTMLElement>('.pessoa', lista);

  // brilho que segue o cursor e inclinação 3D (só com mouse)
  if (temMouse() && !reduzMovimento()) {
    cards.forEach((card) => {
      gsap.set(card, { transformPerspective: 900 });
      const rx = gsap.quickTo(card, 'rotationX', { duration: 0.5, ease: 'power3.out' });
      const ry = gsap.quickTo(card, 'rotationY', { duration: 0.5, ease: 'power3.out' });
      const sobe = gsap.quickTo(card, 'y', { duration: 0.5, ease: 'power3.out' });
      const foto = card.querySelector<HTMLElement>('.pessoa-foto');
      const fx = foto ? gsap.quickTo(foto, 'x', { duration: 0.6, ease: 'power3.out' }) : null;
      const fy = foto ? gsap.quickTo(foto, 'y', { duration: 0.6, ease: 'power3.out' }) : null;
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        card.style.setProperty('--mx', `${e.clientX - r.left}px`);
        card.style.setProperty('--my', `${e.clientY - r.top}px`);
        rx(-py * 8); ry(px * 8); sobe(-6);
        fx?.(px * 10); fy?.(py * 10);
      });
      card.addEventListener('pointerleave', () => { rx(0); ry(0); sobe(0); fx?.(0); fy?.(0); });
    });
  }

  if (reduzMovimento()) return; // sem animação: o CSS mostra tudo pronto

  // K da marca ao fundo: sobe mais devagar que a página e gira um pouco
  const k = secao.querySelector<HTMLElement>('.equipe-k');
  if (k) gsap.fromTo(k, { yPercent: 18, rotation: -8 }, { yPercent: -18, rotation: 6, ease: 'none', scrollTrigger: { trigger: secao, start: 'top bottom', end: 'bottom top', scrub: true } });

  lista.classList.add('equipe-animada');
  cards.forEach((card, i) => {
    const canvas = card.querySelector<HTMLCanvasElement>('.pessoa-bytes');
    const bytes = canvas ? bytesDaFoto(canvas) : null;
    const prog = { p: 0 };
    const tl = gsap.timeline({ delay: i * 0.18, scrollTrigger: { trigger: lista, start: 'top 80%', once: true } });
    tl.from(card, { y: 70, opacity: 0, duration: 0.9, ease: 'power3.out' })
      .from(card.querySelector('.pessoa-foto'), { scale: 0.6, rotation: -90, duration: 0.9, ease: 'back.out(1.6)' }, 0.1)
      .to(prog, { p: 1, duration: 1.1, ease: 'power1.inOut', onUpdate: () => bytes?.desenhar(prog.p), onComplete: () => canvas?.remove() }, 0.35)
      .from(card.querySelectorAll('.pessoa-nome, .pessoa-papel'), { y: 16, opacity: 0, duration: 0.6, ease: 'power3.out', stagger: 0.08 }, 0.5)
      .from(card.querySelectorAll('.pessoa-areas li'), { scale: 0.6, opacity: 0, duration: 0.45, ease: 'back.out(2.2)', stagger: 0.06 }, 0.75)
      .from(card.querySelector('.pessoa-links'), { opacity: 0, y: 8, duration: 0.5, ease: 'power2.out' }, 1.05);
  });
}
