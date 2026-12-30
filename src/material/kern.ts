// Gemeinsamer GLSL-Kern: Rauschen, Beleuchtung, Formen. Jedes Material liefert nur H() (Relief) und M() (Oberfläche).
export const VERTEX = `#version 300 es
in vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }`

export const KOPF = /* glsl */ `#version 300 es
precision highp float; precision highp int;
out vec4 aus;
uniform vec2 uUrsprung, uGroesse;      // Ausschnitt im gemeinsamen Canvas
uniform vec2 uLicht;                   // Lichtposition, -1..1
uniform vec2 uDreh;                    // x = Drehung um die Hochachse (Kugel, Vase), xy = Verschiebung (Welle)
//FORM
// uForm: 2 Kugelbild ohne Raum | 4 Kugel 5 Vase 6 Welle. Je Form ein eigenes, kleines Programm.
uniform vec3 uC1, uC2, uC3;
uniform float uRauh, uRelief, uMass, uFx;
uniform vec3 uKey, uHimmel, uBoden, uFuell, uWand;
uniform vec4 uKeyForm;                 // halbe Breite, halbe Höhe, Abstand, Kontrast
uniform float uFenster;
const float PI=3.14159265;

// Umlauf: Auf Kugel und Vase wiederholt sich das Material nach einer Umdrehung (PER in Materialeinheiten).
// Muster mit durchlaufenden Linien nutzen lx() statt x und RUND(f,p) für ihre Verzerrung, dann passen die Linien hinten aneinander.
float PER=1e4, gSprung=0., ZELL=0.;     // ZELL: so viele Zellen hat ein Umlauf, danach kommt dieselbe wieder (0 = nie)
float lx(float x){ return uForm==6?1.3*sin(x/1.3):PER>99.?x:PER*.159155*sin(x*6.283185/PER); }
// Verläufe über die Lage: Die Welle lässt sich endlos verschieben, darum schwingen sie dort hin und her, statt davonzulaufen
float ly(float y){ return uForm==6?1.3*sin(y/1.3):y; }
vec2 lage2(vec2 p){ return uForm==6?vec2(lx(p.x),ly(p.y)):p; }
float umlauf(float x){ return x-PER*floor(x/PER+.5); }
#define RUND(f,p) (abs(umlauf((p).x))<PER*.32?f(vec2(umlauf((p).x),(p).y)):mix(f(vec2(umlauf((p).x),(p).y)),f(vec2(umlauf((p).x)-PER*sign(umlauf((p).x)),(p).y)),.5*smoothstep(PER*.32,PER*.5,abs(umlauf((p).x)))))
// Zufallszahlen: PCG3D von Mark Jarzynski und Marc Olano (MIT), siehe public/lizenzen.txt
vec3 h3(vec2 p){ uvec3 v=uvec3(uvec2(ivec2(floor(p))),77u); v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return vec3(v)*(1./4294967295.); }
float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h3(i).x,h3(i+vec2(1,0)).x,f.x),mix(h3(i+vec2(0,1)).x,h3(i+vec2(1,1)).x,f.x),f.y); }
float gn(vec2 p){ vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);
  #define G(o) dot(h3(i+o).xy*2.-1.,f-o)
  return 1.4*mix(mix(G(vec2(0)),G(vec2(1,0)),u.x),mix(G(vec2(0,1)),G(vec2(1,1)),u.x),u.y); }
const mat2 DR=mat2(.8,.6,-.6,.8);
float fbm(vec2 p,int n){ float s=0.,a=.5; for(int i=0;i<n;i++){ s+=a*gn(p); p=DR*p*2.03+17.3; a*=.5; } return s; }
// Zellkennung auf dem Umlauf. +.25, damit die Teilung nie genau auf der Rundungsgrenze liegt: Grafikkarten teilen nicht alle gleich
vec2 rz(vec2 c){ return ZELL>0.?vec2(c.x-ZELL*floor((c.x+.25)/ZELL+.5),c.y):c; }
// Kantenabstand nach Inigo Quilez, iquilezles.org/articles/voronoilines (MIT), siehe public/lizenzen.txt
// Voronoi: x = Abstand zur Kante, y = Abstand zum Mittelpunkt, zw = Zelle
vec4 vor(vec2 p,float j,out vec2 mr){ vec2 n=floor(p),f=p-n,mg; float md=9.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),r=g+.5+(h3(rz(n+g)).xy-.5)*j-f; float d=dot(r,r); if(d<md){md=d;mr=r;mg=g;} }
  float e=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),r=g+.5+(h3(rz(n+g)).xy-.5)*j-f; vec2 k=r-mr; if(dot(k,k)>1e-4) e=min(e,dot(.5*(mr+r),normalize(k))); }
  return vec4(e,sqrt(md),rz(n+mg)); }
float sat(float x){return clamp(x,0.,1.);}
vec3 sat3(vec3 c){return clamp(c,0.,1.);}
float ss(float a,float b,float x){return smoothstep(a,b,x);}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}

struct S{
  vec3 c; float metall, rauh, f0;        // Grundkörper
  float klar, klarR, klarGlatt;          // Klarschicht: Stärke, Rauheit, wie glatt sie das Relief überzieht
  float film, filmS;                     // Dünnfilm: Dicke in nm, Stärke
  float flor; vec3 florC;                // Fasersaum
  float an; vec2 ad;                     // Anisotropie und Schliffrichtung
  float ao; vec3 glint, eigen;           // Verschattung, Glitzer, durchscheinendes Licht
  float huelle;                          // weiche Lichtkante (Textil, Streuung)
};
vec3 Vt,Lt,Ht; float px;                 // Blick, Licht, Halbvektor im Tangentenraum; Pixelgröße im Material

// Interferenz einer dünnen Schicht, sechs Wellenlängen auf RGB gemischt
vec3 duenn(float c,float nm){ float ct=sqrt(1.-(1.-c*c)/2.1); float o=2.9*nm*ct*2.*PI; 
  #define W(l) (.5-.5*cos(o/l))
  float a=W(440.),b=W(480.),g=W(520.),y=W(560.),r=W(605.),q=W(650.);
  return max(vec3(0),vec3(.17*a-.12*b-.15*g+.40*y+.52*r+.18*q, -.06*a+.14*b+.52*g+.42*y-.01*r-.01*q, .62*a+.44*b-.03*g-.03*y)); }
`

