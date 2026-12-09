import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// ===================================================================
// Efeitos EM TESTE: ?efeitos=pilha,faixa,rodape,cursor
// Sem o parâmetro nada muda. Uma barra no rodapé liga/desliga cada um
// (recarrega a página, porque pilha e faixa mexem no layout).
// ===================================================================

const EFEITOS = [
  { id: 'pilha', nome: '1 · Cases empilhados' },
  { id: 'faixa', nome: '2 · Faixa' },
  { id: 'rodape', nome: '3 · Rodapé' },
  { id: 'cursor', nome: '4 · Cursor' },
] as const;
type Efeito = (typeof EFEITOS)[number]['id'];

const reduz = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const temMouse = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

export function iniciarEfeitos() {
  const param = new URLSearchParams(location.search).get('efeitos');
  if (param === null) return;
  const ligados = new Set(param.split(',').filter((e): e is Efeito => EFEITOS.some((x) => x.id === e)));
  const html = document.documentElement;
  for (const e of ligados) html.classList.add(`efeito-${e}`);

  if (ligados.has('pilha')) iniciarPilha();
  if (ligados.has('faixa')) iniciarFaixa();
  if (ligados.has('rodape')) iniciarRodape();
  if (ligados.has('cursor')) iniciarCursor();
  ScrollTrigger.refresh();

  // barra de teste
  const barra = document.createElement('div');
  barra.className = 'teste-barra';
  barra.innerHTML = '<span>Efeitos</span>' + EFEITOS.map((e) => `<button type="button" data-id="${e.id}" aria-pressed="${ligados.has(e.id)}">${e.nome}</button>`).join('');
  barra.addEventListener('click', (ev) => {
    const id = (ev.target as HTMLElement).closest('button')?.dataset.id as Efeito | undefined;
    if (!id) return;
    if (ligados.has(id)) ligados.delete(id); else ligados.add(id);
    const url = new URL(location.href);
    url.searchParams.set('efeitos', [...ligados].join(','));
    sessionStorage.setItem('kb-rolagem', String(window.scrollY));
    location.href = url.toString();
  });
  document.body.append(barra);
  const antes = sessionStorage.getItem('kb-rolagem');
  if (antes) { sessionStorage.removeItem('kb-rolagem'); requestAnimationFrame(() => window.scrollTo(0, Number(antes))); }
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
  ScrollTrigger.create({
    trigger: '.faixa',
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: (st) => {
      direcao = st.direction === 1 ? -1 : 1;
      extra = Math.min(Math.abs(st.getVelocity()) / 120, 18);
    },
  });
  gsap.ticker.add((_t, dt) => {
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

// 4 · Cursor: ponto que segue o mouse com atraso e mostra um rótulo
function iniciarCursor() {
  if (!temMouse() || reduz()) return;
  document.documentElement.classList.add('cursor-ativo');
  const cursor = document.createElement('div');
  cursor.className = 'cursor';
  cursor.innerHTML = '<span class="cursor-rotulo"></span>';
  document.body.append(cursor);
  const rotulo = cursor.firstElementChild as HTMLElement;
  const xTo = gsap.quickTo(cursor, 'x', { duration: 0.27, ease: 'power3.out' });
  const yTo = gsap.quickTo(cursor, 'y', { duration: 0.27, ease: 'power3.out' });

  const rotulos: [string, string][] = [
    ['.notebook-tampa', 'Próxima'],
    ['.celular-video', 'Som'],
    ['a, button, [role="button"], input', ''],
  ];
  let estado = '';
  window.addEventListener('pointermove', (e) => {
    xTo(e.clientX); yTo(e.clientY);
    cursor.classList.add('visivel');
    const alvo = e.target as Element;
    const achado = rotulos.find(([sel]) => alvo.closest(sel));
    const novo = achado ? (achado[1] ? `rotulo:${achado[1]}` : 'link') : '';
    if (novo === estado) return;
    estado = novo;
    cursor.classList.toggle('cursor-link', novo === 'link');
    cursor.classList.toggle('cursor-com-rotulo', novo.startsWith('rotulo:'));
    rotulo.textContent = novo.startsWith('rotulo:') ? novo.slice(7) : '';
  });
  document.addEventListener('pointerleave', () => cursor.classList.remove('visivel'));
  window.addEventListener('pointerdown', () => gsap.to(cursor, { scale: 0.8, duration: 0.15 }));
  window.addEventListener('pointerup', () => gsap.to(cursor, { scale: 1, duration: 0.3, ease: 'back.out(3)' }));
}
