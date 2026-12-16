// ===================================================================
// As peças que saltam da tela, no mesmo segundo em que aparecem no vídeo.
// Posições medidas em larguras do celular a partir do centro dele
// (a tela vai de -.5 a .5 na horizontal e de -.89 a .89 na vertical); z em px.
// ===================================================================

type Posicao = [x: number, y: number, z: number, giro?: number];

interface Opcoes {
  /** segundo em que a peça acende (✓) */
  acende?: number;
  /** carimbo: bate na tela · treme: chacoalha · cai: despenca ao sair · plano: não gira nem flutua */
  efeito?: 'carimbo' | 'treme' | 'cai' | 'plano';
  /** pode passar da borda da cena (confete) */
  solta?: boolean;
  /** enfeite que não vai para o celular */
  sobra?: boolean;
}

interface Peca extends Opcoes { cena: number; de: number; ate: number; pos: Posicao; html: string }

interface PecaViva extends Peca { el: HTMLElement; largura: number; altura: number; fora: boolean; anima: Animation | null; relogio: HTMLElement | null }

export interface Medidas {
  /** largura do celular, em px */
  u: number;
  /** metade da largura e da altura da cena, em px */
  meia: number;
  meiaAltura: number;
  celular: boolean;
}

export const sorte = (a: number, b: number) => a + Math.random() * (b - a);

// ---------- desenho de cada tipo de peça ----------

const cartao = (classe: string, html: string, estilo = '') => `<div class="sn-c ${classe}"${estilo && ` style="${estilo}"`}>${html}</div>`;
const item = (texto: string) => cartao('sn-item', `<u></u>${texto}`);
const cheio = (texto: string) => cartao('sn-item sn-cheio', texto);
const botao = (texto: string, forte = false) => cartao(forte ? 'sn-no sn-forte' : 'sn-no', texto);
const adesivo = (texto: string, claro = false) => cartao(claro ? 'sn-adesivo sn-claro' : 'sn-adesivo', texto);
const balao = (texto: string, hora: string) => cartao('sn-balao', `${texto}<small>${hora}</small>`);
const aviso = (texto: string, hora: string, ruim = false) => cartao(ruim ? 'sn-aviso sn-ruim' : 'sn-aviso', `<u></u><b>${texto}</b><small>${hora}</small>`);
const concorrente = (nome: string, detalhe: string, estrelas: number) => cartao('sn-busca-item', `<u></u><div><b>${nome}</b><small>${detalhe}</small></div><em>${'★'.repeat(estrelas)}</em>`);
const aparelho = (classe: string) => cartao(`sn-aparelho ${classe}`, '<span></span><span></span><span></span><em>✓</em>');
const gigante = (texto: string, classe = '') => `<b class="sn-gigante ${classe}">${texto}</b>`;
/** texto que se digita; --n é o número de letras */
const digitado = (texto: string) => `<span class="sn-digita" style="--n:${texto.replace(/<[^>]+>/g, '').replace(/&lt;|&gt;/g, '<').length}">${texto}</span>`;

const peca = (cena: number, de: number, ate: number, pos: Posicao, html: string, opcoes: Opcoes = {}): Peca => ({ cena, de, ate, pos, html, ...opcoes });

// ---------- lado 0: "5 sinais" ----------

const s = peca.bind(null, 0);
const PERGUNTAS: [string, string][] = [['Qual o preço?', '09:12'], ['Onde fica?', '11:40'], ['Que horas abre?', '14:05'], ['Aceita Pix?', '17:58']];
const ALERTA = '<svg viewBox="0 0 24 24"><path d="M12 3 22 20H2Z"/><path d="M12 10v4M12 17v.5"/></svg>';
const LUPA = '<svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg>';

