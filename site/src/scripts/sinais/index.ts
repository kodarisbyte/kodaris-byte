/**
 * "Quantos sinais o seu negócio tem?": as cenas do vídeo saltam do celular, os sinais marcados viram
 * selos no aparelho e o giro mostra a solução. O código só é baixado quando a seção está chegando.
 */
export function iniciarSinais() {
  const secao = document.querySelector<HTMLElement>('.sinais');
  if (!secao) return;
  // os controles do navegador só servem para quem está sem JavaScript
  secao.querySelectorAll('video').forEach((v) => { v.controls = false; });
  const obs = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    obs.disconnect();
    import('./secao').then((m) => m.montarSinais(secao)).catch((erro) => {
      console.warn('Seção dos sinais sem animação:', erro);
      secao.querySelectorAll('video').forEach((v) => { v.controls = true; });
    });
  }, { rootMargin: '900px 0px' });
  obs.observe(secao);
}
