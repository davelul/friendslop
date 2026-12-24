import * as THREE from 'three';

// Alt av støy regnes ut én gang på skjermkortet ved oppstart og ligger så i små teksturer som gjentar seg sømløst.

const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
export const FS_VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy, 0., 1.); }`;

/** Fullskjermspass uten allokeringer per bilde. */
export class FsPass {
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(tri);
  constructor() { this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.scene.add(this.mesh); this.scene.matrixWorldAutoUpdate = false; }
  draw(r: THREE.WebGLRenderer, m: THREE.Material, target: THREE.WebGLRenderTarget | null, layer = 0) {
    this.mesh.material = m;
    const ac = r.autoClear; r.autoClear = false;
    r.setRenderTarget(target, layer); r.render(this.scene, this.cam);
    r.autoClear = ac;
  }
}
/**
 * Materiale uten threes egne tillegg. Vanlige materialer bygges på nytt når antall lys i scenen endrer seg (båtbytte, ny kvalitet),
 * disse gjør det aldri. Derfor hakker ikke havet når noen kjøper sjark.
 */
/** Hva skjermkortet kan tegne til. 2: alt av flyttall, 1: bare halve, 0: bare vanlige farger (da faller småsjøen bort, men spillet vises). */
export const floatRT = (r: THREE.WebGLRenderer): 0 | 1 | 2 => (r.extensions.has('EXT_color_buffer_float') ? 2 : r.extensions.has('EXT_color_buffer_half_float') ? 1 : 0);
const PRE = 'precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp sampler2DArray;\n#define texture2D texture\n';
export const rawMat = (p: THREE.ShaderMaterialParameters) => new THREE.RawShaderMaterial({
  ...p, glslVersion: THREE.GLSL3,
  vertexShader: PRE + '#define attribute in\n#define varying out\nuniform mat4 projectionMatrix,viewMatrix; uniform vec3 cameraPosition; in vec3 position;\n' + p.vertexShader,
  fragmentShader: PRE + '#define varying in\n#define gl_FragColor fragOut\nlayout(location=0) out highp vec4 fragOut; uniform mat4 viewMatrix; uniform vec3 cameraPosition;\n' + p.fragmentShader,
});
export const fsMat = (frag: string, uniforms: Record<string, THREE.IUniform> = {}, extra: THREE.ShaderMaterialParameters = {}) =>
  rawMat({ vertexShader: FS_VERT, fragmentShader: 'varying vec2 vUv;\n' + frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });

export const NOISE_GLSL = /* glsl */`
uvec2 pcg2(uvec2 v){ v=v*1664525u+1013904223u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v=v^(v>>16u); v.x+=v.y*1664525u; v.y+=v.x*1664525u; v=v^(v>>16u); return v; }
vec2 h22(vec2 p, float s){ return vec2(pcg2(uvec2(ivec2(p)+ivec2(int(s)*131+4096))))/4294967295.; }
float pn(vec2 p, vec2 per, float s){
  vec2 i=floor(p), f=p-i, u=f*f*f*(f*(f*6.-15.)+10.);
  vec2 a=h22(mod(i,per),s)*2.-1., b=h22(mod(i+vec2(1,0),per),s)*2.-1., c=h22(mod(i+vec2(0,1),per),s)*2.-1., d=h22(mod(i+vec2(1,1),per),s)*2.-1.;
  return 1.35*mix(mix(dot(a,f),dot(b,f-vec2(1,0)),u.x), mix(dot(c,f-vec2(0,1)),dot(d,f-vec2(1,1)),u.x),u.y);
}
float fbm(vec2 p, vec2 per, float s, int n){ float a=.5,r=0.; for(int i=0;i<n;i++){ r+=a*pn(p,per,s+float(i)); p*=2.; per*=2.; a*=.5; } return r; }
// x: F1, y: F2, z: celleverdi
vec3 vor(vec2 p, vec2 per, float s){
  vec2 i=floor(p), f=p-i; vec3 r=vec3(9.,9.,0.);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 h=h22(mod(i+g,per),s); vec2 d=g+.5+(h-.5)*.92-f; float l=dot(d,d);
    if(l<r.x){ r.y=r.x; r.x=l; r.z=fract(h.x*7.13+h.y*3.7); } else if(l<r.y) r.y=l; }
  return vec3(sqrt(r.x),sqrt(r.y),r.z);
}`;

const RIPPLE = NOISE_GLSL + /* glsl */`
// Krapp småsjø: mange korte bølger i vifte rundt y-aksen, med spisse kammer og runde daler. Ingen strekk, så den ser ikke kjemmet ut.
float H(vec2 u){
  vec2 w=vec2(fbm(u*4.,vec2(4.),1.,3),fbm(u*4.,vec2(4.),11.,3)); vec2 q=u+w*.030; float h=0.,A=0.;
  for(int i=0;i<30;i++){ vec2 r=h22(vec2(float(i),3.),60.), r2=h22(vec2(float(i),9.),61.); float K=3.2*pow(1.115,float(i));
    float an=(r.x+r.y-1.)*1.75; vec2 k=floor(vec2(sin(an),cos(an))*K+.5); float l=max(length(k),1.); float a=pow(l,-1.12);
    float s=.5+.5*sin(6.2831853*(dot(k,q)+r2.x)); float env=.55+.9*pn(u*3.,vec2(3.),70.+float(i)); h+=a*env*(s*s*.62+s*s*s*s*.38); A+=a; }
  return h/A*1.55;
}
void main(){
  float e=1./512.;
  float h=H(vUv), hx=H(vUv+vec2(e,0.)), hy=H(vUv+vec2(0.,e));
  // Glatt, vridd støy til glitterflakene
  vec2 w=vec2(pn(vUv*5.,vec2(5.),71.),pn(vUv*5.,vec2(5.),72.));
  float g=pn((vUv+w*.055)*vec2(7.,11.),vec2(7.,11.),80.)*.8+pn((vUv+w*.04)*vec2(15.,23.),vec2(15.,23.),81.)*.36;
  gl_FragColor=vec4((hx-h)/e,(hy-h)/e,h,g);
}`;

const FOAM = NOISE_GLSL + /* glsl */`
float lace(vec2 u, vec2 f, float s, float k){ vec3 v=vor(u*f,f,s); return exp(-k*(v.y-v.x)); }
void main(){
  vec2 w=vec2(fbm(vUv*4.,vec2(4.),1.,4),fbm(vUv*4.,vec2(4.),9.,4));
  vec2 w2=vec2(fbm(vUv*11.,vec2(11.),21.,3),fbm(vUv*11.,vec2(11.),29.,3));
  vec2 q=vUv+w*.13+w2*.034;
  float br=fbm(vUv*3.,vec2(3.),41.,4)*.5+.5;
  float l1=lace(q,vec2(6.),51.,6.5), l2=lace(q+w2*.012,vec2(13.),52.,5.), l3=lace(q,vec2(31.),53.,3.8);
  float brk=smoothstep(.30,.72,fbm(q*9.,vec2(9.),45.,3)*.5+.5); float L=l1*mix(.40,.74,brk)+l2*mix(.52,.20,brk)+l3*.20; L*=mix(.66,1.2,br);
  float fine=lace(vUv+w2*.03,vec2(24.),61.,3.6)*.65+lace(vUv+w2*.01,vec2(52.),62.,3.2)*.35;
  float soft=fbm(vUv*3.+w*.6,vec2(3.),71.,6)*.5+.5;
  // Trevler: tynne tråder på langs av y
  vec2 qs=vUv+w*.16+w2*.03;
  float st=0.,a=.6; vec2 f=vec2(7.,4.); for(int i=0;i<4;i++){ float n=pn(qs*f,f,90.+float(i)); st+=a*pow(max(1.-abs(n)*1.8,0.),3.); f*=vec2(2.,2.); a*=.55; }
  gl_FragColor=vec4(clamp(L,0.,1.),clamp(fine,0.,1.),clamp(soft,0.,1.),clamp(st,0.,1.));
}`;

// Skumtrevler. R tråder på langs av y (vindretningen), G myke skyer, B småbobler, A nett med hull. Alle er jevnt fordelt fra 0 til 1, så dekningen kan styres med en terskel.
const WISP = NOISE_GLSL + /* glsl */`
float eq(float x,float m,float s){ return .5+.5*tanh((x-m)/s); }
void main(){
  vec2 w=vec2(fbm(vUv*3.,vec2(3.),1.,4),fbm(vUv*3.,vec2(3.),9.,4)), w2=vec2(fbm((vUv+w*.10)*vec2(9.,6.),vec2(9.,6.),21.,3),fbm((vUv+w*.10)*vec2(9.,6.),vec2(9.,6.),29.,3));
  vec2 q=vUv+w*vec2(.085,.12)+w2*vec2(.022,.03);
  float st=0.,a=.5,A=0.; vec2 f=vec2(6.,3.); for(int i=0;i<5;i++){ float n=pn(q*f,f,90.+float(i)); float r=1.-abs(n)*2.1; st+=a*r*mix(1.,st/max(A,1e-3)*.5+.5,.6); A+=a; f*=2.; a*=.56; } st/=A;
  float soft=fbm(vUv*vec2(4.,3.)+w*.9+w2*.18,vec2(4.,3.),71.,6);
  vec2 b=vUv+w2*.012; vec3 v1=vor(b*46.,vec2(46.),61.), v2=vor(b*97.,vec2(97.),62.); float bub=(v1.y-v1.x)*.6+(v2.y-v2.x)*.4;
  vec2 c=vUv+w*.10+w2*.030; vec3 h1=vor(c*vec2(9.,6.),vec2(9.,6.),51.), h2=vor((c+w2*.01)*vec2(21.,15.),vec2(21.,15.),52.); float web=1.-smoothstep(.0,.55,h1.y-h1.x)*.62-smoothstep(.0,.6,h2.y-h2.x)*.38;
  gl_FragColor=vec4(eq(st,.50,.26),eq(soft,.0,.26),1.-smoothstep(.02,.42,bub),eq(web,.42,.30));
}`;

// Det malte laget. R penselstrøk på langs av y: buede, spisse i endene, hvert med sin egen styrke, så en terskel tar bort hele strøk om gangen. G skumnett med runde hull, B melkeskyer i virvler, A finere nett. Jevnt fordelt fra 0 til 1.
const BRUSH = NOISE_GLSL + /* glsl */`
float eq(float x,float m,float s){ return .5+.5*tanh((x-m)/s); }
// F1 delt på F2: 0 midt i cellen, 1 der to celler møtes. Kurvene rundt midten blir runde, aldri kantete
float hull(vec2 p, vec2 per, float s){ vec3 v=vor(p,per,s); return v.x/max(v.y,1e-3); }
// Ett strøk er en bunt av tynne fibre med myke kanter. Midten er sterkest, så terskelen først viser kjernen og så fibrene rundt
float strok(vec2 q, vec2 f, float s, float tykk, float fib){
  vec2 u=q*f, i=floor(u); float r=0.;
  for(int y=-2;y<=2;y++) for(int x=-1;x<=1;x++){ vec2 c=i+vec2(x,y), k=mod(c,f), a=h22(k,s), b=h22(k,s+1.), e=h22(k,s+2.); vec2 d=u-c-a; float L=.70+.85*b.x, t=d.y/L; if(abs(t)>1.) continue;
    float w=tykk*(.45+.75*b.y)*(1.-t*t)*mix(1.15,.60,t*.5+.5)+.012, dx=d.x-(e.x-.5)*.8*t*t-(e.y-.5)*.5*t, v=1.-abs(dx)/w; if(v<=0.) continue;
    float n=pn(vec2((dx/w)*fib+a.x*31.,t*1.3+a.y*17.),vec2(4096.),s+3.)*.65+pn(vec2((dx/w)*fib*2.3+a.x*57.,t*2.1+a.y*29.),vec2(4096.),s+4.)*.35;
    r=max(r,smoothstep(0.,1.,v)*smoothstep(-.55,.50,n)*(.45+.55*e.x)*smoothstep(1.,.75,abs(t))); }
  return r;
}
void main(){
  vec2 w=vec2(fbm(vUv*2.,vec2(2.),1.,2),fbm(vUv*2.,vec2(2.),9.,2)), w2=vec2(fbm((vUv+w*.08)*vec2(6.,4.),vec2(6.,4.),21.,2),fbm((vUv+w*.08)*vec2(6.,4.),vec2(6.,4.),29.,2));
  vec2 q=vUv+w*vec2(.17,.05)+w2*vec2(.012,.004); float st=max(strok(q,vec2(6.,2.),40.,.40,3.4),strok(q+.31,vec2(11.,3.),50.,.34,2.2)*.9);
  vec2 c=vUv+w*.12+w2*.040; float n1=hull(c*vec2(9.,6.),vec2(9.,6.),51.), n2=hull((c+w2*.02)*vec2(23.,15.),vec2(23.,15.),52.), n3=hull((c+w2*.015)*vec2(41.,29.),vec2(41.,29.),53.);
  float m=fbm(vUv*vec2(3.,2.)+w*1.3+w2*.30,vec2(3.,2.),71.,4);
  gl_FragColor=vec4(st,eq(n1*.74+n2*.26,.62,.20),eq(m,.0,.24),eq(n2*.66+n3*.34,.62,.20));
}`;

const ICE = NOISE_GLSL + /* glsl */`
void main(){ vec2 w=vec2(fbm(vUv*9.,vec2(9.),1.,3),fbm(vUv*9.,vec2(9.),5.,3)); vec3 v=vor((vUv+w*.034)*11.,vec2(11.),7.);
 gl_FragColor=vec4(clamp((v.y-v.x)*1.4,0.,1.),v.z,fbm(vUv*24.,vec2(24.),15.,4)*.5+.5,1.); }`;

const NOISE3 = NOISE_GLSL + /* glsl */`
uniform float uZ;
uvec3 pcg3(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 h33(vec3 p,float per,float s){ p=mod(p,per); return vec3(pcg3(uvec3(p)+uint(s)*97u))/4294967295.; }
float gn(vec3 p,float per,float s){ vec3 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.); float r[8]; 
  for(int k=0;k<8;k++){ vec3 o=vec3(k&1,(k>>1)&1,(k>>2)&1); r[k]=dot(h33(i+o,per,s)*2.-1.,f-o); }
  return mix(mix(mix(r[0],r[1],u.x),mix(r[2],r[3],u.x),u.y),mix(mix(r[4],r[5],u.x),mix(r[6],r[7],u.x),u.y),u.z); }
