import * as THREE from 'three';
import { Rng } from '../../sim/math';
import { fsMat, rawMat, type FsPass, type Textures } from './bake';
import { makeMistUniforms, MIST_GLSL } from './mist';
import type { Mood } from './palette';

/** Uniforms som himmel, hav og øyer deler, så speilbildet alltid stemmer med himmelen. */
export const makeSkyUniforms = () => ({
  uZen: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
  uCloudL: { value: new THREE.Color() }, uCloudS: { value: new THREE.Color() },
  uSunDir: { value: new THREE.Vector3() }, uKeyDir: { value: new THREE.Vector3() }, uGlowDir: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color() },
  uCloudTex: { value: null as THREE.Texture | null }, uCloudRot: { value: 0 }, uFoamTex: { value: null as THREE.Texture | null },
  uStorm: { value: 0 }, uNight: { value: 0 }, uFlash: { value: 0 }, uFlashDir: { value: new THREE.Vector3(1, 0, 0) }, uCeil: { value: new THREE.Vector2() },
  uKeyI: { value: 1 }, ...makeMistUniforms(),
});
export type SkyUniforms = ReturnType<typeof makeSkyUniforms>;

export const SKY_GLSL = /* glsl */`
uniform vec3 uZen,uMid,uHor,uGlow,uCloudL,uCloudS,uSunDir,uKeyDir,uGlowDir,uSunCol,uFlashDir;
uniform sampler2D uCloudTex,uFoamTex; uniform float uCloudRot,uStorm,uNight,uFlash,uKeyI; uniform vec2 uCeil;
float sat(float x){ return clamp(x,0.,1.); }
vec3 skyBase(vec3 d){
  float e=max(d.y,0.);
  vec3 c=mix(uHor,uMid,1.-exp(-e*6.5)); c=mix(c,uZen,smoothstep(.06,.85,sqrt(e)*.92));
  float s=dot(normalize(d.xz+1e-5),normalize(uGlowDir.xz+1e-5))*.5+.5, s2=s*s; s2*=s2;
  float g=s2*s*exp(-e*5.)*(1.-.65*uStorm);
  c=mix(c,uGlow*1.12,g*.72);
  float h=max(dot(d,uGlowDir),0.); float h2=h*h; h2*=h2; float h8=h2*h2;
  c+=uGlow*(h8*.16+pow(h,64.)*.35)*(1.-.7*uStorm);
  c+=vec3(.55,.68,1.)*uFlash*(.25+1.4*pow(max(dot(d,uFlashDir)*.5+.5,0.),6.))*exp(-e*1.2);
  return c;
}
vec2 cloudUv(vec3 d){ return vec2(atan(d.z,d.x)*.15915494+.5+uCloudRot, sqrt(sat(d.y))); }
// rgb: lys fra topp, venstre, høyre. a: tetthet
vec3 cloudShade(vec4 t, vec3 d, vec3 base){
  vec2 side=vec2(-d.z,d.x)/max(length(d.xz),1e-3);
  float lr=dot(side,uKeyDir.xz), front=dot(normalize(d.xz+1e-5),normalize(uKeyDir.xz+1e-5));
  float lit=t.r*mix(.45,.8,uKeyDir.y)+t.g*max(-lr,0.)*.75+t.b*max(lr,0.)*.75+(t.g+t.b)*.22*sat(-front);
  float thin=1.-t.a, back=pow(max(dot(d,uKeyDir),0.),6.);
  lit=lit*(1.-.35*back)+back*thin*.70;
  lit=smoothstep(.08,.95,lit);
  vec3 c=mix(uCloudS,uCloudL*1.18,lit); c+=uGlow*back*thin*.42*(1.-uNight*.6);
  c+=vec3(.6,.72,1.)*uFlash*(.35+t.r*.8)*(.2+1.6*pow(max(dot(d,uFlashDir)*.5+.5,0.),5.));
  return mix(base,c,smoothstep(.0,.2,d.y)*.35+.62);
}` + MIST_GLSL;

