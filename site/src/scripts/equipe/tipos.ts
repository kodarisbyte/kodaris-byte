/** Cena 3D criada em cena-mao.js (o estado que ela desenha é montado em card.ts). */
export interface Cena {
  gl: WebGL2RenderingContext;
  /** false enquanto os shaders compilam em segundo plano */
  pronta(): boolean;
  tam(largura: number, altura: number): void;
  nivel(n: number): void;
  grade(colunas: number, linhas: number): void;
  desenha(estado: any): void;
  limpa(): void;
  matMao(mao: any): number[];
}
