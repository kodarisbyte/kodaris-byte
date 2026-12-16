import { gsap } from 'gsap';
import { criarCard } from './card';
import { criarHolograma } from './holograma';
import { qualidade } from './qualidade';

// ===================================================================
// A órbita das fotos, o projetor e a ficha da pessoa da frente.
// Quem chega à frente (ou está sob o mouse/foco) vira o rosto do holograma.
// ===================================================================

const VOLTA = Math.PI * 2;
/** segundos para dar uma volta completa */
const SEGUNDOS_POR_VOLTA = 30;

const limitar = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const suave = (a: number, b: number, v: number) => { const x = limitar((v - a) / (b - a)); return x * x * (3 - 2 * x); };

export function montarSecao(secao: HTMLElement) {
  const parado = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const um = (sel: string) => secao.querySelector<HTMLElement>(sel)!;
  const mesa = um('.equipe-mesa'), feixe = um('.equipe-feixe'), titulo = um('.equipe-titulo'), frase = um('.equipe-frase');
  const atual = um('.equipe-atual'), nome = um('.equipe-atual-nome'), papel = um('.equipe-atual-papel'), areas = um('.equipe-atual-areas');
  const pessoas = Array.from(secao.querySelectorAll<HTMLElement>('.equipe-vaga')).map((vaga) => ({
    vaga,
    botao: vaga.querySelector<HTMLButtonElement>('.equipe-foto')!,
    sombra: vaga.querySelector<HTMLElement>('.equipe-sombra')!,
    ficha: vaga.querySelector<HTMLElement>('.ficha')!,
  }));

  const imagens = pessoas.map((p) => p.botao.querySelector('img')!);
  imagens.forEach((img) => { img.loading = 'eager'; });
  const canvas = secao.querySelector<HTMLCanvasElement>('.equipe-canvas')!;
  let holograma: ReturnType<typeof criarHolograma> = null;

  const card = criarCard();

  // 0 → 1 na entrada: orbita = fotos se abrem em roda; rosto = pontos sobem do projetor
  const estado = { orbita: parado ? 1 : 0, rosto: parado ? 1 : 0, troca: 1, de: 0, para: 0 };
  let angulo = Math.PI / 2, velocidade = 1, rolagem = 0;
  let alvo = -1;      // pessoa sob o mouse ou com foco
  let daFrente = -1;  // pessoa que o holograma mostra
  let visivel = false, dentro = false;
  let transicao: gsap.core.Tween | null = null;
  let mouseX = 0, mouseY = 0, giroY = 0, giroX = 0;

  // ---------- medidas ----------

  let largura = 1, altura = 1, larguraCanvas = 1, raioX = 1, raioY = 1, centroY = 0, tamanho = 1, centroRosto = 0, nivelMedido = -1;
  function medir() {
    largura = secao.clientWidth;
    altura = secao.clientHeight;
    nivelMedido = qualidade.nivel;
    const celular = largura < 760;
    const foto = celular ? Math.min(112, largura * 0.28) : limitar(largura * 0.112, 126, 168);
    raioX = celular ? (largura - foto * 1.1) / 2 : Math.min(largura * 0.33, 500);
    raioY = raioX * (celular ? 0.3 : 0.235);
    tamanho = celular ? Math.min(largura * 0.98, altura * 0.46) : Math.min(altura * 0.63, largura * 0.5, 680);
    centroY = altura * (celular ? 0.66 : 0.755);
    centroRosto = centroY - tamanho * 0.5;
    secao.style.setProperty('--foto', `${foto}px`);
    secao.style.setProperty('--centro-y', `${centroY}px`);
    secao.style.setProperty('--raio-x', `${raioX}px`);
    secao.style.setProperty('--rosto', `${tamanho}px`);
    larguraCanvas = Math.min(largura, tamanho * 1.9); // até onde os pontos voam na troca
    canvas.style.width = `${larguraCanvas}px`;
    holograma?.redimensionar(larguraCanvas, altura, qualidade.nivel || 1);
  }

  // ---------- troca de pessoa ----------

  function escreverFicha(i: number) {
    const { botao, ficha } = pessoas[i];
    nome.textContent = botao.dataset.nome ?? '';
    papel.textContent = ficha.querySelector('.ficha-papel')?.textContent ?? '';
    areas.innerHTML = ficha.querySelector('.ficha-areas')?.innerHTML ?? '';
  }

  function mostrar(i: number) {
    if (i < 0 || i === daFrente) return;
    if (parado) {
      daFrente = estado.de = estado.para = i;
      escreverFicha(i);
      return;
    }
    if (transicao && transicao.progress() < 0.55) return; // deixa o rosto anterior se formar
    estado.de = daFrente < 0 ? i : daFrente;
    estado.para = daFrente = i;
    const linhas = Array.from(atual.children);
    gsap.killTweensOf(linhas);
    gsap.timeline()
      .to(linhas, { opacity: 0, y: -10, duration: 0.22, stagger: 0.03 })
      .call(() => escreverFicha(i))
      .fromTo(linhas, { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.08, ease: 'power3.out' }, 0.3);
    transicao = gsap.fromTo(estado, { troca: 0 }, { troca: 1, duration: 1.7, ease: 'power1.inOut' });
  }

  // ---------- entrada e saída ----------

  function entrar() {
    if (parado) { mostrar(0); return; }
    angulo = Math.PI / 2 - 0.35;
    daFrente = -1;
    transicao = null;
    gsap.killTweensOf(estado);
    estado.troca = 1;
    gsap.set(titulo, { opacity: 1 });
    gsap.fromTo(titulo, { clipPath: 'inset(0 0 100% 0)', y: 70 }, { clipPath: 'inset(-10% -10% -14% -10%)', y: 0, duration: 1.1, ease: 'expo.out' });
    gsap.fromTo(frase, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.8, delay: 0.7 });
    gsap.fromTo(estado, { orbita: 0 }, { orbita: 1, duration: 1.6, ease: 'expo.out', delay: 0.25 });
    gsap.fromTo(estado, { rosto: 0 }, { rosto: 1, duration: 2.1, ease: 'power1.inOut', delay: 0.8 });
    entrouEm = performance.now();
  }

  function sair() {
    if (parado) return;
    gsap.killTweensOf(estado);
    estado.orbita = estado.rosto = 0;
    daFrente = -1;
    gsap.set(atual.children, { opacity: 0 });
    gsap.set([titulo, frase], { opacity: 0 });
  }

  // Ligar o 3D prende a página por uma fração de segundo na primeira visita, então cada passo
  // pesado espera uma pausa na rolagem.
  let entrouEm = 0, rolouEm = performance.now();
  window.addEventListener('scroll', () => {
    rolouEm = performance.now();
    card.pararEnsaio();
  }, { passive: true });
  const esperar = async (pode: () => boolean) => { while (!pode()) await new Promise((r) => setTimeout(r, 100)); };
  const semRolar = (ms: number) => performance.now() - rolouEm > ms;
  /** com um vídeo na tela, o 3D escondido disputaria a placa com ele */
  const semVideo = () => Array.from(document.querySelectorAll('video')).every((v) => v.paused);

  /** O card se prepara antes de a seção aparecer ou, se a pessoa chegou direto nela, depois da entrada. */
  const paginaParada = (ms = 450) => esperar(() => {
    const longe = !visivel && semVideo(), assentada = dentro && performance.now() - entrouEm > 3400;
    return semRolar(ms) && !card.aberto && (longe || assentada);
  });

  async function ligar3D() {
    await esperar(() => visivel || (semRolar(250) && semVideo()));
    try {
      holograma = criarHolograma(canvas, imagens);
    } catch (e) {
      console.warn('Holograma indisponível:', e);
    }
    secao.classList.toggle('sem-holograma', !holograma);
    medir();
    if (!parado) card.ensaiar(pessoas[0].ficha, paginaParada);
  }

  // ---------- quadro a quadro ----------

  function posicionar(dt: number) {
    const livre = !card.aberto && !parado && alvo < 0;
    velocidade += ((livre ? 1 : 0) - velocidade) * Math.min(1, dt * (livre ? 1.4 : 5.9));
    angulo += dt * velocidade * (VOLTA / SEGUNDOS_POR_VOLTA) + (livre ? rolagem * dt * 0.15 : 0);

    let frente = -1, perto = -2;
    pessoas.forEach(({ vaga, botao, sombra }, i) => {
      const a = angulo + (i * VOLTA) / pessoas.length - (1 - estado.orbita) * 2.4;
      const z = Math.sin(a), x = Math.cos(a) * raioX * estado.orbita, y = z * raioY * estado.orbita;
      const escala = (0.6 + 0.23 * (z + 1)) * (0.3 + 0.7 * estado.orbita);
      vaga.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${escala.toFixed(4)})`;
      vaga.style.zIndex = z > 0 ? '6' : '2'; // atrás ou na frente do rosto
      vaga.style.opacity = String(estado.orbita);
      sombra.style.opacity = botao.style.visibility === 'hidden' ? '0' : (0.66 * suave(0.3, -1, z)).toFixed(3);
      if (z > perto) { perto = z; frente = i; }
    });
    if (estado.rosto > 0.05) mostrar(alvo >= 0 ? alvo : perto > 0.8 || daFrente < 0 ? frente : -1);
    mesa.style.setProperty('--giro', `${((angulo / VOLTA) * 360).toFixed(2)}deg`);
    mesa.style.opacity = String(estado.orbita);
  }

  let quadro = false;
  function projetar(dt: number, t: number) {
    const q = Math.min(1, dt * 4);
    giroY += ((parado ? 0 : mouseX * 0.5 + Math.sin(t * 0.55) * 0.1) - giroY) * q;
    giroX += ((parado ? 0 : mouseY * 0.22) - giroX) * q;
    const voo = 4 * estado.troca * (1 - estado.troca);
    feixe.style.opacity = (estado.rosto * (0.62 + 0.38 * voo + (parado ? 0 : 0.05 * Math.sin(t * 23) * Math.sin(t * 7.1)))).toFixed(3);
    if (card.cobrindo) return;
    if (qualidade.nivel === 0 && (quadro = !quadro)) return; // aparelho fraco: metade dos quadros
    holograma?.desenhar({
      de: estado.de, para: estado.para, troca: estado.troca, tempo: parado ? 0 : t,
      tamanho, entrada: estado.rosto, giroY, giroX,
      projetorY: centroRosto - centroY, centroY: altura / 2 - centroRosto,
    }, qualidade.nivel || 1);
  }

  let rolagemAntes = window.scrollY;
  gsap.ticker.add((t, passou) => {
    const ms = Math.min(passou, 60), y = window.scrollY;
    rolagem += ((y - rolagemAntes) / Math.max(ms, 1) - rolagem) * Math.min(1, ms / 120);
    rolagemAntes = y;
    if (!visivel) return;
    if (nivelMedido !== qualidade.nivel) medir();
    posicionar(ms / 1000);
    projetar(ms / 1000, t);
  });

  // ---------- eventos ----------

  pessoas.forEach(({ botao, ficha }, i) => {
    botao.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') alvo = i; });
    botao.addEventListener('pointerleave', () => { alvo = -1; });
    botao.addEventListener('focus', () => { if (botao.matches(':focus-visible')) alvo = i; });
    botao.addEventListener('blur', () => { alvo = -1; });
    botao.addEventListener('click', () => card.abrir(botao, ficha));
  });
  secao.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    mouseX = e.clientX / largura - 0.5;
    mouseY = (e.clientY - secao.getBoundingClientRect().top) / altura - 0.5;
  });
  new ResizeObserver(medir).observe(secao);

  medir();
  if (!parado) sair();
  ligar3D();
  new IntersectionObserver(([e]) => {
    visivel = e.isIntersecting;
    if (!visivel && dentro && !card.aberto) { dentro = false; sair(); }
  }).observe(secao);
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !dentro) { dentro = true; entrar(); }
  }, { rootMargin: '-38% 0px -38% 0px' }).observe(secao);
}
