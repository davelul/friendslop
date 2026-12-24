import * as THREE from 'three';
import { WAVE_COUNT } from '../../sim/waves';
import { ROGUE_GLSL, type WaveSampler } from './wavecpu';
import { SKY_GLSL, type SkyUniforms } from './sky';
import { rawMat, type Textures } from './bake';
import type { Quality } from '../api';

const VERT = /* glsl */`
attribute vec2 ij;
uniform vec4 uW[${WAVE_COUNT}]; uniform vec2 uWp[${WAVE_COUNT}];
uniform vec3 uLevel; // hjørne x og z i hele ruter, rutestørrelse. Heltall ganger toerpotens gir bitlike hjørner i naboringer, ellers sprekker havet
uniform float uMorphEnd, uFar;
varying vec2 vRest; varying vec3 vPos;
${ROGUE_GLSL}
void main(){
  vec2 gi=uLevel.xy+ij; vec2 r=gi*uLevel.z;
  // Geomorf: annenhver rad glir sammen med det grovere nettet utenfor, så ingenting hopper
  vec2 a=abs(r-cameraPosition.xz); float m=smoothstep(.62,1.,max(a.x,a.y)/uMorphEnd);
  r=(gi-mod(ij,2.)*m)*uLevel.z;
  float dist=length(r-cameraPosition.xz); vec3 p=vec3(r.x,0.,r.y);
  for(int i=0;i<${WAVE_COUNT};i++){
    vec4 w=uW[i]; float lam=6.2831853/w.z; float fd=1.-smoothstep(uFar*.5,uFar,dist/lam);
    float f=w.z*dot(w.xy,r)+uWp[i].x, s=sin(f)*uWp[i].y*w.w*fd; p.x-=w.x*s; p.z-=w.y*s; p.y+=w.w*fd*cos(f);
  }
  #ifdef ROGUE
  p.y+=rogueH(rogueS(r,dist));
  #endif
  vRest=r; vPos=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); gl_Position.z=min(gl_Position.z,gl_Position.w*.99999);
}`;

