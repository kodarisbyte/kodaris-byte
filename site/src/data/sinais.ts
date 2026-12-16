// Conteúdo da seção "Quantos sinais o seu negócio tem?" (components/Sinais.astro e scripts/sinais/).
// `em` é o segundo do vídeo em que cada parte começa: ao trocar um vídeo, atualize os tempos aqui
// e as peças que saltam da tela em scripts/sinais/pecas.ts.

export interface Cena {
  arquivo: string;
  titulo: string;
  link: string;
  /** onde o vídeo recomeça e onde para: o final fala com quem está no Instagram, não no site */
  volta: number;
  fim: number;
  /** fim da última parte da lista */
  ultima: number;
}

/** lado da frente do celular (o problema) e lado de trás (a solução) */
export const cenas: [Cena, Cena] = [
  { arquivo: 'cinco-sinais', titulo: '5 sinais de que seu negócio precisa de um site', link: 'https://www.instagram.com/kodarisbyte/', volta: 5.35, fim: 41.3, ultima: 39.4 },
  { arquivo: 'como-nasce-um-site', titulo: 'Como nasce um site', link: 'https://www.instagram.com/p/DgsRmVjxBXv/', volta: 0.05, fim: 41, ultima: 41 },
];

/** `curto` aparece no celular; `mensagem` é o que chega escrito no formulário de contato */
export const sinais = [
  { em: 5.3, texto: 'Seu cliente procura no Google e não te encontra.', curto: 'Fora do Google', mensagem: 'Meu cliente procura no Google e não me encontra.' },
  { em: 12.1, texto: 'Seu negócio vive só no Instagram.', curto: 'Só no Instagram', mensagem: 'Meu negócio vive só no Instagram.' },
  { em: 18.9, texto: 'Você responde as mesmas perguntas todo santo dia.', curto: 'Sempre as mesmas perguntas', mensagem: 'Respondo as mesmas perguntas todo santo dia.' },
  { em: 25.7, texto: 'Seu concorrente parece mais profissional.', curto: 'Concorrente na frente', mensagem: 'Meu concorrente parece mais profissional.' },
  { em: 32.6, texto: 'Você perde vendas enquanto dorme.', curto: 'Vendas perdidas à noite', mensagem: 'Perco vendas enquanto durmo.' },
];

export const passos = [
  { em: 4.5, nome: 'Briefing', texto: 'Primeiro, entendemos o seu negócio a fundo.' },
  { em: 10.5, nome: 'Planejamento', texto: 'Desenhamos o mapa: cada página e o caminho do cliente.' },
  { em: 16.5, nome: 'Design', texto: 'O visual ganha vida com as cores e a cara da sua marca.' },
  { em: 22.5, nome: 'Desenvolvimento', texto: 'Transformamos o design em código, linha por linha.' },
  { em: 29, nome: 'Testes', texto: 'Perfeito no computador, no tablet e no celular.' },
  { em: 35, nome: 'Lançamento', texto: 'Publicamos, conectamos o domínio e acompanhamos de perto.' },
];

/** frase abaixo da lista, pelo número de sinais marcados */
export const placar = [
  'Nenhum sinal marcado ainda.',
  '1 sinal já é motivo para conversar.',
  '2 sinais: tem cliente ficando pelo caminho.',
  '3 sinais: um site já faz falta no seu dia.',
  '4 sinais: o seu negócio está pedindo um site.',
  '5 de 5. Vamos resolver isso?',
];
