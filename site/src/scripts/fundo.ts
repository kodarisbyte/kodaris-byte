import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// ===================================================================
// Fundo da página: granulação + grade de pontos (CSS), aurora roxa que
// muda de lugar com a rolagem e um campo de bytes com profundidade
// ===================================================================

const reduz = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function iniciarFundo() {
  const fundo = document.querySelector<HTMLElement>('.fundo');
  if (!fundo) return;
  iniciarAurora(fundo);
  const campo = iniciarCampoDeBytes(fundo.querySelector('.fundo-bytes'));
  campo.ligar(true);
  // com a página coberta (história de um projeto aberta), o campo para de desenhar
  window.addEventListener('kb:fundo', (e) => campo.pausar(!(e as CustomEvent<boolean>).detail));
}

// Aurora: 3 manchas fixas que mudam de lugar conforme a rolagem
function iniciarAurora(fundo: HTMLElement) {
  const [m1, m2, m3] = gsap.utils.toArray<HTMLElement>('.mancha', fundo);
  if (!m1 || !m2 || !m3) return;
  // posição de cada mancha (em vw/vh) em cada trecho da página: hero → serviços → projetos → processo → vídeos → contato
  const passos: [number, number, number][][] = [
    [[70, 10, 1], [-10, 60, 0.6], [40, 110, 0.5]],
    [[-15, 20, 0.9], [65, 55, 0.8], [20, 90, 0.5]],
    [[60, -10, 0.8], [-10, 50, 1], [70, 80, 0.6]],
    [[10, 10, 0.7], [70, 40, 0.7], [30, 85, 0.9]],
    [[55, 25, 1], [-5, 0, 0.5], [15, 70, 0.8]],
    [[30, 30, 1.1], [75, 70, 0.8], [-10, 75, 0.7]],
  ];
  const set = (passo: number) => [m1, m2, m3].map((m, i) => ({ m, x: `${passos[passo][i][0]}vw`, y: `${passos[passo][i][1]}vh`, s: passos[passo][i][2] }));
  set(0).forEach(({ m, x, y, s }) => gsap.set(m, { x, y, scale: s }));
  if (reduz()) return;
  const tl = gsap.timeline({ scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 1.5 } });
  for (let p = 1; p < passos.length; p++) {
    set(p).forEach(({ m, x, y, s }) => tl.to(m, { x, y, scale: s, ease: 'sine.inOut', duration: 1 }, p - 1));
  }
  // leve "respiração" independente da rolagem
  gsap.to(fundo.querySelector('.fundo-aurora'), { opacity: 0.75, duration: 5, yoyo: true, repeat: -1, ease: 'sine.inOut' });
}

// Bytes: quadradinhos espalhados com profundidade (os mais "perto" andam mais na rolagem)
function iniciarCampoDeBytes(canvas: HTMLCanvasElement | null) {
  if (!canvas) return { ligar: () => {}, pausar: () => {} };
  const ctx = canvas.getContext('2d')!;
  let w = 0, h = 0, dpr = 1;
  let pontos: { x: number; y: number; z: number; t: number }[] = [];
  let ligado = false;
  let pausado = false;
  let raf = 0;

  const montar = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round((w * h) / (w < 760 ? 9000 : 4500));
    pontos = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, z: 0.15 + Math.random() * 0.85, t: Math.random() * Math.PI * 2 }));
  };

  const desenhar = (tempo: number) => {
    ctx.clearRect(0, 0, w, h);
    const rol = window.scrollY;
    // no hero o K de bytes é o destaque: o campo só aparece depois de sair dele
    const entrada = Math.min(1, Math.max(0, (rol - h * 0.3) / (h * 0.5)));
    if (entrada === 0) return;
    const parado = reduz();
    for (const p of pontos) {
      const y = (((p.y - rol * p.z * 0.35) % h) + h) % h;
      const brilho = parado ? 0.5 : 0.5 + 0.5 * Math.sin(tempo / 900 + p.t);
      const lado = 1 + p.z * 2.2;
      ctx.fillStyle = `rgba(190, 160, 240, ${(0.1 + 0.32 * p.z) * (0.4 + 0.6 * brilho) * entrada})`;
      ctx.fillRect(p.x, y, lado, lado);
    }
  };

  const loop = (t: number) => { desenhar(t); raf = requestAnimationFrame(loop); };
  const pausar = (sim: boolean) => {
    pausado = sim;
    if (!ligado || reduz()) return;
    cancelAnimationFrame(raf);
    if (!sim && !document.hidden) raf = requestAnimationFrame(loop);
  };
  const ligar = (sim: boolean) => {
    ligado = sim;
    cancelAnimationFrame(raf);
    if (!sim) { ctx.clearRect(0, 0, w, h); return; }
    if (!w) montar();
    if (reduz()) { desenhar(0); window.addEventListener('scroll', () => ligado && desenhar(0), { passive: true }); }
    else raf = requestAnimationFrame(loop);
  };
  window.addEventListener('resize', () => { montar(); if (ligado) desenhar(performance.now()); });
  document.addEventListener('visibilitychange', () => {
    if (!ligado || reduz()) return;
    cancelAnimationFrame(raf);
    if (!document.hidden && !pausado) raf = requestAnimationFrame(loop);
  });
  return { ligar, pausar };
}
