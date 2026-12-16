export const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
export const media = (f: string) => `${base}media/${f}`;

// Logo "K" (vetor redesenhado de assets/brand/logo-k-original.jpeg; arquivo em public/media/logo-k.svg)
export const logoK = 'M328 314 421 251 421 456 345 532 345 558 354 558 602 308 736 308 484 553 509 553 542 520 549 520 750 724 618 724 427 527 421 527 421 697 328 770Z';

// Contatos da empresa
export const email = 'contato@kodarisbyte.com.br';
export const mailto = `mailto:${email}?subject=${encodeURIComponent('Projeto pelo site da Kodaris Byte')}`;
export const linkedin = 'https://www.linkedin.com/company/kodarisbyte/';
export const instagram = 'https://www.instagram.com/kodarisbyte/';
export const instagramDM = 'https://ig.me/m/kodarisbyte';

// Formulário de orçamento → bot de atendimento (Cloudflare Worker) → #atendimentos no Discord
export const orcamentoUrl = 'https://kodaris-atendimento.lock-system-api.workers.dev/site/orcamento';
// Turnstile (antirrobô da Cloudflare) no formulário. A chave do site é pública; a secreta fica só no Worker.
// Em dev usa a chave de teste da Cloudflare (sempre passa), porque a real só vale em kodarisbyte.com.br.
// Pesquisa de satisfação (página /avaliar): em dev, o bot rodando local (npx wrangler dev, porta 8788).
export const avaliacaoUrl = import.meta.env.DEV
  ? 'http://localhost:8788/avaliacao'
  : 'https://kodaris-atendimento.lock-system-api.workers.dev/avaliacao';

export const turnstileSiteKey = import.meta.env.DEV ? '1x00000000000000000000AA' : '0x4AAAAAAGvvzmqYi2LpLCwO';

// Ícones (paths SVG 24x24, preenchidos com currentColor)
export const icones = {
  email: 'M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm1 2.3V17h16V7.3l-8 5.6-8-5.6ZM5.6 7 12 11.5 18.4 7H5.6Z',
  linkedin: 'M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.5h4V21H3V9.5Zm6.5 0h3.8v1.6h.06c.53-1 1.83-2.06 3.77-2.06 4.03 0 4.77 2.65 4.77 6.1V21h-4v-5.1c0-1.22-.02-2.78-1.7-2.78-1.7 0-1.96 1.33-1.96 2.7V21h-4V9.5Z',
  instagram: 'M12 2.2c3.2 0 3.58.01 4.85.07 3.25.15 4.77 1.69 4.92 4.92.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.15 3.23-1.66 4.77-4.92 4.92-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-3.26-.15-4.77-1.7-4.92-4.92C2.17 15.58 2.16 15.2 2.16 12s.01-3.58.07-4.85C2.38 3.92 3.9 2.38 7.15 2.23 8.42 2.17 8.8 2.16 12 2.16ZM12 0C8.74 0 8.33.01 7.05.07 2.7.27.27 2.69.07 7.05.01 8.33 0 8.74 0 12s.01 3.67.07 4.95c.2 4.36 2.62 6.78 6.98 6.98C8.33 23.99 8.74 24 12 24s3.67-.01 4.95-.07c4.35-.2 6.78-2.62 6.98-6.98.06-1.28.07-1.69.07-4.95s-.01-3.67-.07-4.95c-.2-4.35-2.62-6.78-6.98-6.98C15.67.01 15.26 0 12 0Zm0 5.84a6.16 6.16 0 1 0 0 12.32 6.16 6.16 0 0 0 0-12.32ZM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm6.4-11.85a1.44 1.44 0 1 0 0 2.88 1.44 1.44 0 0 0 0-2.88Z',
};

