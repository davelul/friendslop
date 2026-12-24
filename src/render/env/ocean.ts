import * as THREE from 'three';
import { swell, WAVE_COUNT } from '../../sim/waves';
import { ROGUE_GLSL, WAVE_GLSL, type WaveSampler } from './wavecpu';
import { PROBE_GLSL, SKY_GLSL, type SkyUniforms } from './sky';
import { rawMat, type Textures } from './bake';
import { SPEC_GLSL } from './spectrum';
import { FOAM_GLSL, HEIGHT_GLSL } from './water';
import type { Quality } from '../api';

const LEAN2 = 0.3; // småsjøen lener seg også fremover

const VERT = WAVE_GLSL + ROGUE_GLSL + SPEC_GLSL + /* glsl */`
attribute vec2 ij;
uniform vec3 uLevel; // hjørne x og z i hele ruter, rutestørrelse. Heltall ganger toerpotens gir bitlike hjørner i naboringer, ellers sprekker havet
uniform float uMorphEnd,uFar,uCell,uSpecN; uniform vec4 uNear,uHull; uniform vec2 uMain;
varying vec2 vRest; varying vec3 vPos; varying vec2 vMod;
#if DETAIL<1
varying vec2 vG; varying vec3 vJ;
#endif
void main(){
  vec2 gi=uLevel.xy+ij; vec2 r=gi*uLevel.z;
  // Geomorf: annenhver rad glir sammen med det grovere nettet utenfor, så ingenting hopper
  vec2 a=abs(r-cameraPosition.xz); float m=smoothstep(.62,1.,max(a.x,a.y)/uMorphEnd);
  r=(gi-mod(ij,2.)*m)*uLevel.z;
  float dist=length(r-cameraPosition.xz), fold=0.; vec3 p=vec3(r.x,0.,r.y); vec2 g=vec2(0.); vec3 J=vec3(0.);
  for(int i=0;i<NWAVE;i++){
    vec4 w=uW[i]; float fd=1.-smoothstep(uFar*.5,uFar,dist*w.z*.15915494); if(fd<=0.) break;
    float f=w.z*dot(w.xy,r)+uWp[i].x, c=cos(f), s=sin(f), h=(s-LEAN*c)*uWp[i].y*w.w*fd, q=w.z*w.w*fd*uWp[i].y*(c+LEAN*s); p.xz-=w.xy*h; p.y+=w.w*fd*c; if(i<14) fold+=q;
    #if DETAIL<1
    g-=w.xy*w.z*w.w*fd*s; J+=vec3(w.x*w.x,w.y*w.y,w.x*w.y)*q;
    #endif
  }
  if(uRh>0.) p.y+=rogueH(rogueS(r,dist));
  // Småsjø fra spekteret. Den er brattere på kammene, der vannet er presset sammen, og roligere i dalene.
  float am=clamp(1.+fold*1.6,.45,1.9), cell=max(.12,dist*uCell), bd=length(r-uNear.xy);
  for(int i=0;i<2;i++){ float w=uCas[i].w*am*(i==0?mix(.28,1.,smoothstep(uNear.z,uNear.w,bd))*smoothstep(uHull.x+.4,uHull.x+3.,bd):mix(.45,1.,smoothstep(2.,5.,bd))); if(w<=0.) continue;
    float l=max(0.,log2(cell*uCas[i].z*uSpecN)); vec3 d=textureLod(uFa,cuv(i,r),l).xyz*w; p.xz+=crot(i,d.xz)+uMain*${LEAN2.toFixed(2)}*d.y; p.y+=d.y; }
  vRest=r; vPos=p; vMod=vec2(am,fold);
  #if DETAIL<1
  vG=g; vJ=J;
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); gl_Position.z=min(gl_Position.z,gl_Position.w*.99999);
}`;

