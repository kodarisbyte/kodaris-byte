/** Marca a tela da vez (imagens e abas) dentro de `raiz` e devolve o índice dela. */
export function marcarTela(raiz: ParentNode, n: number) {
  const imgs = raiz.querySelectorAll('.hist-janela img'), abas = raiz.querySelectorAll('.hist-abas button');
  const tela = (n + imgs.length) % imgs.length;
  imgs.forEach((x, i) => x.classList.toggle('ativa', i === tela));
  abas.forEach((x, i) => { x.classList.toggle('ativa', i === tela); x.setAttribute('aria-pressed', String(i === tela)); });
  return tela;
}