export const servicos = [
  {
    nome: 'Apps',
    icone: ['M9 2h6a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z', 'M11 18h2'],
    texto: 'Aplicativos para celular e web que a sua equipe e os seus clientes usam no dia a dia.',
    exemplos: ['Agendamento e pedidos', 'Área do cliente', 'Apps internos para equipes de campo'],
  },
  {
    nome: 'Sites',
    icone: ['M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z', 'M2 9h20', 'M5.5 6.5h.01M8 6.5h.01'],
    texto: 'Sites rápidos, bonitos e fáceis de atualizar, feitos para trazer contato e venda.',
    exemplos: ['Sites institucionais', 'Landing pages de campanha', 'Lojas e catálogos'],
  },
  {
    nome: 'Sistemas',
    icone: ['M12 3 21 8 12 13 3 8Z', 'M3 12l9 5 9-5', 'M3 16l9 5 9-5'],
    texto: 'Sistemas sob medida que tiram o seu negócio das planilhas e juntam tudo num lugar só.',
    exemplos: ['ERPs e gestão financeira', 'Controle de projetos e prazos', 'Integrações entre ferramentas'],
    cases: 'Veja o ERP UNA e o Gestão de Seguros',
  },
];

// ---------------------------------------------------------------------------
// Cases. Cada um vira um card na página inicial e uma página em /projetos/<slug>/.
// Escreva só o que é verdade sobre o projeto: resultados e depoimento entram
// quando o cliente fornecer (campos opcionais `resultados` e `depoimento`).
// ---------------------------------------------------------------------------

export interface Tela { src: string; nome: string; grande?: string }
export interface Projeto {
  slug: string;
  nome: string;
  cliente: string;
  tipo: string;
  antes: string;
  depois: string;
  aviso?: string;
  nota?: string;
  telas: Tela[];
  modulos: { nome: string; texto: string }[];
  tecnico?: string[];
  resultados?: { numero: string; texto: string }[];
  depoimento?: { texto: string; autor: string };
}

export const projetos: Projeto[] = [
  {
    slug: 'erp-una',
    nome: 'ERP UNA',
    cliente: 'UNA Comunicação',
    tipo: 'Sistema de gestão',
    antes: 'A agência controlava JOBs, prazos e financeiro em planilhas separadas. A informação ficava espalhada e era difícil saber o que estava atrasado.',
    depois: 'Um ERP feito para a rotina da agência: cada JOB com prazos, responsáveis e financeiro no mesmo lugar, e uma visão clara do que precisa de atenção.',
    // Prints reais com dados de clientes e valores borrados (pixelados) antes de publicar.
    nota: 'Nomes de clientes, descrições e valores foram borrados para proteger os dados da agência.',
    telas: [
      { src: 'una/jobs.webp', nome: 'JOBs' },
      { src: 'una/fluxo.webp', nome: 'Fluxo de caixa' },
      { src: 'una/abrir-job.webp', nome: 'Abrir JOB' },
    ],
    modulos: [
      { nome: 'JOBs', texto: 'O centro do sistema. Cada JOB tem código, cliente, prioridade, status, prazo e valor, com busca e filtros por status, prioridade, responsável e cliente.' },
      { nome: 'Clientes, fornecedores e prestadores', texto: 'Cadastros de quem a agência atende e de quem ela contrata, ligados aos JOBs e ao financeiro.' },
      { nome: 'Contas a receber e a pagar', texto: 'Lançamentos do dia a dia, ligados aos JOBs e aos clientes.' },
      { nome: 'Fluxo de caixa', texto: 'Total recebido, gasto e saldo do período, receitas x despesas e a distribuição por cliente e por categoria.' },
      { nome: 'Relatórios', texto: 'DRE e outras visões para a diretoria acompanhar o resultado.' },
      { nome: 'Usuários e auditoria', texto: 'Cada pessoa com o seu acesso e um registro do que foi alterado e por quem.' },
    ],
  },
  {
    slug: 'gestao-de-seguros',
    nome: 'Gestão de Seguros',
    cliente: 'Corretora de seguros',
    tipo: 'Sistema desktop',
    antes: 'Segurados, apólices e vencimentos ficavam em planilhas. Renovações escapavam do prazo e o cálculo de prêmios e comissões era feito à mão.',
    depois: 'Um programa para Windows que funciona offline: segurados, apólices, renovações agrupadas por urgência e financeiro com comissões e exportação para Excel.',
    // Prints feitos com o banco de demonstração (nomes e documentos fictícios).
    aviso: 'Dados fictícios',
    nota: 'As telas usam o banco de demonstração: nomes, CPFs e valores são fictícios.',
    telas: [
      { src: 'seguros/painel.webp', nome: 'Painel', grande: 'seguros/tela/painel.webp' },
      { src: 'seguros/apolices.webp', nome: 'Apólices', grande: 'seguros/tela/apolices.webp' },
      { src: 'seguros/renovacoes.webp', nome: 'Renovações', grande: 'seguros/tela/renovacoes.webp' },
    ],
    modulos: [
      { nome: 'Painel', texto: 'Quantas apólices estão ativas, quanto há em prêmios e comissões, e uma linha do tempo com a vigência de cada apólice e o que vence nos próximos 30 dias.' },
      { nome: 'Segurados', texto: 'Dados de contato de cada cliente e todas as apólices dele num só lugar.' },
      { nome: 'Apólices', texto: 'Busca por número, segurado, CPF/CNPJ, seguradora ou bem segurado (placa, endereço), com o status e a vigência de cada uma.' },
      { nome: 'Renovações', texto: 'Apólices agrupadas por urgência: vencidas, até 7 dias, de 8 a 30 e de 31 a 90 dias, com o botão de renovar em cada uma.' },
      { nome: 'Financeiro', texto: 'Prêmios e comissões por período, comissão por mês e participação de cada cliente, com exportação para Excel.' },
      { nome: 'Tipos de seguro', texto: 'Automóvel, residencial, vida, saúde, viagem, empresarial e os que a corretora quiser cadastrar.' },
    ],
    tecnico: [
      'Funciona sem internet: os dados ficam num banco SQLite no próprio computador.',
      'Instalador para Windows 10 e 11; atualizar por cima mantém todos os dados.',
      'Backup simples: basta copiar um arquivo.',
    ],
  },
];

