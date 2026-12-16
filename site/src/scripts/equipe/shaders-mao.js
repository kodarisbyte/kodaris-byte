// Shaders (GLSL ES 3.0) da cena da mão mecânica. Usados por cena-mao.js.

/** Ambiente de estúdio calculado na hora (softboxes), tom de cor e ruído. */
export const AMBIENTE = `
float cx(vec3 R, vec3 d, float w, float h, float b){
  float t = dot(R, d);
  if(t <= 0.02)return 0.;
  vec3 r = normalize(cross(vec3(.03, 1., .02), d)), u = cross(d, r);
  vec2 p = abs(vec2(dot(R, r), dot(R, u))/t)-vec2(w, h);
  float s = length(max(p, 0.))+min(max(p.x, p.y), 0.);
  return 1.-smoothstep(-b, b, s);
}
vec3 env(vec3 R, float ro){
  float b = mix(.05, .95, ro);
  float h = R.y*.5+.5;
  vec3 c = mix(vec3(.018, .010, .040), vec3(.060, .050, .125), h);
  c += vec3(.11, .09, .20)*exp(-R.y*R.y*14.);
  c += vec3(1., .97, 1.06)*4.4*cx(R, normalize(vec3(-.5, .72, .5)), .62, .26, b);
  c += vec3(.46, .24, 1.)*2.5*cx(R, normalize(vec3(.95, .12, .2)), .16, 1.1, b);
  c += vec3(.72, .52, 1.)*1.3*cx(R, normalize(vec3(-.95, -.12, .16)), .1, .9, b);
#ifndef LEVE
  c += vec3(.50, .36, .92)*.75*cx(R, normalize(vec3(.1, -.85, .4)), .9, .22, b);
  c += vec3(.86, .82, 1.)*1.1*cx(R, normalize(vec3(.22, .30, .92)), .85, .045, b);
#endif
  return c;
}
vec3 aces(vec3 x){
  return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.);
}
vec3 srgb(vec3 c){
  return pow(c, vec3(1./2.2));
}
float hash(vec3 p){
  p = fract(p*.3183+.1);
  p *= 17.;
  return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
}
float ruido(vec3 x){
  vec3 i = floor(x), f = fract(x);
  f = f*f*(3.-2.*f);
  return mix(mix(mix(hash(i), hash(i+vec3(1, 0, 0)), f.x), mix(hash(i+vec3(0, 1, 0)), hash(i+vec3(1, 1, 0)), f.x), f.y), mix(mix(hash(i+vec3(0, 0, 1)), hash(i+vec3(1, 0, 1)), f.x), mix(hash(i+vec3(0, 1, 1)), hash(i+vec3(1, 1, 1)), f.x), f.y), f.z);
}
`;

/** Cabeçalho comum a todos os shaders. */
export const CABECALHO = `#version 300 es
precision highp float;precision highp int;
`;

/** Malhas (mão, moeda). */
export const MALHA_VS = `${CABECALHO}layout(location = 0)in vec3 aP;
layout(location = 1)in vec3 aN;
layout(location = 2)in vec2 aM;
uniform mat4 uVP, uM, uS;
out vec3 vW, vN, vO;
out vec4 vS;
out vec2 vM;
void main(){
  vec4 w = uM*vec4(aP, 1.);
  vW = w.xyz;
  vN = normalize(mat3(uM)*aN);
  vO = aP;
  vM = aM;
  vS = uS*w;
  gl_Position = uVP*w;
}
`;