const CLOUD_BAKE = /* glsl */`
uniform highp sampler3D uN; uniform vec4 uSeed; uniform float uCover,uScale;
float dens(vec3 p, bool fine){
  float h=(p.y-900.)/1500.; if(h<0.||h>1.) return 0.;
  vec3 q=p*uScale+uSeed.xyz*4000.;
  float lo=texture(uN,vec3(q.xz/17000.,uSeed.w)).b, cl=texture(uN,vec3(q.xz/5200.,uSeed.w+.37)).b;
  float cov=smoothstep(.0,.42,lo*.45+cl*.75-1.02+uCover*.95);
  if(cov<=0.) return 0.;
  float top=mix(.12,1.,cov*cov); float prof=smoothstep(0.,.05,h)*(1.-smoothstep(top*.35,top,h));
  float b=texture(uN,q/vec3(2300.,2000.,2300.)).r;
  float d=cov*prof*1.12-(1.-b)*1.02+.05; if(d<=0.) return 0.;
  if(fine){ float f=texture(uN,q/760.+.3).g; float ff=texture(uN,q/270.+.1).g; d-=((1.-f)*.62+(1.-ff)*.34)*.52*(1.-smoothstep(.05,.7,d)); }
  return max(d,0.)*3.6;
}
float shadow(vec3 p, vec3 l){ float s=0.; float st=70.; for(int i=0;i<6;i++){ p+=l*st; s+=dens(p,false)*st; st*=1.45; } return s; }
void main(){
  float az=(vUv.x-.5)*6.2831853, y=vUv.y*vUv.y; y=max(y,.004); float c=sqrt(max(1.-y*y,0.)); vec3 d=vec3(cos(az)*c,y,sin(az)*c);
  // Buet jord så skylaget lander på horisonten
  float R=360000.; float b=d.y*R; float t0=-b+sqrt(b*b+2.*R*900.), t1=-b+sqrt(b*b+2.*R*2400.);
  t1=min(t1,t0+26000.); int N=90; float dt=(t1-t0)/float(N); 
  vec3 side=vec3(-d.z,0.,d.x)/max(c,1e-3);
  float T=1.; vec3 L=vec3(0.); float jit=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  float dist=0.;
  for(int i=0;i<N;i++){ float t=t0+(float(i)+jit)*dt; vec3 p=d*t; p.y+=t*t/(2.*R)*c*c; 
    float r=dens(p,true); if(r>.01){ float a=1.-exp(-r*min(dt,240.)*.013);
      vec3 l=vec3(shadow(p,normalize(vec3(0.,1.,0.)+d*-.25)),shadow(p,normalize(side*-1.+vec3(0.,.35,0.))),shadow(p,normalize(side+vec3(0.,.35,0.))));
      l=exp(-l*.0021)*.72+exp(-l*.0005)*.28; float h=(p.y-900.)/1500.; l*=mix(.55,1.05,smoothstep(0.,.5,h));
      L+=l*a*T; dist+=t*a*T; T*=1.-a; if(T<.01) break; } }
  float A=1.-T; L/=max(A,1e-3); dist/=max(A,1e-3);
  A*=1.-smoothstep(40000.,95000.,dist)*.8; A*=smoothstep(.004,.03,d.y);
  gl_FragColor=vec4(L,A);
}`;