export const LICHT = /* glsl */ `
float ef(float x){ return x/sqrt(1.+x*x); }
float kasten(vec2 q,vec2 h,vec2 w){ vec2 a=vec2(ef((h.x-q.x)/w.x)+ef((h.x+q.x)/w.x),ef((h.y-q.y)/w.y)+ef((h.y+q.y)/w.y))*.5; return max(a.x,0.)*max(a.y,0.); }
float paneel(vec3 d,vec3 z,vec2 h,float w){ float k=dot(d,z); if(k<=.02) return 0.; vec3 x=normalize(cross(vec3(0,1,0),z)); return kasten(vec2(dot(d,x),dot(d,cross(z,x)))/k,h,vec2(w))*ss(.02,.3,k); }
// Studio: Verlauf, schmaler Streifen links, großes (Sprossen-)Fenster oben rechts
vec3 umgebung(vec3 d,float r){ float w=.035+r*r*1.5+r*.12;
  vec3 c=mix(uBoden,uHimmel,ss(-.75-w,.85+w,d.y+.22*d.x));
  c+=uFuell*1.6*paneel(d,normalize(vec3(-.93,.12,.36)),vec2(.13,1.1),w);
  vec3 z=normalize(vec3(.62,.62,.48));
  float f=paneel(d,z,vec2(.52,.42),w);
  if(uFenster>.0){ vec3 x=normalize(cross(vec3(0,1,0),z)); float k=max(dot(d,z),.05); vec2 q=vec2(dot(d,x),dot(d,cross(z,x)))/k;
    float s=min(abs(q.x-.0),abs(q.y-.06)); f*=1.-uFenster*(1.-ss(.012,.03+w,s))*ss(.5,.0,w); }
  return c+uFuell*f*1.5; }

#define HDR 4.6
vec3 gP,gL,gKoerperN; float gBody;
// Rechteckige Leuchte im Raum, gespiegelt in der Fläche; Rauheit weitet sie auf, Schliff nur quer zur Richtung
float leuchte(vec3 P,vec3 N,vec3 V,float r,float an,vec3 T){ vec3 R=reflect(-V,N); float a=max(r*r,.0016);
  float dz=gL.z-P.z; float t=dz/max(R.z,.04); vec2 q=P.xy+R.xy*t-gL.xy; float d=min(length(gL-P)*1.0,t);
  float w=.012+a*2.1*d; float g;
  if(an<.01){ q=mat2(.966,.259,-.259,.966)*q; float sp=1.-uFenster*.85*(1.-ss(.010,.022+w,min(abs(q.x),abs(abs(q.y)-uKeyForm.y*.36))))*ss(.35,.0,w);
    g=(.74*kasten(q,uKeyForm.xy,vec2(w))*sp+.26*kasten(q,uKeyForm.xy,vec2(w*3.2+.03)))*(.80+.42*clamp(q.y/uKeyForm.y,-1.,1.)*.8+.16*clamp(q.x/uKeyForm.x,-1.,1.)); }
  else { vec2 n=normalize(T.xy+1e-5); n=vec2(-n.y,n.x); vec2 b=uKeyForm.xy*uKeyForm.xy*.42; float w1=w*mix(1.,.28,an),w2=w*mix(1.,4.2,an);
    w1*=w1*.6; w2*=w2*.6; vec2 m=vec2(-n.y,n.x);
    float A=b.x+w1*m.x*m.x+w2*n.x*n.x,B=w1*m.x*m.y+w2*n.x*n.y,C=b.y+w1*m.y*m.y+w2*n.y*n.y,D=A*C-B*B;
    float e=(C*q.x*q.x-2.*B*q.x*q.y+A*q.y*q.y)/D; float nn=sqrt(b.x*b.y/D); g=nn*(.7*exp(-.5*e)+.5/(1.+e*e*.5+e)); }
  return g*ss(.0,.22,R.z)*ss(0.,.12,dot(N,normalize(gL-P))); }
vec3 schlick(vec3 f,float c){ return f+(max(vec3(1.),f)-f)*pow(1.-sat(c),5.); }

// Khronos PBR Neutral (Apache 2.0), geändert: Abzug o nur zu 45 Prozent; siehe public/lizenzen.txt. Hält Materialfarben
vec3 ton(vec3 c){
  float x=min(c.r,min(c.g,c.b)); float o=x<.08?x-6.25*x*x:.04; c-=o*.45; float p=max(c.r,max(c.g,c.b)); if(p<.76) return c;
  float d=.24; float n=1.-d*d/(p+d-.76); c*=n/p; float g=1.-1./(.15*(p-n)+1.); return mix(c,vec3(n),g); }

// Ableitungen sind am Umriss unbestimmt, weil der Nachbarpunkt nicht gerechnet wurde: Unsinn gilt dort als 0
float streu(float d,float k,float hoechst){ return d>0.&&d<1e6?min(hoechst,d*k)*(1.-gSprung):0.; }
vec3 schattiere(vec3 P,vec3 N0,vec3 T,vec3 B,vec2 q,vec3 V,float pxw){
  px=pxw;
  vec3 L=normalize(gL-P); vec3 H_=normalize(L+V);
  Vt=vec3(dot(V,T),dot(V,B),max(dot(V,N0),.05)); Lt=vec3(dot(L,T),dot(L,B),dot(L,N0)); Ht=vec3(dot(H_,T),dot(H_,B),max(dot(H_,N0),0.)); // nie negativ: Muster rechnen damit Potenzen
  float e=max(.0007,px*.9); float h=H(q);
  vec2 g=vec2(H(q+vec2(e,0))-h,H(q+vec2(0,e))-h)/e*uRelief; float gl=length(g); g*=min(1.,2.2/max(gl,1e-4));
  vec3 N=normalize(N0-T*g.x-B*g.y);
  S s; s.c=uC1; s.metall=0.; s.rauh=uRauh; s.f0=.04; s.klar=0.; s.klarR=.04; s.klarGlatt=0.; s.film=0.; s.filmS=0.; s.flor=0.; s.florC=vec3(1); s.an=0.; s.ad=vec2(1,0); s.ao=1.; s.glint=vec3(0); s.eigen=vec3(0); s.huelle=0.;
  M(q,h,s);
  // Relief, das kleiner als ein Pixel ist, wird zu Rauheit
  vec3 dx=dFdx(N),dy=dFdy(N); float va=streu(dot(dx,dx)+dot(dy,dy),.22,.12);
  float r=sqrt(sqrt(min(1.,pow(s.rauh,4.)+va)));
  float sch=1.;
  #ifdef SCHATTEN
  { vec2 l=Lt.xy/max(Lt.z,.18); float re=SCHATTEN; float k=0.; for(int i=1;i<=5;i++){ float t=re*(float(i)-.35)/5.; float hh=(H(q+l*t)-h)*uRelief; k=max(k,(hh-t)/(t*.55+.0015)); } sch=1.-.82*sat(k*1.4); }
  #endif
  float NoV=sat(dot(N,V)),nl=dot(N,L); float d2=dot(gL-P,gL-P); float fall=uKeyForm.z*uKeyForm.z/d2;
  float diff=sat((nl+s.huelle)/(1.+s.huelle)); 
  // matte Körper: Kanten bleiben hell (Oren-Nayar, vereinfacht)
  diff*=mix(1.,.82+.38*pow(1.-NoV,2.),r);
  vec3 kE=uKey*fall*sch;
  vec3 himmel=mix(uBoden,uHimmel,.5+.5*N.y)*1.05+uFuell*.34*sat(.45+.55*dot(N,normalize(vec3(.5,.6,.6))));
  vec3 f0=mix(vec3(s.f0),s.c,s.metall);
  float nvF=NoV; if(s.filmS>0.){ vec3 fi=duenn(nvF,s.film); f0=mix(f0,mix(vec3(.55),f0,s.metall)*fi*1.7,s.filmS); }
  vec3 F=schlick(f0,mix(NoV,1.,r*.6));
  vec3 K=s.c*(1.-s.metall)*(kE*diff+himmel*s.ao);
  // Spiegelung des Grundkörpers
  vec3 Tw=normalize(T*s.ad.x+B*s.ad.y); vec3 E;
  if(s.an>.01){ vec3 Q=cross(N,Tw); E=vec3(0); for(int i=-2;i<=2;i++){ vec3 n=normalize(N+Q*float(i)*.2*s.an*(r+.25)); E+=umgebung(reflect(-V,n),r*.8); } E*=.2; }
  else E=umgebung(reflect(-V,N),r);
  float key=leuchte(P,N,V,r,s.an,Tw);
  vec3 sp=F*(E*s.ao+uKey*uKeyForm.w*key*mix(1.,sch,.8));
  K+=sp;
  // Fasersaum (Charlie, vereinfacht)
  if(s.flor>0.){ float nh=sat(dot(N,H_)); float sh=pow(1.-nh*nh,1.6)*1.4+.10; K+=s.florC*s.flor*(kE*sh*sat(nl*.8+.2)+himmel*pow(1.-NoV,2.2)*1.5)*s.ao; }
  K+=s.glint*(kE*sat(nl)*.9+himmel*.25)+s.eigen;
  if(s.klar>0.){ vec3 Nk=normalize(mix(N,N0,s.klarGlatt)); float c=sat(dot(Nk,V)); float Fk=(.04+.96*pow(1.-c,5.))*s.klar; 
    vec3 dk=dFdx(Nk); float rk=sqrt(sqrt(min(1.,pow(s.klarR,4.)+streu(dot(dk,dk),.2,.05))));
    vec3 kl=umgebung(reflect(-V,Nk),rk)*mix(1.3,.62,ss(.75,.15,c))+uKey*uKeyForm.w*HDR*leuchte(P,Nk,V,rk,0.,T);
    K=K*(1.-Fk)+kl*Fk; }
  return K; }
`