// Telas extras que só aparecem na página do case (além das do notebook)
export const telasExtras: Record<string, Tela[]> = {
  'gestao-de-seguros': [
    { src: 'seguros/tela/segurados.webp', nome: 'Segurados' },
    { src: 'seguros/tela/financeiro.webp', nome: 'Financeiro' },
    { src: 'seguros/tela/nova-apolice.webp', nome: 'Nova apólice' },
  ],
};

// Equipe (seção "Quem faz"). Fotos em public/media/equipe, quadradas 480px.
// Foto nova? Atualize também o contorno dela em scripts/equipe/contornos.ts.
export interface ProjetoDaPessoa {
  tipo: string;
  contexto: string;
  nome: string;
  texto: string;
  telas: Tela[];
  /** url completa (abre em outra aba) ou caminho a partir da base do site */
  link?: { url: string; texto: string };
  aviso?: string;
}
export interface Pessoa {
  nome: string;
  papel: string;
  areas: string[];
  foto: string;
  linkedin?: string;
  github?: string;
  projetos?: ProjetoDaPessoa[];
}

// Telas em public/media/equipe/projetos/<slug>-1.webp, -2, -3 (1200 px de largura), na ordem dos nomes.
const telasDe = (slug: string, ...nomes: string[]): Tela[] => nomes.map((nome, i) => ({ src: `equipe/projetos/${slug}-${i + 1}.webp`, nome }));
const telasDoCase = (slug: string): Tela[] => projetos.find((p) => p.slug === slug)?.telas ?? [];