const DOME_VERT = /* glsl */`varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=vec4(p.xy,p.w*.9999995,p.w); }`;
const DOME_FRAG = SKY_GLSL + /* glsl */`
#ifndef PROBE
varying vec3 vD;
#endif
uniform vec3 uMoonDir,uDeep,uUnderCol; uniform int uAurN; uniform float uCloudLod,uLod,uSunVis,uMoonVis,uStars,uAurora,uTime,uUnder,uDisk; uniform vec2 uAur;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
void main(){
  #ifdef PROBE
  float pv=vUv.y*vUv.y, pa=(vUv.x-.5)*6.2831853, pc=sqrt(max(1.-pv*pv,0.)); vec3 d=vec3(cos(pa)*pc,max(pv,.004),sin(pa)*pc);
  #else
  vec3 d=normalize(vD);
  #endif
  if(uUnder>.5){ float u=d.y*.5+.5; vec3 c=uUnderCol*mix(.12,1.7,u*u*u); c+=uUnderCol*pow(max(dot(d,uKeyDir),0.),5.)*1.1; gl_FragColor=vec4(c,1.); return; }
  float y=d.y, sunD=0.; vec3 orb=vec3(0.); if(y<-.03){ gl_FragColor=vec4(uDeep,1.); return; } // skjules av havet uansett
  vec3 c=skyBase(d);
  if(y>0.){
    // Stjerner i to størrelser
    #ifndef PROBE
    if(uStars>.01){
      vec3 a=abs(d); vec2 q=a.x>a.y&&a.x>a.z?d.yz/a.x:(a.y>a.z?d.xz/a.y:d.xy/a.z); q=q*46.+a.zx*3.;
      vec2 id=floor(q), f=fract(q)-.5; float r=h21(id); vec2 o=(vec2(h21(id+3.1),h21(id+7.7))-.5)*.7; float L=length(f-o);
      float tw=.65+.35*sin(uTime*(2.+r*5.)+r*40.); float big=step(.965,r);
      c+=mix(vec3(.75,.85,1.),vec3(1.,.85,.7),h21(id+1.7))*smoothstep(.07+.05*big,.0,L)*step(.72,r)*(.5+2.6*big)*tw*uStars*smoothstep(.02,.25,y);
      float mw=textureLod(uFoamTex,vec2(atan(d.z,d.x)*.5,y*.9),1.).b; float bd=dot(d,normalize(vec3(.55,.45,-.7))), band=exp(-bd*bd*14.); c+=vec3(.09,.12,.2)*band*smoothstep(.35,.8,mw)*uStars*.9;
    }
    #endif
    // Måne med tegnede kratre
    if(uMoonVis>.01){ float m=dot(d,uMoonDir); vec3 r=normalize(cross(uMoonDir,vec3(0.,1.,0.))), up=cross(r,uMoonDir); vec2 mp=vec2(dot(d,r),dot(d,up))/.045; float R=length(mp);
      if(m>0.){ float disk=smoothstep(1.,.955,R); float cr=textureLod(uFoamTex,mp*.09+.31,1.).b; vec3 mc=mix(vec3(.40,.50,.72),vec3(1.,.98,.93),smoothstep(.42,.56,cr))*mix(.7,1.,sqrt(max(1.-R*R,0.)));
        
        #ifndef PROBE
        c=mix(c,mc*.98,disk*uMoonVis); orb=vec3(.42,.56,.80)*.16*(disk+.35*exp(-max(R-1.,0.)*1.6))*uMoonVis;
        #endif
         c+=vec3(.36,.52,.85)*(exp(-R*.55)*.5+exp(-R*.14)*.13)*uMoonVis*smoothstep(0.,.35,m); } }
    // Sol: tydelig skive, varm krone
    if(uSunVis>.01){ float s=max(dot(d,uSunDir),0.); float a=acos(min(s,1.)); sunD=smoothstep(.034,.0305,a)*uSunVis; c+=uSunCol*(exp(-a*26.)*.9+exp(-a*7.)*.18)*uSunVis*(1.-.75*uStorm); }
    // Nordlys: lys samles oppover i høyden, så båndene henger som forheng
    if(uAurora>.01&&y>.02){ vec3 au=vec3(0.); float av=0.; float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      for(int i=0;i<uAurN;i++){ float u=(float(i)+jit)/float(uAurN); float H=.62+u*u*.62+u*.18; vec2 p=d.xz*H/(y+.18);
        vec2 w=textureLod(uFoamTex,p*vec2(.055,.043)+uAur,2.).rb; float n=textureLod(uFoamTex,p*vec2(.021,.027)-uAur*.7+.4,1.).b; 
        float x=p.x*.33+p.y*.21+(n-.5)*3.4+(w.y-.5)*.55; float f=abs(fract(x)-.5)*2.; float band=pow(sat(1.-f*2.1),3.)+pow(sat(1.-abs(f-.62)*4.),3.)*.45; band*=smoothstep(.36,.56,textureLod(uFoamTex,p*.034+uAur*1.6+.7,2.).b);
        av=mix(av,band,.62); vec3 col=mix(vec3(.10,1.,.50),mix(vec3(.12,.75,.95),vec3(.62,.20,1.),smoothstep(.35,.95,u)),smoothstep(.12,.7,u)); au+=col*av*exp(-u*2.1)*mix(.5,1.,smoothstep(0.,.06,u)); }
      au*=6.2/float(uAurN); c+=au*uAurora*smoothstep(.02,.20,y)*(1.-smoothstep(.72,1.,y)*.5); }
    // Skyer, med litt eting i kantene så de blir malte og ikke uskarpe
    vec2 uv=cloudUv(d); float n=textureLod(uFoamTex,uv*vec2(9.,5.),uLod).b-.5, n2=textureLod(uFoamTex,uv*vec2(31.,15.)+.2,uLod+1.4).b-.5;
    vec4 t=textureLod(uCloudTex,uv+vec2(n,n2)*.0035,0.);
    float n3=textureLod(uFoamTex,uv*vec2(83.,37.)+n*.05,uLod+2.8).b-.5; t.a=sat(t.a+(n*.7+n2*.9+n3*.6)*t.a*(1.-t.a)*4.2); t.a=smoothstep(.02,.92,t.a)*(1.-.8*uStorm*smoothstep(.10,.30,y));
    t.rgb*=1.+n2*.55+n3*.40+n*.25;
    float bulk=textureLod(uCloudTex,uv,max(uCloudLod-2.,0.)).a; vec3 cc=cloudShade(vec4(t.rgb,smoothstep(.1,.95,bulk)),d,c); c=mix(c,cc,t.a*(1.-.12*uNight)); float open=1.-t.a; open*=open*open;
    // Stormlokk med rifter
    if(uStorm>.01){ vec2 p=d.xz/(y+.16); float sl=max(0.,uLod+log2(.034/((y+.16)*(y+.16)))); float a=textureLod(uFoamTex,p*.055+uCeil,sl).b, b=textureLod(uFoamTex,p*.17+uCeil*2.3+a*.12,sl+1.6).b, k=textureLod(uFoamTex,p*.021-uCeil*.4,max(sl-1.4,0.)).b;
      float cv=smoothstep(.62-.42*uStorm,.95-.42*uStorm,a*.55+b*.25+k*.32); float bump=smoothstep(.34,.62,b*.5+a*.32+k*.18);
      vec3 s=mix(uCloudS*.30,mix(uCloudS,uCloudL,.80),bump*bump*(.7+.6*k)); float gap=exp(-pow(max(acos(min(dot(d,uKeyDir),1.)),0.)*2.6,2.)); 
      s+=uCloudL*gap*(.25+.9*bump); s+=vec3(.55,.68,1.)*uFlash*(.25+bump)*(.25+1.7*pow(max(dot(d,uFlashDir)*.5+.5,0.),4.));
      s=mix(uHor,s,smoothstep(0.,.22,y)*.75+.25); c=mix(c,s,cv*smoothstep(.0,.12,y)*min(1.,uStorm*1.5)*(1.-gap*.72)*.95); open*=1.-cv*uStorm; }
    #ifndef PROBE
    c=mix(c,uSunCol*uDisk,sunD*open); orb+=mix(vec3(1.),uSunCol,.35)*sunD*(.30+.25*open);
    #endif
  } else { vec3 h=skyBase(normalize(vec3(d.x,.004,d.z))); c=mix(h,uDeep,smoothstep(0.,-.03,y)); }
  if(uMist.x>.001){ vec4 ms=mist(cameraPosition,normalize(vec3(d.x,max(y,0.),d.z)),500.); c=mix(ms.rgb,c,ms.a)+orb*(1.-ms.a)*smoothstep(-.02,.55,y)*1.25; } // blek skive gjennom tåka
  gl_FragColor=vec4(min(c,vec3(60.)),1.);
}`;