const FRAG = SKY_GLSL + ROGUE_GLSL + /* glsl */`
#define KA .92
#define KB .20
#define KC .030
#define KD 1.5
varying vec2 vRest; varying vec3 vPos;
uniform vec4 uW[${WAVE_COUNT}]; uniform vec2 uWp[${WAVE_COUNT}];
uniform sampler2D uRipple,uField,uIce;
uniform vec3 uDeepC,uWaterC,uShalC,uFoamC,uAmb,uUnderCol; uniform vec4 uOff1,uOff2; uniform vec2 uMain,uFieldC; uniform float uCloudLod,uFieldS,uFieldT,uSea,uPix,uFogD,uWarm,uRip,uFoamK,uPatch,uIceK,uRain,uUnder,uTime,uSunI;
uniform vec4 uBoat; uniform vec3 uHull; uniform vec3 uLampP; uniform float uLampI;
float hw(float z){ float u=clamp(z/uHull.x,-1.,1.); return uHull.y*(u>0.?1.-.14*u*u:sqrt(max(0.,1.-pow(-u,2.6)))); }
// Distinkte, krøllete flak: biter av rygglinjer i glatt støy, klippet hardt
float flakes(vec2 q, float th, float aa){
  float a=textureLod(uRipple,q*vec2(.11,.19)+uOff1.zw,1.).a, b=textureLod(uRipple,q*vec2(.083,.13)+uOff2.zw+.37,1.).a;
  float ridge=1.-abs(a-b*.35)*3.1, blob=b*.5+a*.22+.5;
  float f=ridge*.50+blob*.66; return smoothstep(th,th+.035+aa,f);
}
void main(){
  vec2 p=vRest; vec3 toCam=cameraPosition-vPos; float dist=length(toCam); vec3 V=toCam/dist;
  float graz=max(abs(V.y),.02), fp=dist*uPix/(graz+.04);
  float vPosY=vPos.y; vec2 g=vec2(0.); float jx=0.,jz=0.,jj=0.,C=0.,S=0.,Wt=1e-4,lost=0.,hm=0.,hf=0.;
  for(int i=0;i<NW;i++){
    vec4 w=uW[i]; float fd=1.-smoothstep(.25,1.1,fp*w.z); lost+=(1.-fd)*w.w*w.z;
    if(fd>0.){ float f=w.z*dot(w.xy,p)+uWp[i].x, c=cos(f), s=sin(f); float a=w.w*fd, ak=a*w.z, q=ak*uWp[i].y;
      g-=w.xy*ak*s; jx+=w.x*w.x*q*c; jz+=w.y*w.y*q*c; jj+=w.x*w.y*q*c; if(i<7){ C+=q*c; S+=q*s; } if(i>1&&i<6) hm+=a*c; else if(i>5) hf+=a*c; }
    if(i<7) Wt+=w.w*w.z*uWp[i].y;
  }
  float A=1.-jx,D=1.-jz,det=max(A*D-jj*jj,.15); g=vec2(D*g.x+jj*g.y,jj*g.x+A*g.y)/det;
  g*=mix(1.9,1.,smoothstep(.25,1.05,uSea)); // rolig sjø får tydeligere relieff i lyset. Høyden er den samme
  // Brottsjø. rs.x: 0 på kammen, over 0 på forsida
  float rk=0.,rq=0.,rDark=0.,rLip=0.,rFace=0.,rTail=0.; 
  #ifdef ROGUE
  { vec3 rs=rogueS(p,length(p-cameraPosition.xz)); rq=rs.x; float rg=rogueD(rs); g+=vec2(D*rg*uRg.x+jj*rg*uRg.y,jj*rg*uRg.x+A*rg*uRg.y)/det; rk=sat(uRh*rs.z*.62);
    rDark=rk*exp(-(rq-1.75)*(rq-1.75)*.75); rLip=rk*smoothstep(.62,.12,rq)*smoothstep(-1.1,-.15,rq); rFace=rk*smoothstep(1.75,.2,rq)*smoothstep(-.35,.15,rq); rTail=rk*smoothstep(.1,-.5,rq)*exp(min(rq,0.)*.20); vPosY-=rogueH(rs); }
  #endif
  vec2 gBig=g;
  // Koordinater langs (x) og på tvers (y) av bølgekammene
  vec2 perp=vec2(-uMain.y,uMain.x); vec2 pt=mix(p,vPos.xz,.72), pr=vec2(dot(pt,perp),dot(pt,uMain)); // mest den ekte plassen: hvilekoordinatene klemmes sammen på kammene og gir trefiber
  vec4 mac=texture2D(uFoamTex,pr*vec2(.0041,.0063)+uOff1.xy*.15); float macro=mac.b;
  float gust=mix(.42,1.30,smoothstep(.30,.68,macro));
  vec4 r0=texture2D(uRipple,pr*vec2(.0145,.0175)+uOff2.yx*.4); pr+=vec2(mac.b-.5,r0.a*.16)*vec2(6.,5.); // lange, myke vridninger så krusningene aldri ligger parallelt
  vec4 r1=texture2D(uRipple,pr*vec2(.066,.078)+uOff1.xy);
  vec2 pr2=vec2(pr.x*.891-pr.y*.454,pr.x*.454+pr.y*.891); vec4 r2=texture2D(uRipple,pr2*vec2(.187,.223)+uOff2.xy);
  vec2 s2=r2.xy*vec2(.187,.223); vec2 dl=r1.xy*vec2(.066,.078)*KA+vec2(s2.x*.891+s2.y*.454,-s2.x*.454+s2.y*.891)*KB;
  #if DETAIL>1
  vec2 pr3=vec2(pr.x*.82+pr.y*.57,-pr.x*.57+pr.y*.82); vec4 r3=texture2D(uRipple,pr3*vec2(.47,.71)-uOff1.yx*1.7); dl+=vec2(r3.x*.82-r3.y*.57,r3.x*.57+r3.y*.82)*.58*KC*(1.+uRain*1.5);
  #endif
  dl+=r0.xy*vec2(.0145,.0175)*KD*smoothstep(4.,50.,dist);
  dl*=uRip*gust; vec2 gd=perp*dl.x+uMain*dl.y;
  // Kjølvann og ringer
  float fo=0.,ae=0.; vec2 fu=(p-uFieldC)/uFieldS+.5; vec2 fq=abs(fu-.5);
  if(max(fq.x,fq.y)<.5){ vec4 f0=textureLod(uField,fu,0.); vec2 ft=vec2(uFieldT*1.5,0.); float hx=textureLod(uField,fu+ft,0.).r-f0.r, hz=textureLod(uField,fu+ft.yx,0.).r-f0.r;
    float sc=1./(1.5*uFieldT*uFieldS); vec2 fg=vec2(hx,hz)*sc; g+=fg/(1.+length(fg)*2.2)*.75; fo=f0.b; ae=f0.a; }
  g+=gd;
  bool under=!gl_FrontFacing;
  vec3 N=normalize(vec3(-g.x,1.,-g.y)), Nb=normalize(vec3(-gBig.x,1.,-gBig.y));
  float ampN=1./(1.32*uSea+.05), hn=vPosY*ampN; // -1 bunn av bølgedal, 1 kam
  if(under){
    // Sett nedenfra: lyst vindu rett opp, ellers dyp farge med krusninger
    vec3 I=-V; float up=max(I.y,0.); float win=smoothstep(.58,.80,up+dot(g,I.xz)*.5); vec3 rf=refract(I,-N,1.33); 
    vec3 skyc=skyBase(normalize(vec3(I.x*1.3,max(I.y-.35,.05),I.z*1.3))); 
    vec3 c=mix(uUnderCol*(.75+.7*sat(hn*.5+.5)+r1.z*.5),skyc*vec3(.62,.95,.92)*1.15,win); float ln=pow(sat(1.-abs(r1.a-r2.a*.5)*3.2),4.); c+=uSunCol*uSunI*.12*ln*(.3+win);
    c+=uUnderCol*pow(max(dot(I,uKeyDir),0.),6.)*2.5; float uy=I.y*.5+.5; vec3 fc=uUnderCol*(mix(.12,1.7,uy*uy*uy)+pow(max(dot(I,uKeyDir),0.),5.)*1.1); float ud=dist*.055; c=mix(c,fc,1.-exp(-ud*(1.+ud*.35))); gl_FragColor=vec4(c,mix(1.,.72,win)); return; }
  float NV=max(dot(N,V),0.), NbV=dot(Nb,V);
  #if DETAIL>0
  vec4 f1=texture2D(uFoamTex,pr*vec2(.108,.086)+gd*.06), f2=texture2D(uFoamTex,pr2*vec2(.33,.23)+uOff2.xy*.05);
  vec4 fs=texture2D(uFoamTex,pr*vec2(.062,.047)+(f1.rb-.4)*.050+gd*.03); float strands=fs.a;
  #else
  vec4 f1=texture2D(uFoamTex,pr*vec2(.128,.074)), f2=f1.gbra, fs=f1; float strands=f1.a;
  #endif
  // Kroppsfarge: nesten svart petrol i dalene, turkis der bølgen blir tynn
  vec2 lh=normalize(uKeyDir.xz+1e-5), vh=normalize(-V.xz+1e-5); float toSun=sat(dot(vh,lh)*.5+.5);
  float dn=smoothstep(4.,90.,dist);
  float hs2=hm/(uSea*.62+.02), hs3=hf/(uSea*.10+.004); float rel=hn*.95+hs2*.55*(1.-dn*.4)+hs3*.12+(r1.z-.44)*.60*(1.-dn*.6)+(r2.z-.44)*.22*(1.-dn)+(macro-.5)*uPatch*1.3+(f1.b-.5)*.25*(1.-dn*.7); rel+=rLip*1.1-rDark*1.7-rFace*smoothstep(.35,1.1,rq)*.8+rTail*.35;
  float face=sat(NbV*1.5+dot(gBig,vh)*1.5); // flater som vender mot oss
  float dayl=.20+.80*sat(uSunI*.32);
  vec3 body=mix(uDeepC,uWaterC,smoothstep(-1.45,.45,rel)*.90+.10);
  body=mix(body,uWaterC*.75+uMid*.07*dayl,dn*.55);
  float thin=smoothstep(-1.0,1.10,rel+face*.42); thin*=sqrt(thin);
  float ss=thin*(.66+.70*pow(toSun,2.2)*(1.2-.5*uKeyDir.y))+.05*smoothstep(.35,.9,macro)*uPatch;
  // Lyset lekker gjennom de tynne ryggene på krusningene også
  float vein=smoothstep(.45,1.05,r1.z*.75+r2.z*.45); ss*=.74+.55*vein; ss/=1.+.95*ss; ss*=mix(1.,.45,smoothstep(40.,300.,dist));
  float crestL=smoothstep(.62,1.25,rel+(r2.z-.5)*.5)*pow(toSun,3.)*(1.-.5*uStorm);
  body+=uShalC*(ss+crestL*.30)*dayl; float nlr=dot(N,uKeyDir)-uKeyDir.y; body*=exp(((r1.z-.44)*1.1+(r2.z-.44)*.6+(f1.b-.5)*.5)*(1.-dn*.6)); body*=clamp(1.+nlr*mix(2.6,.9,dn)+(max(dot(N,V),0.)-NbV)*mix(1.5,.3,dn),.55,2.1); body*=1.-.78*rDark; body+=uShalC*dayl*rk*smoothstep(1.05,.05,rq)*smoothstep(-.7,.05,rq)*(.22+1.25*toSun*toSun)*(.65+.7*r1.z); // lyset skinner gjennom den tynne toppen body=mix(body,uShalC*.55*dayl,sat(ae)*.5); body=mix(body,vec3(.72,1.04,1.)*dot(body,vec3(.2,.5,.3)),.30*thin);
  // Speiling
  float nd=dot(normalize(mix(Nb,N,mix(1.,.6,dn))),V); nd=.5*(nd+sqrt(nd*nd+.012));
  float F=.02+.98*pow(1.-min(nd,1.),5.); F=mix(.40,.56,dn)*(1.-exp(-F*1.9))*mix(1.,.72,sat(lost*1.6));
  vec3 R=reflect(-V,normalize(mix(Nb,N,.5))); R.y=.5*(R.y+sqrt(R.y*R.y+.02))+mix(.13,.03,dn); R=normalize(R); vec3 refl=skyBase(R);
  #if DETAIL>0
  vec4 ct=textureLod(uCloudTex,cloudUv(R),uCloudLod); refl=mix(refl,cloudShade(ct,R,refl),ct.a*.55);
  #endif
  refl*=(1.-.72*rDark-.35*rFace)*vec3(.52,.96,1.02)*(1.-.45*uStorm*(1.-uNight*.5));
  // Den tegnede båtskyggen/kontaktmørket
  vec2 bd=vPos.xz-uBoat.xy; vec2 bl=vec2(bd.x*uBoat.z-bd.y*uBoat.w,bd.x*uBoat.w+bd.y*uBoat.z); float occ=0.;
  if(uHull.z>.5&&dot(bd,bd)<200.){ vec2 sh=bd-(-uKeyDir.xz/max(uKeyDir.y,.25))*.55; vec2 sl=vec2(sh.x*uBoat.z-sh.y*uBoat.w,sh.x*uBoat.w+sh.y*uBoat.z);
    float s1=smoothstep(.9,-.35,abs(sl.x)-hw(sl.y))*smoothstep(uHull.x+.9,uHull.x-.3,abs(sl.y)); float s2=smoothstep(.45,-.1,abs(bl.x)-hw(bl.y))*smoothstep(uHull.x+.5,uHull.x-.1,abs(bl.y)); occ=max(s1*.62*sat(uSunI*.5),s2*.7); }
  body*=1.-occ*.75; refl*=1.-occ*.6;
  vec3 c=mix(body,refl,F);
  // Bred, myk solstripe + harde gullflak
  vec3 Hv=normalize(uKeyDir+V); float nh=max(dot(normalize(mix(Nb,N,.42)),Hv),0.); float lobe=pow(nh,26.), wide=pow(nh,7.);
  float path=pow(max(dot(normalize(mix(Nb,N,.65)),Hv),0.),140.); vec3 gold=mix(uSunCol,uSunCol*vec3(1.08,.84,.42),sat(uWarm*.8)*smoothstep(.12,.4,uSunCol.b));
  float kI=uSunI*(1.-occ);
  c+=mix(uSunCol,vec3(1.),.35)*path*kI*.012*(1.-.6*uStorm);
  float lod=log2(.045+dist*.105+fp*4.); float l0=floor(lod), lf=smoothstep(.15,.85,lod-l0); float s0=exp2(-l0);
  float dens=pow(nh,40.)*.10+pow(nh,5.)*.30+pow(toSun,3.)*.10; float th=1.13+.075*smoothstep(9.,1.5,dist)-dens*(1.-.35*uStorm)*mix(.7,1.2,sat(gust-.4)); vec2 gq=pr*vec2(1.,1.25)+gBig*1.2; float aa=sat(fp*.8)*.10;
  float fl=flakes(gq*s0*3.0,th+lf*.55,aa);
  #if DETAIL>0
  fl=max(fl,flakes(gq*s0*1.5+3.7,th+(1.-lf)*.55,aa));
  #endif
  fl*=1.-smoothstep(260.,900.,dist);
  c+=gold*fl*kI*mix(1.9,2.8,uNight)*(.55+.45*lobe);
  // Lanternelys på vannet om natta
  if(uLampI>.001){ vec3 lp=uLampP-vPos; float ld=length(lp); vec3 ll=lp/ld; vec3 lh2=normalize(ll+V); float n1=max(dot(N,lh2),0.); float at=uLampI/(1.+ld*ld*.045);
    c+=vec3(1.,.56,.18)*at*(pow(n1,90.)*.8+.045*max(dot(N,ll),0.)); float th2=1.34-pow(max(dot(normalize(mix(Nb,N,.4)),lh2),0.),22.)*.5; c+=vec3(1.,.66,.26)*at*flakes(gq*2.3,th2,aa)*2.6; }
  // Slør av gammelt skum: lyse, lange trevler nedover flatene
  float veil=smoothstep(.45,1.02,strands*.55+f1.b*.38+r1.z*.22+(macro-.5)*.6)*smoothstep(-.55,.55,rel+toSun*.2)*(1.-smoothstep(60.,260.,dist)*.6);
  vec3 vLit=uFoamC*uAmb*.42+uShalC*(.62*dayl); c=mix(c,mix(c*1.15,vLit,.62),veil*.46*min(1.,uFoamK));
  // Skum: tett på kammen, blonder nedover ryggen, tråder igjen til slutt
  float inv=1./Wt; float hs=smoothstep(.05,.85,uSea);
  float c0=C*inv, c1=(C*.825-S*.565)*inv, c2=(C*.454-S*.891)*inv, c3=(C*-.029-S*.9996)*inv; float rough=sat(smoothstep(.75,1.25,uSea)*.6+uStorm*.6); float th0=mix(mix(.42,.22,hs),.44,rough)-(macro-.5)*mix(.46,.62,rough);
  float k0=smoothstep(th0,th0+.26,c0), k1=smoothstep(th0-.02,th0+.30,c1), k2=smoothstep(th0-.02,th0+.32,c2), k3=smoothstep(th0,th0+.34,c3);
  float cov=max(max(k0*.82,k1*.74),max(k2*.64,k3*.50))*uFoamK*mix(.62,1.,hs);
  cov=max(cov,(.355+.36*smoothstep(.40,.62,macro+(mac.r-.3)*.12))*uFoamK*mix(.62,1.,hs)); // gamle skumflak som driver
  cov=min(cov,mix(.57-.05*rough,.84-.08*rough,smoothstep(.62,.98,c0))); // bare selve kammen blir helt hvit, resten beholder hull
  cov=max(cov,sat(fo*.85)*.84);
  float rNet=0.;
  #ifdef ROGUE
  if(rk>.01){ // blonder som velter over toppen og siler nedover forsida
    vec2 ru=vec2(dot(vec2(-uRg.y,uRg.x),p),dot(uRg.xy,p)); float rl=clamp(log2(fp*150.),0.,6.); vec4 ra=textureLod(uFoamTex,vec2(ru.x*.050+(r1.z-.5)*.03,rq*.16-uTime*.11),rl), rb=textureLod(uFoamTex,vec2(ru.x*.135,ru.y*.021)+ra.rb*.03,rl);
    float edge=rq-(ra.b-.5)*1.5-(rb.b-.5)*.8; rNet=smoothstep(.20,.66,ra.r*.45+rb.r*.55);
    cov=max(cov,rk*max(smoothstep(1.05,.25,edge)*smoothstep(-.8,-.1,rq)*.93,max(sat(rFace*1.5)*smoothstep(2.3,.5,edge)*.80,rTail*(.26+.44*smoothstep(.36,.62,rb.b*.6+macro*.4))))); }
  #endif
  float far=smoothstep(25.,150.,dist);
  float net=f1.r*.62+f2.r*.26+f2.g*.12+strands*.22; net*=mix(.78,1.16,r1.z); net=mix(net,.34+f1.b*.36,far*.6); net=mix(net,max(net*.8,rNet*1.15),sat(rFace*1.4+rLip*.6));
  float t0=1.-cov; float hard=smoothstep(t0,t0+mix(.20,.36,far)+.05*sat(fp*3.),net)*smoothstep(.02,.12,cov);
  float milk=smoothstep(.34,.86,cov)*smoothstep(.34,.78,f1.b*.62+strands*.42+cov*.30); // luft under flata
  vec3 Lk=uKeyDir; float nl=sat(dot(normalize(vec3(-g.x*1.5-(f1.r-.4)*.22,1.,-g.y*1.5-(f2.r-.4)*.16)),Lk)*.8+.22);
  vec3 fLit=uFoamC*(mix(uAmb,vec3(dot(uAmb,vec3(.33)))*vec3(.92,1.03,1.05),.45+.25*uNight)*mix(.86,1.15,uNight)+mix(uSunCol,vec3(dot(uSunCol,vec3(.34)))*vec3(1.02,1.,.93),.62*(1.-sat(uWarm*.55)))*uSunI*.225*nl*(1.-occ*.6))+uShalC*dayl*rk*smoothstep(1.3,.0,rq)*(.10+.30*toSun*toSun); float thk=smoothstep(t0,t0+.75,net);
  vec3 fThin=mix(fLit,uShalC*.5*dayl+fLit*.32,.55); vec3 fCol=mix(fThin,fLit,smoothstep(.05,.55,thk));
  c=mix(c,mix(body*.8+uShalC*.62*dayl,fLit,.42),sat(milk*.80)); c=mix(c,fCol,hard*mix(.94,.72,far));
  #ifdef ICE
  // Grøtis: små flak som gynger med
  { vec2 iu=p*.074; vec4 ic=texture2D(uIce,iu); float zone=.82*smoothstep(.535,.66,texture2D(uFoamTex,p*.0061+.21).b+(ic.g-.5)*.22)*uIceK*(1.-sat(fo*1.5+ae)); 
    float ed=.10+ic.g*.20+(ic.b-.5)*.16; float pl=smoothstep(ed,ed+.03+sat(fp*2.)*.2,ic.r)*step(1.-zone,ic.g*.94+.03)*smoothstep(.0,.2,zone); 
    float rim=smoothstep(ed+.14,ed+.03,ic.r); vec3 icC=mix(vec3(.66,.83,.94),vec3(1.,1.,1.02),ic.b*.7+rim*.4); vec3 icL=icC*(uAmb+uSunCol*uSunI*.24*sat(dot(normalize(vec3(-gBig.x-(ic.b-.5)*.5,1.,-gBig.y)),Lk)*.8+.2));
    float skirt=smoothstep(ed-.09,ed,ic.r)*step(1.-zone,ic.g*.94+.03)*smoothstep(.0,.2,zone); c=mix(c,uShalC*.55*dayl+c*.35,skirt*.6); c=mix(c,icL,pl*.96); }
  #endif
  c+=vec3(.6,.75,1.)*uFlash*(.05+.5*F+.35*hard);
  // Dis
  vec3 hz=skyBase(normalize(vec3(-V.x,.012,-V.z))); float fog=1.-exp(-pow(dist*uFogD,1.35)); c=mix(c,hz,fog*.93);
  float al=mix(.80,1.,sat(smoothstep(1.5,16.,dist)+smoothstep(.36,.12,V.y)+rk*2.+F*1.4+hard+milk)); // bare gjennomsiktig når man ser ned i det, ellers skinner himmelen gjennom høye bølger
  gl_FragColor=vec4(min(c,vec3(24.)),al);
}`;