export const equipe: Pessoa[] = [
  {
    nome: 'Leonardo Fernandes',
    papel: 'Liderança e estratégia',
    areas: ['Visão da empresa', 'Gestão da equipe', 'Redes sociais', 'Decisões estratégicas', 'Clientes e crescimento'],
    foto: 'leo.webp',
    linkedin: 'https://www.linkedin.com/in/leonardo-fernandes-577b54296/',
    github: 'https://github.com/leonardo18fer-hub',
    projetos: [
      {
        tipo: 'Site educativo', contexto: 'Projeto pessoal', nome: 'O Peregrino',
        texto: 'Um diário de leitura do livro de John Bunyan: mapa da jornada, capítulos lidos, anotações e progresso salvo no navegador.',
        telas: telasDe('o-peregrino', 'Início', 'Mapa', 'Capítulos'),
        link: { url: 'https://leonardo18fer-hub.github.io/', texto: 'Ver o site' },
      },
      {
        tipo: 'Site educativo', contexto: 'Projeto pessoal', nome: 'A Arte da Guerra',
        texto: 'Os 13 capítulos de Sun Tzu explicados em uma página imersiva, com citações e contexto histórico.',
        telas: telasDe('a-arte-da-guerra', 'Início', 'Sobre', 'Capítulos'),
        link: { url: 'https://github.com/leonardo18fer-hub/A-arte-da-guerra', texto: 'Ver no GitHub' },
      },
      {
        tipo: 'Site educativo', contexto: 'Projeto pessoal', nome: 'O Príncipe',
        texto: 'Análise interativa dos 26 capítulos de Maquiavel, com resumos, temas e citações.',
        telas: telasDe('o-principe', 'Início', 'Autor', 'Capítulos'),
        link: { url: 'https://github.com/leonardo18fer-hub/O-principe-site', texto: 'Ver no GitHub' },
      },
    ],
  },
  {
    nome: 'Matheus Pepe',
    papel: 'Liderança técnica',
    areas: ['Arquitetura', 'Backend', 'Revisão de código', 'Segurança'],
    foto: 'matheus.webp',
    linkedin: 'https://www.linkedin.com/in/matheus-pepe26/',
    github: 'https://github.com/mello2601',
    projetos: [
      {
        tipo: 'Sistema desktop', contexto: 'Corretora de seguros', nome: 'Gestão de Seguros',
        texto: 'Programa para Windows que funciona offline: apólices, renovações por urgência e comissões no lugar das planilhas.',
        telas: telasDoCase('gestao-de-seguros'),
        link: { url: 'projetos/gestao-de-seguros/', texto: 'Ver o case completo' },
        aviso: 'Dados fictícios',
      },
      {
        tipo: 'App desktop', contexto: 'Em desenvolvimento (alpha)', nome: 'Lock System',
        texto: 'App para jogadores de Deadlock: sugere builds contra os heróis inimigos, analisa partidas e mostra timers por cima do jogo.',
        telas: telasDe('lock-system', 'Build', 'Heróis', 'Perfil'),
        link: { url: 'https://github.com/mello2601/lock-system-releases', texto: 'Ver no GitHub' },
      },
      {
        tipo: 'Site e orçamento online', contexto: 'Projeto conceito', nome: 'Oficina Modelo',
        texto: 'Site para oficina mecânica com vídeo 3D no topo e orçamento em 4 etapas, com a estimativa na hora.',
        telas: telasDe('oficina-modelo', 'Início', 'Serviços', 'Estimativa'),
        aviso: 'Marca fictícia',
      },
      {
        tipo: 'E-commerce', contexto: 'Projeto conceito', nome: 'Aroma Café',
        texto: 'Loja de uma cafeteria com cardápio por categorias, busca em tempo real e carrinho.',
        telas: telasDe('aroma-cafe', 'Início', 'Cardápio', 'Carrinho'),
        link: { url: 'https://e-shop-aroma-cafe.vercel.app', texto: 'Ver o site' },
      },
    ],
  },
  {
    nome: 'Rafael Dias',
    papel: 'Comunicação e Frontend',
    areas: ['Frontend e integração', 'Interfaces', 'Responsividade', 'Integrações', 'Funcionalidades'],
    foto: 'rafael.webp',
    linkedin: 'https://www.linkedin.com/in/rafael-oliveira-675656446/',
    github: 'https://github.com/RafaelOLV-dev',
    projetos: [
      {
        tipo: 'Sistema de gestão', contexto: 'UNA Comunicação', nome: 'ERP UNA',
        texto: 'JOBs, prazos e financeiro da agência em um só lugar, no navegador, no Windows e no celular.',
        telas: telasDoCase('erp-una'),
        link: { url: 'projetos/erp-una/', texto: 'Ver o case completo' },
      },
    ],
  },
  {
    nome: 'Kaio Côrtes',
    papel: 'Design e Marketing',
    areas: ['Marca e experiência', 'Vídeos das redes sociais', 'UI/UX', 'Identidade visual', 'Divulgação'],
    foto: 'kaio.webp',
    linkedin: 'https://www.linkedin.com/in/kaio-c%C3%B4rtes-do-valle-309793356/',
    github: 'https://github.com/kaio-cortes',
  },
];