export const FORMEN = /* glsl */ `
void kugelUV(vec3 n,float r,out vec2 uv,out vec3 T,out vec3 B){ float l=length(n.xy); vec2 a=l>1e-4?n.xy/l:vec2(1,0); float th=atan(l,n.z); uv=a*th*r; vec3 et=vec3(a*n.z,-l),ep=vec3(-a.y,a.x,0); T=a.x*et-a.y*ep; B=a.y*et+a.x*ep; }
#ifdef RAUM
float vr(float y){ float r=mix(.155,.385,ss(-.74,.06,y)); r=mix(r,.105,ss(-.20,.45,y)); return mix(r,.165,ss(.40,.66,y)); }
// Abwicklung der Vase: am schmalen Hals wird das Muster kleiner statt nur in der Breite gestaucht
float vk(float y){ return pow(.34/vr(y),.8); }
float vlauf(float y){ float s=0.; for(int i=0;i<8;i++){ float t=y*(float(i)+.5)*.125,d=(vr(t+.01)-vr(t-.01))*50.; s+=vk(t)*sqrt(1.+d*d); } return s*y*.125; }
float falte(vec2 p){ float x=p.x+.10*sin(p.y*1.7+.6)+.05*sin(p.y*3.1+p.x*2.); return .105*sin(x*5.2+.5)+.045*sin(x*11.3+1.9+p.y*1.1)*(.6+.4*sin(p.y*1.9))+.05*sin(x*2.1-p.y*1.3); }
float karte(vec3 p){
  if(uForm==5){ float l=length(p.xz); float d=(l-vr(p.y))*.78; float i=(vr(p.y)-.020-l)*.78; d=max(d,p.y>.1?i:-1.); vec2 w=vec2(d,abs(p.y)-.66)+.007; return min(max(w.x,w.y),0.)+length(max(w,0.))-.007; }
  return (p.z-falte(p.xy))*.62; }
vec3 kn(vec3 p){ vec2 e=vec2(.0012,-.0012); return normalize(e.xyy*karte(p+e.xyy)+e.yyx*karte(p+e.yyx)+e.yxy*karte(p+e.yxy)+e.xxx*karte(p+e.xxx)); }
#endif
#ifdef RAUM
// Körper mit Umlauf: hinten treffen Anfang und Ende des Materials aufeinander. NAHT = halbe Breite, Weichheit, Unruhe der Kante
// Setzt den Umfang und skaliert das Muster, bis eine ganze Zahl von Rapporten hineinpasst
float einpassen(float per){ PER=per;
  #ifdef TAKT
  { float t=TAKT,k=max(1.,floor(PER/t+.5))*t/PER; PER*=k; return k; }
  #endif
  return 1.; }
vec3 rundum(vec3 P,vec3 n,vec3 T,vec3 B,vec2 q,float per,vec3 V,float pxw){
  { float k=einpassen(per); q*=k; pxw*=k; }
  vec3 w=NAHT; float b=PER*w.x,d=q.x-PER*.5*(q.x<0.?-1.:1.); bool nah=abs(d)<b;
  vec2 q0=nah?vec2(d+PER*.5,q.y):q; gSprung=step(PER*.3,fwidth(q0.x));
  vec3 a=vec3(0),c=vec3(0);
  for(int i=0;i<(nah?2:1);i++){ c=a; a=schattiere(P,n,T,B,i==0?q0:vec2(d-PER*.5,q.y),V,pxw); }
  if(!nah) return a;
  float x=d/b,k=.5+.5*x+w.z*(1.-x*x)*(gn(vec2(d,q.y)*9.)+.6*gn(vec2(d,q.y)*27.));
  return mix(c,a,ss(.5-w.y,.5+w.y,k)); }
#endif
void main(){
  vec2 fr=gl_FragCoord.xy-uUrsprung; vec3 col=vec3(0); float al;
  #ifndef RAUM
  vec2 p=(fr-.5*uGroesse)/min(uGroesse.x,uGroesse.y); float R=.455,pw=1./min(uGroesse.x,uGroesse.y); float l=length(p);
  gL=vec3(uLicht*.62,uKeyForm.z*1.0+.2);
  vec2 pc=l>R*.9995?p/l*R*.9995:p; vec3 n=vec3(pc/R,0.); n.z=sqrt(max(0.,1.-dot(n.xy,n.xy)));
  vec2 uv; vec3 T,B; kugelUV(n,R,uv,T,B);
  vec3 P=n*R; col=schattiere(P,n,T,B,uv/uMass,normalize(vec3(0,0,3.2)-P),pw/max(n.z,.3)/uMass);
  al=1.-ss(R-pw*1.2,R+pw*.2,l);
  aus=vec4(pow(sat3(ton(col)),vec3(1./2.2))*al,al);
  #else
  vec2 p=(fr-.5*uGroesse)/uGroesse.y; float pw=1./uGroesse.y;
  gL=vec3(uLicht*vec2(1.75,1.5)+vec2(0,.25),uKeyForm.z*1.55);
  float zoom=uForm==6?3.:uForm==5?2.52:2.32;
  vec3 ro=vec3(0,.30,4.2),z=normalize(vec3(0,-.04,0)-ro),x=normalize(cross(z,vec3(0,1,0))),y=cross(x,z); vec3 rd=normalize(p.x*x+p.y*y+z*zoom);
  float t=-1.,deck=1.; vec3 P,n,T,B; vec2 uv; float fuss=uForm==5?-.66:uForm==4?-.62:-.612;
  if(uForm==4){ float b=dot(ro,rd),c=dot(ro,ro)-.62*.62,h=b*b-c; float ra=sqrt(max(0.,c+.62*.62-b*b)); deck=1.-sat((ra-.62)/(pw*-b/zoom)+.5); if(h>0.) t=-b-sqrt(h); else if(deck>0.) t=-b; }
  else { float s=3.0,nah=9.,sn=0.; for(int i=0;i<84;i++){ float d=karte(ro+rd*s); if(d<.0003*s*.5){t=s;break;} float k=d/(pw*s/zoom); if(k<nah){nah=k;sn=s;} s+=d; if(s>5.6)break; } if(uForm==6&&t<0.) t=s; else if(t<0.&&nah<.8){ t=sn; deck=1.-nah/.8; } }
  // Hohlkehle: Boden geht weich in die Wand über
  vec3 wand=uWand*(1.06-.30*length(p*vec2(.62,.9)-uLicht*vec2(.22,.18)-vec2(0,.1)));
  float tb=(fuss-ro.y)/rd.y; vec3 Q=ro+rd*tb; float bo=rd.y<0.?ss(-2.6,.2,Q.z):0.;
  vec2 lv=normalize(vec2(gL.x,gL.z)+1e-3); vec2 qf=Q.xz; float rb=uForm==5?.17:uForm==4?.03:.0;
  float dq=max(length(qf)-rb,0.);
  float gr=uForm==4?.62:uForm==5?.38:.5; float ks=.75*exp(-dq*(uForm==4?5.:9.))+.38*exp(-dq*dq*(uForm==4?3.2:5.));
  vec2 so=qf+lv*gr*.9; float ws=.42*exp(-dot(so*vec2(1.,.75),so*vec2(1.,.75))*2.6);
  vec3 grund=mix(wand,uWand*(1.10-.10*length(qf)),bo)*(1.-(1.-exp(-1.35*(ks+ws)))*.92*bo);
  if(t>0.){ P=ro+rd*t; float fein=1.;
    vec3 V=-rd; float w=6.283185,k=1./1.24/uMass;
    if(uForm==6){ n=kn(P); uv=vec2(P.x+falte(P.xy)*.5,P.y)+uDreh*vec2(-.4,.4); T=normalize(vec3(1,0,0)-n*n.x); B=cross(n,T); col=schattiere(P,n,T,B,uv*k,V,pw*t/zoom*k/max(dot(n,V),.14)); }
    else {
      float a=mod(atan(P.x,P.z)-uDreh.x+PI,w)-PI,R; // Lage auf dem Umfang, vorn 0
      if(uForm==4){ n=normalize(P); R=.62; float y=clamp(n.y,-.985,.985); fein=1./sqrt(1.-y*y); uv=vec2(a*R,.5*log((1.+y)/(1.-y))*R); } // winkeltreu: zu den Polen hin kleiner
      else { n=kn(P); R=.34; fein=vk(P.y); uv=vec2(a*R,vlauf(P.y)); }
      T=normalize(vec3(P.z,0,-P.x)+vec3(1e-5,0,0)); T=normalize(T-n*dot(T,n)); B=cross(n,T);
      col=rundum(P,n,T,B,uv*k,w*R*k,V,pw*t/zoom*k*fein/max(dot(n,V),.14)); }
    float ao=1.;
    if(uForm!=6){ ao=mix(.42,1.,ss(0.,.42,P.y-fuss)); ao=mix(1.,ao,ss(.7,-.9,n.y)); if(uForm==5&&P.y>.1&&length(P.xz)<vr(P.y)-.012) ao=.16+.5*ss(.5,.66,P.y); col+=uWand*lum(uC1)*.10*sat(-n.y); }
    else { float f=falte(P.xy); ao=mix(.45,1.,ss(-.17,.10,f)); }
    col*=ao; if(any(isnan(col))||any(isinf(col))) col=grund; col=mix(grund,col,deck);
  } else col=grund;
  col=pow(sat3(ton(col)),vec3(1./2.2));
  col+=(h3(gl_FragCoord.xy).x-.5)/255.;
  aus=vec4(col,1.);
  #endif
}
`