/** Metal da mão. */
export const METAL_FS = `${CABECALHO}precision highp sampler2DShadow;
in vec3 vW, vN, vO;
in vec4 vS;
in vec2 vM;
out vec4 o;
uniform vec3 uCam, uL;
uniform float uLi, uCarga, uT;
uniform sampler2DShadow uSM;
${AMBIENTE}
void main(){
  vec3 V = normalize(uCam-vW), N = normalize(vN);
  if(dot(N, V)<0.)N = -N;
  int k = int(vM.x+.5);
#ifdef LEVE
  float risco = .5;
#else
  float risco = ruido(vO*vec3(5., .7, 5.))*.6+ruido(vO*vec3(1.3, 9., 1.3))*.4;
#endif
  N = normalize(N+(risco-.5)*.07);
  vec3 F0;
  float ro;
  if(k == 0){
    F0 = vec3(.88, .87, .93);
    ro = .13+.17*risco;
  }else if(k == 1){
    F0 = vec3(.17, .165, .21);
    ro = .32+.2*risco;
  }else if(k == 4){
    F0 = vec3(.92, .60, .42);
    ro = .26;
  }else{
    F0 = vec3(.045);
    ro = .55;
  }
#ifdef LEVE
  float sh = .86;
#else
  vec3 s = vS.xyz/vS.w*.5+.5;
  float sh = 0.;
  for(int i = 0;i<9;i++){
    vec2 d = vec2(float(i%3)-1., float(i/3)-1.)/1024.*1.6;
    sh += texture(uSM, vec3(s.xy+d, s.z-.0035));
  }
  sh /= 9.;
  if(s.x<0. || s.x>1. || s.y<0. || s.y>1.)sh = 1.;
#endif
  float nv = max(dot(N, V), 0.);
  vec3 R = reflect(-V, N);
  vec3 F = F0+(max(vec3(1.-ro), F0)-F0)*pow(1.-nv, 5.);
  vec3 c = env(R, ro)*F*vM.y*mix(.34, 1., sh);
  c += (k == 3?vec3(.030, .026, .045):vec3(0.))*env(N, 1.)*3.;
  vec3 Ld = uL-vW;
  float D = length(Ld);
  Ld /= D;
  float at = uLi/(1.+pow(D/170., 2.));
  vec3 H = normalize(Ld+V);
  c += vec3(.62, .40, 1.)*at*(F*pow(max(dot(N, H), 0.), mix(90., 14., ro))*7.+F0*max(dot(N, Ld), 0.)*.55);
  if(k == 2){
    float p = .75+.25*sin(uT*9.-vW.x*.02);
    c = vec3(.40, .12, 1.)*(1.25+uCarga*2.6*p)+vec3(.3, .25, .35)*uCarga*p;
  }
  c = srgb(aces(c*1.12));
  if(k == 2){
    float p = .8+.2*sin(uT*14.-vW.x*.03);
    c = min(vec3(.60, .36, 1.)*(.80+.2*nv)+vec3(.42, .46, .30)*uCarga*p, 1.);
  }
  o = vec4(c, 1.);
}
`;

/** Passe de sombra: só profundidade. */
export const SOMBRA_FS = `${CABECALHO}out vec4 o;
void main(){
  o = vec4(1.);
}
`;

/** Moeda com o K em relevo. */
export const MOEDA_FS = `${CABECALHO}in vec3 vW, vN, vO;
in vec4 vS;
in vec2 vM;
out vec4 o;
uniform vec3 uCam;
uniform float uA, uQ;
uniform sampler2D uK;
${AMBIENTE}
void main(){
  vec3 V = normalize(uCam-vW), N = normalize(vN);
  float r = length(vO.xy);
  bool lado = abs(vO.z)<.046 && r>.985;
  vec2 p = vec2(vO.x, vO.z>0.?vO.y:-vO.y), uv = p*.5+.5;
  uv.y = 1.-uv.y;
  float tilt = 1.-pow(clamp(dot(N, V), 0., 1.), 5.);
  vec3 c;
  if(lado){
    float a = atan(vO.y, vO.x);
    N = normalize(N+.35*sin(a*110.)*vec3(-sin(a), cos(a), 0.));
    c = srgb(aces(env(reflect(-V, N), .2)*vec3(.86, .78, .98)*1.3+.03));
  }
  else if(r>.925){
    vec3 e = srgb(aces(env(reflect(-V, N), .18)*vec3(.9, .82, 1.)*1.4));
    c = mix(vec3(.784, .722, .910), e, tilt*.8);
  }
  else{
    float k = texture(uK, uv).r, h = .006;
    vec2 g = vec2(texture(uK, uv+vec2(h, 0.)).r-texture(uK, uv-vec2(h, 0.)).r, texture(uK, uv+vec2(0., h)).r-texture(uK, uv-vec2(0., h)).r);
    vec3 q = mix(vec3(.604, .471, .918), vec3(.165, .114, .322), clamp(distance(uv, vec2(.35, .28))/.718, 0., 1.));
    q *= 1.-.34*smoothstep(.62, .93, r);
    q = mix(q, vec3(1.), k);
    N = normalize(N+vec3(-g.x, g.y, 0.)*.9);
    vec3 e = srgb(aces(env(reflect(-V, N), .2)));
    c = q*mix(1., .62, tilt)+e*mix(.06, .75, tilt)*mix(vec3(.8, .66, 1.), vec3(1.), k);
    c += length(g)*.35*vec3(.8, .7, 1.);
  }
  c += uQ*vec3(.55, .40, .75);
  o = vec4(min(c, 1.)*uA, uA);
}
`;

