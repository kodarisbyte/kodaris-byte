// Sitemap para o Google: home, projetos, cases e privacidade. Gerado no build a partir de data/projetos.ts.
import type { APIRoute } from 'astro';
import { base } from '../data/site';
import { cases } from '../data/projetos';

export const GET: APIRoute = ({ site }) => {
  const paginas = ['', 'projetos/', ...cases.map((p) => `projetos/${p.slug}/`), 'privacidade/'];
  const urls = paginas.map((c) => `  <url><loc>${new URL(base + c, site).href}</loc></url>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
