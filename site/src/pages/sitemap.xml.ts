// Sitemap para o Google: home, cases e privacidade. Gerado no build a partir de data/site.ts.
import type { APIRoute } from 'astro';
import { base, projetos } from '../data/site';

export const GET: APIRoute = ({ site }) => {
  const paginas = ['', ...projetos.map((p) => `projetos/${p.slug}/`), 'privacidade/'];
  const urls = paginas.map((c) => `  <url><loc>${new URL(base + c, site).href}</loc></url>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
