/**
 * Contorno de cada pessoa na foto (quadrada, 480 px), para o holograma formar só a pessoa
 * e não o fundo. Trocou a foto? Redesenhe o contorno por cima dela em qualquer editor de
 * vetor e cole o "d" do path aqui. Quem não tiver contorno usa o PADRAO.
 */
export interface Contorno {
  d: string;
  /** > 1 clareia o rosto, < 1 escurece */
  ganho: number;
  /** > 1 aumenta o contraste dos tons médios */
  gama: number;
  /** fundo claro na foto: apaga o brilho que sobra na borda do recorte */
  fundoClaro: boolean;
}

export const PADRAO: Contorno = {
  d: 'M240 30C345 30 400 110 396 220C394 300 372 352 340 392C400 412 440 440 456 480L24 480C40 440 80 412 140 392C108 352 86 300 84 220C80 110 135 30 240 30Z',
  ganho: 0.95, gama: 1.15, fundoClaro: true,
};

export const contornos: Record<string, Contorno> = {
  'leo.webp': {
    d: 'M118 92C150 40 215 22 285 32C350 40 420 90 438 150C446 200 420 290 372 318C352 340 330 352 318 372L282 400C262 428 250 430 258 480L0 480L4 420C40 360 78 348 88 330C62 300 64 250 98 225C86 180 96 120 118 92Z',
    ganho: 0.98, gama: 1.12, fundoClaro: true,
  },
  'matheus.webp': {
    d: 'M66 178C78 100 140 32 232 28C330 28 412 90 420 190C432 250 420 330 392 372C380 400 372 412 404 430L450 480L28 480L92 408C70 350 62 320 52 290C56 250 60 220 66 178Z',
    ganho: 0.95, gama: 1.2, fundoClaro: true,
  },
  'rafael.webp': {
    d: 'M122 100C140 54 190 32 246 34C310 38 348 76 350 130C352 160 350 190 364 206C368 240 356 280 344 296C340 320 344 340 356 352C420 366 460 384 480 400L480 480L0 480C20 440 60 392 148 358C152 340 140 310 132 290C116 270 108 236 118 214C116 180 112 130 122 100Z',
    ganho: 0.92, gama: 1.35, fundoClaro: true,
  },
  'kaio.webp': {
    d: 'M76 250C70 170 96 96 150 62C210 26 300 30 352 70C400 104 420 176 404 252C408 296 396 322 378 332C374 366 362 400 350 428C392 442 420 460 432 480L160 480C172 458 166 440 156 418C138 382 130 344 126 306C102 298 84 280 76 250Z',
    ganho: 0.98, gama: 1.05, fundoClaro: false,
  },
};