const doProblema = (): Peca[] => [
  // abertura
  s(0.7, 1.8, [0, 0.45, 70], gigante('PERDENDO', 'sn-vermelho')),
  s(2, 5.1, [-0.98, -0.22, -60], gigante('5')),
  s(2.3, 5.1, [0.98, -0.2, 70], cheio('sinais')),
  s(3.4, 5.1, [0.92, 0.35, 130, -7], adesivo('O #5 é o mais grave', true)),

  // 1 · fora do Google
  s(6.9, 12, [-0.94, -0.6, 120], cartao('sn-busca', LUPA + digitado('loja de roupas perto de mim'))),
  s(8.3, 12, [1, -0.55, 60, 3], concorrente('Concorrente A', 'aberto agora · site', 5)),
  s(8.6, 12, [-1, -0.12, 50, -3], concorrente('Concorrente B', 'agende online · site', 5)),
  s(8.9, 12, [1.02, -0.06, 110, -2], concorrente('Concorrente C', 'veja preços · site', 4)),
  s(9.3, 12, [-0.9, 0.44, 150, 2], cartao('sn-busca-item sn-sumido', '<u></u><div><b>Seu negócio</b><small>nenhum resultado encontrado</small></div>'), { efeito: 'treme' }),

  // 2 · só no Instagram: as curtidas minguam e despencam
  s(14, 18.8, [1, -0.3, 50, 3], cartao('sn-grafico', '<b>Alcance dos seus posts</b><svg viewBox="0 0 200 84"><path d="M4 10 34 14 56 10 82 24 104 22 128 44 150 46 170 62 196 76"/></svg>')),
  ...[128, 94, 71, 52, 33, 20, 12, 6, 2].map((n, i) =>
    s(13.2 + i * 0.16, 15.4 + i * 0.18, [(i % 2 ? 1 : -1) * sorte(0.7, 1.25), sorte(-0.75, 0.6), sorte(-60, 170), sorte(-18, 18)], cartao('sn-curtida', `♥ ${n}`), { efeito: 'cai' })),
  s(15.6, 18.8, [-0.95, 0.02, 150, -3], cartao('sn-alerta', `${ALERTA}<div><b>E se sua conta cair amanhã?</b><small>seus clientes somem junto</small></div>`), { efeito: 'treme' }),
  s(16.8, 18.8, [0.95, 0.5, 110], cheio('Site é endereço próprio')),

  // 3 · as mesmas perguntas, e o site que responde por você
  ...Array.from({ length: 16 }, (_, i) =>
    s(19 + i * 0.21, 22.85 + (i % 5) * 0.05, [(i % 2 ? 1 : -1) * (0.74 + ((i * 7) % 5) * 0.14), -0.8 + ((i * 5) % 16) * 0.105, -30 + ((i * 37) % 200), ((i * 13) % 9) - 4], balao(...PERGUNTAS[i % 4]))),
  s(20.2, 22.9, [0.6, -0.02, 220, 6], adesivo('de novo… e de novo')),
  ...['Preços', 'Endereço e mapa', 'Horário', 'Formas de pagamento'].map((texto, i) =>
    s(23.1 + i * 0.22, 25.6, [i % 2 ? 0.98 : -0.98, -0.45 + (i >> 1) * 0.62 + (i % 2) * 0.12, 70 + i * 22], item(texto), { acende: 23.2 + i * 0.25 })),

  // 4 · concorrente na frente
  s(27.4, 32.4, [-0.98, 0.02, 40, -5], cartao('sn-site sn-velho', '<small>VOCÊ</small><span></span><span></span><span></span><em>“chama no direct”</em>')),
  s(27.9, 32.4, [1, -0.02, 90, 4], cartao('sn-site sn-novo', '<small>CONCORRENTE</small><div>Seu melhor atendimento</div><i>★★★★★ 4,9</i><b>Agendar agora</b>')),
  s(26.1, 32.4, [-0.82, -0.5, 170, -8], adesivo('cliente perdido'), { efeito: 'carimbo' }),
  s(29.6, 32.4, [-1.05, 0.62, 140, 6], adesivo('mais um perdido'), { efeito: 'carimbo' }),

  // 5 · enquanto você dorme
  s(34.2, 39.3, [1.02, -0.36, 30], gigante('<span data-relogio>23:47</span>', 'sn-hora')),
  s(34.4, 39.3, [1.1, -0.72, 60], '<div class="sn-lua"></div>'),
  s(35.9, 39.3, [-0.98, -0.36, 110, -2], aviso('Cliente quer comprar', '21:14')),
  s(36.3, 39.3, [0.98, 0.1, 130, 3], aviso('Pedido de orçamento', '22:30')),
  s(36.7, 39.3, [-0.92, 0.28, 170, 2], aviso('Cliente desistiu', '23:47', true), { efeito: 'treme' }),

  // "Quantos sinais você tem?"
  ...[[-1.05, -0.4, -8], [-0.8, 0.25, 6], [0.82, -0.52, 8], [1.08, 0, -6], [0.86, 0.52, 5]].map(([x, y, giro], i) =>
    s(39.9 + i * 0.14, 41.25, [x, y, 60 + i * 28, giro], cartao('sn-dado', String(i + 1)))),
];

