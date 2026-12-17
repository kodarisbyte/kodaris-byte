// ---------------------------------------------------------------------------
// Todos os projetos do site. Cada um conta a mesma história em 4 partes:
// o problema, como conduzimos, a solução e como foi feito.
//   - /projetos/ mostra todos na espiral 3D e na lista
//   - `destaque` aparece também na página inicial
//   - quem tem `modulos` ganha uma página própria em /projetos/<slug>/
// Escreva só o que é verdade: `origem` diz de quem veio o problema (cliente,
// conceito, produto ou projeto pessoal), e resultados e depoimento só entram
// quando o cliente fornecer. Parte sem informação confirmada fica de fora.
// ---------------------------------------------------------------------------

export interface Tela { src: string; nome: string }

/** Em que ponto a ideia estava quando o projeto começou. */
export type Partida = 'zero' | 'ideia' | 'pedido';

export const partidas: Record<Partida, { resposta: string; selo: string; fala: string; nitidez: 1 | 2 | 4 }> = {
  zero: {
    resposta: 'Não sei por onde começar',
    selo: 'Começou do zero',
    fala: 'Tudo bem, essa parte é nossa. Olhamos o seu dia a dia, achamos o que está travando e mostramos um primeiro protótipo para você reagir.',
    nitidez: 1,
  },
  ideia: {
    resposta: 'Tenho uma ideia',
    selo: 'Começou com uma ideia',
    fala: 'Ótimo começo. Separamos o que é essencial, desenhamos as telas e você vê a ideia funcionando antes do código.',
    nitidez: 2,
  },
  pedido: {
    resposta: 'Já sei o que quero',
    selo: 'Começou com o pedido pronto',
    fala: 'Então vamos direto ao ponto. Você traz a lista, montamos o protótipo e ajustamos função por função ao seu lado.',
    nitidez: 4,
  },
};

export interface Projeto {
  slug: string;
  nome: string;
  tipo: string;
  /** de quem veio o problema: nome do cliente, "Projeto conceito", "Produto próprio"... */
  origem: string;
  partida: Partida;
  problema: string;
  conducao?: string;
  solucao: string;
  feito: string;
  tecnologias: string[];
  telas: Tela[];
  destaque?: boolean;
  /** endereço completo, abre em outra aba */
  link?: { url: string; texto: string };
  aviso?: string;
  nota?: string;
  /** o que o sistema faz, na ordem da página do case; os módulos sem `tela` aparecem juntos, no fim */
  modulos?: { nome: string; texto: string; tela?: string }[];
  resultados?: { numero: string; texto: string }[];
  depoimento?: { texto: string; autor: string };
}

// Telas em public/media/equipe/projetos/<slug>-1.webp, -2, -3 (1200 px de largura), na ordem dos nomes.
const telasDe = (slug: string, ...nomes: string[]): Tela[] => nomes.map((nome, i) => ({ src: `equipe/projetos/${slug}-${i + 1}.webp`, nome }));