/** Blocos que se juntam e montam o card. */
export const BLOCO_VS = `${CABECALHO}layout(location = 0)in vec3 aP;
layout(location = 1)in vec3 aN;
layout(location = 3)in vec2 aC;
layout(location = 4)in vec4 aR;
uniform mat4 uVP;
uniform vec4 uCard;
uniform vec2 uG;
uniform vec3 uO;
uniform vec2 uPr;
uniform float uB, uR, uRaio;
out vec3 vW, vN;
out vec2 vA, vF;
out float vE, vB;
mat3 gira(vec3 a, float t){
  a = normalize(a);
  float c = cos(t), s = sin(t), d = 1.-c;
  return mat3(c+a.x*a.x*d, a.y*a.x*d+a.z*s, a.z*a.x*d-a.y*s, a.x*a.y*d-a.z*s, c+a.y*a.y*d, a.z*a.y*d+a.x*s, a.x*a.z*d+a.y*s, a.y*a.z*d-a.x*s, c+a.z*a.z*d);
}
float io(float x){
  x = clamp(x, 0., 1.);
  return x<.5?4.*x*x*x:1.-pow(-2.*x+2., 3.)*.5;
}
void main(){
  vec2 q = (aC+.5)/uG;
  vec3 alvo = vec3(uCard.x+(q.x-.5)*uCard.z, uCard.y-(q.y-.5)*uCard.w, 0.);
  float diag = length(uCard.zw), dp = distance(alvo.xy, uPr)/diag;
  float t = max(uB-aR.x*.08, 0.), g = 1.-pow(1.-clamp(t/.6, 0., 1.), 3.);
  float rad = mix(20., uRaio*(.45+.85*aR.w), g), an = aR.y*6.2832+t*(8.5-4.*aR.w);
  vec3 v = uO+vec3(cos(an)*rad, sin(an)*rad*.55+(aR.z-.5)*uRaio*.35*g, sin(an+1.1)*rad*.75+40.);
  float ta = .24+.26*dp+aR.z*.06, e = io((t-ta)/.46);
  vec3 p = mix(v, alvo, e);
  p.z += 150.*sin(3.1416*e)*(1.-e);
  mat3 M = gira(aR.xyz-.45, (1.-e)*(aR.w*6.+t*8.));
  float s = smoothstep(0., .18, t)*mix(.62, 1., e);
  float ts = t-ta-.46;
  vE = (ts>0.?exp(-ts*6.5):e*e)+(1.-e)*.35;
  float tr = clamp((uR-dp*.62-aR.x*.05)/.40, 0., 1.);
  float ei = tr*tr*(3.-2.*tr);
  vec2 rd = normalize(alvo.xy-uPr+vec2(.01));
  M = gira(vec3(-rd.y, rd.x, 0.), -ei*2.0)*M;
  p.z += 110.*ei;
  p.xy += rd*26.*ei;
  s *= 1.-.75*ei;
  vE += 3.2*tr*(1.-tr);
  if(tr >= 1.)s = 0.;
  vec3 d = vec3(uCard.zw/uG*1.004, mix(14., 6., e));
  vec3 w = p+M*(aP*d*s);
  vW = w;
  vN = M*aN;
  vA = (q-.5)*uCard.zw+vec2(aP.x, -aP.y)*uCard.zw/uG;
  vF = aP.xy*step(.5, abs(aN.z));
  vB = max(1.-e, ei);
  gl_Position = uVP*vec4(w, 1.);
}
`;

export const BLOCO_FS = `${CABECALHO}in vec3 vW, vN;
in vec2 vA, vF;
in float vE, vB;
out vec4 o;
uniform vec3 uCam;
uniform vec4 uCard;
uniform vec2 uG;
${AMBIENTE}
void main(){
  vec2 q = abs(vA)-uCard.zw*.5+30.;
  if(length(max(q, 0.))>30.)discard;
  vec2 L = uCard.zw;
  float t = dot(vA, vec2(.5, .866))/(L.x*.5+L.y*.866)+.5;
  vec3 c = mix(vec3(.145, .122, .231), vec3(.071, .067, .114), clamp(t/.65, 0., 1.));
  vec3 V = normalize(uCam-vW), N = normalize(vN);
  if(dot(N, V)<0.)N = -N;
  vec3 e = srgb(aces(env(reflect(-V, N), .28)*vec3(.62, .50, .95)));
  c = mix(c, c*.6+e*.85, clamp(vB*1.4, 0., 1.));
  vec2 px = (.5-abs(vF))*L/uG;
  float b = min(px.x, px.y);
  float li = exp(-b*b*.10)+.20*exp(-b*.10);
  c += vec3(.66, .50, 1.)*li*vE*1.25+vec3(.30, .16, .62)*vE*.22;
  o = vec4(min(c, 1.), 1.);
}
`;

/** Efeitos de luz num quadrado: plasma, anel, clarão, feixe e brilho. */
export const LUZ_VS = `${CABECALHO}layout(location = 0)in vec2 aP;
uniform mat4 uVP, uM;
out vec2 v;
void main(){
  v = aP;
  gl_Position = uVP*uM*vec4(aP, 0., 1.);
}
`;

