import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

gsap.registerPlugin(ScrollTrigger, SplitText);

const reduzMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const temMouse = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

export function iniciarAnimacoes() {
  // dentro do notebook a página está transformada: quando o site sai do palco, as posições se recalculam
  window.addEventListener('kb:palco-fim', () => requestAnimationFrame(() => ScrollTrigger.refresh()), { once: true });
  iniciarRolagemSuave();
  iniciarAura();
  iniciarTitulos();
  iniciarProcesso();
  iniciarServicos();
  iniciarNotebook();
  iniciarVideos();
  iniciarRevelar();
  iniciarMoedaHover();
  iniciarBotoesMagneticos();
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
  // a página do case em 3D já conduz a própria rolagem (scripts/espiral/caso.ts)
  if (reduzMovimento() || document.querySelector('.cp-caso.caso')) return;
  // âncoras: o Lenis já respeita o scroll-padding-top do CSS (altura do topo)
  const lenis = new Lenis({ autoRaf: false, lerp: 0.1, anchors: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  // quem abre uma janela por cima da página avisa para ela parar (detail: true = pode rolar)
  window.addEventListener('kb:rolagem', (e) => { (e as CustomEvent<boolean>).detail ? lenis.start() : lenis.stop(); });
  // quem precisa levar a página até um elemento pede por aqui (detail: o elemento)
  window.addEventListener('kb:ir', (e) => { e.preventDefault(); lenis.scrollTo((e as CustomEvent<HTMLElement>).detail); });
  // na abertura em palco (scripts/hero/palco.ts) a página não rola até o site sair do notebook
  if (document.documentElement.classList.contains('palco')) {
    lenis.stop();
    window.addEventListener('kb:palco-fim', () => lenis.start(), { once: true });
  }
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
    if (document.documentElement.classList.contains('palco') || gsap.isTweening(moeda)) return;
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