// ---------- lado 1: "Como nasce um site" ----------

const p = peca.bind(null, 1);
const CODIGO: [number, Posicao, string][] = [
  [23.3, [-0.95, -0.62, 70], '<b>&lt;header</b> class=<i>"topo"</i><b>&gt;</b>'],
  [23.9, [0.98, -0.45, 120], '<b>&lt;h1&gt;</b>Seu Negócio<b>&lt;/h1&gt;</b>'],
  [24.6, [-1, -0.14, 130], '<b>&lt;a</b> href=<i>"#contato"</i><b>&gt;</b>Orçamento'],
  [25.4, [1, 0.05, 50], '.topo { background: <i>#6A00F4</i>; }'],
  [26.2, [-0.9, 0.36, 60], 'display: <i>flex</i>;'],
  [26.8, [0.95, 0.56, 140], '<em>// responsivo em qualquer tela ✓</em>'],
];
const CONFETE = ['#c8b8e8', '#8b5cf6', '#6c4bd1', '#4ade80'];

const daSolucao = (): Peca[] => [
  // abertura
  p(1, 4.4, [-0.92, -0.2, -120], gigante('6', 'sn-vazado')),
  p(1.3, 4.4, [0.95, 0.3, 60], cheio('passos até o site no ar')),

  // 1 · briefing
  p(5, 10.4, [-0.98, -0.5, 110, -4], item('Objetivo do site'), { acende: 5.9 }),
  p(5.2, 10.4, [0.95, -0.28, 40, 3], item('Público-alvo'), { acende: 6.5 }),
  p(5.4, 10.4, [-0.9, 0.18, 30, 3], item('Identidade da marca'), { acende: 7.5 }),
  p(5.6, 10.4, [0.98, 0.5, 130, -3], item('Concorrentes'), { acende: 8.4 }),

  // 2 · planejamento: o mapa do site abraça o celular
  p(11.2, 16.4, [0, -0.1, -50], '<svg class="sn-mapa" viewBox="-130 -110 260 200"><path d="M0-88H-84V-50M0-88H-118V30M0-88H98V-50M98-20V22"/></svg>', { efeito: 'plano' }),
  p(11, 16.4, [0, -0.96, 90], botao('Home', true)),
  p(12.5, 16.4, [-0.84, -0.42, 60], botao('Sobre')),
  p(12.8, 16.4, [0.98, -0.4, 80], botao('Serviços')),
  p(13.1, 16.4, [-1.12, 0.38, 110], botao('Contato')),
  p(13.5, 16.4, [0.98, 0.3, 120], botao('Orçamento', true)),

  // 3 · design
  p(17, 22.4, [-0.98, 0.36, 90, -6], cartao('sn-janela', '<p></p><div></div><span></span><span></span><span></span>')),
  ...['#6A00F4', '#7C3AED', '#A78BFA', '#DDD6FE'].map((cor, i) =>
    p(19.4 + i * 0.22, 22.4, [0.8 + (i % 2) * 0.36, -0.5 + (i >> 1) * 0.42, 40 + i * 35, i % 2 ? 7 : -5], cartao('sn-cor', `<small>${cor}</small>`, `--c:${cor}`))),
  p(20.4, 22.4, [-0.86, -0.52, 130, 5], cartao('sn-tipo', 'Aa<small>Tipografia</small>')),
  p(20.8, 22.4, [0.95, 0.62, 120, -3], cartao('sn-agendar', 'Agendar agora')),

  // 4 · desenvolvimento
  ...CODIGO.map(([de, pos, html]) => p(de, 28.9, pos, cartao('sn-codigo', digitado(html)))),

  // 5 · testes
  p(29.8, 34.9, [-1.02, -0.35, 60, -3], aparelho('sn-note'), { acende: 30.5 }),
  p(30.2, 34.9, [0.88, -0.48, 90, 4], aparelho('sn-tablet'), { acende: 31 }),
  p(30.4, 34.9, [1.22, 0.06, 150, -4], aparelho('sn-fone'), { acende: 31.4 }),
  p(31.4, 34.9, [-0.95, 0.28, 80], cartao('sn-barra', 'Velocidade<u></u>')),
  p(31.65, 34.9, [0.98, 0.6, 105], cartao('sn-barra', 'SEO<u></u>')),
  p(31.9, 34.9, [-0.85, 0.66, 130], cartao('sn-barra', 'Segurança<u></u>')),

  // 6 · lançamento
  p(35.6, 40.8, [0, -0.98, 110], cartao('sn-endereco', `<i></i><i></i><i></i>${digitado('https://seunegocio.com.br')}`)),
  p(38.3, 40.8, [0.96, -0.2, 130, 4], cartao('sn-noar', '<u></u>Site no ar.')),
  p(38.7, 40.8, [-0.95, -0.32, 80, -4], botao('Domínio')),
  p(38.9, 40.8, [-1.05, 0.2, 130, 3], botao('Hospedagem')),
  p(39.1, 40.8, [0.9, 0.42, 60, -3], botao('Suporte')),
  ...Array.from({ length: 30 }, (_, i) => {
    const angulo = sorte(0, Math.PI * 2), raio = sorte(0.75, 1.5);
    return p(sorte(38.2, 38.5), sorte(39.6, 40.8), [Math.cos(angulo) * raio, Math.sin(angulo) * raio * 0.75, sorte(-160, 220), sorte(-90, 90)],
      `<div class="sn-byte" style="--c:${CONFETE[i % CONFETE.length]};width:${Math.round(sorte(8, 20))}px"></div>`, { solta: true, sobra: i % 2 === 1 });
  }),
];

