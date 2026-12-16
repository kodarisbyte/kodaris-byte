/**
 * "Quem faz": as fotos giram em volta de um projetor e quem está na frente aparece em bytes.
 * Clicar numa foto chama a mão mecânica, que joga a moeda e monta o card da pessoa.
 * O código só é baixado quando a seção está chegando na tela.
 */
export function iniciarEquipe() {
  const secao = document.querySelector<HTMLElement>('#equipe');
  if (!secao) return;
  const obs = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    obs.disconnect();
    import('./secao').then((m) => m.montarSecao(secao)).catch((erro) => console.warn('Seção da equipe sem animação:', erro));
  }, { rootMargin: '1600px 0px' });
  obs.observe(secao);
}
