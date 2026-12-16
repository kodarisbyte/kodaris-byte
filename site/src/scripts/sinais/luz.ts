/**
 * Luz da tela vazando para o ambiente: o vídeo reduzido a 6×10 pontos, borrado no próprio canvas
 * (mais barato que um blur de CSS desse tamanho) e puxado para o violeta da marca.
 */
export function criarLuz(canvas: HTMLCanvasElement) {
  const LARGURA = 40, ALTURA = 64, INTERVALO = 0.07;
  canvas.width = LARGURA;
  canvas.height = ALTURA;
  const ctx = canvas.getContext('2d')!;
  const mini = document.createElement('canvas');
  mini.width = 6;
  mini.height = 10;
  const ctxMini = mini.getContext('2d')!;
  ctxMini.imageSmoothingQuality = 'high';
  let ultima = -1;

  return (video: HTMLVideoElement, tempo: number) => {
    if (tempo - ultima < INTERVALO || video.readyState < 2) return;
    ultima = tempo;
    ctxMini.globalAlpha = 0.3; // mistura com o quadro anterior: a luz muda devagar
    ctxMini.drawImage(video, 0, 0, 6, 10);

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(mini, 0, 0, LARGURA, ALTURA);
    for (let i = 1; i < 14; i++) {
      const angulo = i * 2.4, raio = 2.6 * Math.sqrt(i);
      ctx.globalAlpha = 1 / (i + 1);
      ctx.drawImage(mini, Math.cos(angulo) * raio, Math.sin(angulo) * raio, LARGURA, ALTURA);
    }
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#8f5cff';
    ctx.fillRect(0, 0, LARGURA, ALTURA);
  };
}