/** o relógio do sinal 5 acompanha o do vídeo */
const horaDoVideo = (segundo: number) => (segundo < 34.6 ? '19:46' : segundo < 35 ? '21:13' : segundo < 35.4 ? '23:17' : '23:47');

// ---------- motor ----------
// As animações usam element.animate() em vez do GSAP: o navegador as entrega prontas à placa de vídeo.
// Mudar a rotação pelo JavaScript a cada quadro obrigaria a refazer as camadas da página inteira,
// e é isso que pesa em celular e computador fraco.

const PERSPECTIVA = 1500; // a mesma do CSS (.sn-cena)

interface Lugar { x: number; y: number; z: number; giroZ: number; giroY: number; escala: number }

const emTexto = (l: Lugar) => `translate(-50%, -50%) translate3d(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px, ${l.z}px) rotateZ(${l.giroZ}deg) rotateY(${l.giroY}deg) scale(${l.escala.toFixed(3)})`;

export function criarPecas(caixa: HTMLElement, parado: boolean, aoBater: () => void) {
  let m: Medidas = { u: 300, meia: 480, meiaAltura: 360, celular: false };
  let escala = 1;

  const pecas: PecaViva[] = [...doProblema(), ...daSolucao()].map((dados) => {
    const el = document.createElement('div');
    el.className = `sn-peca${dados.efeito ? ` sn-e-${dados.efeito}` : ''}`;
    el.innerHTML = dados.html;
    el.style.setProperty('--d', `${sorte(3.2, 5.6)}s`);
    el.style.setProperty('--at', `${-sorte(0, 5)}s`);
    caixa.append(el);
    return { ...dados, el, largura: 0, altura: 0, fora: false, anima: null, relogio: el.querySelector<HTMLElement>('[data-relogio]') };
  });

  /** lugar final da peça, sem passar da borda da cena */
  function lugar(x: PecaViva): Lugar {
    const [px, py, pz, giro = 0] = x.pos;
    const plano = x.efeito === 'plano';
    const z = pz * (m.celular ? 0.5 : 1);
    const aproxima = PERSPECTIVA / (PERSPECTIVA - z);
    const bordaX = (m.meia - (m.celular ? 5 : 12)) / aproxima, bordaY = (m.meiaAltura - 8) / aproxima;
    const tamanho = plano ? escala * (m.celular ? 0.92 : 1) : Math.min(escala, (bordaX * 1.88) / x.largura); // folga para o salto da entrada
    const dentro = (alvo: number, limite: number) => (x.solta || plano ? alvo : Math.max(-limite, Math.min(limite, alvo)));
    return {
      x: dentro(px * m.u, Math.max(0, bordaX - (x.largura * tamanho) / 2)),
      y: dentro(py * m.u, Math.max(0, bordaY - (x.altura * tamanho) / 2)),
      z,
      giroZ: giro,
      giroY: plano || Math.abs(px) < 0.2 ? 0 : px < 0 ? 16 : -16,
      escala: tamanho,
    };
  }

  /** para a animação em curso e devolve o ponto em que ela estava */
  function interromper(x: PecaViva): Keyframe | null {
    if (!x.anima) return null;
    const { transform, opacity } = getComputedStyle(x.el);
    x.anima.cancel();
    x.anima = null;
    return { transform, opacity };
  }

  function mostrar(x: PecaViva, jaNoLugar = false) {
    x.fora = true;
    interromper(x);
    const fim = lugar(x);
    x.el.classList.add('sn-viva');
    x.el.style.transform = emTexto(fim);
    if (jaNoLugar || parado) return;

    const carimbo = x.efeito === 'carimbo';
    const inicio = carimbo
      ? { ...fim, escala: fim.escala * 3.4 }
      : { x: fim.x * 0.16, y: fim.y * 0.4, z: 8, giroZ: 0, giroY: 0, escala: fim.escala * 0.18 };
    x.anima = x.el.animate(
      [{ transform: emTexto(inicio), opacity: 0 }, { transform: emTexto(fim), opacity: 1 }],
      carimbo ? { duration: 320, easing: 'cubic-bezier(.7, 0, .84, 0)' } : { duration: 850, easing: 'cubic-bezier(.34, 1.45, .64, 1)' },
    );
    x.anima.onfinish = () => { x.anima = null; if (carimbo) aoBater(); };
  }

  function esconder(x: PecaViva, semAnimar = false) {
    x.fora = false;
    const aqui = lugar(x);
    const de = interromper(x) ?? { transform: emTexto(aqui), opacity: 1 };
    const guardar = () => { x.anima = null; x.el.classList.remove('sn-viva', 'sn-acesa'); };
    if (parado || semAnimar) { guardar(); return; }

    const cai = x.efeito === 'cai';
    const para = cai
      ? { ...aqui, y: aqui.y + m.u * 1.4, giroZ: aqui.giroZ * 3 }
      : { ...aqui, x: aqui.x * 0.12, y: aqui.y * 0.35, z: 0, escala: aqui.escala * 0.12 };
    x.anima = x.el.animate([de, { transform: emTexto(para), opacity: 0 }], { duration: cai ? 900 : 420, easing: 'cubic-bezier(.55, .06, .68, .19)' });
    x.anima.onfinish = guardar;
  }

  return {
    medir(medidas: Medidas) {
      m = medidas;
      escala = m.celular ? Math.min(0.5, m.meia / 415) : Math.min(m.u / 300, m.meia / 540);
      for (const x of pecas) { x.largura = x.el.offsetWidth; x.altura = x.el.offsetHeight; }
      for (const x of pecas) if (x.fora) mostrar(x, true);
    },
    /** põe na cena o que o vídeo mostra neste segundo; cena -1 recolhe tudo */
    quadro(cena: number, segundo: number) {
      for (const x of pecas) {
        const agora = x.cena === cena && segundo >= x.de && segundo < x.ate && !(x.sobra && m.celular);
        if (agora !== x.fora) { if (agora) mostrar(x); else esconder(x); }
        if (!agora) continue;
        if (x.acende) x.el.classList.toggle('sn-acesa', segundo >= x.acende);
        if (x.relogio && x.relogio.textContent !== horaDoVideo(segundo)) x.relogio.textContent = horaDoVideo(segundo);
      }
    },
    limpar() { for (const x of pecas) if (x.fora) esconder(x, true); },
    /** bytes que se soltam quando o celular gira */
    estourar() {
      for (let i = 0; i < (m.celular ? 12 : 26); i++) {
        const el = document.createElement('div');
        const angulo = sorte(0, Math.PI * 2), raio = sorte(0.8, 1.7) * m.u;
        el.className = 'sn-byte sn-estilha';
        el.style.cssText = `--c:${['#c8b8e8', '#8b5cf6', '#6c4bd1', '#ff5470'][i % 4]};width:${Math.round(sorte(7, 18))}px`;
        caixa.append(el);
        el.animate([
          { transform: 'translate3d(0, 0, 0) rotate(0deg)', opacity: 1 },
          { transform: `translate3d(${Math.cos(angulo) * raio}px, ${Math.sin(angulo) * raio * 0.8}px, ${sorte(-200, 260)}px) rotate(${sorte(-300, 300)}deg)`, opacity: 0 },
        ], { duration: sorte(800, 1500), easing: 'cubic-bezier(.22, .61, .36, 1)' }).onfinish = () => el.remove();
      }
    },
  };
}