/** Himmelen brettet ut i et lite kart, så havet speiler akkurat de skyene, det nordlyset og de lynene man ser. */
export const PROBE_GLSL = /* glsl */`uniform sampler2D uProbe; vec3 skyProbe(vec3 d,float lod){ return textureLod(uProbe,vec2(atan(d.z,d.x)*.15915494+.5,sqrt(clamp(d.y,0.,1.))),lod).rgb; }
`;

export class Sky {
  private probeMat: THREE.ShaderMaterial; readonly probe = new THREE.WebGLRenderTarget(512, 128, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial; private rough: THREE.WebGLRenderTarget | null = null; private fine: THREE.WebGLRenderTarget | null = null; private next: THREE.WebGLRenderTarget | null = null; private tile = -1; readonly cloudLod = { value: 3 }; private bakeMat: THREE.ShaderMaterial; private key = '';
  constructor(public su: SkyUniforms, tex: Textures) {
    this.mat = rawMat({
      vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, side: THREE.BackSide, depthWrite: false,
      uniforms: { ...su, uMoonDir: { value: new THREE.Vector3() }, uDeep: { value: new THREE.Color() }, uUnderCol: { value: new THREE.Color() }, uSunVis: { value: 1 }, uMoonVis: { value: 0 }, uStars: { value: 0 }, uAurora: { value: 0 }, uTime: { value: 0 }, uUnder: { value: 0 }, uDisk: { value: 22 }, uLod: { value: 0 }, uCloudLod: this.cloudLod, uAurN: { value: 10 }, uAur: { value: new THREE.Vector2() } },
    });
    this.mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 0.5; this.mesh.name = 'himmel';
    this.probeMat = fsMat(DOME_FRAG, this.mat.uniforms, { defines: { PROBE: 1 } });
    this.bakeMat = fsMat(CLOUD_BAKE, { uN: { value: tex.noise3 }, uSeed: { value: new THREE.Vector4() }, uCover: { value: 0.5 }, uScale: { value: 1 } });
  }
  /**
   * Maler skyene for dette frøet og farvannet. En grov versjon er klar med én gang, den fine kommer flis for flis
   * utover bilderutene, så svake skjermkort verken hakker eller går i tidsavbrudd.
   */
  bake(r: THREE.WebGLRenderer, fs: FsPass, seed: number, region: number, cover: number, scale: number, width: number) {
    const same = this.key.startsWith(`${seed}/${region}/`), key = `${seed}/${region}/${width}`; if (key === this.key) return; this.key = key;
    const mk = (w: number) => new THREE.WebGLRenderTarget(w, w / 4, { depthBuffer: false, wrapS: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.NoColorSpace });
    this.rough ??= mk(512); if (this.next) this.next.dispose(); this.next = mk(width);
    const rng = new Rng(seed * 7 + region * 101 + 5), u = this.bakeMat.uniforms;
    u.uSeed!.value.set(rng.next(), rng.next(), rng.next(), rng.next()); u.uCover!.value = cover; u.uScale!.value = 1 / scale;
    this.tile = 0; if (same && this.fine) return; // bare ny oppløsning: vis den gamle til den nye er ferdig
    fs.draw(r, this.bakeMat, this.rough); r.setRenderTarget(null); this.use(this.rough); this.fine?.dispose(); this.fine = null;
  }
  private use(t: THREE.WebGLRenderTarget) { this.su.uCloudTex.value = t.texture; this.cloudLod.value = Math.log2(t.width) - 6; }
  /** Neste flis. Returnerer false når alt er ferdig. */
  work(r: THREE.WebGLRenderer, fs: FsPass): boolean {
    const f = this.next; if (this.tile < 0 || !f) return false; const T = 256, nx = f.width / T, ny = Math.ceil(f.height / T), i = this.tile++, x = (i % nx) * T, y = Math.floor(i / nx) * T, last = this.tile >= nx * ny;
    f.scissorTest = true; f.scissor.set(x, y, T, T); f.texture.generateMipmaps = last; fs.draw(r, this.bakeMat, f); f.scissorTest = false; r.setRenderTarget(null);
    if (last) { this.tile = -1; this.use(f); this.fine?.dispose(); this.fine = f; this.next = null; } return true;
  }
  mirror(r: THREE.WebGLRenderer, fs: FsPass) { fs.draw(r, this.probeMat, this.probe); r.setRenderTarget(null); }
  apply(m: Mood, t: number) {
    const u = this.mat.uniforms;
    u.uMoonDir!.value.copy(m.moonDir); u.uDeep!.value.copy(m.c.water).lerp(m.c.deep, 0.5); u.uSunVis!.value = m.sunVis; u.uMoonVis!.value = m.moonVis; u.uStars!.value = m.stars; u.uAurora!.value = m.aurora;
    u.uTime!.value = t % 1000; u.uAur!.value.set((t * 0.0021) % 1, (t * 0.0013) % 1);
  }
}