const FRAG = SKY_GLSL + PROBE_GLSL + WAVE_GLSL + ROGUE_GLSL + SPEC_GLSL + HEIGHT_GLSL + FOAM_GLSL + /* glsl */`
varying vec2 vRest; varying vec3 vPos; varying vec2 vMod;
#if DETAIL<1
varying vec2 vG; varying vec3 vJ;
#endif
uniform sampler2D uWisp,uBrush,uField,uIce; uniform highp sampler2D uGrab,uGrabZ;
uniform vec3 uDeepC,uWaterC,uShalC,uFoamC,uAmb,uUnderCol,uExt,uCasV,uCasK; uniform vec4 uNear; uniform vec2 uMain,uFieldC,uRes,uZr; uniform mat4 uPV,uHullM;
uniform float uFieldS,uFieldT,uSea,uPix,uFogD,uWarm,uIceK,uRain,uUnder,uTime,uSunI,uVarL,uEdge,uGrabOn,uFoamK,uGlint,uHs2;
uniform vec4 uBoat,uHull,uBoatS; uniform vec3 uLampP; uniform float uLampI;
float hw(float z){ float u=clamp(z/uHull.x,-1.,1.); return uHull.y*(u>0.?1.-.14*u*u:sqrt(max(0.,1.-pow(-u,2.6)))); }
float lin(float z){ return 2.*uZr.x*uZr.y/(uZr.y+uZr.x-(2.*z-1.)*(uZr.y-uZr.x)); }
// Lyset i vannet er lavere enn i virkeligheten, så flatt vann er mørkt og bare tynne kammer gløder. Ser man bort fra sola, dreies det rundt til den andre siden av bølgen.
// Det er juks, men da er hver kam opplyst bakfra uansett hvilken vei man ser. v er blikkets retning i planet.
vec3 toLight(vec2 v){ vec2 h=uKeyDir.xz/max(length(uKeyDir.xz),1e-3); h+=v*(1.-dot(h,v))*.95; return normalize(vec3(h/max(length(h),1e-3)*.98,.24+.30*uKeyDir.y).xzy); }

/**
 * Lys gjennom vannet. Følger blikket ned i bølgen og spør i hvert punkt: hvor langt har sollyset gått gjennom vann for å komme hit?
 * Tynne kammer med sola bak lyser opp, og det blir jevnt mørkere nedover i flata. Ingen støy, bare fasongen på bølgen.
 */
vec3 volume(vec3 P, vec3 T, float far, vec3 back, vec3 n, float Vy){
  vec2 tv=normalize(T.xz+1e-4); vec3 L=toLight(tv), Es=mix(uSunCol,vec3(dot(uSunCol,vec3(.3,.6,.1))),.55)*uSunI*(.6+.4*smoothstep(.05,.5,uKeyDir.y)), sum=vec3(0.); float ct=dot(tv,uKeyDir.xz)/max(length(uKeyDir.xz),1e-3), cc=sat(.5+.5*ct), ph=mix(.66+.34*cc*cc,.20+1.05*cc*cc*cc,uNight);
  vec3 xv=uExt*.62, xl=uExt*1.9; // øyet ser lenger inn enn lyset når, derfor gløder bare det tynne
  float prev=0., open=1.; vec3 La=uAmb*.085*(1.-.45*uNight); float hs=1./uHs2; vec3 Tp=vec3(1.); Es*=ph*mix(.38,1.45,smoothstep(-.04,.24,-dot(n.xz,normalize(L.xz))))*mix(1.30,.42,smoothstep(.06,.50,Vy)); // sterkest når man ser vannrett gjennom en side med sola bak. Rett ned er det mørkt
  for(int k=0;k<STEPS;k++){ float u=float(k+1)/float(STEPS), e=6.5*u*u, s=mix(prev,e,.5); vec3 X=P+T*s;
    float D=mix(hAt(X.xz),P.y,far)-X.y; float out1=smoothstep(.02,-.22,D)*smoothstep(.15,.6,s); D=max(D,0.);
    #if DETAIL>0
    vec3 Y=X+L*1.5; float D2=mix(hAt(Y.xz),P.y,far)-Y.y; float ls=D2<0.?1.5*D/max(D-D2,1e-3):1.5+D2/L.y;
    #else
    float ls=D/L.y;
    #endif
    vec3 Tn=exp(-xv*e), E=Es*exp(-xl*ls)*mix(.018,1.35,smoothstep(-.35,1.15,X.y*hs))+La*exp(-xl*D);
    sum+=E*(Tp-Tn)*(open*(1.-out1))+Tn*back*(out1*open*.55); open*=1.-out1; Tp=Tn; prev=e; if(open<.02) break; }
  return sum*mix(uShalC,uShalC*uShalC*1.25,.35)*1.25+uDeepC*(uSunI*.12+.25)*mix(.30,1.,smoothstep(-.8,.8,P.y*hs));
}
#if DETAIL>0
/** Speilbildet av det som står i vannet. rgb og hvor sikkert treffet er. */
#if DETAIL<2
// Billig: øyene står så langt unna at ett oppslag holder, og båten letes det bare etter der strålen faktisk går gjennom kula rundt den
vec4 mirror(vec3 P, vec3 R){
  vec4 o=vec4(0.); vec4 d=uPV*vec4(R,0.); if(d.w>0.){ vec2 n=d.xy/d.w*.5+.5, e=smoothstep(0.,.06,n)*smoothstep(1.,.94,n); if(e.x*e.y>0.){ float z=textureLod(uGrabZ,n,0.).r; if(z<.99999&&lin(z)>60.) o=vec4(min(textureLod(uGrab,n,0.).rgb,vec3(9.)),e.x*e.y); } }
  vec3 oc=P-uBoatS.xyz; float b=dot(oc,R), q=b*b-dot(oc,oc)+uBoatS.w*uBoatS.w; if(q<=0.||uBoatS.w<=0.) return o; q=sqrt(q); float t0=max(-b-q,0.), t1=-b+q; if(t1<=0.) return o;
  float st=(t1-t0)/float(MIRROR), t=t0+st*.5; vec4 a=uPV*vec4(P,1.);
  for(int i=0;i<MIRROR;i++,t+=st){ vec4 c=a+d*t; vec2 n=c.xy/c.w*.5+.5; if(c.w<.1||n.x<0.||n.y<0.||n.x>1.||n.y>1.) break; float s=c.w-lin(textureLod(uGrabZ,n,0.).r); if(s>0.&&s<st*1.6+.25){ vec4 c2=a+d*(t-st*.5); vec2 m=c2.xy/c2.w*.5+.5; float s2=c2.w-lin(textureLod(uGrabZ,m,0.).r); if(s2>0.&&s2<st*1.6+.25) n=m; vec2 e=smoothstep(0.,.06,n)*smoothstep(1.,.94,n); return vec4(min(textureLod(uGrab,n,0.).rgb,vec3(9.)),e.x*e.y); } }
  return o;
}
#else
vec4 mirror(vec3 P, vec3 R){
  vec4 a=uPV*vec4(P,1.), d=uPV*vec4(R,0.); float len=3500.; if(d.w<0.) len=min(len,(a.w-.3)/-d.w*.98); if(len<.2) return vec4(0.); vec4 b=a+d*len; vec2 A=a.xy/a.w, B=b.xy/b.w, q=B-A;
  vec2 lim=vec2(q.x>0.?1.:-1.,q.y>0.?1.:-1.); vec2 sm=(lim-A)/(abs(q)+1e-6)*sign(q+1e-9); float sM=min(1.,min(sm.x,sm.y)); float last=0.;
  for(int i=1;i<=MIRROR;i++){ float u=float(i)/float(MIRROR), s=u*u*.35+u*.65; s*=sM; float t=s*a.w/(s*a.w+(1.-s)*b.w); vec2 n=(A+q*s)*.5+.5; float w=a.w+t*(b.w-a.w), z=textureLod(uGrabZ,n,0.).r; float sc=lin(z);
    if(z<.99999&&sc<w&&sc>a.w*.72){ float lo=last,hi=s; for(int j=0;j<5;j++){ float mi=.5*(lo+hi), tm=mi*a.w/(mi*a.w+(1.-mi)*b.w); if(lin(textureLod(uGrabZ,(A+q*mi)*.5+.5,0.).r)<a.w+tm*(b.w-a.w)) hi=mi; else lo=mi; }
      float th=hi*a.w/(hi*a.w+(1.-hi)*b.w), wh=a.w+th*(b.w-a.w); vec2 uv=(A+q*hi)*.5+.5; float zs=lin(textureLod(uGrabZ,uv,0.).r); if(wh-zs>wh*.12+.35){ last=s; continue; }
      vec2 e=smoothstep(0.,.06,uv)*smoothstep(1.,.94,uv); return vec4(min(textureLod(uGrab,uv,0.).rgb,vec3(9.)),e.x*e.y); }
    last=s; }
  return vec4(0.);
}
#endif
#endif
// Store, myke flekker trenger ikke dyr filtrering på lav. k: rutas størrelse i verden
#if DETAIL<1
#define MYK(uv,k) textureLod(uWisp,uv,max(log2(fp*float(k)*600.),0.))
#else
#define MYK(uv,k) texture(uWisp,uv)
#endif
/** Harde, smeltede flak der en liten vannflate speiler lyset rett i øyet. gs er stigningen, rd hvor stor "sola" er. */
vec2 facet(vec2 gs, vec3 L, vec3 V, float rd, float squeeze){ vec3 H=normalize(L+V); vec2 want=-H.xz/max(H.y,.08)*squeeze; float d=length(gs-want), aa=clamp(fwidth(d),.002,.12); return vec2(smoothstep(rd+aa*.6,rd-aa*.6,d),smoothstep(rd*1.05,rd*.25,d)); }

void main(){
  vec2 p=vRest; vec3 toCam=cameraPosition-vPos; float dist=length(toCam); vec3 V=toCam/dist; float am=vMod.x;
  // Vannet skal aldri vises inne i båten. Under rekka skjuler lokket det, så her kuttes bare laget rett over, og bare der blikket faktisk går ned i åpningen. Ellers blir det hull langs skroget.
  if(uHull.w>.5){ vec3 l=(uHullM*vec4(vPos,1.)).xyz; if(abs(l.z)<uHull.x*.985&&abs(l.x)<hw(l.z)*.96&&l.y<uHull.z+.4&&l.y>uHull.z-.1){ vec3 e=l-(uHullM*vec4(cameraPosition,1.)).xyz; vec2 h=l.xz+e.xz*max(l.y-uHull.z,0.)/max(-e.y,1e-3); if(abs(h.y)<uHull.x*.985&&abs(h.x)<hw(h.y)*.96) discard; } }
  float graz=max(abs(V.y),.02), fp=dist*uPix/(graz+.05), kept=0.; vec2 g=vec2(0.); float jx=0.,jz=0.,jj=0.;
  #if DETAIL>0
  for(int i=0;i<NWAVE;i++){ vec4 w=uW[i]; float fd=1.-smoothstep(.3,1.2,fp*w.z); if(fd<=0.) break; float f=w.z*dot(w.xy,p)+uWp[i].x, c=cos(f), s=sin(f), ak=w.w*w.z*fd, q=ak*uWp[i].y*(c+LEAN*s); g-=w.xy*ak*s; jx+=w.x*w.x*q; jz+=w.y*w.y*q; jj+=w.x*w.y*q; kept+=ak*ak*.5; }
  #else
  g=vG; jx=vJ.x; jz=vJ.y; jj=vJ.z; kept=uVarL*(1.-smoothstep(60.,400.,dist));
  #endif
  // Brottsjø. rs.x: 0 på kammen, over 0 på forsida
  float rk=0.,rq=9.; if(uRh>0.){ vec3 rs=rogueS(p,length(p-cameraPosition.xz)); rq=rs.x; g+=rogueD(rs)*uRg.xy; rk=sat(uRh*rs.z*.62); }
  vec2 gL=g; float aL=1.-jx, dL=1.-jz, tL=max(aL*dL-jj*jj,.2); gL=vec2(dL*g.x+jj*g.y,jj*g.x+aL*g.y)/tL;
  // Småsjø. Vindkast legger seg som flekker: noen steder krusete, andre steder blankt og mørkt.
  float bd=length(p-uNear.xy); vec2 wd=uMain*uTime; float gust=MYK((p-wd*.7)*vec2(.0068,.0081),.0075).g;
  #if DETAIL>1
  gust=gust*.65+texture2D(uWisp,(p-wd*1.1)*.021+.3).g*.35;
  #endif
  gust=mix(.55,1.25,smoothstep(.22,.74,gust));
  vec3 cw=vec3(uCas[0].w*am*smoothstep(uHull.x-.5,uHull.x+2.5,bd),uCas[1].w*am*mix(.45,1.,smoothstep(2.,5.,bd))*mix(1.,gust,.45),uCas[2].w*am*gust);
  vec3 u0=cuv(0,p),u1=cuv(1,p),u2=cuv(2,p); vec4 t0=texture(uFb,u0),t1=texture(uFb,u1,.6); float bi=mix(2.7,3.3,smoothstep(3.,40.,dist));
  #if DETAIL>0
  vec4 t2=texture(uFb,u2);
  #else
  vec4 t2=texture(uFb,u2,bi); // samme oppslag til glans og solflak
  #endif
 
  #if DETAIL>0
  vec2 kr=vec2(texture(uFa,u0).w,texture(uFa,u1).w);
  #else
  vec2 kr=vec2(0.); // skråleddet syns ikke her, og to oppslag er mye på en liten brikke
  #endif
  vec2 s0=crot(0,t0.xy)*cw.x,s1=crot(1,t1.xy)*cw.y,s2=crot(2,t2.xy)*cw.z; vec3 m0=cten(0,vec3(t0.zw,kr.x))*cw.x,m1=cten(1,vec3(t1.zw,kr.y))*cw.y;
  vec2 gs=s0+s1; jx-=m0.x+m1.x+uMain.x*gs.x*${LEAN2.toFixed(2)}; jz-=m0.y+m1.y+uMain.y*gs.y*${LEAN2.toFixed(2)}; jj-=m0.z+m1.z; g+=gs+s2*.45; // det fineste er bare med i glansen, ellers blir flata grøt
  // Hvor mye krusning som er mindre enn en piksel. Den blir til ruhet i stedet for flimmer.
  vec3 lq=uCasK*fp*.64; vec3 lostF=vec3(clamp(log2(max(lq.x,1e-3))/2.8,0.,1.),clamp((lq.yz-1.)/vec2(4.6,19.),0.,1.)); float lost=max(uVarL-kept,0.)+dot(uCasV*cw*cw,lostF);
  float A=1.-jx,D=1.-jz,det=max(A*D-jj*jj,.22); g=vec2(D*g.x+jj*g.y,jj*g.x+A*g.y)/det; float gl2=length(g); g*=1./(1.+max(gl2-1.3,0.)*.6);
  // Kjølvann og ringer
  float fo=0.,ae=0.; vec2 fu=(p-uFieldC)/uFieldS+.5; vec2 fq=abs(fu-.5);
  if(max(fq.x,fq.y)<.5){ vec4 f0=textureLod(uField,fu,0.); vec2 ft=vec2(uFieldT*1.5,0.); float hx=textureLod(uField,fu+ft,0.).r-f0.r, hz=textureLod(uField,fu+ft.yx,0.).r-f0.r; float sc=1./(1.5*uFieldT*uFieldS); vec2 fg=vec2(hx,hz)*sc; fg/=1.+length(fg)*1.6; g+=fg*.8; gL+=fg*.5; fo=f0.b; ae=f0.a; }
  // Regndråper slår ringer
  #if DETAIL>0
  if(uRain>.05&&dist<34.){ vec2 rg=vec2(0.); for(int k=0;k<3;k++){ vec2 q=p*(1.9+float(k)*.7)+float(k)*7.3, id=floor(q); float h=fract(sin(dot(id,vec2(127.1,311.7))+float(k))*43758.55), ti=fract(uTime*(.9+h*.5)+h*7.), h2=fract(h*91.7+floor(uTime*(.9+h*.5)+h*7.)*.37); if(h2>uRain*.95) continue; vec2 c=fract(q)-.5-(vec2(h2,fract(h2*7.3))-.5)*.5; float l=length(c), wv=sin((l-ti*.46)*52.)*smoothstep(.10,.0,abs(l-ti*.46))*(1.-ti); rg+=c/max(l,.02)*wv; } g+=rg*.20*smoothstep(34.,10.,dist); }
  #endif
  vec3 N=normalize(vec3(-g.x,1.,-g.y)), Nb=normalize(vec3(-gL.x,1.,-gL.y));
  float dayl=.20+.80*sat(uSunI*.32), egl=dayl*(1.-.74*uNight)*(1.-.40*uStorm*(1.-uNight)), kveld=smoothstep(.55,.15,uSunCol.b)*(1.-uNight), fogT=1.-exp(-pow(dist*uFogD,1.3));

  if(uUnder>.5){
    // Sett nedenfra: himmelen presset sammen i et rundt vindu, og vannet speilet utenfor
    vec3 I=-V, n=dot(I,N)>0.?-N:N; vec3 o=refract(I,n,1.333); float open=smoothstep(.0,.06,length(o)>0.?o.y:0.), up=sat(I.y);
    vec3 fc=uUnderCol*(mix(.12,1.7,pow(I.y*.5+.5,3.))+pow(max(dot(I,uKeyDir),0.),5.)*1.1);
    vec3 sk=length(o)>0.?skyProbe(normalize(vec3(o.x,max(o.y,.02),o.z)),1.)*vec3(.62,.95,.92)*1.1:vec3(0.); float sun=length(o)>0.?smoothstep(.985,.9985,dot(normalize(o),uKeyDir)):0.;
    vec3 rf=reflect(I,n); vec3 c=mix(uUnderCol*(.55+.9*sat(-rf.y*.6+.4)+max(dot(N.xz,uKeyDir.xz),0.)*.8),sk+uSunCol*uSunI*sun*2.2,open);
    float fm=foamAt(p).r+fo; c*=1.-.55*sat(fm*1.4); c+=uUnderCol*sat(ae+fm*.4)*.5;
    float ud=dist*.055; c=mix(c,fc,1.-exp(-ud*(1.+ud*.35))); gl_FragColor=vec4(c,1.); return; }

  if(dot(N,V)<.02){ N=normalize(N+V*(.02-dot(N,V)+.02)); } float NV=max(dot(N,V),.001);
  // Brottkanten og båtskyggen
  vec2 b2=vPos.xz-uBoat.xy; float occ=0.;
  if(uHull.w>.5&&dot(b2,b2)<200.){ vec2 bl=vec2(b2.x*uBoat.z-b2.y*uBoat.w,b2.x*uBoat.w+b2.y*uBoat.z), sh=b2+uKeyDir.xz/max(uKeyDir.y,.25)*.55, sl=vec2(sh.x*uBoat.z-sh.y*uBoat.w,sh.x*uBoat.w+sh.y*uBoat.z);
    float a1=smoothstep(.9,-.35,abs(sl.x)-hw(sl.y))*smoothstep(uHull.x+.9,uHull.x-.3,abs(sl.y)), a2=smoothstep(.45,-.1,abs(bl.x)-hw(bl.y))*smoothstep(uHull.x+.5,uHull.x-.1,abs(bl.y)); occ=max(a1*.62*sat(uSunI*.5),a2*.7); }

  // Speiling
  float sg=sqrt(lost); vec3 Rr=reflect(-V,normalize(mix(N,Nb,sat(fogT*.6+smoothstep(80.,500.,dist)*.4)))); float ry=Rr.y; vec3 R=Rr; R.y=.5*(R.y+sqrt(R.y*R.y+.006))+sg*.75; R=normalize(R);
  vec3 tint=mix(vec3(1.,.86,1.10),vec3(.72,.98,.90),dayl*smoothstep(.10,.55,uSunCol.b)); vec3 back=skyProbe(normalize(vec3(-V.x,.10,-V.z)),3.); vec3 refl=skyProbe(R,clamp(3.4+sg*7.,3.4,5.)); refl=mix(refl,dot(refl,vec3(.3,.6,.1))*vec3(.50,.90,1.16),.62*dayl*smoothstep(.25,.60,uSunCol.b))*tint; // kremhvite skyer blir kjølige i vannet, ellers ser det ut som sand
  refl=mix(uWaterC*(uAmb*.55+uSunI*.05)+uDeepC*.4,refl,smoothstep(-.42,.10,ry)); // speiler nabobølgen i stedet for himmelen
  #if DETAIL>0
  if(uGrabOn>.5&&ry>-.05){ vec4 mr=mirror(vPos+vec3(0.,.02,0.),normalize(vec3(Rr.x,max(Rr.y,.012),Rr.z))); refl=mix(refl,mix(mr.rgb,vec3(dot(mr.rgb,vec3(.3,.6,.1))),.35*dayl)*tint,mr.a*(1.-sat(sg*2.4))*(1.-.62*dayl)); }
  #endif
  float F=.02+.98*pow(1.-NV,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5)); F=mix(F,smoothstep(.06,.55,F)*mix(.70,.60,dayl),.72); F*=1.-occ*.6; // enten himmel eller dyp, lite midt imellom

  // Kroppen
  vec3 T=refract(-V,normalize(mix(Nb,N,.30)),.752); vec3 body=volume(vPos,T,smoothstep(130.,230.,dist),back,Nb,V.y)*(1.-occ*.7);
  { float hk=smoothstep(-1.,.8,vPos.y/uHs2); body=body*mix(.62,1.10,hk)+uShalC*vec3(1.,1.,.72)*egl*mix(.018,.056,hk)*(1.-occ*.7); } /* mørke daler, men alltid litt turkis nedenfra */ body=mix(body,uMid*vec3(.12,.74,.92)*.30+uWaterC*.18,smoothstep(70.,420.,dist)*.66); // blått utover
  // Fargebånd: hvor høyt på bølgen, hvor bratt mot øyet og hvor sammenpresset. Samles i myke trinn fra dyp petrol til turkis og blek kam, så fasongen på bølgen leses med én gang
  { float t=.42+.30*vPos.y/uHs2-dot(gL,V.xz)*1.0-dot(gs,V.xz)*.70+max(vMod.y,0.)*.34, wv=18.85; t=clamp(t,0.,1.35); float sk=t-sin(wv*t)/wv*.90*(1.-smoothstep(.12,.50,fwidth(t)*3.)); sk=mix(sk,.5,smoothstep(120.,500.,dist)*.8);
    body*=mix(mix(mix(vec3(.20,.34,.44),vec3(.50,.30,.95),kveld)*(1.-.30*uNight),mix(vec3(1.),vec3(1.05,.70,1.45),kveld),smoothstep(.10,.66,sk)),mix(vec3(1.44,1.56,1.56),vec3(2.1,1.45,1.35),kveld),smoothstep(.45,1.05,sk));
    body+=(uShalC*vec3(1.5,1.,.92)*(egl*.10+uFlash*.30)+uSunCol*kveld*.10)*smoothstep(.62,1.15,sk)*(1.-occ); }
  float alpha=1.;
  #if DETAIL>0
  if(uGrabOn>.5){ vec2 suv=gl_FragCoord.xy*uRes; float vz=1./gl_FragCoord.w; float z1=lin(textureLod(uGrabZ,suv,0.).r); vec2 of=vec2(0.); if(dist<45.&&z1>vz){ of=(mat3(viewMatrix)*vec3(N.x,0.,N.z)).xy*vec2(.030,.050)*sat(3./dist)*sat((z1-vz)*.8); float z2=lin(textureLod(uGrabZ,suv+of,0.).r), kz=smoothstep(vz,vz+.35,z2); of*=kz; z1=mix(z1,z2,kz); }
    float path=dist*(z1/vz-1.); if(path<14.&&path>0.){ vec3 tr=exp(-(uExt*1.15+.12)*path); body=body*(1.-tr*.92)+min(textureLod(uGrab,suv+of,0.).rgb,vec3(4.))*tr*mix(vec3(1.),vec3(.78,1.,.96),sat(path*2.)); } }
  #else
  alpha=mix(.82,1.,sat(smoothstep(1.5,12.,dist)+F*1.4));
  #endif

  // Skum i tre malte lag: melkeslør under flata, nett med runde hull og tydelig kant oppå, og tjukk kjerne der det nettopp brøt
  vec4 fm=foamAt(p); vec2 perp=vec2(-uMain.y,uMain.x), po=p+fm.ba+gL*.45, pm=vec2(dot(po,perp),dot(po,uMain)); float lod2=smoothstep(14.,130.,dist);
  vec4 wf=MYK(pm*vec2(.021,.013)+.2,.017), b0=texture2D(uBrush,(pm+(wf.rg-.5)*vec2(1.7,2.6))*vec2(.196,.105)), b1=b0; float nr=0.;
  #if DETAIL>0
  nr=smoothstep(26.,7.,dist); if(nr>0.) b1=texture2D(uBrush,(pm+(wf.rg-.5)*vec2(1.2,1.8)+(b0.b-.5)*vec2(.22,.3))*vec2(.53,.25)+.37);
  #endif
  if(rk>.01){ vec4 rb=texture2D(uBrush,vec2(dot(po,vec2(-uRg.y,uRg.x))*.30,dot(po,uRg.xy)*.085)); b0.r=mix(b0.r,rb.r,rk); b1.r=mix(b1.r,rb.r,rk); }
  float fd=fm.r*uFoamK; // langt ute, der skumminnet slutter, brukes bare hvor sammenpresset flata er nå
  float farF=smoothstep(130.,185.,max(abs(p.x-uFoC.z),abs(p.y-uFoC.w))); if(farF>0.){ float tr=1.-.5*(jx+jz),dq=.5*(jx-jz); fd=mix(fd,smoothstep(uEdge+.12,uEdge-.22,tr-sqrt(dq*dq+jj*jj)+(wf.g-.5)*.25)*.75*uFoamK,farF); }
  fd=max(fd,sat(fo*1.25-(1.-b0.b)*.42*(1.-fo*.5)-.04)); /* kjølvannet frynses i kantene */ float bub=max(fm.g*uFoamK*(1.-farF),max(ae*1.1,fo*.75));
  float hgt=smoothstep(-.7,.8,vPos.y/uHs2), stp=length(gL), sl=smoothstep(.12,.42,uSea);
  float net=mix(b0.g*.66+b0.a*.34,b0.g*.50+b1.g*.30+b1.a*.20,nr); net=mix(net,.5+(wf.r-.5)*.7,lod2*.6);
  float cv=min(fd*(.60+.62*wf.g+.30*b0.b),1.), th=1.02-cv*.80, aa=clamp(fwidth(net)*.8,.02,.30)+lod2*.10; float fil=smoothstep(th-aa,th+aa+.03,net)*smoothstep(.03,.16,fd), thick=smoothstep(th+.13,th+.17+aa*1.6,net)*smoothstep(.30,.75,fd), rim=smoothstep(th-.17,th-.01,net)*(1.-fil)*smoothstep(.10,.35,fd)*(1.-lod2);
  float cov=fil;
  vec3 Nf=normalize(vec3(-g.x-(b0.b-.5)*.7,1.25,-g.y-(net-.5)*.6)); float nl=max(dot(Nf,uKeyDir),0.);
  vec3 fLit=uFoamC*(uAmb*1.02+uSunCol*uSunI*(.05+.25*nl)*(1.-occ*.65))+uShalC*egl*.05; fLit=mix(fLit,vec3(dot(fLit,vec3(.25,.65,.10))),.42);
  float sm=mix(b0.r,max(b1.r,b0.r*.62),nr), slor=smoothstep(.18,.88,net*.36+b0.b*.52+sm*.26), milk=1.-exp(-(bub*.85+fd*.55+.26*smoothstep(.42,.80,wf.g)*hgt*sl)*slor*1.7); vec3 mCol=mix(uShalC*egl*.42+fLit*.10,fLit*vec3(.52,.76,.76),.16+.60*slor*milk); body=mix(body,mCol+body*.40,milk*.66); // slør: samme nett, bare mykt og nede i vannet
  // Penselstrøk som henger nedover sidene. Terskelen tar bort hele strøk, så de som er igjen er like tydelige
  float dr=(.40+.34*smoothstep(.05,.24,stp))*mix(.66,1.,hgt)*smoothstep(80.,16.,dist)*sl*smoothstep(.40,.62,wf.g*.75+b0.b*.25); dr=smoothstep(.78-dr,1.30-dr,sm)*(1.-cov)*smoothstep(.22,.46,dr); // på flatt vann ville bare enkeltstrå sluppet gjennom, og de ligner hår
  F*=1.-cov*.75;
  vec3 c=mix(body,refl,F);

  // Bred, svak solstripe og smeltede flak
  vec3 key=mix(uSunCol,uSunCol*vec3(1.10,.80,.36),sat(uWarm*.75)*smoothstep(.12,.4,uSunCol.b)); float kI=uSunI*(1.-occ)*(1.-cov*.8)*(1.-.92*uMist.x);
  if(dist>12.){ vec3 H=normalize(uKeyDir+V); float nh=max(dot(N,H),1e-3), v2=max(lost,.0016)*2., t2=(1.-nh*nh)/(nh*nh); float Dg=exp(-t2/v2)/(3.1416*v2*nh*nh*nh*nh); float Fs=.02+.98*pow(1.-max(dot(V,H),0.),5.); c+=mix(uSunCol,vec3(1.),.25)*uSunI*min(Dg*Fs*.25/max(NV,.12),1.4)*.30*smoothstep(12.,90.,dist)*(1.-occ)*(1.-cov)*(1.-.5*uStorm); }
  {
    #if DETAIL>0
    vec4 k2=texture(uFb,u2,bi); vec2 k1=texture(uFb,u1,bi*.55).xy;
    #else
    vec4 k2=t2; vec2 k1=t1.xy;
    #endif
    vec2 q=gL+s0+crot(1,k1)*cw.y*1.15+crot(2,k2.xy)*uCas[2].w*am*2.5; float rd=.074*uGlint*(1.+.8*smoothstep(20.,200.,dist))*smoothstep(.02,-.06,k2.z+k2.w)*smoothstep(.34,.62,b0.b*.6+wf.g*.4); vec2 fl=facet(q,uKeyDir,V,rd,.80); fl*=1.-smoothstep(180.,700.,dist);
    c+=mix(key,mix(uSunCol,vec3(1.),.5)*1.5,fl.y*fl.y*.75)*fl.x*kI*mix(2.1,2.6,uNight)*(1.-.75*uStorm*(1.-uNight));
    // Lanternelys på vannet om natta
    if(uLampI>.001){ vec3 lp=uLampP-vPos; float ld=length(lp); vec3 ll=lp/ld; float at=uLampI/(1.+ld*ld*.05); vec2 f2=facet(q,ll,V,.085,.9); c+=at*((uShalC*vec3(.60,.17,.16)+vec3(.024,.012,.008))*(1.-.6*uMist.x)*max(dot(N,ll),0.)+vec3(1.,.56,.18)*(.5*pow(max(dot(N,normalize(ll+V)),0.),90.)+cov*.22*max(dot(N,ll),0.)))+vec3(1.,.66,.26)*at*f2.x*2.8*smoothstep(.30,.60,uLampI); } }
  // Skummet legges på til slutt. Tynt skum slipper vannet gjennom.
  vec3 fThin=fLit*mix(vec3(1.),uShalC/max(uShalC.g,.05),.38); vec3 fCol=mix(mix(body,uShalC*dayl*.55,.45)*.60+fThin*.46,fLit,thick); c*=1.-rim*.22; c=mix(c,fCol,cov*mix(.70,.96,thick)); c=mix(c,mix(fThin,fLit*vec3(.80,.94,1.),.55)*.50+body*.62,dr*.62);
  #ifdef ICE
  // Grøtis: små flak som gynger med
  { vec2 iu=p*.074; vec4 ic=texture2D(uIce,iu); float zone=.82*smoothstep(.535,.66,texture2D(uFoamTex,p*.0061+.21).b+(ic.g-.5)*.22)*uIceK*(1.-sat(fo*1.5+ae));
    float ed=.10+ic.g*.20+(ic.b-.5)*.16; float pl=smoothstep(ed,ed+.03+sat(fp*2.)*.2,ic.r)*step(1.-zone,ic.g*.94+.03)*smoothstep(.0,.2,zone);
    float rim=smoothstep(ed+.14,ed+.03,ic.r); vec4 sn=texture2D(uWisp,p*.31+ic.g*7.), s2=texture2D(uWisp,p*1.3+ic.g*3.); float slush=smoothstep(.55,.95,sn.a)*.6+smoothstep(.62,.9,s2.g)*.25, crack=smoothstep(.86,.98,sn.r)*.55; // vindpakket snø, blanke flekker og sprekker
    vec3 icC=mix(vec3(.95,.98,1.02),vec3(.50,.76,.88),sat(slush*(.55+.6*ic.b)+crack)); icC=mix(icC,vec3(.40,.74,.82),smoothstep(.55,1.,rim)*.75);
    vec3 iN=normalize(vec3(-gL.x-(sn.g-.5)*.55-(s2.r-.5)*.22,1.,-gL.y-(sn.r-.5)*.40-(s2.g-.5)*.22)); vec3 icL=icC*(uAmb*.92+uSunCol*uSunI*.27*sat(dot(iN,uKeyDir)*.95+.05)); icL+=refl*(.02+.25*pow(1.-NV,4.))*slush;
    float skirt=smoothstep(ed-.09,ed,ic.r)*step(1.-zone,ic.g*.94+.03)*smoothstep(.0,.2,zone); c=mix(c,uShalC*.30*dayl+c*.35,skirt*.55); c=mix(c,icL,pl*.96); alpha=max(alpha,pl); }
  #endif
  c+=vec3(.6,.75,1.)*uFlash*(.03+.35*F+.35*cov);
  // Dis
  if(fogT>.008) c=mix(c,skyBase(normalize(vec3(-V.x,.012,-V.z))),(fogT-.008)*.94);
  if(uMist.x>.001){ vec4 ms=mist(cameraPosition,-V,dist); c=mix(ms.rgb,c,ms.a); alpha=max(alpha,1.-ms.a); }
  gl_FragColor=vec4(min(c,vec3(30.)),max(alpha,cov));
}`;

