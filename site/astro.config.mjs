// @ts-check
import { defineConfig } from 'astro/config';

// Publicado em GitHub Pages com domínio próprio: https://kodarisbyte.com.br/
// (o antigo kodarisbyte.github.io/kodaris-byte/ redireciona para cá)
export default defineConfig({
  site: 'https://kodarisbyte.com.br',
  // O padrão do Astro 7 ('jsx') apaga a quebra de linha entre elementos e gruda palavras ("Transformamosideias").
  compressHTML: true,
  // Sem isto o CSS sai com media queries em sintaxe nova, que o iOS anterior ao 16.4 ignora (o layout de celular quebra).
  vite: { build: { cssTarget: ['chrome90', 'edge90', 'firefox90', 'safari15'] } },
});
