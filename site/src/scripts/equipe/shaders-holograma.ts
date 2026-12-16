// Shaders (GLSL ES 3.0) do holograma. Cada ponto lê no mapa da pessoa: r = luz, g = recorte, b = relevo.

export const HOLOGRAMA_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aGrade;   // 0..1, y para baixo
layout(location = 1) in vec4 aSorte;   // quatro números sorteados por ponto
uniform sampler2D uMapa;
uniform vec2 uDePara, uGiro, uTela, uCentro;
uniform float uPessoas, uTroca, uTempo, uTamanho, uPonto, uCamera, uEntrada;
out vec3 vCor;
out float vAlfa;

vec3 ler(float pessoa) {
  return texture(uMapa, vec2((aGrade.x * .992 + .004 + pessoa) / uPessoas, aGrade.y)).rgb;
}
mat2 gira(float a) {
  return mat2(cos(a), -sin(a), sin(a), cos(a));
}

void main() {
  float altura = 1. - aGrade.y;

  // troca de pessoa: começa embaixo e sobe, cada ponto no seu tempo
  float t = clamp(uTroca * 1.75 - altura * .45 - aSorte.x * .30, 0., 1.);
  t = t * t * (3. - 2. * t);
  float voo = 4. * t * (1. - t);
  vec3 m = mix(ler(uDePara.x), ler(uDePara.y), t);

  // entrada: os pontos sobem do projetor
  float nasce = clamp(uEntrada * 1.7 - altura * .8 - aSorte.y * .3, 0., 1.);
  nasce = 1. - pow(1. - nasce, 3.);

  vec3 p = vec3(aGrade.x - .5, .5 - aGrade.y, (m.b - .5) * .42);
  float a = voo * (1.2 + 3. * aSorte.x) * (aSorte.z > .5 ? .55 : -.55);
  p.xz = gira(a) * (p.xz * (1. + voo * (.15 + .75 * aSorte.w)));
  p.y += voo * (aSorte.y - .42) * .34;
  p += (aSorte.zxy - .5) * voo * .10;
  p = mix(vec3((aSorte.x - .5) * .10, uCentro.x / uTamanho + (aSorte.y - .5) * .02, (aSorte.z - .5) * .1), p, nasce);

  // a base se desfaz e escorre para o projetor
  float base = smoothstep(.875, 1., aGrade.y);
  float cai = fract(aSorte.x + uTempo * (.10 + .12 * aSorte.y));
  p.y -= base * cai * .16 * aSorte.w;
  p.x *= 1. - base * cai * .55;
  float some = mix(1., (1. - cai) * step(aSorte.z, 1.15 - base), base);

  p.x += .0016 * sin(uTempo * 1.7 + aSorte.x * 40.);
  p.xz = gira(uGiro.x) * p.xz;
  p.yz = gira(-uGiro.y) * p.yz;

  vec3 mundo = p * uTamanho;
  mundo.y += uCentro.y;
  float persp = uCamera / (uCamera - mundo.z);
  gl_Position = vec4(mundo.xy * persp / (uTela * .5), 0., 1.);

  // brilho: luz da foto + linha de varredura + alguns bytes piscando
  float visivel = smoothstep(.12 + .62 * aSorte.y, .30 + .66 * aSorte.y, m.g);
  float linha = exp(-pow((altura - fract(uTempo * .16) * 1.5 + .2) * 26., 2.));
  float pisca = step(.985, fract(aSorte.w * 7. + uTempo * (.15 + .2 * aSorte.x)));
  float brilho = max((.07 + .95 * m.r) * visivel, .42 * voo * visivel) + (linha * .16 + pisca * .40) * visivel;

  gl_PointSize = uPonto * persp * (.34 + .60 * sqrt(clamp(brilho, 0., 1.))) * mix(1.2, 1., nasce);
  vCor = mix(vec3(.27, .15, .60), vec3(.62, .46, .98), smoothstep(.05, .50, brilho));
  vCor = mix(vCor, vec3(.95, .91, 1.), smoothstep(.45, 1., brilho));
  vAlfa = some * visivel * clamp(.30 + brilho * .85, 0., 1.) * mix(.16, 1., nasce * nasce) * min(1., uEntrada * 4.);
  if (vAlfa < .01) gl_Position = vec4(2.);
}
`;

export const HOLOGRAMA_FS = `#version 300 es
precision highp float;
in vec3 vCor;
in float vAlfa;
out vec4 cor;

void main() {
  float a = smoothstep(1., .72, length(gl_PointCoord - .5) * 2.) * vAlfa;
  cor = vec4(vCor * a, a * .55);
}
`;