const CFG: Record<Quality, { n: number; s: number; levels: number; detail: number; steps: number; mirror: number }> = {
  lav: { n: 80, s: 0.32, levels: 9, detail: 0, steps: 3, mirror: 0 }, middels: { n: 160, s: 0.18, levels: 9, detail: 1, steps: 4, mirror: 9 }, hoy: { n: 352, s: 0.085, levels: 10, detail: 2, steps: 9, mirror: 28 },
};

type Variant = { m: THREE.ShaderMaterial; lv: THREE.Vector3; mo: { value: number } }[];

export class Ocean {
  group = new THREE.Group(); u: Record<string, THREE.IUniform>; /** kalles rett før det innerste nettet tegnes */ before: (() => void) | null = null;
  private levels: { mesh: THREE.Mesh; s: number; cx: number; cz: number; lv: THREE.Vector3; m: { value: number } }[] = []; private geos: THREE.BufferGeometry[] = []; private n = 96; private sets = new Map<string, Variant>();
  constructor(su: SkyUniforms, tex: Textures) {
    const v2 = () => ({ value: new THREE.Vector2() }), v3 = () => ({ value: new THREE.Vector3() }), v4 = () => ({ value: new THREE.Vector4() }), col = () => ({ value: new THREE.Color() }), f = (v = 0) => ({ value: v }), m4 = () => ({ value: new THREE.Matrix4() }), none = () => ({ value: null as THREE.Texture | null });
    this.u = {
      ...su, uW: { value: Array.from({ length: WAVE_COUNT }, () => new THREE.Vector4()) }, uWp: { value: Array.from({ length: WAVE_COUNT }, () => new THREE.Vector2()) }, uRg: { value: new THREE.Vector4(1, 0, 0, 0) }, uRh: f(), uFar: f(12), uCell: f(0.02), uSpecN: f(128),
      uFa: none(), uFb: none(), uCas: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uCasV: v3(), uCasK: v3(), uHm: none(), uHc: v4(), uHs: v2(), uFoA: none(), uFoB: none(), uFoC: v4(), uFoS: v2(), uProbe: none(), uGrab: none(), uGrabZ: none(), uGrabOn: f(),
      uWisp: { value: tex.wisp }, uBrush: { value: tex.brush }, uField: none(), uIce: { value: tex.ice }, uDeepC: col(), uWaterC: col(), uShalC: col(), uFoamC: col(), uAmb: col(), uUnderCol: col(), uExt: v3(),
      uMain: v2(), uNear: v4(), uFieldC: v2(), uFieldS: f(1), uFieldT: f(1), uSea: f(), uPix: f(0.001), uRes: v2(), uZr: v2(), uPV: m4(), uHullM: m4(), uFogD: f(0.001), uWarm: f(1), uFoamK: f(1), uIceK: f(), uRain: f(), uUnder: f(), uTime: f(), uSunI: f(1), uVarL: f(), uEdge: f(0.5), uGlint: f(1), uHs2: f(1),
      uBoat: v4(), uHull: v4(), uBoatS: v4(), uLampP: v3(), uLampI: f(),
    };
    this.group.name = 'hav';
  }
  build(q: Quality, ice: boolean) {
    const c = CFG[q]; this.n = c.n;
    for (const g of this.geos) g.dispose(); this.geos = []; this.group.clear(); this.levels = [];
    const N = c.n, V = N + 1, pos = new Uint16Array(V * V * 2); for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) { pos[(j * V + i) * 2] = i; pos[(j * V + i) * 2 + 1] = j; }
    const attr = new THREE.BufferAttribute(pos, 2);
    const make = (hole: [number, number] | null) => {
      const idx = new Uint32Array(N * N * 6), q4 = N / 4; let k = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        if (hole) { const a = i - hole[0], b = j - hole[1]; if (a >= q4 && a < N - q4 && b >= q4 && b < N - q4) continue; }
        const a = j * V + i, b = a + 1, d = a + V, e = d + 1; if ((i + j) & 1) { idx[k++] = a; idx[k++] = d; idx[k++] = b; idx[k++] = b; idx[k++] = d; idx[k++] = e; } else { idx[k++] = a; idx[k++] = d; idx[k++] = e; idx[k++] = a; idx[k++] = e; idx[k++] = b; }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('ij', attr); g.setIndex(new THREE.BufferAttribute(idx.slice(0, k), 1)); this.geos.push(g); return g;
    };
    make(null); for (let k = 0; k < 4; k++) make([k & 1, k >> 1]);
    this.u.uFar!.value = N / 7; this.u.uCell!.value = 5 / N;
    const set = this.variant(q, ice);
    for (let l = 0; l < c.levels; l++) {
      // Egne uniforms per nivå, resten deles ved referanse
      const { m, lv, mo } = set[l]!;
      const mesh = new THREE.Mesh(this.geos[l ? 1 : 0]!, m); mesh.frustumCulled = false; mesh.renderOrder = 3 + l * 0.001; mesh.matrixAutoUpdate = false; if (!l) mesh.onBeforeRender = () => this.before?.(); this.group.add(mesh);
      this.levels.push({ mesh, s: c.s * 2 ** l, cx: 0, cz: 0, lv, m: mo });
    }
  }
  /** Materialene for én kvalitet, med eller uten is. Lages én gang og beholdes, så bytte underveis ikke må bygge shadere. */
  variant(q: Quality, ice: boolean): Variant {
    const key = q + ice, have = this.sets.get(key); if (have) return have; const c = CFG[q], defines = { DETAIL: c.detail, STEPS: c.steps, MIRROR: c.mirror, ...(ice ? { ICE: 1 } : {}) };
    const set = Array.from({ length: c.levels }, () => { const lv = new THREE.Vector3(), mo = { value: 1 }; return { lv, mo, m: rawMat({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...this.u, uLevel: { value: lv }, uMorphEnd: mo }, defines, transparent: true, depthWrite: true, side: THREE.DoubleSide }) }; });
    this.sets.set(key, set); return set;
  }
  /** Flytter nettene i hele ruter rundt kameraet. */
  follow(x: number, z: number) {
    const N = this.n;
    for (let l = 0; l < this.levels.length; l++) {
      const L = this.levels[l]!, s2 = L.s * 2; L.cx = Math.floor(x / s2) * s2; L.cz = Math.floor(z / s2) * s2;
      L.lv.set(Math.floor(x / s2) * 2 - N / 2, Math.floor(z / s2) * 2 - N / 2, L.s); L.m.value = (N / 2 - 2.01) * L.s;
      if (l) { const I = this.levels[l - 1]!, ox = Math.round((I.cx - L.cx) / L.s), oz = Math.round((I.cz - L.cz) / L.s); L.mesh.geometry = this.geos[1 + ox + oz * 2]!; }
    }
  }
  setWaves(w: WaveSampler) {
    const a = this.u.uW!.value as THREE.Vector4[], b = this.u.uWp!.value as THREE.Vector2[], T = Math.PI * 2, s = swell(w.sea); let v = 0, h2 = 0;
    for (let i = 0; i < WAVE_COUNT; i++) { const q = w.waves[i]!; a[i]!.set(q.dirx, q.dirz, q.k, q.amp * s); b[i]!.set((q.phase - q.omega * w.t) % T, q.q); v += (q.amp * s * q.k) ** 2 / 2; h2 += (q.amp * s) ** 2 / 2; }
    this.u.uHs2!.value = 2 * Math.sqrt(h2) + 0.25; // typisk kamhøyde
    const r = w.rogue; this.u.uRh!.value = r ? r.h : 0; if (r) this.u.uRg!.value.set(r.dx, r.dz, r.d, r.c);
    this.u.uVarL!.value = v; this.u.uMain!.value.set(w.mainX, w.mainZ); this.u.uSea!.value = w.sea;
  }
}