export const projetos: Projeto[] = [
  {
    slug: 'gestao-de-seguros',
    nome: 'Gestão de Seguros',
    tipo: 'Sistema desktop',
    origem: 'Corretora de seguros',
    partida: 'pedido',
    destaque: true,
    problema: 'O cliente trabalhava com um sistema de 2008: telas antigas, nada intuitivas, e um monte de funções que ele nunca usou. Ele sabia exatamente o que queria: tudo de que precisa no dia a dia, de um jeito mais simples.',
    conducao: 'Começamos por um protótipo com a ideia e as funções principais. Dali em diante, o cliente decidiu junto: usava, pedia o que faltava e cortava o que não ajudava, até o sistema ficar com a cara da rotina dele.',
    solucao: 'Um programa para Windows que funciona offline: segurados, apólices, renovações agrupadas por urgência e financeiro com comissões e exportação para Excel. Hoje ele facilita e agiliza o trabalho do cliente.',
    feito: 'Programa em Python com o banco de dados no próprio computador e instalador para Windows 10 e 11. Instalar uma versão nova mantém todos os dados, e fazer backup é copiar um arquivo.',
    tecnologias: ['Python', 'SQLite', 'JavaScript'],
    // Prints feitos com o banco de demonstração (nomes e documentos fictícios).
    aviso: 'Dados fictícios',
    nota: 'As telas usam o banco de demonstração: nomes, CPFs e valores são fictícios.',
    telas: [
      { src: 'seguros/painel.webp', nome: 'Painel' },
      { src: 'seguros/apolices.webp', nome: 'Apólices' },
      { src: 'seguros/renovacoes.webp', nome: 'Renovações' },
    ],
    modulos: [
      { nome: 'Painel', tela: 'seguros/tela/painel.webp', texto: 'Quantas apólices estão ativas, quanto há em prêmios e comissões, e uma linha do tempo com a vigência de cada apólice e o que vence nos próximos 30 dias.' },
      { nome: 'Segurados', tela: 'seguros/tela/segurados.webp', texto: 'Dados de contato de cada cliente e todas as apólices dele num só lugar.' },
      { nome: 'Apólices', tela: 'seguros/tela/apolices.webp', texto: 'Busca por número, segurado, CPF/CNPJ, seguradora ou bem segurado (placa, endereço), com o status e a vigência de cada uma.' },
      { nome: 'Renovações', tela: 'seguros/tela/renovacoes.webp', texto: 'Apólices agrupadas por urgência: vencidas, até 7 dias, de 8 a 30 e de 31 a 90 dias, com o botão de renovar em cada uma.' },
      { nome: 'Financeiro', tela: 'seguros/tela/financeiro.webp', texto: 'Prêmios e comissões por período, comissão por mês e participação de cada cliente, com exportação para Excel.' },
      { nome: 'Nova apólice', tela: 'seguros/tela/nova-apolice.webp', texto: 'Segurado, vigência, valores e comissão num cadastro só. O seguro pode ser de automóvel, residencial, vida, saúde, viagem, empresarial ou de um tipo que a corretora queira criar.' },
    ],
  },
  {
    slug: 'erp-una',
    nome: 'ERP UNA',
    tipo: 'Sistema de gestão',
    origem: 'UNA Comunicação',
    partida: 'pedido',
    destaque: true,
    problema: 'Com cerca de 30 anos de profissão, a cliente sempre achou a gestão a parte difícil do trabalho. Ela sabia exatamente o que queria: um sistema simples de usar e muito eficiente.',
    conducao: 'Fizemos um primeiro protótipo para ela ver como o programa seria. Dali em diante, fomos somando ideias em conjunto, nós e a cliente, até o sistema ficar do jeito que a agência precisava.',
    solucao: 'Um ERP feito para a rotina da agência: cada JOB com prazos, responsáveis e financeiro no mesmo lugar, e uma visão clara do que precisa de atenção. Hoje ele facilita e agiliza o trabalho da equipe.',
    feito: 'Um sistema só para JOBs, clientes, financeiro e relatórios, no navegador, no Windows e no celular. Cada pessoa entra com o próprio acesso, e o sistema registra quem alterou o quê.',
    tecnologias: ['Web', 'Windows', 'Celular'],
    // Prints reais com dados de clientes e valores borrados (pixelados) antes de publicar.
    nota: 'Nomes de clientes, descrições e valores foram borrados para proteger os dados da agência.',
    telas: [
      { src: 'una/jobs.webp', nome: 'JOBs' },
      { src: 'una/fluxo.webp', nome: 'Fluxo de caixa' },
      { src: 'una/abrir-job.webp', nome: 'Abrir JOB' },
    ],
    modulos: [
      { nome: 'JOBs', tela: 'una/jobs.webp', texto: 'O centro do sistema. Cada JOB tem código, cliente, prioridade, status, prazo e valor, com busca e filtros por status, prioridade, responsável e cliente.' },
      { nome: 'Abrir JOB', tela: 'una/abrir-job.webp', texto: 'Cliente, responsável, prazo, valor e briefing num formulário só. A prioridade sai sozinha do prazo: quanto menos dias faltam, mais urgente.' },
      { nome: 'Fluxo de caixa', tela: 'una/fluxo.webp', texto: 'Total recebido, gasto e saldo do período, receitas x despesas e a distribuição por cliente e por categoria.' },
      { nome: 'Clientes, fornecedores e prestadores', texto: 'Cadastros de quem a agência atende e de quem ela contrata, ligados aos JOBs e ao financeiro.' },
      { nome: 'Contas a receber e a pagar', texto: 'Lançamentos do dia a dia, ligados aos JOBs e aos clientes.' },
      { nome: 'Relatórios', texto: 'DRE e outras visões para a diretoria acompanhar o resultado.' },
      { nome: 'Usuários e auditoria', texto: 'Cada pessoa com o seu acesso e um registro do que foi alterado e por quem.' },
    ],
  },
  {
    slug: 'oficina-modelo',
    nome: 'Oficina Modelo',
    tipo: 'Site e orçamento online',
    origem: 'Projeto conceito',
    partida: 'zero',
    destaque: true,
    problema: 'Site de oficina costuma ser uma vitrine de banners com vários botões de WhatsApp. O cliente não faz ideia de quanto vai gastar, e o atendente começa cada conversa do zero.',
    conducao: 'Ninguém nos trouxe um pedido: olhamos o problema de perto e escolhemos uma prioridade, o orçamento. Primeiro veio um protótipo em duas versões visuais, depois uma demonstração que já calculava de verdade, e só então o site. No fim, revisamos a usabilidade e corrigimos o que atrapalhava.',
    solucao: 'Um site com vídeo 3D no topo e orçamento em quatro etapas: o carro, os serviços, a estimativa e a mensagem pronta para o WhatsApp. O atendente recebe o pedido montado, só confere e fecha.',
    feito: 'HTML, CSS e JavaScript, com a cena do carro animada e renderizada no Blender. Mais de 140 testes automáticos conferem o cálculo e as telas.',
    tecnologias: ['JavaScript', 'Vite', 'Blender'],
    aviso: 'Marca fictícia',
    nota: 'Marca, preços e contatos são fictícios. Modelo 3D do carro: Cadillac XT6, de 3dShowroom (Sketchfab), licença CC BY.',
    telas: telasDe('oficina-modelo', 'Início', 'Serviços', 'Estimativa'),
  },
  {
    slug: 'lock-system',
    nome: 'Lock System',
    tipo: 'App desktop',
    origem: 'Produto próprio, em desenvolvimento',
    partida: 'ideia',
    problema: 'No jogo Deadlock, escolher os itens certos depende de quem está do outro lado, e decidir isso no meio da partida é difícil. A ideia era ter a resposta pronta na tela.',
    conducao: 'O app começou pequeno e cresceu por versões. Comparamos desenhos de tela antes de escolher o visual, e cada versão foi testada dentro do jogo antes de seguir para a próxima.',
    solucao: 'Um app que sugere builds contra os heróis inimigos, analisa as partidas e mostra timers por cima do jogo, em português e inglês.',
    feito: 'Electron, React e TypeScript, com servidor na Cloudflare, atualização automática e quase 400 testes automatizados.',
    tecnologias: ['Electron', 'React', 'TypeScript', 'Cloudflare'],
    telas: telasDe('lock-system', 'Build', 'Heróis', 'Perfil'),
    link: { url: 'https://github.com/mello2601/lock-system-releases', texto: 'Ver no GitHub' },
  },
  {
    slug: 'aroma-cafe',
    nome: 'Aroma Café',
    tipo: 'E-commerce',
    origem: 'Projeto conceito',
    partida: 'zero',
    problema: 'Cafeteria vende pelo clima, e loja online costuma virar uma lista fria de produtos. Faltava levar para a tela a calma de uma cafeteria sem atrapalhar a compra.',
    conducao: 'Sem um pedido pronto, definimos nós mesmos o público e o caminho: uma abertura que passa o clima da casa e, para quem já sabe o que quer, categorias, busca e carrinho sempre à mão.',
    solucao: 'Uma loja com cardápio por categorias, busca em tempo real, detalhes de cada produto e carrinho lateral, do celular ao computador. O pagamento é simulado.',
    feito: 'React, TypeScript e Tailwind CSS, com o site publicado na Vercel.',
    tecnologias: ['React', 'TypeScript', 'Tailwind CSS'],
    telas: telasDe('aroma-cafe', 'Início', 'Cardápio', 'Carrinho'),
    link: { url: 'https://e-shop-aroma-cafe.vercel.app', texto: 'Ver o site' },
  },
  {
    slug: 'o-peregrino',
    nome: 'O Peregrino',
    tipo: 'Site educativo',
    origem: 'Projeto pessoal de Leonardo Fernandes',
    partida: 'ideia',
    problema: 'Livro longo é fácil de largar no meio. A ideia era dar a quem lê O Peregrino, de John Bunyan, um caminho visível até o fim.',
    conducao: 'A história do livro já é uma viagem. Então o progresso de leitura virou um mapa: cada capítulo é uma parada na jornada.',
    solucao: 'Um diário de leitura com o mapa da jornada, os capítulos lidos, anotações e o progresso salvo no navegador.',
    feito: 'HTML, CSS e JavaScript puro, publicado no GitHub Pages. Não pede cadastro: as anotações ficam no aparelho de quem lê.',
    tecnologias: ['HTML', 'CSS', 'JavaScript'],
    telas: telasDe('o-peregrino', 'Início', 'Mapa', 'Capítulos'),
    link: { url: 'https://leonardo18fer-hub.github.io/', texto: 'Ver o site' },
  },
  {
    slug: 'a-arte-da-guerra',
    nome: 'A Arte da Guerra',
    tipo: 'Site educativo',
    origem: 'Projeto pessoal de Leonardo Fernandes',
    partida: 'ideia',
    problema: 'O texto de Sun Tzu é curto e denso. Quem lê os 13 capítulos sem contexto deixa muita coisa passar.',
    conducao: 'Todos os capítulos seguem a mesma estrutura: título original, uma citação central, um resumo e os conceitos-chave. O visual veio da tinta, do papel envelhecido e do ouro da China imperial.',
    solucao: 'Uma página imersiva com os 13 capítulos explicados, contexto histórico e navegação rápida entre eles.',
    feito: 'Um único arquivo em HTML, CSS e JavaScript puro: abre em qualquer navegador, sem instalar nada.',
    tecnologias: ['HTML', 'CSS', 'JavaScript'],
    telas: telasDe('a-arte-da-guerra', 'Início', 'Sobre', 'Capítulos'),
    link: { url: 'https://github.com/leonardo18fer-hub/A-arte-da-guerra', texto: 'Ver no GitHub' },
  },
  {
    slug: 'o-principe',
    nome: 'O Príncipe',
    tipo: 'Site educativo',
    origem: 'Projeto pessoal de Leonardo Fernandes',
    partida: 'ideia',
    problema: 'São 26 capítulos de política escritos em 1513. Quem abre o livro de Maquiavel pela primeira vez se perde fácil.',
    conducao: 'A obra foi separada em camadas: um resumo geral, seis grandes temas e, para quem quer ir mais fundo, cada capítulo que abre com um clique.',
    solucao: 'Um site interativo com os 26 capítulos, a vida do autor e as citações mais conhecidas.',
    feito: 'Um único arquivo em HTML, CSS e JavaScript puro, com layout que se adapta do celular ao computador.',
    tecnologias: ['HTML', 'CSS', 'JavaScript'],
    telas: telasDe('o-principe', 'Início', 'Autor', 'Capítulos'),
    link: { url: 'https://github.com/leonardo18fer-hub/O-principe-site', texto: 'Ver no GitHub' },
  },
];

/** As partes da história na ordem, com o K ficando nítido a cada passo (sem a parte que ainda não temos). */
export const partesDaHistoria = (p: Projeto) => ([
  { n: 1, titulo: 'O problema', texto: p.problema },
  { n: 2, titulo: 'Como conduzimos', texto: p.conducao },
  { n: 3, titulo: 'A solução', texto: p.solucao },
  { n: 4, titulo: 'Como foi feito', texto: p.feito },
] as const).filter((x) => !!x.texto);

/** Projetos com página própria em /projetos/<slug>/. */
export type Case = Projeto & { modulos: NonNullable<Projeto['modulos']> };
export const cases = projetos.filter((p): p is Case => !!p.modulos);