const CFG: Record<Quality, { n: number; s: number; levels: number; nw: number; detail: number }> = {
  lav: { n: 64, s: 0.42, levels: 9, nw: 8, detail: 0 }, middels: { n: 96, s: 0.3, levels: 9, nw: 10, detail: 1 }, hoy: { n: 160, s: 0.2, levels: 9, nw: 10, detail: 2 },
};

type Variant = { m: THREE.ShaderMaterial; lv: THREE.Vector3; mo: { value: number } }[];

export class Ocean {
  group = new THREE.Group(); u: Record<string, THREE.IUniform>;
  private levels: { mesh: THREE.Mesh; s: number; cx: number; cz: number; lv: THREE.Vector3; m: { value: number } }[] = []; private geos: THREE.BufferGeometry[] = []; private n = 96;
  private sets = new Map<string, Variant>(); private look: [Quality, boolean] = ['middels', false]; private rogue = false;
  constructor(su: SkyUniforms, tex: Textures) {
    const v2 = () => ({ value: new THREE.Vector2() }), v3 = () => ({ value: new THREE.Vector3() }), v4 = () => ({ value: new THREE.Vector4() }), col = () => ({ value: new THREE.Color() }), f = (v = 0) => ({ value: v });
    this.u = {
      ...su, uW: { value: Array.from({ length: WAVE_COUNT }, () => new THREE.Vector4()) }, uWp: { value: Array.from({ length: WAVE_COUNT }, () => new THREE.Vector2()) }, uFar: f(12),
      uRipple: { value: tex.ripple }, uField: f() as THREE.IUniform, uIce: { value: tex.ice }, uDeepC: col(), uWaterC: col(), uShalC: col(), uFoamC: col(), uAmb: col(), uUnderCol: col(),
      uOff1: v4(), uOff2: v4(), uMain: v2(), uFieldC: v2(), uFieldS: f(1), uFieldT: f(1), uSea: f(), uPix: f(0.001), uFogD: f(0.001), uWarm: f(1), uRip: f(1), uFoamK: f(1), uPatch: f(0.5), uIceK: f(), uRain: f(), uUnder: f(), uTime: f(), uSunI: f(1),
      uCloudLod: f(5), uBoat: v4(), uHull: v3(), uLampP: v3(), uLampI: f(), uRg: { value: new THREE.Vector4(1, 0, 0, 0) }, uRh: f(),
    };
    this.group.name = 'hav';
  }
  build(q: Quality, ice: boolean) {
    const c = CFG[q]; this.n = c.n;
    for (const g of this.geos) g.dispose(); this.geos = []; this.group.clear(); this.levels = [];
    const N = c.n, V = N + 1, pos = new Uint8Array(V * V * 2); for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) { pos[(j * V + i) * 2] = i; pos[(j * V + i) * 2 + 1] = j; }
    const attr = new THREE.BufferAttribute(pos, 2);
    const make = (hole: [number, number] | null) => {
      const idx: number[] = [], q4 = N / 4;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        if (hole) { const a = i - hole[0], b = j - hole[1]; if (a >= q4 && a < N - q4 && b >= q4 && b < N - q4) continue; }
        const a = j * V + i, b = a + 1, d = a + V, e = d + 1; if ((i + j) & 1) idx.push(a, d, b, b, d, e); else idx.push(a, d, e, a, e, b);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('ij', attr); g.setIndex(idx); this.geos.push(g); return g;
    };
    make(null); for (let k = 0; k < 4; k++) make([k & 1, k >> 1]);
    this.u.uFar!.value = 12 * N / 96;
    const set = this.variant(q, ice); this.look = [q, ice]; this.rogue = false;
    for (let l = 0; l < c.levels; l++) {
      // Egne uniforms per nivå, resten deles ved referanse
      const { m, lv, mo } = set[l]!;
      const mesh = new THREE.Mesh(this.geos[l ? 1 : 0]!, m); mesh.frustumCulled = false; mesh.renderOrder = 3 + l * 0.001; mesh.matrixAutoUpdate = false; this.group.add(mesh);
      this.levels.push({ mesh, s: c.s * 2 ** l, cx: 0, cz: 0, lv, m: mo });
    }
  }
  /** Materialene for én kvalitet, med eller uten is. Lages én gang og beholdes, så bytte underveis ikke må bygge shadere. */
  variant(q: Quality, ice: boolean, rogue = false): Variant {
    const base = rogue ? this.variant(q, ice) : null, key = q + ice + rogue, have = this.sets.get(key); if (have) return have; const c = CFG[q], defines = { NW: c.nw, DETAIL: c.detail, ...(ice ? { ICE: 1 } : {}), ...(rogue ? { ROGUE: 1 } : {}) };
    const set = Array.from({ length: c.levels }, (_, l) => { const lv = base ? base[l]!.lv : new THREE.Vector3(), mo = base ? base[l]!.mo : { value: 1 }; return { lv, mo, m: rawMat({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...this.u, uLevel: { value: lv }, uMorphEnd: mo }, defines, transparent: true, depthWrite: true, side: THREE.DoubleSide }) }; });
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
    const a = this.u.uW!.value as THREE.Vector4[], b = this.u.uWp!.value as THREE.Vector2[], T = Math.PI * 2;
    for (let i = 0; i < WAVE_COUNT; i++) { const v = w.waves[i]!; a[i]!.set(v.dirx, v.dirz, v.k, v.amp * w.sea); b[i]!.set((v.phase - v.omega * w.t) % T, v.q); }
    const r = w.rogue; if (!!r !== this.rogue) { this.rogue = !!r; const s = this.variant(...this.look, this.rogue); this.levels.forEach((L, i) => (L.mesh.material = s[i]!.m)); }
    this.u.uRh!.value = r ? r.h : 0; if (r) this.u.uRg!.value.set(r.dx, r.dz, r.d, r.c);
    this.u.uMain!.value.set(w.mainX, w.mainZ); this.u.uSea!.value = w.sea;
  }
}
