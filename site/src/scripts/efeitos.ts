import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// ===================================================================
// Efeitos: cases empilhados, faixa gigante, rodapé com a marca e cursor.
// Cada um só age se o elemento existir na página.
// ===================================================================

const reduz = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const temMouse = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

export function iniciarEfeitos() {
  const html = document.documentElement;
  for (const e of ['pilha', 'faixa', 'rodape', 'cursor']) html.classList.add(`efeito-${e}`);
  iniciarPilha();
  iniciarFaixa();
  iniciarRodape();
  iniciarCursor();
  ScrollTrigger.sort(); // o pin do "Como trabalhamos" desloca o que vem depois
  ScrollTrigger.refresh();
  irParaAncora();
}

// Chegando de outra página com #âncora (ex.: "Todos os projetos"): o navegador pula antes
// das animações montarem a página, então a posição é corrigida depois do refresh.
function irParaAncora() {
  const alvo = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  if (alvo) requestAnimationFrame(() => alvo.scrollIntoView({ behavior: 'instant' }));
}

// 1 · Cases empilhados: cada case gruda no topo e o próximo sobe por cima;
// o de trás encolhe e escurece. Só em telas grandes o bastante.
function iniciarPilha() {
  const mm = gsap.matchMedia();
  mm.add('(min-width: 1000px) and (min-height: 640px)', () => {
    document.documentElement.classList.add('pilha-ativa');
    const cases = gsap.utils.toArray<HTMLElement>('.case');
    cases.forEach((c, i) => {
      const proximo = cases[i + 1];
      if (!proximo || reduz()) return;
      gsap.to(c, {
        scale: 0.92,
        '--escurece': 0.55,
        ease: 'none',
        scrollTrigger: { trigger: proximo, start: 'top bottom', end: 'top 30%', scrub: true },
      });
    });
    return () => document.documentElement.classList.remove('pilha-ativa');
  });
}

// 2 · Faixa gigante: corre sozinha, acelera com a rolagem e inverte ao subir
function iniciarFaixa() {
  const trilho = document.querySelector<HTMLElement>('.faixa-trilho');
  if (!trilho) return;
  if (reduz()) return;
  const copia = trilho.firstElementChild as HTMLElement;
  let largura = copia.offsetWidth;
  let x = 0;
  let direcao = -1;
  let extra = 0;
  window.addEventListener('resize', () => { largura = copia.offsetWidth; });
  const passagem = ScrollTrigger.create({
    trigger: '.faixa',
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: (st) => {
      direcao = st.direction === 1 ? -1 : 1;
      extra = Math.min(Math.abs(st.getVelocity()) / 120, 18);
    },
  });
  gsap.ticker.add((_t, dt) => {
    if (!passagem.isActive) return; // fora da tela, mexer nela faz o navegador refazer a página toda a cada quadro
    extra *= 0.94;
    x += direcao * (0.9 + extra) * (dt / 16.67);
    if (x <= -largura) x += largura;
    if (x > 0) x -= largura;
    trilho.style.transform = `translate3d(${x}px,0,0)`;
  });
}

// 3 · Rodapé: "KODARIS BYTE" ocupando a largura, letras subindo ao chegar no fim
function iniciarRodape() {
  const marca = document.querySelector<HTMLElement>('.rodape-marca');
  if (!marca) return;
  const ajustar = () => {
    marca.style.fontSize = '100px';
    const pai = marca.parentElement!;
    const cs = getComputedStyle(pai);
    const alvo = pai.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    marca.style.fontSize = `${(100 * alvo) / marca.scrollWidth}px`;
  };
  ajustar();
  document.fonts?.ready.then(ajustar);
  window.addEventListener('resize', ajustar);
  if (reduz()) return;
  gsap.from(marca.querySelectorAll('.letra-rodape'), {
    yPercent: 110,
    ease: 'power3.out',
    stagger: 0.04,
    scrollTrigger: { trigger: '.rodape', start: 'top 95%', end: 'bottom bottom', scrub: 1 },
  });
}

// 4 · Cursor: ponto que acompanha o mouse sem atraso e mostra um rótulo
function iniciarCursor() {
  if (!temMouse() || reduz()) return;
  document.documentElement.classList.add('cursor-ativo');
  const cursor = document.createElement('div');
  cursor.className = 'cursor';
  cursor.innerHTML = '<span class="cursor-rotulo"></span>';
  document.body.append(cursor);
  const rotulo = cursor.firstElementChild as HTMLElement;
  const mover = (x: number, y: number) => { cursor.style.transform = `translate3d(${x}px, ${y}px, 0) scale(var(--escala, 1))`; };

  const rotulos: [string, string][] = [
    ['.palco-3d.pronto', 'Entrar'],
    ['.notebook-tampa', 'Próxima'],
    ['.celular-video, .sn-cel', 'Som'],
    ['.equipe-foto', 'Abrir'],
    ['.caso .hist-janela', 'Girar'],
    ['.cp-caso .hist-janela', ''],
    ['.ficha-tampa, .hist-palco .hist-janela', 'Próxima'],
    ['.esp-tela.sobre-carta', 'Abrir'],
    ['a, button, [role="button"], input', ''],
  ];
  let estado = '';
  let x = 0, y = 0;
  const avaliar = (alvo: Element) => {
    const achado = rotulos.find(([sel]) => alvo.closest(sel));
    const novo = achado ? (achado[1] ? `rotulo:${achado[1]}` : 'link') : '';
    if (novo === estado) return;
    estado = novo;
    cursor.classList.toggle('cursor-link', novo === 'link');
    cursor.classList.toggle('cursor-com-rotulo', novo.startsWith('rotulo:'));
    rotulo.textContent = novo.startsWith('rotulo:') ? novo.slice(7) : '';
  };
  window.addEventListener('pointermove', (e) => {
    x = e.clientX; y = e.clientY;
    mover(x, y);
    cursor.classList.add('visivel');
    avaliar(e.target as Element);
  });
  // a tela mudou debaixo do mouse parado (ex.: abriu uma janela): confere o que está ali agora
  window.addEventListener('kb:cursor', () => avaliar(document.elementFromPoint(x, y) ?? document.body));
  document.addEventListener('pointerleave', () => cursor.classList.remove('visivel'));
  window.addEventListener('pointerdown', () => gsap.to(cursor, { '--escala': 0.8, duration: 0.15 }));
  window.addEventListener('pointerup', () => gsap.to(cursor, { '--escala': 1, duration: 0.3, ease: 'back.out(3)' }));
}