float wo(vec3 p,float per,float s){ vec3 i=floor(p),f=p-i; float m=9.; for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z); vec3 d=g+h33(i+g,per,s)-f; m=min(m,dot(d,d)); } return 1.-min(sqrt(m),1.); }
void main(){ vec3 p=vec3(vUv,uZ);
  float pf=0.,a=.6; float fr=4.; for(int i=0;i<4;i++){ pf+=a*gn(p*fr,fr,1.+float(i)); fr*=2.; a*=.5; }
  float w1=wo(p*4.,4.,11.)*.6+wo(p*8.,8.,12.)*.28+wo(p*16.,16.,13.)*.12;
  float w2=wo(p*8.,8.,14.)*.6+wo(p*16.,16.,15.)*.4;
  float lo=gn(p*3.,3.,31.)*.75+gn(p*6.,6.,32.)*.35;
  float pw=clamp(.5+pf*.95,0.,1.); pw=clamp(mix(w1,1.,pw*.55)*.5+w1*.5+(pw-.5)*.35,0.,1.);
  gl_FragColor=vec4(pw,w2,clamp(lo*1.1+.5,0.,1.),1.); }`;

const noColor = { colorSpace: THREE.NoColorSpace, depthBuffer: false, stencilBuffer: false } as const;
export interface Textures { ripple: THREE.Texture; foam: THREE.Texture; ice: THREE.Texture; wisp: THREE.Texture; brush: THREE.Texture; noise3: THREE.Texture }

export function bakeTextures(r: THREE.WebGLRenderer, fs: FsPass): Textures {
  const aniso = Math.min(8, r.capabilities.getMaxAnisotropy());
  const mk = (frag: string, size: number, type: THREE.TextureDataType) => {
    const rt = new THREE.WebGLRenderTarget(size, size, { ...noColor, type, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: aniso });
    const m = fsMat(frag); fs.draw(r, m, rt); m.dispose(); return rt.texture;
  };
  const n = 64;
  const n3 = new THREE.WebGL3DRenderTarget(n, n, n, { ...noColor, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  n3.texture.wrapR = THREE.RepeatWrapping;
  const m3 = fsMat(NOISE3, { uZ: { value: 0 } });
  for (let i = 0; i < n; i++) { m3.uniforms.uZ!.value = (i + 0.5) / n; fs.draw(r, m3, n3, i); }
  m3.dispose();
  const out = { ripple: mk(RIPPLE, 512, THREE.HalfFloatType), foam: mk(FOAM, 512, THREE.UnsignedByteType), ice: mk(ICE, 512, THREE.UnsignedByteType), wisp: mk(WISP, 1024, THREE.UnsignedByteType), brush: mk(BRUSH, 1024, THREE.UnsignedByteType), noise3: n3.texture };
  r.setRenderTarget(null);
  return out;
}