export const LUZ_FS = `${CABECALHO}in vec2 v;
out vec4 o;
uniform int uTipo;
uniform float uI, uT, uW;
${AMBIENTE}
void main(){
  float r = length(v), a = 0.;
  vec3 c = vec3(0.);
  if(uTipo == 0){ // esfera de plasma
    float R = .62, q = r/R;
    if(q<1.){
      float z = sqrt(1.-q*q);
      vec3 p = vec3(v/R, z);
      float a1 = uT*2.6;
      p.xz = mat2(cos(a1), -sin(a1), sin(a1), cos(a1))*p.xz;
#ifdef LEVE
      float n = ruido(p*3.2+uT*.9);
#else
      float n = ruido(p*2.6+uT*.9)*.6+ruido(p*5.5-uT*1.7)*.4;
#endif
      float fi = pow(1.-abs(2.*n-1.), 9.);
      c += vec3(.45, .22, 1.)*pow(1.-z, 2.2)*1.5+vec3(.86, .72, 1.)*fi*(.35+.65*(1.-z))*.95;
    }
    c += vec3(.48, .26, 1.)*exp(-pow(max(q-1., 0.)*4.2, 1.))*.55*smoothstep(1., .75, r)*step(1., q);
  }
  else if(uTipo == 1){
    float d = (r-.86)/uW;
#ifdef LEVE
    float n = .9;
#else
    float n = .65+.5*ruido(vec3(v*7., uT*2.));
#endif
    c = (vec3(.86, .76, 1.)*exp(-d*d*5.)+vec3(.45, .22, 1.)*exp(-abs(d)*1.5)*.6)*n*smoothstep(1., .95, r);
  }
  else if(uTipo == 2){
    float f = exp(-r*r*9.), h = exp(-v.y*v.y*2600.)*exp(-v.x*v.x*5.), an = atan(v.y, v.x);
#ifdef LEVE
    float ra = 0.;
#else
    float ra = pow(ruido(vec3(cos(an)*7., sin(an)*7., uT*3.)), 5.)*exp(-r*2.6)*3.;
#endif
    c = (vec3(.95, .90, 1.)*(f*1.1+h*.8)+vec3(.50, .28, 1.)*(exp(-r*3.2)*.55+ra))*smoothstep(1., .6, r);
  }
  else if(uTipo == 3){
    float y = v.y*.5+.5;
    c = vec3(.62, .44, 1.)*exp(-v.x*v.x*18.)*y*y*.9+vec3(1.)*exp(-v.x*v.x*260.)*y*y*y*.8;
  }
  else{
    c = vec3(.45, .24, 1.)*exp(-r*r*5.)*smoothstep(1., .7, r);
  }
  o = vec4(c*uI, 0.);
}
`;

/** Faíscas. */
export const FAISCA_VS = `${CABECALHO}layout(location = 0)in vec2 aP;
layout(location = 1)in vec4 aR;
layout(location = 2)in vec4 aQ;
uniform mat4 uVP;
uniform vec3 uO, uD;
uniform float uT, uV, uAb, uG, uTam;
out vec2 v;
out float vA;
vec3 pos(float t){
  vec3 d = normalize(mix(uD, normalize(aR.xyz*2.-1.), uAb));
  float s = uV*(.25+.95*aR.w);
  return uO+d*s*(1.-exp(-3.2*t))/3.2+vec3(0., -uG, 0.)*t*t;
}
void main(){
  float vida = .35+.75*aQ.x, t = uT;
  vA = t <= 0.?0.:clamp(1.-t/vida, 0., 1.);
  vec4 a = uVP*vec4(pos(t), 1.), b = uVP*vec4(pos(max(t-.035, 0.)), 1.);
  vec2 d = a.xy/a.w-b.xy/b.w;
  d = length(d)>1e-5?normalize(d):vec2(0., 1.);
  vec3 p = mix(pos(max(t-.035, 0.)), pos(t), aP.y*.5+.5);
  vec3 e = normalize(pos(t)-pos(max(t-.035, 0.))+vec3(0., 1e-3, 0.));
  vec3 l = normalize(cross(e, vec3(0., 0., 1.))+vec3(1e-4));
  float w = uTam*(.4+aQ.y)*vA;
  p += l*aP.x*w+e*aP.y*w*1.5;
  v = aP;
  gl_Position = uVP*vec4(p, 1.);
  if(vA <= 0.)gl_Position = vec4(2.);
}
`;

export const FAISCA_FS = `${CABECALHO}in vec2 v;
in float vA;
out vec4 o;
void main(){
  float a = exp(-v.x*v.x*3.5)*smoothstep(1., .2, abs(v.y));
  o = vec4((vec3(.62, .40, 1.)*a+vec3(.9, .85, 1.)*exp(-v.x*v.x*16.)*a)*vA*1.3, 0.);
}
`;
