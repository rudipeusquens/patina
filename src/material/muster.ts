// Die Materialien selbst. H(p) = Relief in Materialeinheiten, M(p,h,s) = Oberfläche. uFx ist der materialeigene Regler (0..1).
const RISSE = /* glsl */ `
vec2 zittern(vec2 p){ return .055*vec2(gn(p*3.1),gn(p*3.1+7.7))+.012*vec2(gn(p*13.),gn(p*13.+3.)); }
float riss(vec2 p,float d,float w,out vec4 v){ vec2 mr; p+=RUND(zittern,p); ZELL=floor(PER*d+.5); v=vor(p*d,.92,mr); float b=w*(.55+.9*vn(p*5.+3.)); return 1.-ss(b*.35,b+px*d*.9,v.x); }`

const GEWEBE = /* glsl */ `
// Ein Faden: Halbrund mit Drall und Fasern. a = quer (-1..1), l = längs
float faden(float a,float l,float id){ float r=sqrt(max(0.,1.-a*a)); return r*(1.+.10*sin((l*1.6+a*1.1)*PI*2.+id*9.)*sat(1.-px*60.)); }`

const SCHUPPE = /* glsl */ `
float F_();
// Reihen halb versetzt, die obere liegt über der unteren. xy = Lage auf der Scheibe, zw = Scheibe
vec4 schuppe(vec2 p){ ZELL=floor(PER*F_()+.5); vec2 g=p*F_(); float j0=floor(g.y*2.); for(int d=1;d>=-1;d--){ float j=j0+float(d),o=.5*mod(j,2.),i=floor(g.x-o); vec2 v=g-vec2(i+.5+o,j*.5); if(dot(v,v)<.281) return vec4(v,rz(vec2(i,j))); } return vec4(0,0,0,0); }`
const SPEK = /* glsl */ `
vec3 spek(float t){ vec3 c=.5+.5*cos(6.2832*(t+vec3(0.,.33,.67))); return c*c*vec3(1.15,1.,1.3); }`

const ECKE = /* glsl */ `
// Wie vor(), dazu en = Richtung zur nächsten Kante. Daraus werden Kristallflächen
vec3 gK2; // zweitnächste Kante: xy = Richtung, z = Abstand
vec4 ecke(vec2 p,float j,out vec2 mr,out vec2 en){ vec2 n=floor(p),f=p-n,mg=vec2(0),a[9]; float md=9.; mr=vec2(0); en=vec2(1,0);
  for(int i=0;i<9;i++){ vec2 g=vec2(i%3-1,i/3-1); a[i]=g+.5+(h3(rz(n+g)).xy-.5)*j-f; float d=dot(a[i],a[i]); if(d<md){md=d;mr=a[i];mg=g;} }
  float e=9.; gK2=vec3(1,0,9); for(int i=0;i<9;i++){ vec2 k=a[i]-mr; if(dot(k,k)>1e-4){ k=normalize(k); float d=dot(.5*(mr+a[i]),k); if(d<e){gK2=vec3(en,e);e=d;en=k;} else if(d<gK2.z) gK2=vec3(k,d); } }
  return vec4(e,sqrt(md),rz(n+mg)); }`

/** naht: wie Anfang und Ende des Materials hinten an Kugel und Vase zusammenkommen (halbe Breite als Anteil des Umfangs, Weichheit, Unruhe der Kante).
 *  takt: Rapport des Musters in Materialeinheiten; er geht dann glatt im Umfang auf. */
type Muster = { code: string; schatten?: number; naht: [number, number, number]; takt?: string }
const WEICH = (breite: number): Muster['naht'] => [breite, 0.5, 0], KANTE: Muster['naht'] = [0.06, 0.05, 0.34], GLATT: Muster['naht'] = [0.012, 0.5, 0]
export const MUSTER: Record<string, Muster> = {
  // ---------- Glasuren ----------
  krakelee: { naht: WEICH(0.04), takt: '2./mix(4.,12.,uFx)', code: RISSE + /* glsl */ `
float H(vec2 p){ return .013*fbm(p*2.1+3.,3)+.00030*gn(p*48.); }
void M(vec2 p,float h,inout S s){
  vec2 q=p-Vt.xy/Vt.z*.022; float t=.5+.62*fbm(q*1.6+1.,4); vec4 a,b; float d=mix(4.,12.,uFx);
  float r1=riss(q,d,.017,a), r2=riss(q+4.7,d*2.5,.026,b)*ss(.25,.7,vn(q*3.+a.zw*.3)); 
  vec3 k=mix(uC1,uC2,ss(.25,.95,t)); k*=.93+.13*h3(a.zw+3.).x; k*=.97+.06*vn(q*70.);
  k=mix(k,uC2*1.15,.30*ss(.22,.02,a.x)); 
  float bl=ss(.10,.02,length(fract(q*23.+h3(floor(q*23.)).xy*.0)-.5-(h3(floor(q*23.)).xy-.5)*.7))*step(.90,h3(floor(q*23.)).z); k=mix(k,uC2*1.2,bl*.35);
  k=mix(k,uC3,sat(r1*.90)); k=mix(k,mix(uC3,k,.35),r2*.62);
  s.c=k; s.rauh=.6; s.klar=1.; s.klarR=uRauh; s.klarGlatt=0.; s.f0=.02; s.huelle=.18; }` },

  laufglasur: { naht: WEICH(0.04), code: /* glsl */ `
float lauf0(vec2 p){ vec2 w=vec2(p.x+.05*gn(p*vec2(3.,1.2)),p.y); float a=fbm(w*vec2(8.,.9)+2.,4),b=gn(w*vec2(27.,1.6)+5.),c=gn(w*vec2(70.,3.)); return .85*a+.34*b+.16*c; }
// Hinten gehen Anfang und Ende schon im Rauschen ineinander über, vor jeder Kante. Die Wurzel hält den Kontrast.
float laufR(vec2 p){ float x=umlauf(p.x),w=.5*ss(.38,.5,abs(x)/PER); float v=float(0); for(int i=0;i<(w>0.?2:1);i++) v+=(i==0?1.-w:w)*lauf0(vec2(x-float(i)*PER*sign(x),p.y)); return v/sqrt(1.-2.*w*(1.-w)); }
float lauf(vec2 p){ return .5+laufR(p); }
float wolke0(vec2 p){ return fbm(p*vec2(1.6,1.1)+8.,3); }
float wolke(vec2 p){ float x=umlauf(p.x),w=.5*ss(.36,.5,abs(x)/PER); float v=float(0); for(int i=0;i<(w>0.?2:1);i++) v+=(i==0?1.-w:w)*wolke0(vec2(x-float(i)*PER*sign(x),p.y)); return v/sqrt(1.-2.*w*(1.-w)); }
float H(vec2 p){ return .011*fbm(p*2.2,3)+.0016*lauf(p)+.0002*gn(p*60.); }
void M(vec2 p,float h,inout S s){
  vec2 q=p-Vt.xy/Vt.z*.018; float l=lauf(q); float w=.5+wolke(q); float t=mix(l,w,.42)+(uFx-.5)*.8;
  vec3 tief=uC1*uC1*.30, k=mix(uC2,uC1,ss(.16,.50,t)); k=mix(k,uC3,ss(.27,.02,t)*.9); k=mix(k,tief,ss(.50,.90,t)*.92);
  k*=1.+.13*gn(q*vec2(150.,24.))+.08*gn(q*vec2(310.,40.)); k=mix(k,uC2*.8,.22*ss(.15,.6,gn(q*vec2(50.,38.)))*ss(.7,.3,t));
  vec2 g=q*64.; vec3 z=h3(g); float bl=ss(.26,.05,length(fract(g)-.5-(z.xy-.5)*.55))*step(.94,z.z); k=mix(k,uC2,bl*.22);
  s.c=k; s.rauh=.55; s.klar=1.; s.klarR=uRauh; s.huelle=.12; }` },

  eisenfleck: { naht: WEICH(0.04), code: /* glsl */ `
// Eisenflecken: Blasen steigen auf und hinterlassen metallische Inseln in vier Größen. x = Deckung, y = Lage im Fleck, z = Kennung
// o = Versatz des Rasters. Jede Größe hat ihre eigene ganze Zahl Zellen im Umlauf.
vec3 fl(vec2 p,float f,float o,float d){ ZELL=floor(PER*f+.5); vec2 g=p*ZELL/PER+o,n=floor(g),k0=vec2(floor(o),0.); vec3 b=vec3(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=n+vec2(x,y); vec3 r=h3(rz(c-k0)+k0+f); if(r.z>d) continue; vec2 v=g-c-.5-(r.xy-.5)*.8; float R=.20+.36*fract(r.z*17.3); float l=length(v)+.035*gn(v*7.+r.xy*40.); float k=1.-l/R; if(k>b.y) b=vec3(ss(0.,.10+px*f*2.,k),k,r.x); } return b; }
vec2 zitter(vec2 p){ return .010*vec2(gn(p*11.),gn(p*11.+3.)); }
vec2 zitterR(vec2 p){ float x=umlauf(p.x),w=.5*ss(.36,.5,abs(x)/PER); vec2 v=vec2(0); for(int i=0;i<(w>0.?2:1);i++) v+=(i==0?1.-w:w)*zitter(vec2(x-float(i)*PER*sign(x),p.y)); return v; }
float dichte(vec2 p){ return gn(p*2.3); }
float dichteR(vec2 p){ float x=umlauf(p.x),w=.5*ss(.36,.5,abs(x)/PER); float v=float(0); for(int i=0;i<(w>0.?2:1);i++) v+=(i==0?1.-w:w)*dichte(vec2(x-float(i)*PER*sign(x),p.y)); return v; }
vec3 alle(vec2 p){ p+=zitterR(p); vec3 a=vec3(0); float d=mix(.10,.80,uFx)*(1.+.9*dichteR(p)); for(int i=0;i<4;i++){ float f=i==0?7.:i==1?15.:i==2?31.:62.; vec3 b=fl(p,f,float(i)*3.1*f,d*(i==0?.55:.9)); if(b.x>a.x) a=b; } return a; }
float H(vec2 p){ return .012*fbm(p*2.4+5.,3)+.0003*gn(p*50.); }
void M(vec2 p,float h,inout S s){
  vec2 q=p-Vt.xy/Vt.z*.006; vec3 a=alle(q); float w=.5+.8*fbm(q*3.+3.,3); vec3 k=uC1*(.8+.5*w); k=mix(k,uC2*.55,.35*ss(.45,1.,w));
  float hof=ss(.0,.22,a.y)*ss(.50,.18,a.y); vec3 f=mix(uC2,uC3*.8,sat(.15+.75*a.z*ss(.1,.8,a.y)+.25*gn(q*24.))); f*=.80+.34*vn(q*210.); f=mix(f,uC2*.5,hof*.5);
  float de=a.x*(.45+.5*a.z); k=mix(k,f,de);
  s.c=k; s.rauh=mix(.5,.30,de); s.metall=.55*de; s.f0=.05; s.klar=1.-.35*de; s.klarR=uRauh+.04*de; s.huelle=.05; }` },

  kristall: { naht: WEICH(0.08), takt: '1./mix(1.7,4.2,uFx)', code: /* glsl */ `
// Zinkkristalle: spärlich gesetzte Sphärolithe, größter gewinnt. xy = Richtung, z = Abstand/Radius, w = Kennung
vec4 kr(vec2 p){ float d=mix(1.7,4.2,uFx); ZELL=floor(PER*d+.5); vec2 g=p*d+.4,n=floor(g); vec4 b=vec4(1,0,9.,0); float bw=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=n+vec2(x,y); vec3 r=h3(rz(c)); vec2 v=g-(c+.5+(r.xy-.5)*.9); c=rz(c); float R=mix(.20,.92,pow(r.z,1.6)); float l=length(v); float an=atan(v.y,v.x);
    float ro=R*(1.+.018*sin(an*7.+r.x*20.)+.03*gn(vec2(an*4.,r.z*50.))*ss(3.1,2.6,abs(an))+.02*(vn(vec2(an*30.,r.y*60.))-.5)); float w=ro-l; if(w>bw){bw=w;b=vec4(v/max(l,1e-4),l/ro,r.x+c.x*3.+c.y*7.);} }
  return b; }
float H(vec2 p){ vec4 k=kr(p); return .010*fbm(p*2.+9.,3)+(k.z<1.?.0012*sqrt(1.-k.z):0.); }
void M(vec2 p,float h,inout S s){
  vec2 q=p-Vt.xy/Vt.z*.014; vec4 k=kr(q); float w=.5+.7*fbm(q*2.+4.,4); vec3 gr=mix(uC1,uC2,ss(.2,.95,w)); gr*=1.+.07*fbm(q*38.,2); gr=mix(gr,uC1*.62,.55*ss(1.35,1.0,k.z));
  if(k.z<1.){ float an=atan(k.y,k.x); vec2 r=k.xy; vec2 pw=r*0.; float f=.40*vn(r*22.+k.w*9.)+.34*vn(r*58.+k.w*3.)+.26*vn(r*130.+k.w); f=mix(.5,f,ss(.02,.12,k.z));
    float az=k.w*2.4; vec2 dreh=vec2(cos(az),sin(az)); vec2 hv=Ht.xy+dreh*.22; hv/=max(length(hv),1e-3);
    float fa=pow(abs(dot(r,hv)),7.); float fb=pow(abs(dot(r,vec2(-hv.y,hv.x))),14.);
    float ring=.5+.5*sin(k.z*k.z*26.+f*1.6+k.w*5.); vec3 c=mix(uC3*1.05,uC3*uC3*.75,ss(.25,.8,f)); c=mix(c,mix(uC3,uC2,.6),.22*ring*ss(.2,.9,k.z)); 
    c*=.55+.95*fa+.45*fb; float rand=ss(.80,1.,k.z); c=mix(c,mix(uC2,uC3,.35+.4*f),rand*.55); c=mix(c,uC2,ss(.05,.0,k.z)*.5);
    gr=mix(c,gr,ss(.97-.10*f,1.,k.z)*.9); s.glint=mix(uC3,uC2,.5)*(fa*.60+.30*fb)*ss(.75,.35,f)*ss(1.,.85,k.z); }
  s.c=gr; s.rauh=.5; s.klar=1.; s.klarR=uRauh; s.huelle=.12; }` },

  // ---------- Metall ----------
  schliff: { naht: WEICH(0.15), code: /* glsl */ `
float st(vec2 p){ return vn(vec2(p.x*2.2,p.y*330.))*.5+vn(vec2(p.x*5.+9.,p.y*760.))*.3+vn(vec2(p.x*1.1+4.,p.y*120.))*.35; }
float H(vec2 p){ return st(p)*.00034*sat(1.3-px*150.); }
void M(vec2 p,float h,inout S s){ float a=st(p); float w=.5+.5*fbm(p*vec2(.8,3.),2);
  s.c=uC1*(.80+.30*a)*(.95+.1*w); s.metall=1.; s.rauh=uRauh+.10*(a-.5); s.an=mix(.35,1.,uFx); s.ad=vec2(1,.0); }` },

  sonne: { naht: GLATT, code: /* glsl */ `
float st(float r,float a){ return vn(vec2(r*300.,a*1.6))*.5+vn(vec2(r*700.,a*3.+7.))*.3+vn(vec2(r*90.,a*.9+3.))*.4; }
// Die Ringe schließen sich um den Körper: Der waagerechte Abstand läuft hinten weich aus, statt dort an sein Spiegelbild zu stoßen.
// xy = Richtung vom Mittelpunkt (hinten, wo die Ringe sich teilen, kürzer als 1), z = Abstand, w = Lage auf dem Ring
vec4 sonne(vec2 p){ float w=umlauf(p.x)*PI/PER,c=cos(w); vec2 v=vec2(sin(w)*PER/PI,p.y); float r=length(v),k=v.x/max(r,1e-5)*c; v.x*=c; return vec4(v/max(r,1e-5),r,1.5708-1.5708*k); }
float H(vec2 p){ vec4 v=sonne(p); float r=v.z; return st(r,v.w)*.00030*sat(1.3-px*150.)+.0011*ss(.004,.0,abs(fract(r*mix(3.,12.,uFx)+.5)-.5)/mix(3.,12.,uFx)); }
void M(vec2 p,float h,inout S s){ vec4 v=sonne(p); float r=v.z,a=st(r,v.w); float k=mix(3.,12.,uFx); float ri=abs(fract(r*k+.5)-.5)/k;
  s.c=mix(uC1,uC2,step(.5,fract(floor(r*k+.5)*.5))*.7)*(.82+.28*a); s.c*=.5+.5*ss(.0,.006,ri); s.metall=1.; s.rauh=uRauh+.08*(a-.5); s.an=.95; s.ad=vec2(-v.y,v.x+1e-4); s.an*=ss(0.,.12,length(v.xy)); s.an*=ss(0.,.03,r); }` },

  perlage: { naht: GLATT, takt: '1./mix(5.,13.,uFx)', code: /* glsl */ `
// überlappende Kreisschliffe, zeilenweise gesetzt: der zuletzt gesetzte liegt oben
vec4 pe(vec2 p){ float f=mix(5.,13.,uFx); ZELL=floor(PER*f+.5); vec2 g=p*f; g.x+=.5*mod(floor(g.y),2.)*0.; vec2 n=floor(g); vec4 b=vec4(1,0,0,-1); 
  for(int y=1;y>=-1;y--)for(int x=-1;x<=1;x++){ vec2 c=n+vec2(x,y); vec2 v=g-c-.5-(h3(rz(c)).xy-.5)*.05; float l=length(v); if(l<.74){ b=vec4(v/max(l,1e-3),l,h3(rz(c)+5.).x*50.+1.);} } return b; }
float H(vec2 p){ vec4 k=pe(p); return (.0016*k.z*k.z+.0003*vn(vec2(k.z*42.,k.w)))/mix(1.,2.6,uFx)*1.6; }
void M(vec2 p,float h,inout S s){ vec4 k=pe(p); float a=vn(vec2(k.z*42.,k.w))*.6+vn(vec2(k.z*95.,k.w+5.))*.4;
  s.c=uC1*(.74+.34*a)*(.93+.14*fract(k.w)); s.c*=.62+.38*ss(.74,.69,k.z); s.metall=1.; s.rauh=uRauh+.07*(a-.5); s.an=.92*ss(.02,.14,k.z); s.ad=vec2(-k.y,k.x); }` },

  titan: { naht: WEICH(0.12), code: /* glsl */ `
float st(vec2 p){ return vn(vec2(p.x*3.,p.y*260.))*.6+vn(vec2(p.x*7.,p.y*620.))*.4; }
float H(vec2 p){ return st(p)*.00022*sat(1.3-px*150.)+.004*fbm(p*2.,2); }
void M(vec2 p,float h,inout S s){ float a=st(p); vec2 q=p+.10*vec2(gn(p*2.),gn(p*2.+5.)); 
  float d=(lx(q.x)*.75+ly(q.y)*.55)*1.0+.26*fbm(q*2.1+2.,4)+.02*(a-.5); float nm=mix(120.,250.,uFx)+175.*(.5+d)+22.*Vt.x;
  vec3 f=duenn(max(Vt.z,.2),nm); f=mix(vec3(lum(f)),f,.92); s.c=mix(uC1,vec3(1),.25)*(.10+1.02*f)*(.84+.26*a); s.metall=1.; s.rauh=uRauh+.06*(a-.5); s.an=.75; s.ad=vec2(1,0); }` },

  hammer: { naht: WEICH(0.05), code: /* glsl */ `
vec2 schief(vec2 p){ return .012*vec2(gn(p*9.),gn(p*9.+4.)); }
vec2 schiefR(vec2 p){ float x=umlauf(p.x),w=.5*ss(.36,.5,abs(x)/PER); vec2 v=vec2(0); for(int i=0;i<(w>0.?2:1);i++) v+=(i==0?1.-w:w)*schief(vec2(x-float(i)*PER*sign(x),p.y)); return v; }
float hs(vec2 p){ float f=mix(4.5,12.,uFx); ZELL=floor(PER*f+.5); f=ZELL/PER; vec2 g=(p+schiefR(p))*f,n=floor(g); float s=0.; 
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=n+vec2(x,y); vec3 r=h3(rz(c)); vec2 v=g-c-.5-(r.xy-.5)*.75; s+=exp(-11.*(dot(v,v)+(r.z-.5)*.16)); } return -log(s)/11./f; }
float H(vec2 p){ return .36*hs(p)+.0005*fbm(p*26.,2); }
void M(vec2 p,float h,inout S s){ float v=hs(p)*mix(4.5,12.,uFx); float k=ss(.10,.42,v); float w=.5+.8*fbm(p*5.,3);
  s.c=mix(uC1,uC2,sat(k*.55+.22*w-.05)); s.c*=.94+.1*vn(p*190.); s.metall=1.; s.rauh=uRauh+.18*k+.05*w; s.ao=1.-.5*k; }` },

  // ---------- Glas ----------
  oel: { naht: GLATT, code: /* glsl */ `
// Wie RUND, aber gleich kräftig bis an die Stoßstelle. Nur für Rauschen um null, bevor daraus Kanten werden
float rw(vec2 p){ return .7854*smoothstep(PER*.32,PER*.5,abs(umlauf(p.x))); }
vec2 rl(vec2 p,float k){ float x=umlauf(p.x); return vec2(x-PER*k*sign(x),p.y); }
#define RING(t,f,g) t g(vec2 p){ float k=rw(p); t s=t(0); int n=k>0.?2:1; for(int i=0;i<n;i++) s+=f(rl(p,float(i)))*(i==0?cos(k):sin(k)); return s; }
vec2 wirbel(vec2 p){ p+=.34*vec2(gn(p*1.5+1.),gn(p*1.5+8.)); p+=.16*vec2(gn(p*3.1+3.),gn(p*3.1+12.)); p+=.06*vec2(gn(p*7.+3.),gn(p*7.+12.)); return p; }
float dicke(vec2 p){ vec2 q=wirbel(p); return .55*gn(q*1.7)+.22*gn(q*5.3+4.)+.05*gn(q*17.); } RING(float,dicke,dicker)
float beule(vec2 p){ return fbm(p*1.7+2.,2); } RING(float,beule,beuler)
float H(vec2 p){ return .012*beuler(p); }
void M(vec2 p,float h,inout S s){ float d=.5+dicker(p);
  float nm=mix(150.,420.,uFx)+430.*d; vec3 f=duenn(Vt.z,nm); f*=f*1.25; float da=ss(.02,.55,d);
  s.c=uC1*.35; s.f0=.05; s.rauh=uRauh; s.film=nm; s.filmS=.55*da;
  float hell=.10+.42*pow(sat(dot(normalize(Ht),vec3(0,0,1))),26.); s.eigen=f*mix(uC2,vec3(1),.5)*hell*da*uKey*.55; s.klar=.9; s.klarR=.03; }` },

  dichroit: { naht: GLATT, code: /* glsl */ `
// Wie RUND, aber gleich kräftig bis an die Stoßstelle. Nur für Rauschen um null, bevor daraus Kanten werden
float rw(vec2 p){ return .7854*smoothstep(PER*.32,PER*.5,abs(umlauf(p.x))); }
vec2 rl(vec2 p,float k){ float x=umlauf(p.x); return vec2(x-PER*k*sign(x),p.y); }
#define RING(t,f,g) t g(vec2 p){ float k=rw(p); t s=t(0); int n=k>0.?2:1; for(int i=0;i<n;i++) s+=f(rl(p,float(i)))*(i==0?cos(k):sin(k)); return s; }
float well0(vec2 p){ return fbm(p*vec2(1.5,2.1)+4.,3); } RING(float,well0,well0r)
float well(vec2 p){ return well0r(p); }
vec2 w1(vec2 p){ return vec2(gn(p*1.8),gn(p*1.3)); } RING(vec2,w1,w1r)
float k1(vec2 p){ return fbm(p*3.2+7.,3); } RING(float,k1,k1r) float k2(vec2 p){ return fbm(p*2.1+1.,2); } RING(float,k2,k2r)
float H(vec2 p){ return .050*well(p); }
void M(vec2 p,float h,inout S s){ 
  // Glasdicke bricht den Untergrund, zwei Schichten versetzt übereinander, durchscheinende Kaustik
  float e=.01; float w0=h*20.; vec2 g=vec2(well(p+vec2(e,0))-w0,well(p+vec2(0,e))-w0)/e; vec2 q=p-Vt.xy*.10-g*.055;
  vec2 wo=w1r(q); float a=lx(q.x)*.62+ly(q.y)*.38+.18*wo.x+g.x*.10; float nm=mix(190.,330.,uFx)+210.*a+120.*(1.-Vt.z);
  vec3 f=duenn(max(Vt.z,.25),nm),f2=duenn(max(Vt.z,.25),nm+150.+60.*g.y);
  vec3 du=mix(vec3(1),1.12-f,.80)*mix(vec3(1),1.1-f2*.8,.35); 
  vec2 qa=q+g*.0375,qb=q-Lt.xy*.057; float ka=pow(sat(1.-abs(k1r(qa))*3.4),5.); float ka2=pow(sat(1.-abs(k2r(qb))*3.0),4.);
  s.c=vec3(.02); s.eigen=mix(uC1,uC2,.5+.5*wo.y)*du*du*(.66+.26*Lt.z+.55*ka+.40*ka2)*(.35+.65*uKey);
  s.f0=.05; s.rauh=uRauh; s.film=nm; s.filmS=.55; s.klar=1.; s.klarR=.03; }` },

  riffel: { naht: GLATT, takt: '1./n_()', code: /* glsl */ `
// Wie RUND, aber gleich kräftig bis an die Stoßstelle. Nur für Rauschen um null, bevor daraus Kanten werden
float rw(vec2 p){ return .7854*smoothstep(PER*.32,PER*.5,abs(umlauf(p.x))); }
vec2 rl(vec2 p,float k){ float x=umlauf(p.x); return vec2(x-PER*k*sign(x),p.y); }
#define RING(t,f,g) t g(vec2 p){ float k=rw(p); t s=t(0); int n=k>0.?2:1; for(int i=0;i<n;i++) s+=f(rl(p,float(i)))*(i==0?cos(k):sin(k)); return s; }
float n_(){return floor(mix(7.,22.,uFx));}
float w1(vec2 p){ return gn(p*vec2(3.,9.)); } RING(float,w1,w1r) float w2(vec2 p){ return gn(p*1.4); } RING(float,w2,w2r) float w3(vec2 p){ return gn(p*vec2(4.,7.)); } RING(float,w3,w3r)
float H(vec2 p){ float x=fract(p.x*n_())-.5; return (sqrt(max(0.,1.-3.5*x*x))*.36)/n_()+.002*w1r(p); }
vec2 rel(vec2 d){ return vec2(umlauf(d.x),d.y); }
vec3 hinten(vec2 q){ q=lage2(q); // unscharfe Szene hinter der Scheibe
  vec3 c=mix(uC2,uC1,ss(-.55,.55,q.y+.18*w2r(q))); c=mix(c,uC3,.85*ss(.34,.10,length(rel(q-vec2(.10,-.04)-Lt.xy*.05)*vec2(1.,.85)))); c=mix(c,vec3(1.0,.97,.92),.80*ss(.30,.0,length(rel(q-vec2(-.26,.24)-Lt.xy*.12)))); return c; }
void M(vec2 p,float h,inout S s){ float n=n_(); float x=fract(p.x*n)-.5; float sl=-3.5*x*.36/sqrt(max(.12,1.-3.5*x*x)); float mi=(floor(p.x*n)+.5)/n;
  vec2 b=vec2(mi+sl*.34-x/n*.3,p.y+.012*w3r(p))-Vt.xy*.12; vec3 c; c.r=hinten(b+vec2(.010*sl,0)).r; c.g=hinten(b).g; c.b=hinten(b-vec2(.012*sl,0)).b;
  float ka=ss(.5,.40,abs(x)); vec3 f=duenn(max(Vt.z,.2),260.+190.*sl+120.*p.y); 
  s.c=vec3(.015); s.eigen=c*(.42+.40*Lt.z)*mix(.42,1.,ka)*(.4+.6*uKey); s.eigen*=mix(vec3(1),.55+.9*f,.30); s.f0=.045; s.rauh=uRauh; s.klar=.5; s.klarR=.05; }` },

  perlmutt: { naht: GLATT, code: /* glsl */ `
// Wie RUND, aber gleich kräftig bis an die Stoßstelle. Nur für Rauschen um null, bevor daraus Kanten werden
float rw(vec2 p){ return .7854*smoothstep(PER*.32,PER*.5,abs(umlauf(p.x))); }
vec2 rl(vec2 p,float k){ float x=umlauf(p.x); return vec2(x-PER*k*sign(x),p.y); }
#define RING(t,f,g) t g(vec2 p){ float k=rw(p); t s=t(0); int n=k>0.?2:1; for(int i=0;i<n;i++) s+=f(rl(p,float(i)))*(i==0?cos(k):sin(k)); return s; }
float sch(vec2 p){ vec2 w=.20*vec2(gn(p*1.6),gn(p*1.6+6.)); return w.y*1.1+.42*fbm((p+w)*1.9,4); } RING(float,sch,schr)
float schicht(vec2 p){ return p.y*1.1+schr(p)+.35*lx(p.x); }
float w1(vec2 p){ return fbm(p*2.4,3); } RING(float,w1,w1r) float w2(vec2 p){ return gn(p*vec2(7.,60.)); } RING(float,w2,w2r) float w3(vec2 p){ return gn(p*2.3); } RING(float,w3,w3r) vec2 w4(vec2 p){ return vec2(gn(p*2.1+3.),gn(p*2.1+9.)); } RING(vec2,w4,w4r)
float H(vec2 p){ float a=schicht(p)*mix(9.,24.,uFx); float f=fract(a); return .009*w1r(p)+.0009*(f-ss(.9,1.,f))+.0002*gn(p*vec2(30.,80.)); }
void M(vec2 p,float h,inout S s){ vec2 q=p-Vt.xy*.02; float a=schicht(q)*mix(9.,24.,uFx); float f=fract(a),i=floor(a); float r=h3(vec2(i,3.)).x;
  vec2 qs=q+vec2(0,a/30.),qr=q+r*.26; float sei=w2r(qs)*.5+.5; float nm=285.+110.*w3r(qr)+60.*r+48.*f+70.*sei; 
  vec3 fi=duenn(max(Vt.z,.2),nm); vec3 pas=mix(vec3(lum(fi)),fi,1.); 
  float an=pow(sat(1.-length(Ht.xy-w4r(q)*.30)*1.6),2.);
  s.c=mix(uC1,uC2,.32*sei+.25*r)*(.70+.12*f); s.c*=mix(vec3(1),.42+1.10*mix(vec3(lum(pas)),pas,.8),.38); s.rauh=.38; s.glint=pas*(.10+.75*an)*(.5+.5*sei); s.klar=1.; s.klarR=uRauh; s.huelle=.3; s.c*=1.-.12*ss(.93,1.,f); }` },

  // ---------- Lacke ----------
  metallic: { naht: GLATT, code: /* glsl */ `
// Wie RUND, aber gleich kräftig bis an die Stoßstelle. Nur für Rauschen um null, bevor daraus Kanten werden
float rw(vec2 p){ return .7854*smoothstep(PER*.32,PER*.5,abs(umlauf(p.x))); }
vec2 rl(vec2 p,float k){ float x=umlauf(p.x); return vec2(x-PER*k*sign(x),p.y); }
#define RING(t,f,g) t g(vec2 p){ float k=rw(p); t s=t(0); int n=k>0.?2:1; for(int i=0;i<n;i++) s+=f(rl(p,float(i)))*(i==0?cos(k):sin(k)); return s; }
float w1(vec2 p){ return .00022*gn(p*22.)+.0022*gn(p*2.3); } RING(float,w1,w1r)
float H(vec2 p){ return w1r(p); }
vec3 flocken(vec2 p,float f,float gr){ vec2 g=p*f; vec2 i=floor(g); vec3 r=h3(i),r2=h3(i+31.); vec2 v=fract(g)-.5-(r2.xy-.5)*.5; vec3 n=normalize(vec3((r.xy-.5)*gr,1.)); float k=pow(sat(dot(n,normalize(Ht))),220.); return vec3(k,r.z,ss(.52,.30,length(v*mat2(r.x+.4,r.y-.5,.5-r.y,r.x+.4)))); }
void M(vec2 p,float h,inout S s){ float nh=pow(sat(normalize(Ht).z),14.); vec3 k=mix(uC1*.28,uC1,nh*.95); vec3 gl=vec3(0); float d=mix(90.,240.,1.-uFx);
  for(int i=0;i<3;i++){ float f=d*(1.+float(i)*.55); vec3 a=flocken((p-Vt.xy*.004*float(i))*DR+float(i)*3.7,f,1.15); float fern=sat(1.6-px*f*.9); k*=1.+(a.y-.5)*.55*a.z*fern; gl+=mix(uC2,vec3(1),.35)*a.x*a.z*(2.6-.5*float(i))*fern+uC2*a.x*.0; gl+=uC2*.10*nh*(1.-fern); }
  s.c=k; s.metall=.35; s.rauh=.42; s.glint=gl; s.klar=1.; s.klarR=uRauh; }` },

  flipflop: { naht: GLATT, code: /* glsl */ `
// Wie RUND, aber gleich kräftig bis an die Stoßstelle. Nur für Rauschen um null, bevor daraus Kanten werden
float rw(vec2 p){ return .7854*smoothstep(PER*.32,PER*.5,abs(umlauf(p.x))); }
vec2 rl(vec2 p,float k){ float x=umlauf(p.x); return vec2(x-PER*k*sign(x),p.y); }
#define RING(t,f,g) t g(vec2 p){ float k=rw(p); t s=t(0); int n=k>0.?2:1; for(int i=0;i<n;i++) s+=f(rl(p,float(i)))*(i==0?cos(k):sin(k)); return s; }
float w1(vec2 p){ return .00022*gn(p*22.)+.006*gn(p*1.3); } RING(float,w1,w1r) float w2(vec2 p){ return gn(p*2.); } RING(float,w2,w2r)
float H(vec2 p){ return w1r(p); }
void M(vec2 p,float h,inout S s){ vec3 hn=normalize(Ht); float t=1.-hn.z; float hl=.5*length(hn.xy)+.5*length(Vt.xy)+.03*w2r(p); float w=hl/(hl+mix(.62,.16,uFx)); 
  vec3 k=mix(uC1,uC2,ss(.17,.40,w)); k=mix(k,uC3,ss(.42,.64,w)); vec2 g=p*330.; vec3 r=h3(g); float fern=sat(1.7-px*300.); k*=1.+(r.x-.5)*.40*fern;
  float gl=pow(sat(dot(normalize(vec3((r.xy-.5)*.9,1.)),hn)),160.)*fern; 
  s.c=k*(.55+.55*pow(hn.z,6.)); s.metall=.55; s.rauh=.40; s.glint=k*gl*2.2; s.klar=1.; s.klarR=uRauh; }` },

  urushi: { naht: GLATT, code: /* glsl */ `
// Wie RUND, aber gleich kräftig bis an die Stoßstelle. Nur für Rauschen um null, bevor daraus Kanten werden
float rw(vec2 p){ return .7854*smoothstep(PER*.32,PER*.5,abs(umlauf(p.x))); }
vec2 rl(vec2 p,float k){ float x=umlauf(p.x); return vec2(x-PER*k*sign(x),p.y); }
#define RING(t,f,g) t g(vec2 p){ float k=rw(p); t s=t(0); int n=k>0.?2:1; for(int i=0;i<n;i++) s+=f(rl(p,float(i)))*(i==0?cos(k):sin(k)); return s; }
vec2 w1(vec2 p){ return .22*vec2(gn(p*1.3+2.),gn(p*1.3+7.)); } RING(vec2,w1,w1r) float w2(vec2 p){ return gn(p*2.7); } RING(float,w2,w2r) float w3(vec2 p){ return fbm(p*3.2,3); } RING(float,w3,w3r) float w4(vec2 p){ return gn(p*1.6); } RING(float,w4,w4r) float w5(vec2 p){ return gn(p*3.); } RING(float,w5,w5r)
// Das Band schwingt um den Körper und trifft hinten wieder auf sich selbst
float wolke(vec2 p){ vec2 q=p+w1r(p); vec2 w=vec2(lx(q.x),ly(q.y)); float b=w.y*.9-w.x*.62+.05; return ss(.44,.0,abs(b+.10*w2r(q)))*(.66+.8*w3r(q)); }
float korn(vec2 p,float f,out vec3 r){ vec2 g=p*f; r=h3(g); vec2 v=fract(g)-.5-(r.xy-.5)*.55; float a=r.z*6.3; v=mat2(cos(a),-sin(a),sin(a),cos(a))*v; return ss(.40,.24,max(abs(v.x)*1.1,abs(v.y)*1.5+abs(v.x)*.4)); }
float H(vec2 p){ return .005*w4r(p)+.00003*gn(p*40.); }
void M(vec2 p,float h,inout S s){ float d=wolke(p)*mix(.35,1.5,uFx); vec3 k=uC1*(.85+.25*w5r(p)); float met=0.; vec3 g=vec3(0);
  for(int i=0;i<4;i++){ float f=i==0?46.:i==1?92.:i==2?160.:270.; vec3 r; float a=korn((p-Vt.xy*.003*float(3-i))*(i%2==0?DR:mat2(1.))+float(i)*5.3,f,r); float w=h3(floor(p*f)*1.+vec2(i)*13.).y; float da=step(1.-sat(d*(i==0?.10:i==1?.26:i==2?.46:.62)-.02),fract(r.x*7.3+r.y*3.1)); a*=da; 
    float gl=pow(sat(dot(normalize(vec3((r.xy-.5)*.75,1.)),normalize(Ht))),40.); vec3 go=mix(uC2,uC3,r.z)*(.42+.9*gl+.25*r.y); float fern=sat(1.8-px*f*.9); a=mix(sat(d*.35),a,fern); k=mix(k,go,a*(i==3?.8:.95)); g+=uC2*gl*a*.9; }
  s.c=k; s.rauh=.4; s.glint=g; s.klar=1.; s.klarR=uRauh; }` },

  schrumpf: { naht: GLATT, schatten: .035, code: /* glsl */ `
// Rauschen auf einem Raster, das m-fach feiner ist als q und genau in den Umfang l passt: Die Falten laufen hinten ungestört weiter
float gr(vec2 q,float l,float m,float o){ float z=max(1.,floor(l*m+.5)); vec2 g=vec2(q.x*z/l,q.y*m),i=floor(g),f=g-i,u=f*f*f*(f*(f*6.-15.)+10.); float x=i.x-z*floor(i.x/z+.5),y=x+1.; y-=z*floor(y/z+.5);
  return 1.4*mix(mix(dot(h3(vec2(x,i.y)+o).xy*2.-1.,f),dot(h3(vec2(y,i.y)+o).xy*2.-1.,f-vec2(1,0)),u.x),mix(dot(h3(vec2(x,i.y+1.)+o).xy*2.-1.,f-vec2(0,1)),dot(h3(vec2(y,i.y+1.)+o).xy*2.-1.,f-1.),u.x),u.y); }
float ru(vec2 p){ float f=mix(9.,22.,uFx),l=PER*f; vec2 q=p*f; q+=.75*vec2(gr(q,l,.55,0.),gr(q,l,.55,5.)); q+=.35*vec2(gr(q,l,1.2,2.),gr(q,l,1.2,9.)); float a=gr(q,l,1.,0.),b=gr(q,l,1.93,4.); float r=1.-abs(a)*2.4; r=max(r,(1.-abs(b)*2.8)*.72); return ss(-.1,1.,r); }
float H(vec2 p){ return ru(p)*.0125*mix(1.3,.62,uFx)+.0002*gn(p*140.); }
void M(vec2 p,float h,inout S s){ float r=ru(p); s.c=uC1*mix(.55,1.08,r); s.rauh=uRauh; s.f0=.045; s.ao=mix(.38,1.,ss(.05,.75,r)); s.klar=.35; s.klarR=max(.2,uRauh*.7); }` },

  // ---------- Putze ----------
  filzputz: { naht: GLATT, takt: '1./2.3', schatten: .014, code: /* glsl */ `
// Weiches Rauschen um den Körper schließen, bevor daraus Kanten werden. Beide Enden werden so gewichtet, dass der Kontrast hinten gleich bleibt
vec3 ende(vec2 p){ float x=umlauf(p.x),k=.5*smoothstep(PER*.36,PER*.5,abs(x)); return vec3(x,k,inversesqrt(1.-2.*k+2.*k*k)); }
#define ZU(T,n,f) T n(vec2 p){ vec3 r=ende(p); T a=T(0); for(int i=0;i<(r.y>0.?2:1);i++) a+=f(vec2(i>0?r.x-PER*sign(r.x):r.x,p.y))*(i>0?r.y:1.-r.y); return a*r.z; }
// xy = Verzug der Bögen, z = wo Poren sitzen, w = Beulen
vec4 weich0(vec2 p){ return vec4(.35*gn(p*2.),.35*gn(p*2.+4.),gn(p*6.),fbm(p*2.,2)); }
ZU(vec4,weich,weich0)
float wolke0(vec2 p){ return fbm(p*1.5+3.,4); }
ZU(float,wolke,wolke0)
// Kelle und Filzbrett hinterlassen versetzte Bögen, darin feiner Sand mit offenen Poren
float boegen(vec2 p,vec2 zz){ ZELL=floor(PER*2.3+.5); vec2 g=p*2.3+zz,n=floor(g); float s=0.,w=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=n+vec2(x,y); vec3 r=h3(rz(c)); vec2 v=g-c-.5-(r.xy-.5)*.9; float vv=dot(v,v); if(vv>1.6) continue; float a=r.z*6.3; vec2 m=v+vec2(cos(a),sin(a))*1.1; float k=exp(-vv*4.5),lm=length(m),wi=atan(m.y,m.x); s+=k*(vn(vec2(lm*13.,r.x*50.+wi*1.5))+.6*vn(vec2(lm*37.,r.y*50.+wi*3.))); w+=k; } return s/max(w,.01)/1.6; }
// aus H, M braucht beides gleich danach wieder
vec4 gWe; float gBo;
float H(vec2 p){ vec4 we=gWe=weich(p); gBo=boegen(p,we.xy); float k=fbm(p*64.,3); float po=ss(.30,.52,gn(p*46.+3.)+.35*gn(p*103.))*ss(-.15,.25,we.z); return .0052*gBo+.0030*k+.0011*gn(p*170.)-.0032*po+.006*we.w; }
void M(vec2 p,float h,inout S s){ vec4 we=gWe; float w=.5+.95*wolke(p),z=gBo; s.c=mix(uC1,uC2,sat(w*.55+(1.-z)*.55-.08)*mix(.15,1.,uFx)); s.c*=.93+.12*vn(p*190.); vec2 kg=p*88.*DR; vec3 r=h3(kg); s.c=mix(s.c,uC3,step(.975,r.z)*.45*ss(.36,.12,length(fract(kg)-.5-(r.xy-.5)*.3))*sat(1.5-px*70.)); float po=ss(.30,.52,gn(p*46.+3.)+.35*gn(p*103.))*ss(-.15,.25,we.z); s.rauh=uRauh; s.f0=.02; s.ao=1.-.35*po; }` },

  kammputz: { naht: WEICH(0.05), schatten: .045, code: /* glsl */ `
float zug(vec2 p){ return .045*sin(p.x*3.1+.8)+.05*gn(p*vec2(1.1,.8))+.005*gn(p*vec2(9.,5.)); }
float bahn(vec2 p){ return p.y+RUND(zug,p); }
float ka(vec2 p){ float n=mix(7.,20.,uFx); float y=bahn(p)*n; float i=floor(y),f=y-i; f+=.07*gn(vec2(p.x*30.,i*7.3))+.05*gn(vec2(p.x*85.,i*3.1+f*3.)); float r=pow(sat(sin(sat(f)*PI)),.62); return r*(1.+.22*gn(vec2(p.x*6.,i*5.)))/n; }
float H(vec2 p){ float y=bahn(p); float rille=gn(vec2(p.x*7.,y*170.))*.0012; return ka(p)*.40+.0034*fbm(p*58.,3)+rille-.004*ss(.74,.88,vn(p*vec2(38.,60.))); }
void M(vec2 p,float h,inout S s){ float n=mix(7.,20.,uFx); float r=sat(ka(p)*n); s.c=mix(mix(uC2,uC1,.35),uC1,ss(.1,.95,r)); s.c*=.92+.12*vn(p*170.)+.16*fbm(p*2.6,3); s.rauh=uRauh; s.f0=.02; s.ao=mix(.55,1.,ss(.0,.8,r)); }` },

  lehm: { naht: GLATT, schatten: .018, code: /* glsl */ `
// Weiches Rauschen um den Körper schließen, bevor daraus Kanten werden. Beide Enden werden so gewichtet, dass der Kontrast hinten gleich bleibt
vec3 ende(vec2 p){ float x=umlauf(p.x),k=.5*smoothstep(PER*.36,PER*.5,abs(x)); return vec3(x,k,inversesqrt(1.-2.*k+2.*k*k)); }
#define ZU(T,n,f) T n(vec2 p){ vec3 r=ende(p); T a=T(0); for(int i=0;i<(r.y>0.?2:1);i++) a+=f(vec2(i>0?r.x-PER*sign(r.x):r.x,p.y))*(i>0?r.y:1.-r.y); return a*r.z; }
float lagen(vec2 p){ return .30*gn(vec2(p.x*1.3,p.y*2.))+.06*gn(p*vec2(9.,3.)); }
// x = Verlauf der Schichten, y = Beulen
vec2 weich0(vec2 p){ return vec2(lagen(p),fbm(p*vec2(3.,8.),2)); }
ZU(vec2,weich,weich0)
float maser0(vec2 p){ return vn(p*vec2(7.,46.))-.5; }
ZU(float,maser,maser0)
float la(vec2 p,float zug,out float id,out float f){ float y=p.y*mix(5.,13.,uFx)+zug; id=floor(y); y+=.45*(h3(vec2(id,2.)).x-.5)*ss(0.,.5,fract(y))*ss(1.,.5,fract(y)); f=fract(y); return y; }
// Kiesel: unregelmäßige Polygone statt Kreise, unten in jeder Lage dichter
float ki(vec2 p,float f,float d,out vec3 r){ vec2 mr; p+=.006*vec2(gn(p*31.),gn(p*31.+7.)); ZELL=floor(PER*f*.82+.5); vec2 q=p*vec2(ZELL/PER,f*1.15),n=floor(q),z=n; float md=9.;
  // erst die Zelle suchen: die meisten Stellen haben keinen Kiesel und sparen sich den teuren Kantenabstand
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=n+vec2(x,y),w=g+h3(rz(g)).xy-q; float e=dot(w,w); if(e<md){md=e;z=g;} }
  r=h3(rz(z)+9.); if(r.z<1.-d) return 0.; vec4 v=vor(q,1.,mr); float k=ss(.10+.22*r.x,.42+.1*r.x,v.x+.12*r.y); return step(1.-d,r.z)*k; }
float H(vec2 p){ vec2 we=weich(p); float id,f; la(p,we.x,id,f); vec3 r; float gr=ss(.6,.0,f); float k=max(ki(p,24.,.03+.34*gr*gr,r)*.010,ki(p+3.,52.,.12+.30*gr,r)*.005); float lo=ss(.66,.80,vn(p*vec2(30.,44.)))*.0055*ss(.7,.05,f); return k+.0058*fbm(p*30.,4)+.0016*gn(p*150.)-lo+.0045*ss(.0,.10,f)*ss(1.,.93,f)+.004*we.y; }
void M(vec2 p,float h,inout S s){ float id,f; la(p,weich(p).x,id,f); vec3 z=h3(vec2(id,11.)); vec3 k=mix(uC1,uC2,z.x*.75); k=mix(k,uC3,ss(.60,1.,z.y)*.55); k=mix(k,uC2,.35*ss(.35,.0,f)); k*=.90+.16*(.5+maser(p))+.22*fbm(p*21.,3); vec3 r; float gr=ss(.6,.0,f); float a=ki(p,24.,.03+.34*gr*gr,r); k=mix(k,mix(uC2,uC3,r.y)*(.62+.7*r.x),a*.8); a=ki(p+3.,52.,.12+.30*gr,r); k=mix(k,mix(uC2,uC3,r.y)*(.62+.7*r.x),a*.55); k*=.94+.12*vn(p*210.); s.c=k; s.rauh=uRauh; s.f0=.02; s.ao=(.72+.28*ss(-.004,.008,h))*(.82+.18*ss(.0,.10,f)); }` },

  terrazzo: { naht: GLATT, takt: '2./(6.6*mix(1.7,.75,uFx))', code: /* glsl */ `
// Weiches Rauschen um den Körper schließen, bevor daraus Kanten werden. Beide Enden werden so gewichtet, dass der Kontrast hinten gleich bleibt
vec3 ende(vec2 p){ float x=umlauf(p.x),k=.5*smoothstep(PER*.36,PER*.5,abs(x)); return vec3(x,k,inversesqrt(1.-2.*k+2.*k*k)); }
#define ZU(T,n,f) T n(vec2 p){ vec3 r=ende(p); T a=T(0); for(int i=0;i<(r.y>0.?2:1);i++) a+=f(vec2(i>0?r.x-PER*sign(r.x):r.x,p.y))*(i>0?r.y:1.-r.y); return a*r.z; }
float welle0(vec2 p){ return gn(p*1.5); }
ZU(float,welle,welle0)
float wo0(vec2 p){ return fbm(p*7.,3); }
ZU(float,wo,wo0)
float H(vec2 p){ return .0035*welle(p)+.00010*gn(p*70.); }
float chip(vec2 p,float f,float d,float gap,out vec3 r,out vec2 l){ vec2 mr; ZELL=floor(PER*f+.5); vec4 v=vor(p*f,1.,mr); r=h3(v.zw+21.); l=-mr/f; float w=gap*(.5+1.6*h3(v.zw+4.).x)+.02*gn(p*f*4.); return step(1.-d,r.z)*ss(w,w+max(.012,px*f*1.2),v.x); }
// p = Lage im Stein, so läuft die Maserung auch hinten ungestört durch
vec3 stein(vec3 r,vec2 p){ vec3 c=r.x<.38?uC2:r.x<.70?uC3:mix(uC2,uC3,.5)*.55; if(r.x>.92) c=uC1*1.12; float a=r.y*6.3; vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*p; float ad=pow(1.-abs(gn(q*vec2(7.,18.)+r.x*40.)),9.); return c*(.80+.34*vn(q*vec2(26.,60.)+r.xy*30.))*(.86+.28*r.y)+ad*.045; }
void M(vec2 p,float h,inout S s){ vec3 r; vec2 l; float g=mix(1.7,.75,uFx); vec3 k=uC1*(.72+.13*vn(p*180.)+.10*wo(p)); float a=chip(p+2.,46.2*g,.42,.07,r,l); k=mix(k,stein(r,l),a*.92); a=chip(p,16.5*g,.42,.07,r,l); k=mix(k,stein(r,l),a); a=chip(p+5.,6.6*g,.36,.05,r,l); k=mix(k,stein(r,l),a); s.c=k; s.rauh=.6; s.klar=.85; s.klarR=uRauh+.05*(1.-a); }` },

  // ---------- Textil ----------
  leinen: { naht: GLATT, takt: '2./N_()', schatten: .016, code: GEWEBE + /* glsl */ `
// Weiches Rauschen um den Körper schließen, bevor daraus Kanten werden. Beide Enden werden so gewichtet, dass der Kontrast hinten gleich bleibt
vec3 ende(vec2 p){ float x=umlauf(p.x),k=.5*smoothstep(PER*.36,PER*.5,abs(x)); return vec3(x,k,inversesqrt(1.-2.*k+2.*k*k)); }
#define ZU(T,n,f) T n(vec2 p){ vec3 r=ende(p); T a=T(0); for(int i=0;i<(r.y>0.?2:1);i++) a+=f(vec2(i>0?r.x-PER*sign(r.x):r.x,p.y))*(i>0?r.y:1.-r.y); return a*r.z; }
// xy = Verzug der Fäden, z = Beulen
vec3 weich0(vec2 p){ return vec3(.16*gn(p*9.),.16*gn(p*9.+5.),fbm(p*2.2,2)); }
ZU(vec3,weich,weich0)
vec3 gWe; // aus H, M braucht sie gleich danach wieder
float wolke0(vec2 p){ return fbm(p*3.,3); }
ZU(float,wolke,wolke0)
float N_(){return mix(30.,62.,uFx);}
// Dickstellen: v = (Lage längs, Faden)
float dick0(vec2 v){ return gn(vec2(v.x*N_()*.11+v.y*3.7,v.y*1.3)); }
ZU(float,dick,dick0)
float br(float id,float d){ return .80+.22*h3(vec2(id,3.)).x+.26*pow(sat(d*1.5),2.); }
float lw(vec2 p,vec2 zz,out float top,out vec2 al,out vec2 id){ ZELL=floor(PER*N_()+.5); vec2 g=p*N_()+zz; id=floor(g); vec2 f=(fract(g)-.5)*2.; float u=mod(id.x+id.y,2.)*2.-1.; 
  id=rz(id); float a=f.y/br(id.y,dick(vec2(g.x/N_(),id.y))),b=f.x/br(id.x+50.,dick0(vec2(g.y/N_(),id.x+50.))); float hh=a*a<1.?faden(a,g.x*.9375,id.y)*.55+.42*u*cos(f.x*PI*.5)*1.:-1.; float hv=b*b<1.?faden(b,g.y,id.x+9.)*.55-.42*u*cos(f.y*PI*.5):-1.; top=step(hv,hh); al=top>.5?vec2(g.x,a):vec2(g.y,b); return max(max(hh,hv),-.75); }
float H(vec2 p){ vec3 we=gWe=weich(p); float t; vec2 a,i; return lw(p,we.xy,t,a,i)*.36/N_()+.004*we.z; }
void M(vec2 p,float h,inout S s){ float t; vec2 a,i; float w=lw(p,gWe.xy,t,a,i); float id=t>.5?i.y:i.x+50.; vec3 k=mix(uC1,uC2,sat((t>.5?.12:.62)+.55*(h3(vec2(id,8.)).x-.5))); 
  float fern=sat(1.5-px*90.); k*=1.+fern*(.30*(vn(vec2(a.x*2.1,a.y*7.+id*5.))-.5)+.18*(vn(vec2(a.x*5.,a.y*14.+id*9.))-.5)); k*=.94+.10*wolke(p); s.c=k; s.rauh=uRauh; s.f0=.03; s.ao=mix(.30,1.,ss(-.75,.55,w)); s.flor=.22; s.florC=uC2; s.huelle=.25; }` },

  fischgrat: { naht: GLATT, takt: '20./N_()', schatten: .018, code: GEWEBE + /* glsl */ `
// Weiches Rauschen um den Körper schließen, bevor daraus Kanten werden. Beide Enden werden so gewichtet, dass der Kontrast hinten gleich bleibt
vec3 ende(vec2 p){ float x=umlauf(p.x),k=.5*smoothstep(PER*.36,PER*.5,abs(x)); return vec3(x,k,inversesqrt(1.-2.*k+2.*k*k)); }
#define ZU(T,n,f) T n(vec2 p){ vec3 r=ende(p); T a=T(0); for(int i=0;i<(r.y>0.?2:1);i++) a+=f(vec2(i>0?r.x-PER*sign(r.x):r.x,p.y))*(i>0?r.y:1.-r.y); return a*r.z; }
// xy = Verzug der Fäden, z = Beulen
vec3 weich0(vec2 p){ return vec3(.16*gn(p*8.),.16*gn(p*8.+5.),fbm(p*2.,2)); }
ZU(vec3,weich,weich0)
vec3 gWe; // aus H, M braucht sie gleich danach wieder
float N_(){return mix(54.,112.,uFx);}
// Köper 2/2: jeder Faden liegt über zwei anderen und taucht an beiden Enden ab, so entstehen runde Enden statt Stufen
float gw(vec2 p,vec2 zz,out float top,out vec2 al,out vec2 id){ ZELL=floor(PER*N_()+.5); vec2 g=p*N_()+zz; id=floor(g); vec2 u=g-id,f=u*2.-1.; id=rz(id); float ri=mod(floor(id.x/10.),2.)*2.-1.; float ph=mod(id.y+ri*id.x+400.,4.);
  float s=.5*(ph<2.?ph+u.y:(ri>0.?ph-2.:3.-ph)+u.x); float bo=(ph<2.?1.:-1.)*(.62*(1.-pow(abs(2.*s-1.),3.))-.10);
  float hv=faden(f.x*.98,g.y,id.x)*.60+.5*bo,hh=faden(f.y*.98,g.x,id.y+9.)*.60-.5*bo; top=step(hv,hh); al=top>.5?vec2(g.x,f.y):vec2(g.y,f.x); return max(hh,hv); }
float H(vec2 p){ vec3 we=gWe=weich(p); float t; vec2 a,i; return gw(p,we.xy,t,a,i)*.62/N_()+.0022*fbm(p*70.,2)+.003*we.z; }
void M(vec2 p,float h,inout S s){ float t; vec2 a,i; float w=gw(p,gWe.xy,t,a,i); float id=t>.5?i.y:i.x+50.; vec3 k=t>.5?uC2:uC1; float fern=sat(1.5-px*90.); 
  vec3 r=h3(vec2(floor(a.x*.7),id)); k=mix(k,uC1*.5+uC2*.5,.16); k=mix(k,uC3,step(.982,r.x)*.38*fern); k*=.78+.40*h3(vec2(id,8.)).x; k*=.90+.35*vn(p*26.); k*=1.+fern*.62*(vn(vec2(a.x*2.2+a.y*2.,a.y*6.+id*5.))-.5); s.c=k; s.rauh=uRauh; s.f0=.025; s.ao=mix(.34,1.,ss(.05,.80,w)); s.flor=.34; s.florC=mix(uC1,uC2,.6); s.huelle=.35; }` },

  samt: { naht: GLATT, code: /* glsl */ `
// Weiches Rauschen um den Körper schließen, bevor daraus Kanten werden. Beide Enden werden so gewichtet, dass der Kontrast hinten gleich bleibt
vec3 ende(vec2 p){ float x=umlauf(p.x),k=.5*smoothstep(PER*.36,PER*.5,abs(x)); return vec3(x,k,inversesqrt(1.-2.*k+2.*k*k)); }
#define ZU(T,n,f) T n(vec2 p){ vec3 r=ende(p); T a=T(0); for(int i=0;i<(r.y>0.?2:1);i++) a+=f(vec2(i>0?r.x-PER*sign(r.x):r.x,p.y))*(i>0?r.y:1.-r.y); return a*r.z; }
// Der Flor kippt an Knautschfalten schlagartig: gefaltetes Rauschen statt weicher Wolken
vec3 falten0(vec2 p){ vec2 q=p+.20*vec2(gn(p*1.6+1.),gn(p*1.6+6.))+.05*vec2(gn(p*5.),gn(p*5.+3.)); return vec3(gn(q*1.5+3.),gn(q*3.1*DR+1.),gn(q*6.5+8.)); }
ZU(vec3,falten,falten0)
float hoch(vec3 f){ return dot(1.-abs(f)*vec3(2.2,2.2,2.),vec3(.55,.30,.13)); }
float gK,gK1,gK0; // die letzten drei Höhen; wenn M beginnt, ist gK0 die am Bildpunkt selbst
float kn_(vec2 p){ gK0=gK1; gK1=gK; return gK=hoch(falten(p)); }
// Wie ZU(), aber für zwei Nachbarpunkte und die Strichlage zugleich
vec2 strich(vec2 p){ float e=.012; vec3 r=ende(p),b=vec3(0),c=b; vec2 l=vec2(0); for(int i=0;i<(r.y>0.?2:1);i++){ vec2 q=vec2(i>0?r.x-PER*sign(r.x):r.x,p.y); float w=(i>0?r.y:1.-r.y)*r.z; b+=w*falten0(q+vec2(e,0)); c+=w*falten0(q+vec2(0,e)); l+=w*vec2(gn(q*1.1+2.),gn(q*1.1+9.)); }
  return (vec2(hoch(b),hoch(c))-gK0)/e*mix(.03,.24,uFx)+vec2(.06,-.24)+.16*l; }
float H(vec2 p){ return .030*kn_(p)*uFx+.0010*gn(p*vec2(190.,130.))*sat(1.4-px*150.); }
void M(vec2 p,float h,inout S s){ vec2 n=strich(p); vec3 f=normalize(vec3(n,1.)); float vf=sat(dot(f,Vt)),lf=sat(dot(f,Lt)); 
  float si=1.-vf*vf; float an=pow(si,1.1); float hf=dot(f,normalize(Ht)); float sh=pow(sat(1.-hf*hf),.9); float fa=vn(p*vec2(330.,210.)),fb=vn(p*vec2(90.,60.)); float ko=.70+.42*fa+.18*fb;
  s.c=mix(uC1*.10,uC1*.50,an)*ko; s.flor=.20; s.florC=mix(uC2,uC1*2.6,.45); s.glint=mix(uC2,uC1*2.6,.45)*(an*.95+sh*.90)*(.20+.80*lf)*ko*.85; s.rauh=uRauh; s.f0=.015; s.huelle=.3; }` },

  boucle: { naht: GLATT, schatten: .055, code: /* glsl */ `
// Schlingen: geworfene Ringe aus gezwirntem Garn in drei Lagen, die oberste gewinnt
float bo(vec2 p,out vec4 o){ float f=mix(9.,17.,uFx); float best=-1.; o=vec4(0); vec2 w=vec2(1,0); 
  for(int k=0;k<3;k++){ float fk=f*(1.+.16*float(k));
    // Gedrehtes Raster, das trotzdem aufgeht: Ein Umlauf ist genau N Zellen weit (in x und y ganzzahlig)
    vec2 N=floor(PER*fk*w+.5),g=vec2(dot(p,vec2(N.x,-N.y)),dot(p,N.yx))/PER+(k==0?0.:k==1?3.3:8.1)*fk,n=floor(g); float nn=1./dot(N,N); w=vec2(dot(w,vec2(.8,.6)),dot(w,vec2(-.6,.8))); 
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=n+vec2(x,y); vec3 r=h3(c-N*floor((dot(c,N)+.25)*nn+.5)+float(k)*19.); vec2 v=g-c-.5-(r.xy-.5)*.7; float a0=r.z*6.3; v=mat2(cos(a0),-sin(a0),sin(a0),cos(a0))*v; v.y*=1.+.5*r.x; float l=length(v),an=atan(v.y,v.x); float R=.36+.12*r.y+.05*sin(an*3.+r.x*9.); float th=.185; float d=(l-R)/th; if(d*d<1.){ float ho=sqrt(1.-d*d)*th+.17*sin(an+r.y*6.)+.10*float(k)+.12*r.z; if(ho>best){ best=ho; o=vec4(an*R*9.,d,r.x*40.+float(k)*7.,r.y); } } } }
  return best<-.5?-.22:best; }
float H(vec2 p){ vec4 o; float h=bo(p,o); h+=.022*sin(o.x*2.2+o.y*2.6)*sat(1.4-px*60.); return h/mix(9.,17.,uFx)*.72+.0012*gn(p*150.); }
void M(vec2 p,float h,inout S s){ vec4 o; float b=bo(p,o); vec3 k=mix(uC1,uC2,sat(.5*o.w+.35*ss(-.1,.5,b))); float fe=vn(vec2(o.x*3.+o.y*3.,o.y*7.+o.z)); k*=(.62+.34*fe)*(.86+.22*sin(o.x*2.2+o.y*2.6)*sat(1.4-px*60.)); k=mix(k,uC3,step(.86,fract(o.z*.37))*.55); s.c=mix(k,uC3*.8,b<-.2?1.:0.); s.rauh=uRauh; s.f0=.025; s.ao=mix(.34,1.,ss(-.22,.42,b)); s.flor=.20; s.florC=uC2; s.huelle=.45; }` },

  satin: { naht: GLATT, takt: '1./mix(6.,18.,uFx)', code: /* glsl */ `
// Weiches Rauschen um den Körper schließen, bevor daraus Kanten werden. Beide Enden werden so gewichtet, dass der Kontrast hinten gleich bleibt
vec3 ende(vec2 p){ float x=umlauf(p.x),k=.5*smoothstep(PER*.36,PER*.5,abs(x)); return vec3(x,k,inversesqrt(1.-2.*k+2.*k*k)); }
#define ZU(T,n,f) T n(vec2 p){ vec3 r=ende(p); T a=T(0); for(int i=0;i<(r.y>0.?2:1);i++) a+=f(vec2(i>0?r.x-PER*sign(r.x):r.x,p.y))*(i>0?r.y:1.-r.y); return a*r.z; }
float wurf0(vec2 p){ return fbm(p*vec2(1.5,1.1)+2.,2); }
ZU(float,wurf,wurf0)
float H(vec2 p){ return .030*wurf(p)+.00016*vn(vec2(p.x*420.,p.y*14.))*sat(1.4-px*260.); }
void M(vec2 p,float h,inout S s){ float f=mix(6.,18.,uFx); vec2 g=p*f; 
  // Jacquard: Webmuster aus Bögen, Kette und Schuss tauschen den Glanz
  vec2 c=g; c.x+=.5*mod(floor(c.y),2.); vec2 i=floor(c),u=fract(c)-vec2(.5,0.); float r=length(u*vec2(1.,.92)); float bo=step(.5,fract(r*4.2)); if(r>.98) bo=1.-step(.5,fract(length(u-vec2(sign(u.x)*.5,1.))*4.2));
  float a=vn(vec2(p.x*(bo>.5?420.:26.),p.y*(bo>.5?26.:420.))); float fern=sat(1.4-px*200.); 
  s.c=mix(uC1,uC2,bo*.16)*(1.+fern*.55*(a-.5)); s.metall=.80; s.rauh=uRauh+.06*bo; s.an=.95; s.ad=bo>.5?vec2(0,1):vec2(1,0); s.flor=.18; s.florC=uC2; s.huelle=.2; }` },

  // ---------- Besondere ----------
  kintsugi: { naht: WEICH(0.04), takt: '2./D_()', code: RISSE + /* glsl */ `
float D_(){return mix(1.6,4.6,uFx);}
vec3 bruch(vec2 p){ return vec3(zittern(p)*1.1,vn(p*5.+3.)); } // xy = Verlauf, z = Breite der Naht
vec3 bruchR(vec2 p){ float x=umlauf(p.x),w=.5*ss(.36,.5,abs(x)/PER); vec3 v=vec3(0); for(int i=0;i<(w>0.?2:1);i++) v+=(i==0?1.-w:w)*bruch(vec2(x-float(i)*PER*sign(x),p.y)); return v; }
float gold(vec2 p,out vec4 v){ vec2 mr; vec3 u=bruchR(p); p+=u.xy; ZELL=floor(PER*D_()+.5); v=vor(p*D_(),.95,mr); float x=v.x/(.030*(.5+1.1*u.z)*sqrt(D_())); return sqrt(max(0.,1.-x*x)); }
float H(vec2 p){ vec4 v; float g=gold(p,v); return .008*fbm(p*2.1+3.,3)+.0030*h3(v.zw+2.).x+g*(.0070+.0022*gn(p*24.)); }
void M(vec2 p,float h,inout S s){ vec4 v; float g=gold(p,v),a=ss(.0,.35,g); vec2 q=p-Vt.xy/Vt.z*.010; float w=.5+.7*fbm(q*1.7+4.,4);
  vec3 k=mix(uC1,uC2,ss(.45,1.05,w)*.8)*(.95+.08*h3(v.zw+7.).x); vec4 z; k=mix(k,k*.72,riss(q+9.,floor(PER*13.+.5)/PER,.012,z)*.45); k*=.985+.03*vn(q*80.); k*=1.-.35*ss(.09,.03,v.x);
  vec3 go=uC3*(.80+.35*vn(p*38.)); s.c=mix(k,go,a); s.metall=a; s.rauh=mix(.55,.20+.14*vn(p*52.),a); s.klar=1.-a; s.klarR=uRauh; s.huelle=.2*(1.-a); }` },

  krater: { naht: WEICH(0.04), schatten: .040, code: /* glsl */ `
// Blasen platzen im Brand auf: tiefe Krater mit aufgeworfenem Rand in drei Größen. x = Höhe, y = Loch, z = Rand
// Jede Größe hat ihre eigene ganze Zahl Zellen im Umlauf
vec3 kr(vec2 p){ vec3 o=vec3(0); float f0=mix(4.,10.,uFx); for(int i=0;i<3;i++){ float f=f0*(i==0?1.:i==1?2.1:4.6); ZELL=floor(PER*f+.5); f=ZELL/PER; float o_=float(i)*7.3; vec2 g=p*f+o_,n=floor(g),k0=vec2(floor(o_),0.),fr=g-n; n-=k0; k0+=float(i)*17.; float iz=1./ZELL;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 d0=vec2(x,y),c=n+d0; c.x-=ZELL*floor((c.x+.25)*iz+.5); vec3 r=h3(c+k0); if(r.z>.62) continue; vec2 v=fr-d0-.5-(r.xy-.5)*.7; float R=.17+.30*fract(r.z*13.7); float l=length(v)*(1.+.22*gn(v*4.+r.xy*30.))/R; if(l>1.8) continue;
      float lo=ss(1.02,.62,l),d=(l-1.10)/.20,ra=exp(-d*d); o.x=min(o.x,-lo*.62*R/f)+ra*(1.-lo)*.16*R/f; o.y=max(o.y,lo); o.z=max(o.z,ra*(1.-lo)); } } return o; }
float H(vec2 p){ return kr(p).x+.0050*fbm(p*8.,3)+.0011*gn(p*70.)+.008*gn(p*1.9); }
void M(vec2 p,float h,inout S s){ vec3 o=kr(p); float w=.5+.8*fbm(p*2.2+5.,4); vec3 k=mix(uC1,uC2,sat(ss(.35,.95,w)*.55+o.z*.55)); k*=.88+.22*vn(p*120.)*.8+.10*gn(p*30.); vec3 t=uC3*(.5+.8*vn(p*17.));
  s.c=mix(k,t,ss(.15,.75,o.y)); s.rauh=mix(uRauh,.35,o.y); s.f0=.035; s.klar=.75*ss(.5,.95,o.y); s.klarR=.12; s.ao=1.-.55*o.y; s.huelle=.1; }` },

  damast: { naht: WEICH(0.04), code: /* glsl */ `
// Hunderte Lagen aus zwei Stählen, verdreht, ausgeschmiedet und geätzt
float wurf0(vec2 p){ vec2 q=p+.17*vec2(gn(p*1.9),gn(p*1.9+6.))+.03*vec2(gn(p*6.),gn(p*6.+4.)); return .52*fbm(q*vec2(1.5,2.1)+3.,3)+.035*gn(q*8.); }
// Hinten gehen Anfang und Ende schon im Rauschen ineinander über, vor jeder Kante. Die Wurzel hält den Kontrast.
float wurf(vec2 p){ float x=umlauf(p.x),w=.5*ss(.32,.5,abs(x)/PER); float v=float(0); for(int i=0;i<(w>0.?2:1);i++) v+=(i==0?1.-w:w)*wurf0(vec2(x-float(i)*PER*sign(x),p.y)); return v/sqrt(1.-2.*w*(1.-w)); }
float lage(vec2 p){ float y=(p.y*.45+wurf(p))*mix(16.,52.,uFx),f=abs(fract(y)-.5)*2.,g=.5+.42*(h3(vec2(floor(y),1.)).x-.5),a=.13+px*40.; return ss(g-a,g+a,f); }
float H(vec2 p){ return .0011*lage(p)+.00012*vn(vec2(p.x*30.,p.y*500.))*sat(1.3-px*150.)+.003*gn(p*2.); }
void M(vec2 p,float h,inout S s){ float b=lage(p); float a=vn(vec2(p.x*16.,p.y*420.)); s.c=mix(uC2,uC1,b)*(.86+.22*a)*(.94+.12*vn(p*7.)); s.metall=1.; s.rauh=uRauh+.17*(1.-b)+.05*(a-.5); s.an=.35; s.ad=vec2(1,0); }` },

  gruenspan: { naht: WEICH(0.04), schatten: .012, code: /* glsl */ `
float pa0(vec2 p){ vec2 q=p+.12*vec2(gn(p*2.2),gn(p*2.2+5.)); float l=gn(vec2(p.x*10.+.8*gn(p*3.),p.y*.8+2.))+.5*gn(vec2(p.x*27.,p.y*1.6)); return .80*fbm(q*1.8+6.,5)+.42*l; }
// Hinten gehen Anfang und Ende schon im Rauschen ineinander über, vor jeder Kante. Die Wurzel hält den Kontrast.
float paR(vec2 p){ float x=umlauf(p.x),w=.5*ss(.38,.5,abs(x)/PER); float v=float(0); for(int i=0;i<(w>0.?2:1);i++) v+=(i==0?1.-w:w)*pa0(vec2(x-float(i)*PER*sign(x),p.y)); return v/sqrt(1.-2.*w*(1.-w)); }
float pa(vec2 p){ return .5+paR(p)+(uFx-.5)*1.1; }
float H(vec2 p){ float a=ss(.38,.72,pa(p)); return a*(.0040+.0046*fbm(p*26.,2))+.0005*gn(p*60.)+.004*gn(p*2.); }
void M(vec2 p,float h,inout S s){ float t=pa(p),a=ss(.46,.60,t+.16*gn(p*34.)+.10*gn(p*90.)); vec3 m=mix(uC1,uC1*vec3(.42,.30,.26),ss(.10,.50,t)); m*=.85+.25*vn(p*vec2(20.,60.));
  vec3 g=mix(uC2,uC3,sat(.42+1.1*fbm(p*6.+2.,4)+.5*gn(vec2(p.x*24.,p.y*1.5)))); g=mix(g,uC2*.45,.6*ss(.66,.50,t)); g*=.86+.24*vn(p*150.); s.c=mix(m,g,a); s.metall=1.-a; s.rauh=mix(uRauh+.10*ss(.1,.5,t),.88,a); s.f0=.03; s.huelle=.12*a; s.ao=1.-.25*ss(.60,.46,t)*a; }` },

  millefiori: { naht: GLATT, takt: '1./D_()', code: /* glsl */ `
// Wie RUND, aber gleich kräftig bis an die Stoßstelle. Nur für Rauschen um null, bevor daraus Kanten werden
float rw(vec2 p){ return .7854*smoothstep(PER*.32,PER*.5,abs(umlauf(p.x))); }
vec2 rl(vec2 p,float k){ float x=umlauf(p.x); return vec2(x-PER*k*sign(x),p.y); }
#define RING(t,f,g) t g(vec2 p){ float k=rw(p); t s=t(0); int n=k>0.?2:1; for(int i=0;i<n;i++) s+=f(rl(p,float(i)))*(i==0?cos(k):sin(k)); return s; }
// Glasstäbe mit Blütenquerschnitt, dicht an dicht verschmolzen. Der Abstand zum Rand formt die Ringe, darum füllt jede Blüte ihre Zelle.
float D_(){return mix(3.6,9.,uFx);}
vec3 ton_(vec2 z,float j){ float r=h3(z*1.+vec2(j*7.,j*3.+5.)).x; return mod(j,2.)<.5?(r<.62?vec3(.86,.83,.76):r<.85?uC3:uC2):(r<.40?uC1:r<.72?uC2:r<.90?uC3*.8:uC1*.18); }
vec2 w1(vec2 p){ return vec2(gn(p*14.),gn(p*14.+4.)); } RING(vec2,w1,w1r) float w2(vec2 p){ return .007*gn(p*2.1)+.0008*gn(p*8.); } RING(float,w2,w2r)
vec3 bluete(vec2 p,out float e){ vec2 mr; ZELL=floor(PER*D_()+.5); vec4 v=vor(p*D_()+.03*w1r(p),.66,mr); vec3 r=h3(v.zw+3.),r2=h3(v.zw+41.); e=v.x; float l=length(mr),an=atan(mr.y,mr.x)+r.x*6.3,n=floor(5.+r.y*6.);
  float x=l/(l+max(e,.0)+1e-3),bl=r2.x<.55?abs(cos(an*n*.5)):.5+.5*cos(an*n); x*=1.+.30*(bl-.5)*ss(.12,.5,x)*ss(1.,.72,x); float N=4.+floor(r2.y*2.9),y=x*N,j=floor(y),w=.10+px*D_()*9.;
  vec3 a=ton_(v.zw,j),b=ton_(v.zw,j+1.); if(r2.z>.45&&j>N-2.5&&j<N-1.5) a=mix(a,b,ss(.62,.72,abs(cos(an*n)))); vec3 k=mix(a,b,ss(1.-w,1.,y-j)); return mix(uC1*.22,k,ss(.0,.045+px*D_(),e)); }
float H(vec2 p){ return w2r(p); }
void M(vec2 p,float h,inout S s){ float e; vec2 q=p-Vt.xy/Vt.z*.016; vec3 k=bluete(q,e); s.c=k*(.93+.10*vn(q*60.)); s.eigen=k*k*.16*uKey; s.rauh=.5; s.klar=1.; s.klarR=uRauh; s.huelle=.3; }` },

  opal: { naht: GLATT, code: SPEK + /* glsl */ `
// Wie RUND, aber gleich kräftig bis an die Stoßstelle. Nur für Rauschen um null, bevor daraus Kanten werden
float rw(vec2 p){ return .7854*smoothstep(PER*.32,PER*.5,abs(umlauf(p.x))); }
vec2 rl(vec2 p,float k){ float x=umlauf(p.x); return vec2(x-PER*k*sign(x),p.y); }
#define RING(t,f,g) t g(vec2 p){ float k=rw(p); t s=t(0); int n=k>0.?2:1; for(int i=0;i<n;i++) s+=f(rl(p,float(i)))*(i==0?cos(k):sin(k)); return s; }
// Edelopal: Bereiche geordneter Kieselkugeln beugen das Licht. Jeder Bereich leuchtet nur aus seiner Richtung, drei Tiefen übereinander.
float gI; // Tiefe
float w1(vec2 p){ return gn(p*1.5+4.); } RING(float,w1,w1r) vec2 w2(vec2 p){ return vec2(gn(p*4.+gI),gn(p*4.+gI+5.)); } RING(vec2,w2,w2r) float w3(vec2 p){ return gn(p*5.+gI*3.); } RING(float,w3,w3r) float w4(vec2 p){ return fbm(p*1.7,3); } RING(float,w4,w4r)
float H(vec2 p){ return .010*w1r(p); }
void M(vec2 p,float h,inout S s){ vec3 g=vec3(0); vec2 hx=Ht.xy/max(Ht.z,.35)*.8+Vt.xy*.45; float d=mix(2.6,9.,uFx);
  for(int i=0;i<3;i++){ float fi=float(i); vec2 q=p-Vt.xy/Vt.z*(.012+.032*fi); gI=fi; q+=.055*w2r(q); float D=d*(1.+.4*fi); ZELL=floor(PER*D+.5); vec2 mr,g2=vec2(q.x*ZELL/PER,(q.y+fi*4.1)*D*1.3); vec4 v=vor(g2,1.,mr); vec2 qz=vec2(q.x-PER*floor((floor(g2.x+mr.x)-v.z)/ZELL+.5),q.y); vec3 r=h3(v.zw+11.*fi+2.);
    float w=length(hx-(r.xy-.5)*1.7),li=ss(1.05,.10,w); float st=.70+.30*sin(dot(qz,vec2(cos(r.z*6.3),sin(r.z*6.3)))*d*24.)*sat(1.5-px*d*14.); g+=spek(r.z*1.3+w*.50+.10*w3r(q))*li*li*st*ss(-.01,.12,v.x)*(1.-.27*fi); }
  vec3 k=mix(uC1,uC2,sat(.5+.8*w4r(p))); s.c=k*.92; s.eigen=(k*.16+g*mix(vec3(1),uC3,.4)*.95)*uKey; s.rauh=.5; s.klar=1.; s.klarR=uRauh; s.huelle=.4; }` },

  hologramm: { naht: GLATT, code: SPEK + /* glsl */ `
// Wie RUND, aber gleich kräftig bis an die Stoßstelle. Nur für Rauschen um null, bevor daraus Kanten werden
float rw(vec2 p){ return .7854*smoothstep(PER*.32,PER*.5,abs(umlauf(p.x))); }
vec2 rl(vec2 p,float k){ float x=umlauf(p.x); return vec2(x-PER*k*sign(x),p.y); }
#define RING(t,f,g) t g(vec2 p){ float k=rw(p); t s=t(0); int n=k>0.?2:1; for(int i=0;i<n;i++) s+=f(rl(p,float(i)))*(i==0?cos(k):sin(k)); return s; }
float w1(vec2 p){ return .00016*gn(p*30.)+.007*gn(p*1.4); } RING(float,w1,w1r) vec2 w2(vec2 p){ return vec2(gn(p*1.2+2.),gn(p*1.2+9.)); } RING(vec2,w2,w2r)
float H(vec2 p){ return w1r(p); }
void M(vec2 p,float h,inout S s){ vec3 hn=normalize(Ht); vec2 w=w2r(p); vec2 g=DR*p*230.; vec3 r=h3(g); float fern=sat(1.8-px*230.); r=mix(vec3(.5),r,fern); float an=2.6*w.x+(r.x-.5)*.34+.6; vec2 di=vec2(cos(an),sin(an)); float a=dot(hn.xy,di),b=dot(hn.xy,vec2(-di.y,di.x));
  vec3 f=spek(a*mix(1.4,5.,uFx)+.5*w.y+(r.y-.5)*.07); float an2=exp(-b*b*5.)*ss(.0,.22,abs(a)+.06); float gl=pow(sat(dot(normalize(vec3((r.xy-.5)*.8,1.)),hn)),70.)*fern;
  s.c=uC1*mix(vec3(.62),f,.42)*(.86+.28*r.z); s.metall=.92; s.rauh=.34; s.glint=f*mix(vec3(1),uC1,.4)*(an2*.42+gl*(.4+2.*step(.75,r.z))); s.klar=1.; s.klarR=uRauh; }` },

  magnet: { naht: GLATT, code: /* glsl */ `
// Wie RUND, aber gleich kräftig bis an die Stoßstelle. Nur für Rauschen um null, bevor daraus Kanten werden
float rw(vec2 p){ return .7854*smoothstep(PER*.32,PER*.5,abs(umlauf(p.x))); }
vec2 rl(vec2 p,float k){ float x=umlauf(p.x); return vec2(x-PER*k*sign(x),p.y); }
#define RING(t,f,g) t g(vec2 p){ float k=rw(p); t s=t(0); int n=k>0.?2:1; for(int i=0;i<n;i++) s+=f(rl(p,float(i)))*(i==0?cos(k):sin(k)); return s; }
// Ein Magnet richtet die Pigmente im nassen Lack aus. Hell ist, was gerade zum Licht zeigt: Das Band wandert.
vec2 feld0(vec2 p){ p+=.18*vec2(gn(p*1.4+3.),gn(p*1.4+11.)); return vec2(gn(p*1.25+1.),gn(p*1.25+8.))*mix(1.2,4.2,uFx); } RING(vec2,feld0,feld0r)
vec2 feld(vec2 p){ return feld0r(p); }
float w1(vec2 p){ return .00016*gn(p*26.)+.004*gn(p*1.5); } RING(float,w1,w1r)
float H(vec2 p){ return w1r(p); }
void M(vec2 p,float h,inout S s){ vec3 hn=normalize(Ht); vec2 f=feld(p-Vt.xy*.02); vec3 r=h3(p*250.); float fern=sat(1.7-px*250.); vec3 n=normalize(vec3(f+(r.xy-.5)*.42*fern,1.)); float k=sat(dot(n,hn)),a=pow(k,4.),b=pow(k,22.);
  vec3 c=mix(uC1*.16,uC1*1.15,a); c=mix(c,uC3,.55*a*(1.-b)); c=mix(c,uC2,b); s.c=c*(1.+(r.z-.5)*.5*fern); s.metall=.6; s.rauh=.40; s.glint=uC2*b*(.30+2.*step(.72,r.z)*fern)+uC3*a*(1.-b)*.10; s.klar=1.; s.klarR=uRauh; }` },

  malachit: { naht: WEICH(0.03), takt: '1./D_()', code: /* glsl */ `
float D_(){return mix(1.3,3.6,uFx);}
vec2 zz(vec2 p){ return .085*vec2(gn(p*2.6),gn(p*2.6+7.))+.016*vec2(gn(p*9.),gn(p*9.+3.)); }
// Nierenförmig gewachsen: weich verschmolzene Abstände zu vielen Keimen
float wuchs(vec2 p){ ZELL=floor(PER*D_()+.5); vec2 g=(p+RUND(zz,p))*D_(),n=floor(g); float s=1e-9; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=n+vec2(x,y); vec3 r=h3(rz(c)); vec2 v=g-c-.5-(r.xy-.5)*.85; s+=exp(-14.*(length(v*vec2(1.,.75+.5*r.z))+.30*r.z)); } return -log(s)/14.; }
float H(vec2 p){ return .003*gn(p*1.6); }
void M(vec2 p,float h,inout S s){ vec2 q=p-Vt.xy/Vt.z*.004; float w=wuchs(q),y=w*15.; float b=vn(vec2(y,3.))*.62+vn(vec2(y*2.7,9.))*.38; vec3 k=mix(uC3,uC1,ss(.22,.50,b)); k=mix(k,uC2,ss(.54,.80,b)); k*=.84+.26*vn(vec2(w*120.,1.)); k*=.93+.12*vn(q*vec2(50.,50.));
  s.c=k; s.rauh=.5; s.klar=1.; s.klarR=uRauh; s.huelle=.12; }` },

  labradorit: { naht: GLATT, takt: '1./2.4', code: /* glsl */ `
// Weiches Rauschen um den Körper schließen, bevor daraus Kanten werden. Beide Enden werden so gewichtet, dass der Kontrast hinten gleich bleibt
vec3 ende(vec2 p){ float x=umlauf(p.x),k=.5*smoothstep(PER*.36,PER*.5,abs(x)); return vec3(x,k,inversesqrt(1.-2.*k+2.*k*k)); }
#define ZU(T,n,f) T n(vec2 p){ vec3 r=ende(p); T a=T(0); for(int i=0;i<(r.y>0.?2:1);i++) a+=f(vec2(i>0?r.x-PER*sign(r.x):r.x,p.y))*(i>0?r.y:1.-r.y); return a*r.z; }
float welle0(vec2 p){ return gn(p*1.6); }
ZU(float,welle,welle0)
vec4 wolke0(vec2 q){ return vec4(.06*gn(q*5.),.06*gn(q*5.+3.),.95*fbm(q*1.6+3.,5),.05*gn(q*17.)); }
ZU(vec4,wolke,wolke0)
// Zwillingslamellen und Grundton, jeweils um 0
vec2 laengs(vec2 q){ return vec2(dot(q,vec2(.95,-.3)),dot(q,vec2(.3,.95))); }
vec4 lamelle0(vec2 q){ vec2 l=laengs(q); return vec4(vn(l*vec2(7.,150.)),vn(q*11.),vn(q*4.+7.),vn(l*vec2(9.,90.)))-.5; }
ZU(vec4,lamelle,lamelle0)
float H(vec2 p){ return .004*welle(p)+.00008*gn(p*50.); }
void M(vec2 p,float h,inout S s){ vec2 q=p-Vt.xy/Vt.z*.018; vec2 mr; ZELL=floor(PER*2.4+.5); vec4 wk=wolke(q),lm=lamelle(q)+.5; vec2 z=q+wk.xy; vec4 v=vor(z*vec2(2.4,3.1)+2.,1.,mr); vec3 r=h3(v.zw+5.); float w=.5+wk.z;
  vec2 hx=Ht.xy/max(Ht.z,.35)*.8+Vt.xy*.35-(r.xy-.5)*.9; float d=dot(hx,hx),li=exp(-d*1.25)*ss(.12,.55,w+.25*(r.z-.5)); float la=.62+.38*lm.x; float ri=ss(.0,.035,v.x+wk.w+.012);
  float t=w+.55*sqrt(d)+(uFx-.5)*1.1; vec3 c=mix(uC2,mix(uC2,uC3,.5)*vec3(.7,1.35,.9),ss(.55,.85,t)); c=mix(c,uC3,ss(.85,1.15,t));
  vec3 k=uC1*(.55+.75*lm.y*lm.z+.35*lm.w); s.c=k*mix(.45,1.,ri); s.eigen=c*li*la*mix(.4,1.,ri)*uKey*1.5; s.rauh=.5; s.klar=1.; s.klarR=uRauh; }` },

  tigerauge: { naht: GLATT, code: /* glsl */ `
// Weiches Rauschen um den Körper schließen, bevor daraus Kanten werden. Beide Enden werden so gewichtet, dass der Kontrast hinten gleich bleibt
vec3 ende(vec2 p){ float x=umlauf(p.x),k=.5*smoothstep(PER*.36,PER*.5,abs(x)); return vec3(x,k,inversesqrt(1.-2.*k+2.*k*k)); }
#define ZU(T,n,f) T n(vec2 p){ vec3 r=ende(p); T a=T(0); for(int i=0;i<(r.y>0.?2:1);i++) a+=f(vec2(i>0?r.x-PER*sign(r.x):r.x,p.y))*(i>0?r.y:1.-r.y); return a*r.z; }
float welle0(vec2 p){ return gn(p*1.6); }
ZU(float,welle,welle0)
float glanz0(vec2 v){ return gn(vec2(v.x*2.2,v.y*.7)); }
ZU(float,glanz,glanz0)
float neig0(vec2 p){ return gn(p*5.); }
ZU(float,neig,neig0)
// vn() mit f Zellen je Einheit in x, hinten passend
float faser(vec2 p,float f){ ZELL=floor(PER*f+.5); p.x*=ZELL/PER/f; vec2 i=floor(p),u=p-i; u=u*u*(3.-2.*u); return mix(mix(h3(rz(i)).x,h3(rz(i+vec2(1,0))).x,u.x),mix(h3(rz(i+vec2(0,1))).x,h3(rz(i+vec2(1,1))).x,u.x),u.y); }
float well(vec2 p){ return .13*gn(vec2(p.x*1.6,p.y*.8+3.))+.035*gn(p*vec2(4.6,2.)); }
float H(vec2 p){ return .003*welle(p); }
void M(vec2 p,float h,inout S s){ vec2 q=p-Vt.xy/Vt.z*.006; float t=(q.y+RUND(well,q)+.10*lx(q.x))*mix(3.5,11.,uFx); float b=vn(vec2(t,2.))*.65+vn(vec2(t*3.3,7.))*.35;
  float ph=(vn(vec2(t*.8,11.))-.5)*1.7+.35*glanz(vec2(q.x,t)); float k=dot(Ht.xy,vec2(.2,1.))/max(Ht.z,.35)+ph-.2,gl=exp(-k*k*4.5); float fa=faser(vec2(q.x*210.+7.*neig(q),q.y*8.),210.)*.6+faser(vec2(q.x*80.,q.y*5.),80.)*.4;
  vec3 c=mix(uC1,uC2,ss(.28,.72,b)); c=mix(c,uC3,.9*ss(.66,.80,vn(vec2(t*1.4,31.)))); s.c=c*(.30+.40*fa); s.eigen=mix(c,uC2,.30)*gl*(.35+1.1*fa)*uKey*1.05; s.rauh=.45; s.klar=1.; s.klarR=uRauh; }` },

  pailletten: { naht: GLATT, takt: '1./F_()', schatten: .022, code: /* glsl */ `
float F_(){return mix(6.,15.,uFx);}` + SCHUPPE + /* glsl */ `
vec2 kipp(vec2 z){ vec3 r=h3(z+5.); return (r.xy-.5)*mix(.55,.75,r.z)+vec2(0.,-.16); }
float H(vec2 p){ vec4 k=schuppe(p); return (dot(k.xy,kipp(k.zw))-.16*dot(k.xy,k.xy)+.10)/F_()+.010*gn(p*1.4); }
void M(vec2 p,float h,inout S s){ vec4 k=schuppe(p); vec3 r=h3(k.zw+17.); float l=length(k.xy); s.c=mix(uC1,uC2,sat(r.x*1.3-.3+.35*dot(Ht.xy,kipp(k.zw))*3.))*(.85+.25*r.y); s.c=mix(s.c,uC3,step(.94,r.z)); s.metall=1.; s.rauh=uRauh; s.ao=mix(.35,1.,ss(.53,.47,l)); s.c*=mix(.4,1.,ss(.53,.50,l));
  s.glint=s.c*pow(sat(dot(normalize(vec3(-kipp(k.zw),1.)),normalize(Ht))),60.)*1.6; }` },

  origami: { naht: GLATT, takt: '1./F_()', schatten: .050, code: /* glsl */ `
// Dreiecksnetz mit zufällig hohen Ecken: lauter ebene Facetten, die an scharfen Graten zusammenstoßen
float F_(){return mix(2.6,8.,uFx);}
float eck(vec2 c){ return h3(rz(c)+3.).x; }
vec4 netz(vec2 p){ ZELL=floor(PER*F_()+.5); float j=p.y*F_()/.866; vec2 g=vec2(p.x*F_()-j*.5,j),n=floor(g),f=g-n; vec3 w,e; float o; if(f.x+f.y<1.){ w=vec3(1.-f.x-f.y,f.x,f.y); e=vec3(eck(n),eck(n+vec2(1,0)),eck(n+vec2(0,1))); o=0.; } else { w=vec3(f.x+f.y-1.,1.-f.x,1.-f.y); e=vec3(eck(n+1.),eck(n+vec2(0,1)),eck(n+vec2(1,0))); o=.5; }
  return vec4(dot(w,e),min(w.x,min(w.y,w.z)),h3(rz(n)+vec2(0.,o*80.)).x,0.); }
float H(vec2 p){ return netz(p).x*.95/F_()+.00012*gn(p*60.); }
void M(vec2 p,float h,inout S s){ vec4 k=netz(p); float a=vn(vec2(p.x*9.,p.y*300.)); s.c=mix(uC1,uC2,k.z)*(.72+.42*k.z)*(.95+.08*a); s.c=mix(s.c,uC3,.45*ss(.014,.004,k.y)); s.metall=1.; s.rauh=uRauh+.05*(k.z-.5); s.ao=.72+.28*ss(.0,.35,k.x); }` },

  blattgold: { naht: GLATT, takt: '1./D_()', code: /* glsl */ `
// Hauchdünne Blätter, eins neben dem anderen angeschossen: Überlappungen, Knitter und Risse bis auf den roten Bolus
float D_(){return mix(1.8,5.5,uFx);}
// gn() mit einer ganzen Zahl Rasterzellen im Umlauf, o = ganzzahliger Versatz: schließt sich von selbst
float gu(vec2 p,float f,float o){ float z=floor(PER*f+.5); p=vec2(p.x*z/PER,p.y*f); vec2 i=floor(p),f0=p-i,u=f0*f0*f0*(f0*(f0*6.-15.)+10.),x=vec2(i.x,i.x+1.); x-=z*floor((x+.25)/z+.5); x+=o; i.y+=o;
  #define GU(a,b) dot(h3(vec2(x[a],i.y+float(b))).xy*2.-1.,f0-vec2(a,b))
  return 1.4*mix(mix(GU(0,0),GU(1,0),u.x),mix(GU(0,1),GU(1,1),u.x),u.y); }
// xy = Verlauf der Blattkanten, z = Beulen des Untergrunds
vec3 rand_(vec2 p){ return vec3(.030*vec2(gu(p,5.,0.),gu(p,5.,3.))+.012*vec2(gu(p,21.,0.),gu(p,21.,3.)),.004*gu(p,2.,0.)); }
// Rückt p dorthin, wo das Blatt auf dem Umlauf zuerst liegt. So sind auch Risse und Knitter hinten dieselben.
vec4 blatt(inout vec2 p,out float w){ ZELL=floor(PER*D_()+.5); vec3 u=rand_(p); w=u.z; vec2 g=p*D_()+u.xy; g.x+=fract(floor(g.y)*.38); /* Reihen versetzt, sonst liefe eine Fuge senkrecht durch */ vec2 n=floor(g),f=g-n,c=rz(n); p.x-=(n.x-c.x)/D_(); vec3 r=h3(c+7.); float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y));
  float m=ss(.02,.42,gn(p*2.1+r.xy*9.)+.12),ri=ss(.030,.012,abs(fbm(p*3.4+r.xy*31.,4)))*m; ri=max(ri,ss(.36,.42,gn(p*11.+r.yz*20.)+.25*gn(p*41.))*ss(-.1,.35,gn(p*1.7+5.))); return vec4(ri,ss(.035,.028,e),r.x,r.y); }
float knit(vec2 p,float k){ float a=1.-abs(gn(p*7.+k*30.))*2.6,b=1.-abs(gn(DR*p*17.+k*11.))*2.6; return max(a,0.)*max(a,0.)*.6+max(b,0.)*max(b,0.)*.4; }
float H(vec2 p){ float w; vec4 b=blatt(p,w); return (1.-b.x)*(.0011+.0007*b.y+.0024*knit(p,b.z))+w; }
void M(vec2 p,float h,inout S s){ float w; vec4 b=blatt(p,w); float k=knit(p,b.z); vec3 g=mix(uC1,uC3,.55*b.w+.35*b.y)*(.80+.26*b.z)*(.93+.12*vn(p*45.)); g*=1.-.18*k; vec3 bo=uC2*(.75+.4*vn(p*70.)); s.c=mix(g,bo,b.x); s.metall=1.-b.x; s.rauh=mix(uRauh+.10*b.w,.8,b.x); }` },

  bleikristall: { naht: GLATT, takt: '1./F_()', code: /* glsl */ `
float F_(){return mix(3.,9.,uFx);}
vec2 rau(vec2 p){ return vec2(p.x+p.y*.72,p.x-p.y*.72)*F_(); }
// Diamantschliff: vierseitige Pyramiden. xyz = Neigung und Höhe
float pyr(vec2 p){ vec2 a=abs(fract(rau(p))-.5); return 1.-2.*max(a.x,a.y); }
vec3 pn(vec2 p){ vec2 a=fract(rau(p))-.5; vec2 d=abs(a.x)>abs(a.y)?vec2(1.,.72)*sign(a.x):vec2(1.,-.72)*sign(a.y); return vec3(d,pyr(p)); }
float H(vec2 p){ return min(pyr(p),.86)*.26/F_()+.0003*gn(p*20.); }
// Durch die Vorderseite gesehen zerfällt die Rückseite in viele kleine Schliffflächen, jede für jede Farbe leicht versetzt
float hinten(vec2 q){ float Z=floor(PER*F_()*1.7+.5); vec2 u=vec2(q.x*Z/(PER*F_()),q.y*1.7)+.31; vec3 n=pn(u); vec2 z=floor(rau(u)); z-=Z*floor((z.x+z.y)*.5/Z+.5); float r=h3(z+(n.x>0.?3.:0.)+(n.y>0.?17.:0.)).x; float g=dot(n.xy,Lt.xy+Vt.xy*.8)*.55+.5; return .10+.42*g*g+1.5*pow(sat(g*(.55+.75*r)),7.)+.22*r; }
void M(vec2 p,float h,inout S s){ vec3 n=pn(p); float e=ss(.0,.10,n.z); vec2 b=-n.xy*.13-Vt.xy/Vt.z*.16; vec3 l=vec3(hinten(p+b*.93),hinten(p+b),hinten(p+b*1.08)); float fl=step(.86,n.z);
  s.c=vec3(.02); s.eigen=mix(uC2,uC1,sat3(l*.9))*l*mix(.45,1.,e)*(.45+.65*uKey)+uC3*fl*.05; s.f0=.07; s.rauh=uRauh; s.klar=1.; s.klarR=.03; }` },

  gletscher: { naht: GLATT, code: /* glsl */ `
// Wie RUND, aber gleich kräftig bis an die Stoßstelle. Nur für Rauschen um null, bevor daraus Kanten werden
float rw(vec2 p){ return .7854*smoothstep(PER*.32,PER*.5,abs(umlauf(p.x))); }
vec2 rl(vec2 p,float k){ float x=umlauf(p.x); return vec2(x-PER*k*sign(x),p.y); }
#define RING(t,f,g) t g(vec2 p){ float k=rw(p); t s=t(0); int n=k>0.?2:1; for(int i=0;i<n;i++) s+=f(rl(p,float(i)))*(i==0?cos(k):sin(k)); return s; }
vec2 w1(vec2 p){ return .055*vec2(gn(p*3.1),gn(p*3.1+7.7))+.012*vec2(gn(p*13.),gn(p*13.+3.)); } RING(vec2,w1,w1r) float w2(vec2 p){ return vn(p*5.+3.)-.5; } RING(float,w2,w2r)
float w3(vec2 p){ return gn(p*9.); } RING(float,w3,w3r) float w4(vec2 p){ return gn(p*1.9); } RING(float,w4,w4r) float w5(vec2 p){ return fbm(p*1.3+3.,4); } RING(float,w5,w5r)
float w6(vec2 p){ return .020*gn(p*1.5)+.0045*gn(p*4.5+2.)+.0006*gn(p*15.); } RING(float,w6,w6r)
// Risse einer Tiefe, eine ganze Zahl Schollen je Umlauf. z = Scholle, qz = Lage, die innerhalb einer Scholle nie springt
float bruch(vec2 q,float d,float w,out vec4 z,out vec2 qz){ vec2 mr,p=q+w1r(q); ZELL=floor(PER*d+.5); vec2 g=vec2(p.x*ZELL/PER,p.y*d); z=vor(g,.92,mr); qz=vec2(q.x-PER*floor((floor(g.x+mr.x)-z.z)/ZELL+.5),q.y); float b=w*(1.+.9*w2r(p)); return 1.-ss(b*.35,b+px*d*.9,z.x); }
float H(vec2 p){ return w6r(p); }
void M(vec2 p,float h,inout S s){ vec2 v=Vt.xy/Vt.z,pw=p-v*.0615; float w=.5+.8*w5r(pw); vec3 k=mix(uC2,uC1,ss(.15,.95,w)); vec3 g=vec3(0); float d=mix(1.3,4.,uFx);
  for(int i=0;i<4;i++){ float f=float(i),t=.02+.055*f; vec2 q=p-v*t+vec2(0,f*5.3),qz; vec4 z; float r=bruch(q,d*(1.+.5*f),.016+.010*f,z,qz); vec3 u=h3(z.zw+f*9.); float fl=(.5+.5*sin(dot(qz,u.xy*2.-1.)*60.+w3r(q)*5.))*ss(.5,.0,z.x); 
    g+=(r*(.75-.13*f)*ss(-.25,.35,w4r(q))+fl*.10*step(.45,u.z))*mix(uC3,uC1,.22*f); 
    float D=17.+9.*f; ZELL=floor(PER*D+.5); vec2 b=vec2(q.x*ZELL/PER,q.y*D),n=floor(b); vec3 a=h3(rz(n)+f*3.); float R=.10+.24*a.z*a.z; vec2 bl=(b-n-.5-(a.xy-.5)*.5)/R; float l=length(bl); g+=uC3*step(.80,fract(a.z*7.7+a.x))*(ss(1.05,.85,l)*ss(.55,1.,l)*.45+ss(.35,.0,length(bl+vec2(.35,-.35)))*.7)*(1.-.2*f); }
  s.c=k*.30; s.eigen=(k*(.42+.20*Lt.z)+g*.55)*(.30+.70*uKey); s.f0=.04; s.rauh=.4; s.klar=1.; s.klarR=uRauh; s.huelle=.5; }` },

  glut: { naht: GLATT, takt: '2./D_()', schatten: .035, code: RISSE + /* glsl */ `
// Weiches Rauschen um den Körper schließen, bevor daraus Kanten werden. Beide Enden werden so gewichtet, dass der Kontrast hinten gleich bleibt
vec3 ende(vec2 p){ float x=umlauf(p.x),k=.5*smoothstep(PER*.36,PER*.5,abs(x)); return vec3(x,k,inversesqrt(1.-2.*k+2.*k*k)); }
#define ZU(T,n,f) T n(vec2 p){ vec3 r=ende(p); T a=T(0); for(int i=0;i<(r.y>0.?2:1);i++) a+=f(vec2(i>0?r.x-PER*sign(r.x):r.x,p.y))*(i>0?r.y:1.-r.y); return a*r.z; }
float weite0(vec2 p){ return gn(p*2.1+7.); }
ZU(float,weite,weite0)
float kruste0(vec2 p){ return fbm(p*13.,4); }
ZU(float,kruste,kruste0)
vec2 glimm0(vec2 p){ return vec2(.45*gn(p*15.)+.22*gn(p*43.),gn(p*6.+3.)); }
ZU(vec2,glimm,glimm0)
// Erstarrte Kruste über flüssigem Gestein: Es glüht nur, was in den Spalten offen liegt
float D_(){return mix(2.,6.,uFx);}
vec2 zz(vec2 p){ return zittern(p)*1.5; }
float spalt(vec2 p,out vec4 v){ vec2 mr; p+=RUND(zz,p); ZELL=floor(PER*D_()+.5); v=vor(p*D_(),.95,mr); return v.x/(.045+.13*ss(-.35,.55,weite(p))); }
vec4 gV; float gX; // aus H, M braucht sie gleich danach wieder
float H(vec2 p){ vec4 v; float x=spalt(p,v),k=ss(.35,1.6,x); gV=v; gX=x; return k*(.016+.007*h3(v.zw+4.).x+.0075*kruste(p)+.0016*gn(p*70.)); }
void M(vec2 p,float h,inout S s){ vec4 v=gV; float x=gX; vec2 gl=glimm(p); float t=ss(1.25,.0,x+gl.x),n=.72+.5*gl.y; vec3 k=uC1*(.55+.7*vn(p*32.))*(.75+.5*h3(v.zw+9.).x); float w=t*n; vec3 g=uC2*ss(.05,.45,w)*1.15+uC3*ss(.34,.74,w)*1.1;
  s.c=mix(k,k*.3,t); s.rauh=uRauh; s.f0=.04; s.ao=.55+.45*ss(.4,1.8,x); s.eigen=g+uC2*.20*exp(-x*1.05)*(.6+.8*vn(p*21.)); }` },

  zellenschmelz: { naht: GLATT, takt: '1./F_()', code: SCHUPPE + /* glsl */ `
float draht(float l,float r){ float w=.020+px*F_()*.5; return ss(w+.008+px*F_()*.6,w*.6,abs(l-r)); }
float gold(vec2 p,out vec4 k,out float l){ k=schuppe(p); l=length(k.xy)/.53; float n=h3(k.zw+3.).x<.30?1.:0.; float g=max(draht(l,.965),max(draht(l,.66),draht(l,.34))); if(n>.5){ float a=atan(k.x,-k.y); float sp=abs(fract(a*1.9099+.5)-.5)/1.9099*l; g=max(g,ss(.034+px*F_(),.016,sp)*step(.34,l)*step(l,.66)); } return g; }
float H(vec2 p){ vec4 k; float l,g=gold(p,k,l); return .0016*g+.0010*gn(p*9.)+.006*gn(p*1.7); }
float F_(){return mix(3.,8.,uFx);}
void M(vec2 p,float h,inout S s){ vec4 k; float l,g=gold(p,k,l); vec3 r=h3(k.zw+9.); vec2 q=p-Vt.xy/Vt.z*.004; float w=.5+.6*fbm(q*9.+r.xy*20.,3);
  // Email: in jedem Steg verläuft die Farbe von dunkel nach hell
  float z=l<.34?l/.34:l<.66?(l-.34)/.32:(l-.66)/.305; vec3 a=uC1*(.62+.3*r.x),b=mix(uC1,uC2,.5+.3*r.y),c=mix(uC2,vec3(.93,.91,.84),.55); vec3 e=l<.34?mix(c,b,z*z):l<.66?mix(a,b,ss(.0,1.1,z+.3*(w-.5))):mix(b*.9,mix(uC2,c,.35),ss(.1,1.,z+.35*(w-.5))); e=mix(e,mix(uC3*.8,vec3(.72,.10,.08),.7),step(l,.34)*step(.62,r.z)); e*=.92+.14*vn(q*55.);
  s.c=mix(e,uC3,g); s.metall=g; s.rauh=mix(.5,.22,g); s.klar=1.-.7*g; s.klarR=uRauh; s.huelle=.15*(1.-g); }` },

  raden: { naht: GLATT, takt: '1./D_()', code: SPEK + /* glsl */ `
// Wie RUND, aber gleich kräftig bis an die Stoßstelle. Nur für Rauschen um null, bevor daraus Kanten werden
float rw(vec2 p){ return .7854*smoothstep(PER*.32,PER*.5,abs(umlauf(p.x))); }
vec2 rl(vec2 p,float k){ float x=umlauf(p.x); return vec2(x-PER*k*sign(x),p.y); }
#define RING(t,f,g) t g(vec2 p){ float k=rw(p); t s=t(0); int n=k>0.?2:1; for(int i=0;i<n;i++) s+=f(rl(p,float(i)))*(i==0?cos(k):sin(k)); return s; }
float D_(){return mix(5.,16.,uFx);}
vec4 split(vec2 p,out vec2 mr){ ZELL=floor(PER*D_()+.5); return vor(p*D_(),1.,mr); }
float zug(vec2 p){ p*=vec2(.8,1.1); return gn(p*1.3+4.)+.4*gn(p*3.1+1.); } RING(float,zug,zugr) // Bänder aus Splittern
float w1(vec2 p){ return .005*gn(p*1.6)+.00005*gn(p*40.); } RING(float,w1,w1r) float w2(vec2 p){ return gn(p*3.); } RING(float,w2,w2r)
float H(vec2 p){ return w1r(p); }
void M(vec2 p,float h,inout S s){ vec2 mr; vec4 v=split(p,mr); vec3 r=h3(v.zw+5.),r2=h3(v.zw+37.); float band=ss(.42,.10,abs(zugr(p))),a=step(.06+.90*(1.-band),r.x)*ss(.045,.045+max(.02,px*D_()*1.2),v.x);
  vec2 di=vec2(cos(r.y*6.3),sin(r.y*6.3)),q=p-Vt.xy*.012; q.x-=PER*floor((floor(p.x*D_()+mr.x)-v.z)/ZELL+.5); // innerhalb eines Splitters springt die Lage nie
  float w=gn(q*vec2(6.,9.)+r.xy*30.)*.5+gn(q*21.+r2.xy*9.)*.16; float t=.42*r2.x+.55*w+.55*dot(Ht.xy,di)/max(Ht.z,.35)+.25*Vt.x; vec3 k=spek(t)*.75+spek(t+.37)*.25; k=mix(k,vec3(lum(k)),.18)*mix(vec3(1),uC2*1.3,.55); float gl=pow(sat(1.-length(Ht.xy/max(Ht.z,.35)*.7-(r2.yz-.5)*.9)),2.);
  s.c=mix(uC1*(.9+.2*w2r(p)),k*(.42+.25*r2.z),a); s.glint=a*k*(.16+1.0*gl); vec3 z=h3(DR*p*210.); float st=step(.985,z.x)*(1.-a)*sat(1.7-px*210.); s.c=mix(s.c,uC3,st*.8); s.rauh=.4; s.klar=1.; s.klarR=uRauh; }` },

  lapis: { naht: GLATT, takt: '.5', code: /* glsl */ `
// Weiches Rauschen um den Körper schließen, bevor daraus Kanten werden. Beide Enden werden so gewichtet, dass der Kontrast hinten gleich bleibt
vec3 ende(vec2 p){ float x=umlauf(p.x),k=.5*smoothstep(PER*.36,PER*.5,abs(x)); return vec3(x,k,inversesqrt(1.-2.*k+2.*k*k)); }
#define ZU(T,n,f) T n(vec2 p){ vec3 r=ende(p); T a=T(0); for(int i=0;i<(r.y>0.?2:1);i++) a+=f(vec2(i>0?r.x-PER*sign(r.x):r.x,p.y))*(i>0?r.y:1.-r.y); return a*r.z; }
float welle0(vec2 p){ return gn(p*1.6); }
ZU(float,welle,welle0)
// Alles Weiche in einem Zug: Wolke, zwei Aderfelder, Flaum; dann ihre Stärken je Gegend, um 0
vec4 feld0(vec2 q){ vec2 z=q+.16*vec2(gn(q*1.9+2.),gn(q*1.9+9.)),y=z+.022*vec2(gn(q*9.+4.),gn(q*9.+8.)); return vec4(.9*fbm(z*2.1+3.,4),gn(y*vec2(1.3,2.3)+5.),gn(DR*y*vec2(2.2,4.6)+1.),.5*gn(q*13.)); }
vec4 dichte0(vec2 q){ return vec4(vn(q*1.7+8.),vn(q*6.+30.),vn(q*2.6+13.),vn(q*2.3+4.))-.5; }
vec2 staub0(vec2 q){ return vec2(vn(q*4.1+20.)-.5,gn(q*8.)); }
void felder(vec2 q,out vec4 f,out vec4 d,out vec2 s){ vec3 r=ende(q); f=d=vec4(0); s=vec2(0); for(int i=0;i<(r.y>0.?2:1);i++){ vec2 u=vec2(i>0?r.x-PER*sign(r.x):r.x,q.y); float w=(i>0?r.y:1.-r.y)*r.z; f+=w*feld0(u); d+=w*dichte0(u); s+=w*staub0(u); } }
float H(vec2 p){ return .0035*welle(p); }
// Pyrit: eckige Körner, je Rasterfeld höchstens eines. Es bleibt in seinem Feld, darum genügt ein Blick je Größe. x = Deckung, y = Helligkeit der Kristallfläche
vec2 korn(vec2 q,float f,float d){ vec2 g=q*f,n=floor(g); ZELL=floor(PER*f+.5); vec3 r=h3(rz(n)+f); if(r.z>d) return vec2(0); vec2 v=g-n-.5-(r.xy-.5)*.42; float a=r.x*6.3,z=fract(r.z*91.7),R=(.12+.16*z)*(.55+.45*ss(0.,.25,d)); v=mat2(cos(a),-sin(a),sin(a),cos(a))*v; v.x*=.62+.5*r.y;
  float m=max(max(abs(v.x),abs(v.y)),abs(v.x*.8+v.y*.66)*.98)+.05*gn(v*9.+r.xy*30.); return vec2(ss(px*f,-px*f,m-R)*sat(1.6-px*f*2.),fract(r.y*7.3+step(v.x*.7,v.y)*.37)); }
void M(vec2 p,float h,inout S s){ vec2 t=Vt.xy/Vt.z,q=p-t*.004; vec4 fd,di; vec2 st; felder(q,fd,di,st); di+=.5; float w=.5+fd.x,fe=.5*vn(q*31.)+.5*vn(DR*q*57.);
  // Kalzit: wolkige Adern, die sich in feine Fäden auflösen
  float kr=.5+fd.w,a=abs(fd.y),b=abs(fd.z); float ma=ss(.42,.72,di.x); float dn=max(di.y,0.),ad=ss(.13*dn,.0,a+.05*kr)*ma*1.2+.6*ss(.055*dn,.0,b+.012*kr)*ss(.40,.75,di.z)+.5*ss(.80,1.10,ma*(1.-a*4.5)+.6*st.y+.4*(fe-.5)); float ho=ss(.26,.0,a)*ma;
  vec3 k=mix(uC1*uC1*.42,uC1,ss(.18,.72,w+.22*(fe-.5))); k=mix(k,mix(uC1,uC2,.30),.6*ss(.72,1.05,w)+.42*ho*(.4+.6*fe)); k=mix(k,uC2,sat(ad*(.65+.5*fe)));
  // Gold sitzt in Schwärmen an den Adern, dazwischen nur Staub
  float d=mix(.02,.62,uFx)*(.10+1.25*ss(.16,.0,abs(a-.10))*ss(.2,.6,di.w)+.7*ss(.55,.8,st.x+.5)); vec2 g=korn(q,14.,d*.75),e=korn(q+vec2(0,3.3),28.,d); if(e.x>g.x) g=e; e=korn(q+vec2(0,7.1),58.,d*.9+.03*uFx); if(e.x>g.x) g=e;
  s.c=mix(k,uC3*(.55+.75*g.y),g.x); s.metall=g.x; s.rauh=mix(.5,.26,g.x); s.klar=1.; s.klarR=uRauh; s.huelle=.10*(1.-g.x); s.glint=uC3*g.x*pow(sat(1.-length(Ht.xy/max(Ht.z,.35)-(g.y-.5)*vec2(1.3,.9))),3.)*1.6; }` },

  achat: { naht: WEICH(0.03), takt: '1./D_()', code: ECKE + /* glsl */ `
float D_(){return mix(1.2,3.2,uFx);}
vec2 zz(vec2 p){ return .045*vec2(gn(p*3.1),gn(p*3.1+7.))+.010*gn(p*12.); }
float H(vec2 p){ return .003*gn(p*1.6); }
vec3 band(float i,float id){ vec3 r=h3(vec2(i,id*13.+3.)); vec3 k=r.x<.30?uC2:r.x<.56?mix(uC2,uC1,.38)*.9:r.x<.80?mix(uC2,uC3,.45):r.x<.92?uC3:uC1*.7; return k*(.74+.30*r.y); }
void M(vec2 p,float h,inout S s){ float D=D_(); vec2 q=p-Vt.xy/Vt.z*.004,mr,en; q+=RUND(zz,q); ZELL=floor(PER*D+.5); vec4 v=ecke(q*D,1.,mr,en); vec3 r=h3(v.zw+5.); float id=r.x*50.,x=v.x,kern=mix(.17,.30,r.y);
  // Bänder wachsen von der Wand nach innen, jede Druse mit eigener Folge
  float y=x*44.+1.1*sin(x*31.+id),f=fract(y),i=floor(y),w=min(.5,px*D*60.+.06); vec3 k=mix(band(i,floor(id)),band(i+1.,floor(id)),ss(1.-w,1.,f)); k*=.88+.16*vn(vec2(x*260.,id+q.x*3.)); k=mix(uC3*.35,k,ss(.006,.016,x)); vec3 milch=mix(uC2,uC1,.30); if(x>kern-.07){ float mi=vn(q*48.); k=mix(k,milch*(.74+.28*mi),ss(kern-.055,kern-.044,x+.012*(mi-.5))); }
  s.rauh=.5; s.klar=1.; s.huelle=.14;
  if(x>kern-.07){ // Kristallkern: jede Zelle eine Quarzspitze, ihre Flächen zeigen zur nächsten Kante. Der Rand entscheidet je Spitze, darum ist er gezackt
    vec2 m2,e2; vec3 zw=gK2; float K=D*8.; ZELL=floor(PER*K+.5); vec4 c=ecke(q*K,.95,m2,e2); vec3 z=h3(c.zw+9.); float xc=min(x-dot(m2/8.,en),zw.z-dot(m2/8.,zw.xy)),tief=ss(kern,kern+.16,xc),a=ss(kern-.004,kern+.004,xc+(c.x-.2)*.012);
    vec3 n=normalize(vec3((e2*(.55+.5*z.x)+(z.xy-.5)*.7)*min(1.6,.35+.65*uRelief),1.)); float li=sat(dot(n,normalize(Lt+vec3(0,0,.2)))),sp=pow(sat(dot(n,normalize(Ht))),40.); vec3 qz=mix(milch,uC1,ss(.0,.30,tief)); qz=mix(qz,uC1*uC1*.8,ss(.4,1.,tief)*.7);
    float fa=.36+1.45*li*li*li+.45*z.z*z.z; vec3 kk=qz*fa*mix(.55,1.,ss(.0,.10,c.x)); kk+=uC2*.10*ss(.03,.0,abs(c.x-.02))*li;
    k=mix(k,kk,a); s.glint=a*(mix(uC2,qz,.3)*sp*2.6); s.eigen=a*uC1*uKey*.22*pow(1.-li,2.)*z.y; s.klar=1.-.75*a; s.huelle=.14*(1.-a); s.ao=1.-.3*a*tief; }
  s.c=k; s.klarR=uRauh; }` },

  pallasit: { naht: GLATT, takt: '1./4.', code: ECKE + /* glsl */ `
vec2 zz(vec2 p){ return .030*vec2(gn(p*5.),gn(p*5.+7.)); }
// Weiches Rauschen um den Körper schließen, bevor daraus Kanten werden. Beide Enden werden so gewichtet, dass der Kontrast hinten gleich bleibt
vec3 ende(vec2 p){ float x=umlauf(p.x),k=.5*smoothstep(PER*.36,PER*.5,abs(x)); return vec3(x,k,inversesqrt(1.-2.*k+2.*k*k)); }
#define ZU(T,n,f) T n(vec2 p){ vec3 r=ende(p); T a=T(0); for(int i=0;i<(r.y>0.?2:1);i++) a+=f(vec2(i>0?r.x-PER*sign(r.x):r.x,p.y))*(i>0?r.y:1.-r.y); return a*r.z; }
float welle0(vec2 p){ return gn(p*1.6); }
ZU(float,welle,welle0)
float H(vec2 p){ return .003*welle(p); }
// Eisenplatten nach dem Ätzen: Balken in drei Richtungen, jede fängt das Licht in einem anderen Winkel. x = Helligkeit
float platten(vec2 q){ float b=.48; for(int i=0;i<3;i++){ float a=float(i)*1.0472+.3; vec2 d=vec2(cos(a),sin(a)),N=floor(PER*d.yx*vec2(32.,2.2)+.5),u=vec2(q.y*d.x*32.-q.x*N.x/PER,q.x*N.y/PER+q.y*d.y*2.2); // ein Umlauf = N ganze Balken und Längen
    float n=floor(u.x),k0=floor((n+.25)/N.x+.5),m=n-N.x*k0; vec3 r=h3(vec2(m,floor(u.y+m*.37)+N.y*k0+float(i)*50.)); if(r.z<.52) continue;
    float k=dot(Ht.xy/max(Ht.z,.35),d)*2.2+(r.x-.5)*.9; b=(.40+.85*exp(-k*k))*(1.-.45*ss(.44-px*32.,.47,abs(fract(u.x)-.5))*sat(1.5-px*60.)); } return b; }
void M(vec2 p,float h,inout S s){ const float D=4.; vec2 q0=p-Vt.xy/Vt.z*.003,q=q0+RUND(zz,q0),mr,en; ZELL=floor(PER*D+.5); vec4 v=ecke(q*D,1.,mr,en); vec3 r=h3(v.zw+5.),r2=h3(v.zw+31.); float gap=mix(.015,.17,uFx)*(.6+.8*r.x); float d=v.x-gap-.16*ss(.38,.85,v.y); d=r.z<.10*uFx*2.?-.2:d; float a=ss(-px*D,px*D,d);
  vec3 m=a<1.?uC3*platten(q0):uC3; m=mix(m,uC3*.85,ss(-.045,-.03,d)); m*=1.-.75*ss(-.022,.0,d);
  vec3 k=uC1,e=vec3(0); if(a>0.){
  // Olivin: Licht fällt auf einer Seite ein und sammelt sich gegenüber
  vec2 t=Vt.xy/Vt.z,qi=-mr/D-t*.03; // Lage im Kristall, damit sein Inneres hinten nicht abreißt
  float gl=sat(.45+1.1*dot(mr,Lt.xy)),wo=vn(qi*9.+r.xy*30.); k=mix(uC1,uC2,sat(r2.x*1.35-.32+.5*(wo-.5))); float fl=dot(-mr,vec2(cos(r.y*6.3),sin(r.y*6.3)))+.10*(r2.y-.5); float kn=ss(-.01,.01,fl+.05*gn(qi*6.));
  float ri=pow(sat(1.-abs(gn(qi*vec2(5.,13.)*DR+r.xy*20.))*7.),5.); float ti=ss(.0,.15,d);
  // Bruchflächen im Inneren: zwei schräge Ebenen je Kristall, tiefer liegend und darum stärker verschoben
  vec2 o=-mr-t*.10; float w2=r2.z*6.3,f2=dot(o,vec2(cos(w2),sin(w2)))+.22*(r.x-.5)+.03*gn(qi*8.),k2=ss(-.012,.012,f2);
  float he=.16+1.5*gl*gl*gl+.30*wo+.34*kn*exp(-abs(fl)*4.)+.42*k2*exp(-abs(f2)*6.); e=mix(k*k,k,sat(he))*he*1.25*mix(.12,1.,ti)+mix(k,vec3(1),.3)*.5*ss(.9,1.8,he)*ti; e+=mix(k,vec3(1,.95,.8),.5)*ri*.22*ti*gl; }
  s.c=mix(m,k*.25,a); s.metall=1.-a; s.rauh=mix(.30,.4,a); s.eigen=a*e*(.30+.70*uKey)*(.55+.3*Lt.z); s.klar=mix(.25,1.,a); s.klarR=uRauh; }` },

  sgraffito: { naht: GLATT, takt: '2./3.4', schatten: .030, code: /* glsl */ `
// Weiches Rauschen um den Körper schließen, bevor daraus Kanten werden. Beide Enden werden so gewichtet, dass der Kontrast hinten gleich bleibt
vec3 ende(vec2 p){ float x=umlauf(p.x),k=.5*smoothstep(PER*.36,PER*.5,abs(x)); return vec3(x,k,inversesqrt(1.-2.*k+2.*k*k)); }
#define ZU(T,n,f) T n(vec2 p){ vec3 r=ende(p); T a=T(0); for(int i=0;i<(r.y>0.?2:1);i++) a+=f(vec2(i>0?r.x-PER*sign(r.x):r.x,p.y))*(i>0?r.y:1.-r.y); return a*r.z; }
// Abplatzer und Wolken
vec2 platz0(vec2 p){ return vec2(gn(p*7.+2.),gn(p*31.)); }
ZU(vec2,platz,platz0)
float wolke0(vec2 p){ return fbm(p*2.2+3.,3); }
ZU(float,wolke,wolke0)
// Zirkelornament in Reihen: Rosetten im Kreis, dazwischen ein Flechtband. d > 0: stehen gebliebener Deckputz, d < 0: ausgekratzt
const float F=3.4,RE=1.56;
// Blüte aus Zirkelschlägen: alle Blätter werden auf eines gefaltet
float bluete(vec2 v,bool acht){ v=abs(v); vec2 u; if(acht){ if(v.y>v.x) v=v.yx; float k=dot(v,vec2(-.3827,.9239)); if(k>0.) v-=2.*k*vec2(-.3827,.9239); u=vec2(v.x,abs(v.y)); } else { float k=dot(v,vec2(-.866,.5)); if(k>0.) v-=2.*k*vec2(-.866,.5); u=vec2(.866*v.x+.5*v.y,abs(.866*v.y-.5*v.x)); }
  float l=length(v),d; if(acht){ d=min(.240-length(u-vec2(.190,-.175)),l-.120); return max(d,max(.092-l,0.)>0.?min(.092-l,l-.030):-1.); } d=.2535-length(u-vec2(.180,-.1785)); d=min(d,max(u.y-.007,max(.09-u.x,u.x-.27))); return max(d,.028-length(u-vec2(.247,.143))); }
float orn(vec2 p,out float zone){ vec2 g=p*F; g+=.010*sin(g.yx*vec2(5.3,6.28319)+vec2(0.,1.)); float re=floor(g.y/RE),y=g.y-re*RE,ix=floor(g.x),x=g.x-ix-.5; zone=0.; float d;
  if(y<1.){ vec2 v=vec2(x,y-.5); float l=length(v); if(l<.425){ zone=1.; d=max(bluete(v,mod(ix+re,2.)>.5),l-.392); } else { vec2 e=.5-abs(v); d=max(.031-abs(l-.45),.105-e.x-e.y); } d=max(d,.022-min(y,1.-y)); }
  else { float b=y-1.28,c=.150*cos(2.*PI*g.x),n=1./sqrt(1.+.888*sat(1.-c*c*44.44)); float o=mod(floor(g.x*2.),2.)<.5?1.:-1.; float d1=.040-abs(b-c*o)*n,d2=.040-abs(b+c*o)*n; d=max(d1,min(d2,-d1-.022)); d=max(d,.034-length(vec2(abs(abs(x)-.25)-.25,b))); d=max(d,.022-min(y-1.,RE-y)); d=max(d,.012-abs(abs(b)-.215)); }
  return d; }
// Alter: Der Deckputz platzt zuerst an den Kanten ab
vec2 gA; // aus H, M braucht es gleich danach wieder
float kante(vec2 p,vec2 a,out float zone){ float d=orn(p,zone); return d-uFx*(.05*ss(.0,.5,a.x)+.02*a.y)*1.2; }
float H(vec2 p){ gA=platz(p); float z,d=kante(p,gA,z),a=ss(-.004,.020,d); return .0125*a+(1.-a)*.0012*sin(dot(p,z>.5?vec2(150.,60.):vec2(60.,-170.))+2.*sin(p.y*23.))*sat(1.4-px*150.)+.0011*gn(p*62.); }
void M(vec2 p,float h,inout S s){ float z,d=kante(p,gA,z),w=max(.006,px*F); float a=ss(-w,w,d); float wo=.5+.9*wolke(p),ko=vn(p*150.); vec3 o=uC1*(.86+.20*wo)*(.94+.10*ko); o=mix(o,mix(uC1,uC2,.35),.25*ss(.55,.95,vn(p*vec2(9.,5.)+4.)));
  vec3 u=mix(uC2,uC3,z)*(.72+.34*wo+.26*ko); u=mix(u,uC1,.16*ss(.6,.95,vn(p*(z>.5?vec2(60.,24.):vec2(24.,70.))))); 
  s.c=mix(u,o,a); s.rauh=uRauh; s.f0=.02; s.ao=mix(.62+.38*ss(.0,-.06,d),1.,a); }` },

  meteor: { naht: GLATT, code: /* glsl */ `
// Widmanstätten: Eisenbalken in drei Kristallrichtungen. Reihe und Lage hängen so an x und y, dass das Gitter nach einem Umlauf aufgeht.
float D_(){return mix(10.,30.,uFx);}
// x = Abstand zum Balkenrand, y = Richtung (-1 = Zwickel), zw = Zufall des Balkens
vec4 balken(vec2 p,out vec2 l){ l=p; float zu=.0022*gn(p*31.)+.0010*gn(p*83.); vec4 o=vec4(0,-1,0,0); float rang=-1.; for(int i=0;i<6;i++){ if(i==3&&o.y>=0.) break; int j=i%3; vec2 t=j==0?vec2(.927,.375):j==1?vec2(.139,.990):vec2(-.799,.602); float f=D_()*(i<3?1.:2.1),z=floor(PER*f*t.y+.5); ZELL=z; float v=-z/PER*p.x+f*t.x*p.y+float(i)*.37,n=floor(v),c=rz(vec2(n,0)).x; vec3 r=h3(vec2(c,float(i)*7.+3.));
    float a=v-n-.5,L=f*(.06+.09*r.x),s=(p.y-a/f*t.x)/t.y*L+r.y*17.,m=floor(s); vec3 q=h3(vec2(c,m*9.+float(i)+90.)); if(q.z>(i<3?.72:.85)||q.z<rang) continue; s-=m;
    float d=min((.36+.12*r.z-abs(a))/f,(min(s-.20*q.x+a*.577*L/f,1.-.20*q.y-s-a*.577*L/f)/L)*.87); d+=zu*(i<3?1.:.6); if(d>0.){ rang=q.z; l=vec2(dot(p,t),a/f); o=vec4(d,float(j),q.x,r.y); } } return o; }
float H(vec2 p){ vec2 l; vec4 b=balken(p,l); return (b.y<0.?.0004*gn(p*70.):.0007*ss(.0050,.0015,b.x)+.0003)+.004*gn(p*1.8); }
void M(vec2 p,float h,inout S s){ vec2 l; vec4 b=balken(p,l); vec3 hn=normalize(Ht); float fern=sat(1.4-px*110.); vec3 c;
  if(b.y<0.){ float a=vn(l*vec2(150.,40.))*.5+vn(DR*l*vec2(40.,150.))*.5; c=mix(uC3,uC2,.35+.7*(a-.5)*fern); s.rauh=uRauh+.22; }
  else { float w=b.y*2.094+.9+(b.w-.5)*.5; vec2 n=vec2(cos(w),sin(w))*(.36+.2*b.z); float a=pow(sat(dot(normalize(vec3(n,1.)),hn)),22.),k=dot(Ht.xy,vec2(cos(w),sin(w)))/max(Ht.z,.35); float ne=ss(.40,.5,vn(vec2(l.x*60.+l.y*90.*(b.z-.5),b.z*40.)));
    float g=.34+(b.y<.5?.22:b.y<1.5?-.16:0.)+.75*k+.45*a+.22*(b.z-.5); c=mix(uC2*.55,uC1*1.22,sat(g))*(1.+(.26*(vn(p*150.+b.zw*50.)-.5)+.16*gn(p*24.+b.zw*50.)-.13*ne)*fern); s.glint=uC1*a*.55; s.rauh=uRauh+.05*b.w; float ra=ss(.0032+px,.0018,b.x); c=mix(c,uC1*1.12,ra*.35); c*=1.-.75*ss(.0022+px*.8,.0,b.x); }
  s.c=c; s.metall=1.; }` },

  bismut: { naht: GLATT, takt: '1./F_()', schatten: .080, code: /* glsl */ `
// Hohlkristalle: Die Kanten wachsen schneller als die Mitte, so entsteht eine eckige Treppe nach innen. Wer obenauf liegt, bleibt ganz, sonst ragten Splitter aus den Mulden.
float F_(){return mix(1.7,4.4,uFx);}
// x = Höhe, y = Stufe, z = Lage auf der Stufe, w = Kristall
float gRand; // Abstand zum Umriss des obersten Kristalls
vec4 stufen(vec2 p){ ZELL=floor(PER*F_()+.5); vec2 g=p*F_(),n=floor(g); vec4 o=vec4(-9,0,0,0); float rang=-99.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=n+vec2(x,y); vec3 r=h3(rz(c)+3.),u=h3(rz(c)+57.); vec2 v=g-c-.5-(r.xy-.5)*.6; float a=(r.z-.5)*.75; v=mat2(cos(a),-sin(a),sin(a),cos(a))*v; v.x*=.75+.5*u.x;
    vec2 e=abs(v); float d=max(e.x,e.y),R=.34+.29*u.y,q=e.x>e.y?(v.x>0.?0.:.5):(v.y>0.?.25:.75); float t=(R-d)/.105+q,k=floor(t),z=t-k,st=k-1.+ss(.0,.20,z); float hh=.42*u.z+(t<1.?(t-1.)*.20:-min(st,1.5+4.*u.x)*.085)+dot(v,r.yx-.5)*.24; float ra=d<R?9.+u.z:hh; if(ra>rang){ rang=ra; gRand=abs(R-d); o=vec4(hh,k,z,r.x+u.y*3.); } } return o; }
float H(vec2 p){ return stufen(p).x*.62/F_()+.0002*gn(p*40.); }
vec3 anlauf(float t){ t=fract(t)*3.; return t<1.?mix(uC1,uC2,ss(.0,1.,t)):t<2.?mix(uC2,uC3,ss(.0,1.,t-1.)):mix(uC3,uC1,ss(.0,1.,t-2.)); }
void M(vec2 p,float h,inout S s){ vec4 k=stufen(p); float t=k.w*.31+k.y*.13+.03*k.z+.38*gn(p*2.2)+.12*gn(p*8.)+.35*(1.-Vt.z); vec3 c=anlauf(t); c=mix(c,c*duenn(max(Vt.z,.2),260.+190.*fract(t))*1.6,.25);
  float w=px*F_()*10.,ka=ss(.20-w,.24,k.z)*ss(.34+w,.24,k.z); s.c=mix(c,vec3(1),.10+.55*ka)*mix(.55,1.,ss(.0,.2,k.z))*(.93+.12*vn(p*90.)); s.c*=.35+.65*ss(.0,.012+px*F_()*2.,gRand); s.metall=1.; s.rauh=uRauh+.10*ss(.3,.0,k.z); s.ao=mix(.30,1.,ss(-.45,.30,k.x))*mix(.6,1.,ss(1.,.8,k.z)); }` },

  guilloche: { naht: GLATT, takt: '1./F_()', code: /* glsl */ `
// Wie RUND, aber gleich kräftig bis an die Stoßstelle. Nur für Rauschen um null, bevor daraus Kanten werden
float rw(vec2 p){ return .7854*smoothstep(PER*.32,PER*.5,abs(umlauf(p.x))); }
vec2 rl(vec2 p,float k){ float x=umlauf(p.x); return vec2(x-PER*k*sign(x),p.y); }
#define RING(t,f,g) t g(vec2 p){ float k=rw(p); t s=t(0); int n=k>0.?2:1; for(int i=0;i<n;i++) s+=f(rl(p,float(i)))*(i==0?cos(k):sin(k)); return s; }
// Gestochene Wellenlinien um versetzte Mittelpunkte, darüber farbiger Lasurlack
float F_(){return mix(1.5,3.8,uFx);}
vec2 mitte(vec2 p){ vec2 g=p*F_(); float j0=floor(g.y/.866+.5); vec2 b=vec2(9); for(int d=-1;d<=1;d++){ float j=j0+float(d),o=.5*mod(j,2.); vec2 v=vec2(g.x-o-floor(g.x-o+.5),g.y-j*.866); if(dot(v,v)<dot(b,b)) b=v; } return b; }
float linie(vec2 b){ float r=length(b),a=atan(b.y,b.x+1e-6); return r*26.+1.15*cos(a*18.+r*5.)*ss(.04,.30,r)*step(r,.455); }
float rahmen(float r,float w){ return max(ss(.012+w,.008,abs(r-.468)),ss(.032+w,.028,r)); }
float w1(vec2 p){ return gn(p*1.6); } RING(float,w1,w1r)
float H(vec2 p){ vec2 b=mitte(p); float f=abs(fract(linie(b))-.5)*2.; return mix(f*.009*sat(2.2-px*F_()*75.),.012,rahmen(length(b),px*F_()))/F_()+.004*w1r(p); }
void M(vec2 p,float h,inout S s){ vec2 b=mitte(p-Vt.xy/Vt.z*.006); float e=.003,l=linie(b); vec2 g=vec2(linie(b+vec2(e,0))-l,linie(b+vec2(0,e))-l); g/=max(length(g),1e-4); float f=abs(fract(l)-.5)*2.,fern=sat(2.2-px*F_()*75.),r=length(b);
  vec3 k=mix(uC1*.55,uC1*1.45,mix(.6,f,fern))*mix(1.2,.72,ss(.05,.45,r))*mix(1.,.6,ss(.48,.50,r)); vec2 hx=Ht.xy/max(Ht.z,.35); float a=dot(hx,vec2(-g.y,g.x)),n=dot(hx,g); float gl=exp(-a*a*9.)*exp(-n*n*.7);
  s.c=mix(k,uC2,gl*.5); s.metall=1.; s.rauh=.30; s.an=.85; s.ad=vec2(-g.y,g.x); s.glint=mix(uC1,uC2,.5)*gl*mix(.7,f,fern); float ra=rahmen(r,px*F_()); s.c=mix(s.c,mix(uC2,uC1,.35),ra); s.an*=1.-ra; s.glint*=1.-ra*.7; s.klar=1.; s.klarR=uRauh; s.klarGlatt=.95; }` },

  tsugaru: { naht: GLATT, code: /* glsl */ `
// Wie RUND, aber gleich kräftig bis an die Stoßstelle. Nur für Rauschen um null, bevor daraus Kanten werden
float rw(vec2 p){ return .7854*smoothstep(PER*.32,PER*.5,abs(umlauf(p.x))); }
vec2 rl(vec2 p,float k){ float x=umlauf(p.x); return vec2(x-PER*k*sign(x),p.y); }
#define RING(t,f,g) t g(vec2 p){ float k=rw(p); t s=t(0); int n=k>0.?2:1; for(int i=0;i<n;i++) s+=f(rl(p,float(i)))*(i==0?cos(k):sin(k)); return s; }
// Bunte Lackschichten über getupftem Grund, plan geschliffen: Der Schliff legt die Schichten als Höhenlinien frei
float berg(vec2 p){ float f=mix(3.,7.5,uFx); vec2 q=p*f+.22*vec2(gn(p*f*1.9),gn(p*f*1.9+5.)); return .62*gn(q)+.34*gn(DR*q*1.9+3.)+.10*gn(q*4.3+9.); } RING(float,berg,bergr)
// Eine Folge von Schichten: breite dunkle und farbige, dazwischen dünne helle
vec3 folge(float x,float w){ vec3 d=uC1*.05+.004,k=d; 
  #define B(a,c) k=mix(k,c,ss(a-w,a+w,x));
  B(.20,uC2) B(.27,uC1) B(.50,uC1*.45) B(.56,uC2) B(.61,uC3) B(.74,mix(uC2,vec3(.9),.45)) B(.79,uC3*.35) B(.88,uC1) B(.97,d) return k; }
float w1(vec2 p){ return gn(p*1.5); } RING(float,w1,w1r)
float H(vec2 p){ return .003*w1r(p); }
void M(vec2 p,float h,inout S s){ vec2 q=p-Vt.xy/Vt.z*.003; float t=bergr(q)*2.6+.35; vec3 k=folge(fract(t),.008+px*7.); k*=.92+.14*vn(q*40.);
  vec3 r=h3(q*170.); float fern=sat(1.6-px*170.); s.glint=uC2*step(.90,r.z)*pow(sat(dot(normalize(vec3((r.xy-.5)*.8,1.)),normalize(Ht))),50.)*fern;
  s.c=k; s.rauh=.5; s.klar=1.; s.klarR=uRauh; s.huelle=.12; }` },

  filigran: { naht: GLATT, takt: '1./N_()', code: /* glsl */ `
// Wie RUND, aber gleich kräftig bis an die Stoßstelle. Nur für Rauschen um null, bevor daraus Kanten werden
float rw(vec2 p){ return .7854*smoothstep(PER*.32,PER*.5,abs(umlauf(p.x))); }
vec2 rl(vec2 p,float k){ float x=umlauf(p.x); return vec2(x-PER*k*sign(x),p.y); }
#define RING(t,f,g) t g(vec2 p){ float k=rw(p); t s=t(0); int n=k>0.?2:1; for(int i=0;i<n;i++) s+=f(rl(p,float(i)))*(i==0?cos(k):sin(k)); return s; }
// Glasstäbe mit eingedrehten Fäden, schräg nebeneinander verschmolzen. Jeder Faden ist eine Schraubenlinie: vorn hell, hinten gedämpft.
float N_(){return mix(3.6,10.,uFx);}
vec2 stab(vec2 p){ return vec2((p.x+.42*p.y)*N_(),(p.y-.42*p.x)*N_()); }
float w1(vec2 p){ return gn(p*1.7); } RING(float,w1,w1r) float w2(vec2 p){ return gn(p*1.4); } RING(float,w2,w2r)
float H(vec2 p){ float a=fract(stab(p).x)*2.-1.; return .055*sqrt(max(0.,1.-a*a*.92))/N_()+.004*w1r(p); }
float strich(float x,float w,float w0){ float d=abs(fract(x)-.5); return ss(w+w0,w-w0,.5-d)*sat(1.6-w0*3.); }
// n Fäden auf dem Mantel mit Radius R: x = vorn, y = hinten
vec2 wendel(float a,float y,float R,float n,float w,float e){ float s=a/R; if(abs(s)>1.) return vec2(0); float f=asin(clamp(s,-1.,1.))/6.283185,k=e*n/(6.283185*R*max(.22,sqrt(max(0.,1.-s*s)))); return vec2(strich((f+y)*n,w,k),strich((.5-f+y)*n,w,k)); }
void M(vec2 p,float h,inout S s){ float N=N_(); ZELL=floor(PER*N+.5); vec2 g=stab(p),z=rz(vec2(floor(g.x),0.)); g.y+=.42*(floor(g.x)-z.x); float a=fract(g.x)*2.-1.,e=px*N*2.2; vec3 r=h3(z+5.); float art=mod(z.x,2.)<.5?0.:r.x<.5?1.:2.;
  a-=Vt.x/Vt.z*.10*(1.-a*a); float y=g.y*.30+r.y,vorn=0.,hint=0.,gold=0.,se=1.;
  if(art<.5){ vec2 f=wendel(a,y,.84,10.,.17,e); vorn=f.x; hint=f.y; gold=ss(.10+e,.10,abs(a)); }
  else if(art<1.5){ float t=y*6.283185*1.1,c=sin(t),b=a/(abs(c)<.03?.03:c); float in_=ss(.86+e/max(abs(c),.1),.86,abs(b)); vorn=in_*strich(b*3.5+.5,.27,e*1.75/max(abs(c),.12))*(.62+.38*cos(t)*sign(b)); vec2 f=wendel(a,y*1.1+.25,.90,2.,.045,e); gold=f.x; hint=f.y*.6; }
  else { vec2 f=wendel(a,-y*1.25,.88,4.,.21,e),i=wendel(a,y*1.6,.42,3.,.24,e); vorn=f.x; hint=max(f.y,i.y); gold=i.x*(1.-f.x); }
  float ra=sqrt(max(0.,1.-a*a)),kl=ss(1.,.86,abs(a)); vec2 q=lage2(p); float li=.42+.55*ss(-.6,.7,q.y+.5*a+Lt.x*.3)+.35*w2r(p);
  vec3 glas=uC1*(.30+.95*li)*(.45+.75*ra); vec3 k=mix(glas,mix(uC1,uC2,.40)*.75,hint*.85); k=mix(k,uC3,gold); k=mix(k,uC2,vorn); k*=mix(.42,1.,kl);
  s.c=k*.62; s.eigen=k*(.26+.20*Lt.z)*(.3+.7*uKey); s.rauh=.35; s.f0=.05; s.klar=1.; s.klarR=uRauh; s.huelle=.4; }` },

  kammzug: { naht: GLATT, takt: '2./N_()', code: /* glsl */ `
// Wie RUND, aber gleich kräftig bis an die Stoßstelle. Nur für Rauschen um null, bevor daraus Kanten werden
float rw(vec2 p){ return .7854*smoothstep(PER*.32,PER*.5,abs(umlauf(p.x))); }
vec2 rl(vec2 p,float k){ float x=umlauf(p.x); return vec2(x-PER*k*sign(x),p.y); }
#define RING(t,f,g) t g(vec2 p){ float k=rw(p); t s=t(0); int n=k>0.?2:1; for(int i=0;i<n;i++) s+=f(rl(p,float(i)))*(i==0?cos(k):sin(k)); return s; }
// Aufgeschmolzene Fäden, mit dem Haken abwechselnd nach oben und unten gekämmt. Der Zinndampf legt einen Lüster darüber.
float N_(){return mix(3.,8.,uFx);}
vec2 weich(vec2 p){ return vec2(.034,.075)*vec2(gn(p*2.6),gn(p*1.9+7.)); }
// Höhe im Fadenfeld: spitz, wo der Haken lief, dazwischen bogenförmig nachgezogen
float zug(vec2 p){ p+=RUND(weich,p); float x=p.x*N_()*.5,d=abs(fract(x)-.5)*2.,k=1.-exp(-4.2*d),l=1.-exp(-4.2*(1.-d)); return p.y+(k-l)*(.80/N_()); }
float w1(vec2 p){ return .0045*gn(p*1.7)+.0007*gn(p*9.); } RING(float,w1,w1r) float w2(vec2 p){ return gn(p*3.1+4.); } RING(float,w2,w2r) float w3(vec2 p){ return gn(p*9.); } RING(float,w3,w3r)
vec3 w4(vec2 p){ return vec3(gn(p*1.5+2.),gn(p*1.3+9.),gn(p*2.2+5.)); } RING(vec3,w4,w4r)
float H(vec2 p){ return w1r(p); }
void M(vec2 p,float h,inout S s){ vec2 q=p-Vt.xy/Vt.z*.006; float N=N_(),y=zug(q),D=N*2.1,v=y*D,e=min(.5,px*D*3.2),j=floor(v),f=fract(v); vec3 r=h3(vec2(j,4.));
  float g=.07+.24*r.x*r.x+.12*w2r(q)*r.y+.03*w3r(q)+.05,fa=ss(g+.05+e,g-.03-e,abs(f-.5)); // Faden
  float fein=vn(vec2(v*9.,lx(q.x)*2.))*.6+vn(vec2(v*23.,3.))*.4; vec3 wo=w4r(q); vec2 hx=Ht.xy/max(Ht.z,.35);
  float gl=exp(-dot(hx,hx)*.9),nm=235.+60.*wo.x+40.*fein+60.*(1.-Vt.z)+30.*dot(hx,vec2(.6,.8)); vec3 fi=duenn(max(Vt.z,.2),nm),fu=duenn(max(Vt.z,.2),nm+175.+130.*wo.y+70.*f);
  vec3 gr=mix(uC1*(.55+.6*fein),mix(uC3,vec3(lum(uC3)*1.2),.25)*(.15+1.6*fu),sat(.50+.45*wo.z)),fd=uC2*(.62+.42*fein)*mix(vec3(1),.45+1.1*fi,.30);
  float rand=ss(.0,.10+e,abs(abs(f-.5)-g)); vec3 k=mix(gr,fd,fa)*mix(.62,1.18,rand);
  s.c=k; s.metall=mix(.72,.86,fa); s.rauh=mix(.30,.24,fa)+.08*fein; s.glint=mix(uC3*fu,uC2*fi,fa)*gl*(.12+.30*fein); s.klar=.8; s.klarR=uRauh; }` },

  kobaltranke: { naht: GLATT, takt: '1./F_()', code: /* glsl */ `
// Mit dem Pinsel gemalte Ranken: Jede Spirale läuft in eine Blüte, benachbarte Spiralen berühren sich und bilden ein endloses Netz
float F_(){return mix(1.7,4.6,uFx);}
vec2 hand(vec2 p){ return .010*vec2(gn(p*5.),gn(p*5.+7.))+.0022*vec2(gn(p*23.),gn(p*23.+3.)); }
vec4 feld(vec2 p){ ZELL=floor(PER*F_()+.5); vec2 g=p*F_(),e=vec2(1.,1.7320508); vec2 a=floor(g/e)+.5,b=floor(g/e-.5)+1.; vec2 u=g-a*e,v=g-b*e; return dot(u,u)<dot(v,v)?vec4(u,rz(vec2(a.x-.5,a.y*2.))):vec4(v,rz(vec2(b.x-1.,b.y*2.+31.))); }
float H(vec2 p){ return .007*fbm(p*2.+2.,2)+.0002*gn(p*46.); }
// Blatt mit Spitze: x = Umriss, y = Füllung, z = Mittelrippe
vec3 blatt(vec2 u,float L,float B,float e){ float t=u.x/L; if(t<0.||t>1.) return vec3(0); float w=B*sin(PI*pow(t,.72))*(1.-.35*t),d=abs(u.y)-w; return vec3(ss(.011+e,.004,abs(d+.004)),ss(e,-e,d),ss(.007+e,.002,abs(u.y))*ss(1.,.7,t)); }
void M(vec2 p,float h,inout S s){ vec2 q=p-Vt.xy/Vt.z*.008; q+=RUND(hand,q); float F=F_(),e=px*F*1.1; vec4 k=feld(q); vec3 r=h3(k.zw+7.); float l=length(k.xy),dir=r.z<.5?1.:-1.,an=atan(k.y*dir,k.x);
  float lin=0.,fl=0.; float t=fract(an/6.283185+floor(r.x*6.)/6.); // 0..1 einmal um die Blüte
  float R=.485-.275*ss(.62,1.03,t),st=ss(.013+e,.004,abs(l-R)-.009*sin(t*PI)+.006*ss(.08,.0,t)); lin=st*ss(.0,.01,t);
  // Blätter an der Ranke: innen dicht, außen eins je Zwickel, wo drei Spiralen zusammenkommen
  for(int i=0;i<2;i++){ float m=i==0?8.:6.,o=t*m,j=floor(o); if(j>(i==0?5.:3.)) continue; float sg=i==0?-1.:1.,a0=(j+(i==0?.06:.24))/m,R0=.485-.275*ss(.62,1.03,a0); vec2 u=vec2((t-a0)*6.283185*R0,(l-R0)*sg); float w=i==0?.80:.60; u=mat2(cos(w),-sin(w),sin(w),cos(w))*u; float L=i==0?.200:.160; vec3 b=blatt(u,L*(.85+.3*h3(k.zw+j).y),i==0?.044:.034,e); lin=max(lin,max(b.x,b.z*.8)); fl=max(fl,b.y*(.45+.35*u.y/.03)); }
  // Blüte: drei Kränze, von hinten nach vorn
  float n=5.+floor(r.y*3.),wob=0.; for(int i=0;i<3;i++){ float fi=float(i),R1=i==0?.256:i==1?.178:.098,c=(an*n/6.283185+fi*.5+r.x),pe=abs(fract(c)-.5)*2.; float ro=R1*(1.-.30*pe*pe*pe+.045*cos(c*6.283185*3.)*(1.-pe)); float d=l-ro; float in_=ss(e,-e,d); lin*=1.-in_; fl*=1.-in_;
    float x=l/ro; fl=max(fl,in_*(i==0?.30+.55*ss(.95,.55,x):i==1?.14+.60*ss(.95,.45,x):.55)); lin=max(lin,ss(.010+e,.003,abs(d+.004))); lin=max(lin,in_*ss(.10,.02,(1.-pe)*l*3.)*ss(.45,.7,x)*.9); lin=max(lin,in_*.45*ss(.35,.1,abs(fract(c*5.)-.5))*ss(.96,.6,x)*ss(.35,.6,x)*sat(1.5-e*40.)); }
  lin=max(lin,ss(.030+e,.022,l)); fl*=1.-ss(.05,.042,l)*.8;
  // Dreipunkt in den Zwickeln
  { vec2 a=abs(k.xy); vec2 c1=vec2(0.,.57735),c2=vec2(.5,.288675); vec2 d=dot(a-c1,a-c1)<dot(a-c2,a-c2)?a-c1:a-c2; lin=max(lin,ss(.022+e,.013,length(d))); }
  // Pinsel: Farbe sammelt sich, blutet leicht in die Glasur aus und brennt an dicken Stellen schwarz durch
  float w=.5+.8*fbm(q*9.+4.,3),ti=sat(lin*(.80+.30*w)+fl*(.62+.55*w)); vec3 po=uC2*(.97+.05*gn(q*2.)); vec3 k1=mix(po,mix(uC2,uC1,.72),ss(.02,.45,ti)); k1=mix(k1,uC1,ss(.40,.80,ti)); k1=mix(k1,uC3,ss(.80,1.10,ti+.35*ss(.55,.8,vn(q*60.))*lin)*.85); 
  s.c=k1; s.rauh=.5; s.klar=1.; s.klarR=uRauh; s.f0=.03; s.huelle=.18; }` },

  raku: { naht: WEICH(0.04), takt: '2./D_()', code: /* glsl */ `
// Rotglühend aus dem Ofen in Sägespäne: Der Rauch färbt Risse und nackten Ton schwarz, wo Sauerstoff fehlte, schlägt Kupfer als Lüster aus
// Die feinen Risse werden nur gerechnet, wo sie vorkommen, das spart Zeit.
float D_(){return 5.;}
float decke0(vec2 p){ return gn(p*vec2(1.7,1.3)+11.)+.30*gn(p*4.3); }
// Hinten gehen Anfang und Ende schon im Rauschen ineinander über, vor jeder Kante. Die Wurzel hält den Kontrast.
float deckeR(vec2 p){ float x=umlauf(p.x),w=.5*ss(.36,.5,abs(x)/PER); float v=float(0); for(int i=0;i<(w>0.?2:1);i++) v+=(i==0?1.-w:w)*decke0(vec2(x-float(i)*PER*sign(x),p.y)); return v/sqrt(1.-2.*w*(1.-w)); }
float decke(vec2 p){ return .29+deckeR(p); }
float brand0(vec2 p){ return gn(p*1.5+3.)+.5*gn(p*3.3+9.)+.30*(vn(p*10.)-.5); }
float brand(vec2 p){ float x=umlauf(p.x),w=.5*ss(.36,.5,abs(x)/PER); float v=float(0); for(int i=0;i<(w>0.?2:1);i++) v+=(i==0?1.-w:w)*brand0(vec2(x-float(i)*PER*sign(x),p.y)); return v/sqrt(1.-2.*w*(1.-w)); }
float korn_(vec2 p){ return vn(p*21.); }
float kornR(vec2 p){ float x=umlauf(p.x),w=.5*ss(.36,.5,abs(x)/PER); float v=float(0); for(int i=0;i<(w>0.?2:1);i++) v+=(i==0?1.-w:w)*korn_(vec2(x-float(i)*PER*sign(x),p.y)); return v; }
vec2 zug(vec2 p){ return vec2(vn(p*5.+3.),vn(p*5.+2.)); }
vec2 zugR(vec2 p){ float x=umlauf(p.x),w=.5*ss(.36,.5,abs(x)/PER); vec2 v=vec2(0); for(int i=0;i<(w>0.?2:1);i++) v+=(i==0?1.-w:w)*zug(vec2(x-float(i)*PER*sign(x),p.y)); return v; }
vec2 biegen(vec2 p){ return .055*vec2(gn(p*3.1),gn(p*3.1+7.7))+.020*(vec2(vn(p*15.),vn(p*15.+3.))-.5); }
vec2 biegenR(vec2 p){ float x=umlauf(p.x),w=.5*ss(.36,.5,abs(x)/PER); vec2 v=vec2(0); for(int i=0;i<(w>0.?2:1);i++) v+=(i==0?1.-w:w)*biegen(vec2(x-float(i)*PER*sign(x),p.y)); return v; }
float H(vec2 p){ float g=decke(p); return .0085*ss(-.03,.07,g)+.0045*g; }
void M(vec2 p,float h,inout S s){ vec4 a,b; vec2 mr; float g=decke(p)+.06*(kornR(p)-.5),D=ss(-px,.012+px,g); vec2 q=p-Vt.xy/Vt.z*.007*D; float f=brand(q);
  vec2 z=q+biegenR(q),zu=zugR(q); float br=.55+.9*zu.x,e=px*D_(); ZELL=floor(PER*D_()+.5); a=vor(z*D_(),.92,mr); 
  float r1=1.-ss(.009*br,.026*br+e,a.x),r2=ss(.35,.6,vn(q*2.6+1.)); if(r2>0.){ ZELL=floor(PER*D_()*2.4+.5); b=vor(z*ZELL/PER+4.7,.95,mr); r2*=1.-ss(.008*br,.034*br+e*2.4,b.x); } float rauch=ss(.15,.0,a.x)*(.15+.6*vn(q*9.));
  float lu=ss(-.34,.36,f+(uFx-.5)*1.15+.10*(h3(a.zw+2.).x-.5)); lu=max(lu,ss(.30,.02,g)); // am Rand reduziert die Glasur zuerst
  // Lüster: aussen blauviolett angelaufen, innen blankes Kupfer
  float saum=ss(.06,.42,lu)*ss(1.,.55,lu),korn=.6*vn(DR*q*31.)+.4*vn(DR*DR*q*67.); vec3 fi=duenn(max(Vt.z,.25),470.-185.*lu+90.*zu.y-45.-70.*(1.-Vt.z)); vec3 m=uC2*(.62+.45*korn)*mix(vec3(1),.45+1.1*fi,.35); fi=mix(vec3(lum(fi)),fi,.78); m=mix(m,fi*(.65+.45*korn),saum*.66);
  vec3 gk=uC1*(.72+.55*vn(q*4.))*(.92+.16*h3(a.zw+5.).x); float me=ss(.05,.38,lu); vec3 k=mix(gk,m,me); k=mix(k,uC3,sat(max(max(r1,r2*.85),rauch*.8)));
  float asche=vn(DR*p*44.)*.6+vn(p*130.)*.4; vec3 t=mix(uC3*.8,vec3(lum(uC3)+.07),asche*asche); s.c=mix(t,k,D); s.metall=me*D*(1.-max(r1,r2))*.9; s.rauh=mix(.85,mix(.4,.20+.16*korn,me),D); s.f0=.04; s.klar=D*mix(1.,.5,me); s.klarR=uRauh; s.huelle=.1; }` },


  zopf: { naht: GLATT, takt: 'B_()', schatten: .045, code: /* glsl */ `
float B_(){return mix(.66,.32,uFx);}
// Eine rechte Masche: zwei schräge Schenkel, die sich zum V treffen. q = quer (-1..1), l = Reihe
float masche(float q,float l){ float a=abs(q),m=fract(l-a*.75)*2.-1.,b=a*2.-1.; return sqrt(max(0.,1.-m*m*.96))*(1.-.75*b*b); }
// Strang: d = quer, z = Höhe im Geflecht, l = Bogenlänge, damit die Maschen auch in den Kurven gleich groß bleiben
void strang(float d,float z,float n,float l,float id,inout vec4 o){ if(d*d>=1.) return; float r=sqrt(1.-d*d),q=n>1.?abs(d)*2.-1.:d,h=z+r*.8+.52*masche(q,l)*(.35+.65*r); if(h>o.x) o=vec4(h,q,l,id); }
// x = Höhe, y = quer in der Masche, z = Reihe, w = Kennung
vec4 strick(vec2 p){ vec2 g=p/B_(); float i=floor(g.x),u=g.x-i-.5,l=g.y*10.5; vec4 o;
  { float c=u*10.+.5,k=floor(c),q=(c-k)*2.-1.,e=l*1.15+.5*mod(k,2.)+.30*q*q,m=fract(e)*2.-1.; o=vec4(-1.+.55*sqrt(max(0.,1.-m*m))*(1.-.45*q*q),q,e,3.); }
  float t=g.y*5.6; for(int k=0;k<3;k++){ float a=t+float(k)*2.0944,si=sin(a),co=cos(a),dc=.162*5.6*co; strang((u-.162*si)/(.112*sqrt(1.+dc*dc*.8)),.95*si*co,2.,8.*(g.y*1.41+.0735*si*co+dc*(u-.162*si)),float(k),o); }
  float v=u-sign(u)*.5; t=g.y*9.; for(int k=0;k<2;k++){ float a=t+float(k)*PI,si=sin(a),co=cos(a),dc=.045*9.*co; strang((v-.045*si)/(.056*sqrt(1.+dc*dc)),.45*co-.40,1.,11.*(g.y*1.08+.0091*si*co+dc*(v-.045*si)),float(k)+5.,o); }
  return o; }
float H(vec2 p){ return strick(p).x*.066*B_()+.006*gn(p*1.8); }
void M(vec2 p,float h,inout S s){ vec4 o=strick(p); float fern=sat(1.4-px*110.); float t=sat(o.x*.42+.42); vec2 g=p/B_();
  // Gezwirntes Garn: Drall quer zum Schenkel, dazu einzelne Fasern
  float a=fract(o.z-abs(o.y)*.75),dr=sin((a*2.4+abs(o.y)*2.6)*PI*2.),fa=vn(DR*p*vec2(420.,110.))*.55+vn(p*DR*vec2(420.,110.))*.45;
  vec3 k=mix(uC1,uC2,ss(.35,1.,t)); k=mix(mix(uC3,uC1,.80),k,ss(.0,.55,t)); k*=1.+fern*(.09*dr+.34*(fa-.5)); k*=.93+.12*vn(p*9.); k*=mix(.62,1.,o.w==3.?1.:ss(.02,.45,masche(o.y,o.z)));
  s.c=k*.88; s.rauh=uRauh; s.f0=.025; s.ao=mix(.62,1.,ss(.0,.6,t)); s.flor=.15; s.florC=uC2; s.huelle=.30; }` },

  stickerei: { naht: GLATT, takt: '1./D_()', code: /* glsl */ `
float D_(){return mix(1.5,3.4,uFx);}
struct St{ float art,h,rand; vec2 ri; float ton,id; }; // art: 0 Grund, 1 Blatt, 2 Blütenblatt, 3 Knötchen
// Chrysanthemen in drei Kränzen, die obere Blüte deckt die untere. Jede Hälfte eines Blattes hat ihre eigene Stichrichtung
St stich(vec2 p){ float D=D_(); ZELL=floor(PER*D+.5); vec2 g=p*D,n=floor(g); St o=St(0.,0.,1.,vec2(1,0),0.,0.); float best=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=n+vec2(x,y); vec3 r=h3(rz(c)+11.); vec2 v=g-c-.5-(r.xy-.5)*.42; float l=length(v),R=.47+.14*r.z; if(l>R*1.62||best>10.+r.z) continue; float an=atan(v.y,v.x)+r.x*6.;
    if(l<R*.15){ best=10.+r.z; o=St(3.,.055,1.,vec2(1,0),0.,r.y); continue; }
    bool zu=false; for(int k=0;k<3;k++){ float K=float(k),m=k==0?9.:k==1?13.:16.,Rk=R*(k==0?.46:k==1?.74:1.); float a=an*m/6.283185+K*.37,i=floor(a),f=a-i-.5; float e=Rk*(1.-.75*f*f-1.6*f*f*f*f)-l; if(e<0.) continue;
      float se=(.5-abs(f))*6.283185*l/m,b=min(se,e*.8); float w=(i+.5-K*.37)*6.283185/m-r.x*6.+(f>0.?-.42:.42); best=10.+r.z; o=St(2.,.030*(2.-K)*.6+.36*sqrt(max(b,0.)*.05),b,vec2(cos(w),sin(w)),l/Rk,r.y+i*.13+K*.31); zu=true; break; }
    if(zu||best>r.z+1.) continue;
    { float a=an*5./6.283185,i=floor(a),w=(i+.5)*6.283185/5.-r.x*6.; vec2 d=vec2(cos(w),sin(w)); float X=dot(v,d)/R,Y=dot(v,vec2(-d.y,d.x))/R+.35*(X-1.)*(X-1.)-.03; float B=.21*sqrt(sat((X-.6)*1.6))*sat((1.55-X)*1.7)-abs(Y); if(B>0.){ best=r.z+1.; float u=w+(Y>0.?.75:-.75); o=St(1.,.30*sqrt(B*R*.05),B*R,vec2(cos(u),sin(u)),X-.6,r.y+i*.2); } } }
  return o; }
float H(vec2 p){ St o=stich(p); return o.h*.55/D_()+(o.art>2.5?.010/D_()*abs(sin(p.x*D_()*70.)*sin(p.y*D_()*70.)):0.)+.012*gn(p*1.5); }
void M(vec2 p,float h,inout S s){ St o=stich(p); float D=D_(),fern=sat(1.5-px*170.); vec2 q=vec2(-o.ri.y,o.ri.x); float a=dot(p,q),b=dot(p,o.ri); float fa=vn(vec2(a*260.,b*5.+o.id*40.))*.6+vn(vec2(a*110.,b*9.+o.id*9.))*.4;
  vec3 k; if(o.art<.5){ k=uC1*(.75+.5*vn(p*vec2(12.,300.))*fern); s.rauh=uRauh+.08; }
  else if(o.art<1.5) { k=uC1*uC3; k=vec3(sqrt(max(k.r,0.)),sqrt(max(k.g,0.)),sqrt(max(k.b,0.)))*vec3(.62,1.2,.75)+.004; k=max(mix(vec3(1),k/lum(k),1.7),vec3(.05)); k=mix(k,uC3/lum(uC3),.18+.3*fract(o.id*7.))*(.13+.14*o.ton); }
  else if(o.art<2.5) k=mix(uC2*uC2*.45,mix(uC2,vec3(1),.10+.15*fract(o.id*3.)),ss(.30,1.05,o.ton+.25*(fa-.5)));
  else k=uC3;
  float go=o.art>.5&&o.art<2.5?1.-ss(.010+px*D*.3,.020+px*D,o.rand):o.art>2.5?1.:0.;
  k*=1.+fern*.9*(fa-.5)*step(.5,o.art); k=mix(k,uC3*(.75+.4*sin((p.x+p.y)*420.)*fern),go);
  s.c=k; s.metall=mix(.72,1.,go); s.rauh=uRauh; s.an=.92*(1.-go); s.ad=o.ri; s.flor=.08*(1.-go); s.florC=k; s.huelle=.25; }` },

  geflecht: { naht: GLATT, takt: '2./D_()', schatten: .035, code: /* glsl */ `
float D_(){return mix(4.,10.,uFx);}
// Wiener Achteckgeflecht: Paare längs und quer, dazu zwei Schrägen. d = Lage quer in den vier Rohren (-1..1), Rückgabe = ihre Höhen
vec4 rohre(vec2 p,out vec4 d){ vec2 g=p*D_(),n=floor(g+.5),e=g-n,a=abs(e),w=sin(e*PI/.19)*(1.-smoothstep(vec2(.13),vec2(.24),a)); float z=.62*(cos(g.x*2.*PI)-cos(g.y*2.*PI));
  d=vec4((a-.095)/.078,(fract(vec2(g.x+g.y,g.x-g.y))-.5)*8.62); vec4 k=max(vec4(0),1.-d*d); return .75*vec4(sqrt(k.x),sqrt(k.y),sqrt(k.z),sqrt(k.w))+vec4(.6*sign(e.x)*w.y,-.6*sign(e.y)*w.x,z,-z)-9.*step(vec4(1),abs(d)); }
float H(vec2 p){ vec4 d,r=rohre(p,d); return max(max(max(r.x,r.y),max(r.z,r.w)),-3.2)*.052/D_()+.006*gn(p*1.6); }
void M(vec2 p,float h,inout S s){ vec4 d,r4=rohre(p,d); float z=max(max(r4.x,r4.y),max(r4.z,r4.w)),fern=sat(1.5-px*110.); ZELL=floor(PER*D_()+.5); vec2 g=p*D_(),n=floor(g+.5),v=sign(g-n)*.5;
  // o = quer im Rohr, Länge, Kennung, Richtung des obersten Rohrs
  vec4 o=z==r4.x?vec4(d.x,g.y,rz(n).x*2.+v.x,0.):z==r4.y?vec4(d.y,g.x*floor(ZELL*.17+.5)/(ZELL*.17),n.y*2.+v.y+300.,1.):z==r4.z?vec4(d.z,g.y*1.41,rz(vec2(floor(g.x+g.y),0)).x+600.,2.):vec4(d.w,g.y*1.41,rz(vec2(floor(g.x-g.y),0)).x+900.,3.);
  if(z<-3.2){ vec2 t=p*150.; s.c=uC3*(.8+.35*fern*sin(t.x)*sin(t.y)); s.rauh=.9; s.f0=.02; s.ao=.6; }
  else {
  vec3 r=h3(vec2(o.z*2.,o.w)); float fa=vn(vec2(o.x*9.+r.x*50.,o.y*2.2))*.6+vn(vec2(o.x*22.+r.y*50.,o.y*4.))*.4,kn=exp(-pow(abs(fract(o.y*.17+r.z)-.5)*34.,2.));
  vec3 k=mix(uC1,uC2,sat(.15+.6*r.x+.7*(fa-.5)*fern))*(.86+.24*r.y); k*=1.-.35*kn; k*=mix(.55,1.,ss(1.,.72,abs(o.x)));
  s.c=k; s.rauh=.5; s.f0=.04; s.ao=mix(.45,1.,ss(-.8,.6,z)); s.klar=.85; s.klarR=uRauh+.06*fa; s.huelle=.12; } }` },

  zellige: { naht: GLATT, takt: '1./F_()', schatten: .012, code: /* glsl */ `
// Handgeschlagene Kacheln: jede in ihrem Feld etwas verdreht, verkantet und verschieden groß. So braucht es keine Nachbarn und bleibt billig.
float F_(){return mix(5.5,15.,uFx);}
// Rückgabe: Abstand zum Kachelrand (innen positiv), v = Lage auf der Kachel, z = Kachel
float kachel(vec2 p,out vec2 v,out vec2 z){ ZELL=floor(PER*F_()+.5); vec2 g=p*F_(),n=floor(g); z=rz(n); vec3 r=h3(z+3.),u=h3(z+91.); v=g-n-.5-(r.xy-.5)*.045; v+=(r.z-.5)*.10*vec2(-v.y,v.x);
  vec2 e=vec2(.482)-.030*u.xy+(u.yz-.5)*.055*v.yx-abs(v)-.011*abs(gn(v*7.+z*5.3))-.018*max(0.,gn(v.yx*3.3+z*3.1)); return .055-length(max(.055-e,0.))+max(min(e.x,e.y)-.055,0.); }
vec2 kipp(vec2 z){ vec2 r=h3(z+17.).xy-.5; return r*(.22+.34*h3(z+29.).x); }
float H(vec2 p){ vec2 v,z; float d=kachel(p,v,z); float o=.075+dot(v,kipp(z))+.040*gn(v*1.35+z*7.3)-.045*dot(v,v); return mix(.0,o-.05*(1.-ss(.0,.085,d)),ss(-.012,.016,d))/F_(); }
void M(vec2 p,float h,inout S s){ vec2 v,z; float d=kachel(p,v,z),w=px*F_(); vec3 r=h3(z+41.),u=h3(z+67.);
  // Jede Kachel kommt mit eigener Farbe aus dem Ofen, dazu läuft die Glasur in Wolken und sammelt sich in Mulden
  float wo=.5+.5*fbm(v*1.7+z*4.7,3),t=sat(r.x*r.x*r.x*.95+.50*(wo-.5)); vec3 k=mix(uC1,uC2,t); k*=mix(.40,1.25,ss(.0,.85,r.y+.35*(wo-.4)))*(.92+.16*u.x); k=mix(k,k*k*1.8,.25+.45*u.y);
  k*=.95+.08*vn(v*26.+z*3.); float rand=ss(.075,.0,d); k=mix(k,mix(k,uC2,.35),rand*.6);
  // Abgeplatzte Kanten zeigen den Scherben
  float ab=ss(.012+w,.004,d-.034*ss(.12,.55,gn(v*5.+z*9.1)+.35*(u.z-.5))); vec3 ton_=mix(uC3,vec3(.60,.42,.30),.62)*(.75+.4*vn(v*40.+z)); 
  float fu=ss(.004+w*.7,-.004-w*.7,d),gl=(1.-ab)*(1.-fu);
  s.c=mix(mix(k,ton_,ab),uC3*(.75+.5*vn(p*140.)),fu); s.rauh=mix(.9,.42,gl); s.f0=mix(.02,.045,gl); s.ao=mix(.55,1.,ss(-.03,.05,d)); s.klar=gl; s.klarR=uRauh; s.huelle=.12*gl; s.eigen=k*k*.10*gl*uKey;
  s.glint=mix(k,vec3(1),.25)*gl*pow(sat(dot(normalize(vec3(-kipp(z)*1.6,1.)),normalize(Ht))),50.)*.55; }` },

  goldmosaik: { naht: GLATT, takt: '1./F_()', schatten: .010, code: /* glsl */ `
// Glassteinchen in geschwungenen Reihen. Die Reihen sind Höhenlinien eines Feldes aus Wellen, die ganzzahlig um den Körper laufen.
float F_(){return mix(10.,24.,uFx);}
// x = Feld, yz = seine Steigung
vec3 fluss(vec2 p){ float k1=6.283185/PER*max(1.,floor(PER*1.15+.5)),k2=6.283185/PER*max(1.,floor(PER*.58+.5)); float a=k1*p.x+1.7*p.y+.6,b=k2*p.x-2.1*p.y+2.; float A=.55/k1,B=.42/k2;
  return vec3(p.y+A*sin(a)+B*sin(b),A*k1*cos(a)+B*k2*cos(b),1.+A*1.7*cos(a)-B*2.1*cos(b)); }
float fuge(vec2 c){ return .34*h3(rz(c)+7.).x; }
// Rückgabe: Abstand zum Steinrand; v = Lage auf dem Stein, z = Stein. Von jedem Punkt geht es senkrecht zur Reihenmitte, darum stehen die Stoßfugen immer quer zur Reihe.
float stein(vec2 p,out vec2 v,out vec2 z){ float F=F_(); ZELL=floor(PER*F+.5); vec3 f=fluss(p); float l=length(f.yz),y=f.x*F,j=floor(y),d=(y-j-.5)/l; vec2 q=p*F-d*f.yz/l; float x=q.x+h3(vec2(j,5.)).x,i=floor(x);
  float a=i+fuge(vec2(i,j)),b=i+1.+fuge(vec2(i+1.,j)); if(x<a){ i-=1.; b=a; a=i+fuge(vec2(i,j)); } z=rz(vec2(i,j)); float c=l/max(abs(f.z),.35); v=vec2((x-.5*(a+b))*c,d); vec3 r=h3(z+3.); v+=(r.x-.5)*.10*vec2(-v.y,v.x);
  vec2 e=vec2(.5*(b-a)*c,.5/l)-.040-.03*r.yz-abs(v); return .07-length(max(.07-e,0.))+max(min(e.x,e.y)-.07,0.); }
vec2 kipp(vec2 z){ return (h3(z+17.).xy-.5)*.62; }
float H(vec2 p){ vec2 v,z; float d=stein(p,v,z); return mix(0.,.20+dot(v,kipp(z))-.07*(1.-ss(.0,.12,d)),ss(-.02,.03,d))/F_(); }
void M(vec2 p,float h,inout S s){ vec2 v,z; float d=stein(p,v,z),w=px*F_(); vec3 r=h3(z+41.),u=h3(z+67.);
  float b=mod(z.y,13.),n=floor(z.y/13.); float art=b<8.?0.:b<9.?1.:b<11.?2.:b<12.?1.:0.; if(r.z>.95) art=art>.5?0.:1.;
  float go=step(art,.5); vec3 k=go>.5?uC1*mix(vec3(.80,.68,.55),vec3(1.22,1.20,1.15),r.x):(art<1.5?uC2:uC3)*(.55+.9*r.x);
  k*=.86+.28*vn(v*5.+z*3.3); float fu=ss(.012+w*.7,-.012-w*.7,d);
  s.c=mix(k,mix(uC3,vec3(.16,.12,.09),.8)*(.7+.5*vn(p*150.)),fu); s.metall=go*(1.-fu); s.rauh=mix(mix(.35,.22,go),.95,fu); s.ao=mix(.5,1.,ss(-.05,.08,d)); s.klar=1.-fu; s.klarR=uRauh; s.eigen=k*mix(.12,.07,go)*(1.-fu)*uKey;
  s.glint=k*go*(1.-fu)*pow(sat(dot(normalize(vec3(-kipp(z),1.)),normalize(Ht))),70.)*1.5; }` },

  steppleder: { naht: GLATT, takt: '1./F_()', schatten: .030, code: /* glsl */ `
// Weiches Leder, in hohen Rauten auf Watte gesteppt. Schräg verschiebt ein Umlauf beide Richtungen um gleich viele Rauten, darum geht es immer auf.
float F_(){return mix(3.,7.,uFx);}
// f = Lage in der Raute (0..1), z = Raute, dieselbe nach einem Umlauf
vec2 raute(vec2 p,out vec2 z){ float N=floor(PER*F_()+.5); vec2 g=vec2(p.x+p.y*.74,p.y*.74-p.x)*F_(),n=floor(g); float b=n.x-n.y; if(PER<99.) b-=2.*N*floor((b+.25)/(2.*N)+.5); z=vec2(b,n.x+n.y); return g-n; }
// Feine Narben: Rillen dort, wo das Rauschen durch null geht
float narbe(vec2 q){ return ss(.0,.22,abs(gn(q*17.)))*ss(.0,.20,abs(gn(DR*q*25.+4.))); }
// x = Abstand zur nächsten Naht, y = Lage entlang dieser Naht
vec2 saum(vec2 f){ vec2 d=min(f,1.-f); return d.x<d.y?vec2(d.x,f.y):vec2(d.y,f.x); }
// Garn: schmale runde Stiche, die an beiden Enden im Leder verschwinden
float stich(vec2 n){ float l=(fract(n.y*8.)-.5)*2.; return sqrt(max(0.,1.-n.x*n.x/.00034))*ss(.86,.56,abs(l)); }
float polster(vec2 f){ vec2 a=sin(f*PI); a=1.-(1.-a)*(1.-a); return a.x*a.y; }
float H(vec2 p){ vec2 z,f=raute(p,z),n=saum(f); float zug=ss(.24,.02,n.x)*ss(.0,.05,n.x); // Zwischen den Stichen zieht der Faden kleine Falten ins Leder
  return (.30*polster(f)+.020*zug*cos(n.y*50.27)+.020*zug*gn(vec2(n.y*9.,n.x*3.)+z*3.7)+.035*stich(n)+.0045*narbe(f+z*.37)*ss(.02,.10,n.x))/F_(); }
void M(vec2 p,float h,inout S s){ vec2 z,f=raute(p,z),n=saum(f); vec3 r=h3(z+3.); float fern=sat(1.6-px*F_()*30.),na=narbe(f+z*.37),b=polster(f),w=px*F_()*1.5,st=stich(n),wo=fbm(f*1.4+z*2.9,3);
  // Auf der Wölbung heller vom Anfassen, zur Naht hin bleibt die Beize stehen
  vec3 k=mix(uC1,uC2,sat(.10+.42*b*b+.55*wo+.18*(r.x-.5))); k*=mix(1.,.80+.24*na,fern);
  float ti=ss(.13,.02,n.x),ri=ss(.045+w,.010,n.x); k=mix(k,k*mix(uC3/max(lum(uC3),.001)*lum(uC1),vec3(1),.6)*.62,.75*ti); k=mix(k,uC3,.75*ri);
  float ga=ss(.15,.5,st); k=mix(k,mix(uC2,vec3(1.,.93,.80),.18)*(.55+.42*st),ga);
  // Steile Flanken würden streifend nur den hellen Raum spiegeln und staubig wirken: Dort trägt das Leder keine Politur
  vec2 sn=sin(f*PI),A=1.-(1.-sn)*(1.-sn),d=.60*PI*(1.-sn)*cos(f*PI)*A.yx,st2=vec2(d.x-d.y,.74*(d.x+d.y))*uRelief; float fl=ss(.94,.55,dot(normalize(vec3(-st2,1.)),Vt)),mt=max(max(ti,ga),fl);
  k=mix(k,k*mix(uC3/max(lum(uC3),.001)*lum(uC1),vec3(1),.6)*.7,.6*fl*(1.-ga));
  s.c=k; s.rauh=mix(.55,1.,mt); s.f0=.04*(1.-mt); s.ao=mix(1.,.45,ri*(1.-ga)); s.klar=.75*(1.-mt); s.klarGlatt=.25; s.klarR=uRauh+.08*(1.-na); s.huelle=.12; }` },

  weidenkorb: { naht: GLATT, takt: '2./F_()', schatten: .012, code: /* glsl */ `
// Runde Ruten laufen waagerecht um senkrechte Staken, jede Reihe um eine Stake versetzt. Die Ruten sind dicker als ihr Abstand, darum bleibt nirgends ein Loch.
float F_(){return mix(12.,26.,uFx);}
const float RE=3.7; // Reihen je Stakenabstand
struct Ru{ float h,a,l; vec2 z; float stake,frei; }; // Höhe, Lage quer (-1..1), längs (-.5..5), Bogen, 1 = Stake, Höhe über dem Nachbarn darunter
Ru rute(vec2 p){ ZELL=floor(PER*F_()*.5+.5); float k1=6.283185/PER*max(1.,floor(PER*.6+.5)); vec2 g=p*F_(); g.y=g.y*RE+.16*sin(k1*p.x+p.y*1.3)+.10*sin(k1*2.*p.x-p.y*2.1);
  Ru o; o.h=-9.; float zwei=-9.,j0=floor(g.y),r=g.y-j0<.5?-1.:1.;
  for(int i=0;i<2;i++){ float j=j0+float(i)*r,t=(g.x+mod(j,2.))*.5,k=floor(t+.5),l=t-k; vec2 z=rz(vec2(k,j)); vec3 u=h3(z+3.); float b=cos(6.283185*l);
    float a=(g.y-j-.5-(u.x-.5)*.16*(b*.5+.5)-(u.y-.5)*.22*l)/(.60+.07*u.z*(b*.5+.5)); float h=.34*b+.36*sqrt(max(0.,1.-a*a))-3.*step(1.,abs(a)); if(h>o.h){ zwei=o.h; o.h=h; o.a=a; o.l=l; o.z=z; o.stake=0.; } else zwei=max(zwei,h); }
  float n=floor(g.x+.5),x=(g.x-n)/.21,h=.30*sqrt(max(0.,1.-x*x))-.10-3.*step(1.,abs(x)); if(h>o.h){ zwei=o.h; o.h=h; o.a=x; o.l=g.y*.2; o.z=vec2(n-2.*ZELL*floor((n+.5)/(2.*ZELL)+.5),7000.); o.stake=1.; } else zwei=max(zwei,h);
  o.frei=o.h-zwei; return o; }
// Feine Längsfasern; sie blenden aus, bevor sie kleiner als ein Bildpunkt werden
float faser(Ru o,vec2 r){ vec2 q=vec2(o.a*11.+r.x*40.,o.l*4.+r.y*40.); return vn(q)*.6+vn(q*vec2(2.3,1.7)+9.)*.4; }
float H(vec2 p){ Ru o=rute(p); return (max(o.h,-.35)*.50+.020*faser(o,h3(o.z+19.).xy)*sat(1.4-px*F_()*40.))/F_(); }
void M(vec2 p,float h,inout S s){ Ru o=rute(p); vec3 r=h3(o.z+19.),re=h3(vec2(5.,o.z.y)+31.); float fern=sat(1.6-px*F_()*32.),fa=faser(o,r.xy),wo=vn(vec2(o.l*3.+r.z*30.,o.a*.8+r.x*9.)),a2=o.a*o.a;
  vec3 k=mix(uC1,uC2,sat(.0+.55*re.x+.35*r.x+.40*(wo-.5))); k=mix(k,mix(uC1,uC3,.45),.75*ss(.72,1.,re.y+.25*(r.z-.5)));
  // Einzelne dunkle Faserrillen, dazwischen helle Stränge
  k*=mix(1.,mix(.62,1.12,ss(.22,.52,fa)),fern);
  // Rundung und Kontaktschatten im dunkleren Ton derselben Farbe, nie Schwarz. Dicht am Nachbarn und vor dem Abtauchen wird es am dunkelsten.
  float w=px*F_(),tau=o.stake>.5?0.:ss(.24,.40,abs(o.l)),ko=ss(.17+w,.0,o.frei),ti=max(max(ss(.42,1.,a2),.85*tau),ko); if(o.stake>.5) ti=max(ti,.40);
  k=mix(k,k*mix(uC3/max(lum(uC3),.001)*lum(uC1),vec3(1),.5)*.85,.65*a2); k=mix(k,uC3*.75,.88*ti);
  // Wo man streifend auf die Rundung schaut, würde sie nur den hellen Raum spiegeln und grau wirken
  vec2 st=o.stake>.5?vec2(-.71*o.a/sqrt(max(.1,1.-a2)),0.):vec2(-.53*sin(6.283185*o.l),-1.11*o.a/sqrt(max(.1,1.-a2))); float gr=ss(.86,.42,dot(normalize(vec3(-st*uRelief,1.)),Vt));
  s.c=k; s.rauh=mix(.5,1.,max(ti,gr)); s.f0=.04*(1.-ti); s.ao=mix(1.,.5,ti); s.klar=.5*(1.-ti)*(1.-gr); s.klarR=uRauh+.10*fa; s.huelle=.06; s.eigen=k*.04*uKey; }` },

  nussmaser: { naht: GLATT, takt: '1./D_()', code: /* glsl */ `
float U_(){ return PER>99.?3.8:PER; }
// Rauschen, das nach einem Umlauf von selbst wiederkehrt: hinten muss nichts überblendet werden. f = Dichte quer und längs
float ru(vec2 p,vec2 f){ float k=max(1.,floor(U_()*f.x+.5)); vec2 g=vec2(p.x*k/U_(),p.y*f.y),i=floor(g),w=g-i,u=w*w*w*(w*(w*6.-15.)+10.); float a=mod(i.x,k),b=mod(i.x+1.,k);
  #define E(x,o) dot(h3(vec2(x,i.y+o.y)).xy*2.-1.,w-o)
  return 1.4*mix(mix(E(a,vec2(0)),E(b,vec2(1,0)),u.x),mix(E(a,vec2(0,1)),E(b,vec2(1,1)),u.x),u.y); }
float rw(vec2 p,vec2 f){ float k=max(1.,floor(U_()*f.x+.5)); vec2 g=vec2(p.x*k/U_(),p.y*f.y),i=floor(g),w=g-i; w=w*w*(3.-2.*w); float a=mod(i.x,k),b=mod(i.x+1.,k); return mix(mix(h3(vec2(a,i.y)).x,h3(vec2(b,i.y)).x,w.x),mix(h3(vec2(a,i.y+1.)).x,h3(vec2(b,i.y+1.)).x,w.x),w.y); }
float D_(){return mix(2.4,5.2,uFx);}
// Jahresringe fließen um schlafende Knospen. x = Lage im Ring, y = Nähe zum nächsten Auge
vec2 fluss(vec2 p){ p+=vec2(.050*ru(p,vec2(3.,2.6)),.050*ru(p+7.,vec2(3.,2.6)))+.012*ru(p,vec2(11.));
  float w=.66*ly(p.y)+.52*ru(p+2.,vec2(1.2,.8))+.17*ru(p,vec2(3.4,2.4)),nah=0.; ZELL=floor(PER*D_()+.5); vec2 g=p*D_(),n=floor(g);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=n+vec2(x,y); vec3 r=h3(rz(c)+31.); vec2 v=g-c-.5-(r.xy-.5)*.8; float a=r.z*6.28; v=mat2(cos(a),sin(a),-sin(a),cos(a))*v; v.x*=1.3+.5*r.x;
    float d=dot(v,v),s=step(.38,r.z)*(.4+.6*r.x); w+=s*.32*exp(-d*9.)*(1.-ss(.6,1.2,d)); nah=max(nah,s*exp(-d*45.)); }
  return vec2(w,nah); }
float H(vec2 p){ return .0035*gn(p*1.7)+.00025*rw(p,vec2(60.,40.)); }
void M(vec2 p,float h,inout S s){ vec2 q=p-Vt.xy/Vt.z*.004,w=fluss(q); float y=w.x*27.,f=fract(y),j=floor(y),e=sat(px*110.); vec3 r=h3(vec2(j,5.));
  float spaet=ss(.30,.92,f)*ss(1.,.95-.1*e,f)*(.30+.70*r.x)*(1.-.5*e); // zur Ringgrenze hin dunkler, dann hart zurück
  // Fasern laufen mit den Ringen, Poren sind kurze dunkle Striche darin
  float nah=1.4-px*150.,zug=mix(.5,vn(vec2(w.x*230.,(q.x+q.y)*6.))*.5+vn(vec2(w.x*560.,(q.x-q.y)*11.))*.5,sat(nah)),po=ss(.74,.90,vn(vec2(w.x*330.+40.,(q.x-q.y)*17.)))*sat(nah),wo=ru(q+5.,vec2(2.,1.6)),wolke=.5+.85*wo;
  vec3 k=mix(uC1,uC2,sat(wolke*.95-.08+.5*(r.y-.5)+.9*(zug-.5))); k=mix(k,uC3,sat(spaet*.88)); k=mix(k,uC3,.35*ss(.5,.0,wolke)); k=mix(k,uC3*.7,.85*ss(.25,.85,w.y)); k=mix(k,uC3*.7,po*.60);
  // Wo die Faser aus der Fläche steigt, schimmert sie seidig
  vec2 hx=Ht.xy/max(Ht.z,.35); float a=dot(hx,vec2(.5,.9))*.9+1.1*ru(q+8.,vec2(4.,3.4))-.6*wo,gl=exp(-a*a*3.);
  s.c=k*(.86+.22*gl); s.eigen=mix(k,uC2,.3)*k*gl*(.4+.9*zug)*uKey*.75; s.rauh=uRauh+.12*zug; s.klar=.7; s.klarR=uRauh*.8; s.huelle=.12; }` },

  riegel: { naht: GLATT, code: /* glsl */ `
float U_(){ return PER>99.?3.8:PER; }
// Rauschen, das nach einem Umlauf von selbst wiederkehrt: hinten muss nichts überblendet werden. f = Dichte quer und längs
float ru(vec2 p,vec2 f){ float k=max(1.,floor(U_()*f.x+.5)); vec2 g=vec2(p.x*k/U_(),p.y*f.y),i=floor(g),w=g-i,u=w*w*w*(w*(w*6.-15.)+10.); float a=mod(i.x,k),b=mod(i.x+1.,k);
  #define E(x,o) dot(h3(vec2(x,i.y+o.y)).xy*2.-1.,w-o)
  return 1.4*mix(mix(E(a,vec2(0)),E(b,vec2(1,0)),u.x),mix(E(a,vec2(0,1)),E(b,vec2(1,1)),u.x),u.y); }
float rw(vec2 p,vec2 f){ float k=max(1.,floor(U_()*f.x+.5)); vec2 g=vec2(p.x*k/U_(),p.y*f.y),i=floor(g),w=g-i; w=w*w*(3.-2.*w); float a=mod(i.x,k),b=mod(i.x+1.,k); return mix(mix(h3(vec2(a,i.y)).x,h3(vec2(b,i.y)).x,w.x),mix(h3(vec2(a,i.y+1.)).x,h3(vec2(b,i.y+1.)).x,w.x),w.y); }
// Wellige Fasern: x = Neigung der Faser aus der Fläche, y = Lage in der Welle
vec2 welle(vec2 p){ float t=p.y*mix(7.,19.,uFx)+1.6*ru(p,vec2(1.8,1.3))+1.0*ru(p+4.,vec2(5.,3.2))+.22*ru(p,vec2(13.,5.)); float a=.60+1.0*ru(p+9.,vec2(4.,5.)); return vec2(sin(t*2.*PI)*clamp(a,.12,1.),t); }
float H(vec2 p){ return .003*gn(p*1.5); }
void M(vec2 p,float h,inout S s){ vec2 q=p-Vt.xy/Vt.z*.008,w=welle(q); vec2 hx=Ht.xy/max(Ht.z,.35);
  float R=U_()/(2.*PI),a=q.x/R; float d=length(R*vec2(sin(a)-.7,cos(a)+.5)+vec2(.05*ly(q.y),.10*ly(q.y)))+.02*ru(q,vec2(1.5,.6))+.0025*w.x,f=fract(d*30.);
  float ring=ss(.45,.95,f)*ss(1.,.95-px*20.,f); float fa=rw(q+vec2(.002*w.x,0),vec2(150.,5.))*.6+rw(q,vec2(60.,2.5))*.4;
  float k=1.15*hx.y/(.45+abs(hx.y))+hx.x*.25+w.x*1.15+.30*ru(q+3.,vec2(2.,1.)),gl=exp(-k*k*1.7);
  vec3 c=mix(uC1,uC3,sat(.30*ring+.55*(fa-.5)+.30*ru(q+1.,vec2(1.3,.7)))); c*=.74+.42*fa; s.c=mix(c*c*1.1+c*.12,c,sat(.35+.8*gl)); s.eigen=mix(c,uC2,.45)*gl*(.30+.6*fa)*uKey*.72;
  s.rauh=.5; s.an=.4; s.ad=vec2(0,1); s.klar=1.; s.klarR=uRauh; s.huelle=.15; }` },

  eiche: { naht: GLATT, code: /* glsl */ `
float U_(){ return PER>99.?3.8:PER; }
// Rauschen, das nach einem Umlauf von selbst wiederkehrt: hinten muss nichts überblendet werden. f = Dichte quer und längs
float ru(vec2 p,vec2 f){ float k=max(1.,floor(U_()*f.x+.5)); vec2 g=vec2(p.x*k/U_(),p.y*f.y),i=floor(g),w=g-i,u=w*w*w*(w*(w*6.-15.)+10.); float a=mod(i.x,k),b=mod(i.x+1.,k);
  #define E(x,o) dot(h3(vec2(x,i.y+o.y)).xy*2.-1.,w-o)
  return 1.4*mix(mix(E(a,vec2(0)),E(b,vec2(1,0)),u.x),mix(E(a,vec2(0,1)),E(b,vec2(1,1)),u.x),u.y); }
float rw(vec2 p,vec2 f){ float k=max(1.,floor(U_()*f.x+.5)); vec2 g=vec2(p.x*k/U_(),p.y*f.y),i=floor(g),w=g-i; w=w*w*(3.-2.*w); float a=mod(i.x,k),b=mod(i.x+1.,k); return mix(mix(h3(vec2(a,i.y)).x,h3(vec2(b,i.y)).x,w.x),mix(h3(vec2(a,i.y+1.)).x,h3(vec2(b,i.y+1.)).x,w.x),w.y); }
// H läuft dreimal je Pixel: Verzerrung und Treffer des ersten Laufs merken, M nimmt sie wieder
int gI=0; float gW,gPo; vec2 gV;
// Wie gedrechselt: Der Körper steckt schräg neben dem Mark im Stamm, darum vorn und hinten Fladern und seitlich stehende Ringe
// x = Abstand zum Mark, y = wie stehend der Ring angeschnitten ist
vec2 stamm(vec2 p){ float R=U_()/(2.*PI),y=ly(p.y),a=p.x/R+.24*sin(y*2.6+.9)+.07*sin(y*6.1); if(gI==0) gW=.052*ru(p,vec2(2.4,1.1))+.006*ru(p,vec2(7.,2.)); vec2 v=vec2(sin(a),cos(a))*R+vec2(.12*sin(y*1.3+.4)-.05,2.4*R+.13*y); float l=length(v)+gW; l+=.0055*sin(l*61.)+.0035*sin(l*137.+1.); // magere und fette Jahre
  return vec2(l,abs(v.x*cos(a)-v.y*sin(a))/max(l,.02)); }
float ringe(){return mix(24.,74.,uFx);}
float pore(vec2 p,float f){ float frueh=ss(.0,.06,f)*ss(.55,.25,f); float n=rw(p,vec2(330.,17.)); return ss(.80-.40*frueh,1.05-.32*frueh,n)*(.35+.65*frueh)*sat(1.6-px*130.); }
float H(vec2 p){ vec2 v=stamm(p); float f=fract(v.x*ringe()),po=pore(p,f); if(gI==0){ gV=v; gPo=po; } gI++; return .0012*ss(.2,.8,f)*ss(1.,.93,f)-.0017*po+.0010*rw(p,vec2(170.,4.))*sat(1.4-px*100.)+.003*gn(p*1.6); }
void M(vec2 p,float h,inout S s){ gI=0; vec2 v=gV; float y=v.x*ringe(),f=fract(y); vec3 r=h3(vec2(floor(y),3.)); float po=gPo,fa=rw(p,vec2(170.,4.))*.6+rw(p+2.,vec2(45.,1.6))*.4;
  float frueh=ss(1.-px*ringe()*1.5-.03,1.,f)+ss(.50,.05,f);
  vec3 k=mix(uC1,uC2,sat(.35+.5*(r.x-.5)+.9*(fa-.5)*1.5+.4*ru(p,vec2(1.4,.8)))); k=mix(k,uC3,sat(frueh)*(.42+.3*r.y)); 
  // Markstrahlen: glänzende Spiegel, nur wo die Ringe stehend angeschnitten sind
  vec2 u=p+vec2(0,.05*ru(p,vec2(5.,3.))); float sp=ss(.16,.36,ru(u,vec2(11.,52.))+.10*(fa-.5))*ss(.50,.92,v.y)*sat(1.5-px*70.); k=mix(k,uC2*1.10,sp*.45); po*=1.-.7*sp;
  k*=.86+.28*fa; k=mix(k,uC3*.50,po*.72); s.c=k; s.rauh=mix(uRauh,uRauh*.6,sp); s.f0=.035; s.an=.3; s.ad=vec2(0,1); s.ao=1.-.6*po; s.huelle=.12; }` },

  yakisugi: { naht: GLATT, takt: '1./D_()', code: /* glsl */ `
float U_(){ return PER>99.?3.8:PER; }
// Rauschen, das nach einem Umlauf von selbst wiederkehrt: hinten muss nichts überblendet werden. f = Dichte quer und längs
float ru(vec2 p,vec2 f){ float k=max(1.,floor(U_()*f.x+.5)); vec2 g=vec2(p.x*k/U_(),p.y*f.y),i=floor(g),w=g-i,u=w*w*w*(w*(w*6.-15.)+10.); float a=mod(i.x,k),b=mod(i.x+1.,k);
  #define E(x,o) dot(h3(vec2(x,i.y+o.y)).xy*2.-1.,w-o)
  return 1.4*mix(mix(E(a,vec2(0)),E(b,vec2(1,0)),u.x),mix(E(a,vec2(0,1)),E(b,vec2(1,1)),u.x),u.y); }
float rw(vec2 p,vec2 f){ float k=max(1.,floor(U_()*f.x+.5)); vec2 g=vec2(p.x*k/U_(),p.y*f.y),i=floor(g),w=g-i; w=w*w*(3.-2.*w); float a=mod(i.x,k),b=mod(i.x+1.,k); return mix(mix(h3(vec2(a,i.y)).x,h3(vec2(b,i.y)).x,w.x),mix(h3(vec2(a,i.y+1.)).x,h3(vec2(b,i.y+1.)).x,w.x),w.y); }
float D_(){return mix(5.,12.5,uFx);}
// H läuft dreimal je Pixel: Verzerrung und Treffer des ersten Laufs merken, M nimmt sie wieder
int gI=0; vec3 gW; vec4 gK; float gG;
// Verkohlte Schuppen: Risse längs der Faser, dazwischen quer gesprungen. x = Abstand zum Riss, yz = Kennung, w = Lage quer
vec4 kohle(vec2 p){ ZELL=floor(PER*D_()+.5); if(gI==0) gW=vec3(.75*ru(p,vec2(3.,1.7))+.12*ru(p,vec2(13.,8.)),.10*ru(p+5.,vec2(13.,5.))+.045*ru(p,vec2(34.,16.)),.018*ru(p,vec2(4.,1.2))); float x=p.x*D_()+gW.x,i=floor(x),f=x-i; float c=rz(vec2(i,0)).x;
  float y=p.y*D_()*.92+h3(vec2(c,8.)).x*9.+gW.y+(f-.5)*.5*(h3(vec2(c,2.)).y-.5),j=floor(y),g=y-j;
  float o=(h3(vec2(c,j)).x-.5)*.62,o1=1.+(h3(vec2(c,j+1.)).x-.5)*.62,u=g-o,b=o1-g; float n=j; if(u<0.){ b=-u; n=j-1.; u=g+1.-(h3(vec2(c,n)).x-.5)*.62; } else if(b<0.){ u=-b; n=j+1.; b=2.+(h3(vec2(c,n+1.)).x-.5)*.62-g; }
  float ex=min(f,1.-f),ey=min(u,b)*(1.1+1.6*h3(vec2(c,n)).z); return vec4(max(ex*ey,0.)/sqrt(ex*ex+ey*ey+1e-5),c,n,f); }
// Stehengebliebene Jahresringe: feine Grate längs über die Schuppen
float grat(vec2 p){ return rw(p+vec2(gW.z,0),vec2(46.,1.8)); }
float H(vec2 p){ vec4 k=kohle(p); float e=k.x,r=h3(k.yz+3.).z,g=grat(p); if(gI==0){ gK=k; gG=g; } gI++; return (.030*(1.-exp(-e*9.))+.007*r)*6./D_()+.0050*g*ss(.02,.15,e)+.0011*rw(p,vec2(80.,7.))*sat(1.4-px*60.); }
void M(vec2 p,float h,inout S s){ gI=0; vec4 k=gK; vec3 r=h3(k.yz+3.); float e=k.x,fa=rw(p,vec2(80.,7.))*.55+rw(p,vec2(190.,14.))*.45;
  float glut=ss(-.25,.25,ru(p+4.,vec2(3.,2.4))),gr=ss(.09+.05*glut,.03,e),g=gG; vec3 c=uC1*(.10+.45*fa+.35*g)*(.6+.6*r.x); c=mix(c,mix(uC1*.35,uC3*(.35+.9*fa),.15+.85*glut),gr); c*=mix(.25,1.,ss(.005,.05,e)); // tief im Riss ist es wieder schwarz 
  s.c=c; s.rauh=mix(uRauh+.28*(1.-fa)+.06*r.z,.9,gr); s.f0=mix(.04+.11*fa*g,.02,gr); s.an=.55*(1.-gr); s.ad=normalize(vec2(.35*(r.y-.5),1.)); s.ao=mix(1.,.30,ss(.12,.0,e));
  s.flor=.07*(1.-gr)*(.4+.8*fa); s.florC=uC2; }` },

  wuerfelholz: { naht: GLATT, takt: '1./D_()', code: /* glsl */ `
float U_(){ return PER>99.?3.8:PER; }
// Rauschen, das nach einem Umlauf von selbst wiederkehrt: hinten muss nichts überblendet werden. f = Dichte quer und längs
float ru(vec2 p,vec2 f){ float k=max(1.,floor(U_()*f.x+.5)); vec2 g=vec2(p.x*k/U_(),p.y*f.y),i=floor(g),w=g-i,u=w*w*w*(w*(w*6.-15.)+10.); float a=mod(i.x,k),b=mod(i.x+1.,k);
  #define E(x,o) dot(h3(vec2(x,i.y+o.y)).xy*2.-1.,w-o)
  return 1.4*mix(mix(E(a,vec2(0)),E(b,vec2(1,0)),u.x),mix(E(a,vec2(0,1)),E(b,vec2(1,1)),u.x),u.y); }
float rw(vec2 p,vec2 f){ float k=max(1.,floor(U_()*f.x+.5)); vec2 g=vec2(p.x*k/U_(),p.y*f.y),i=floor(g),w=g-i; w=w*w*(3.-2.*w); float a=mod(i.x,k),b=mod(i.x+1.,k); return mix(mix(h3(vec2(a,i.y)).x,h3(vec2(b,i.y)).x,w.x),mix(h3(vec2(a,i.y+1.)).x,h3(vec2(b,i.y+1.)).x,w.x),w.y); }
float D_(){return mix(2.6,6.,uFx);}
// Drei Rauten ergeben einen Würfel. xy = Lage in der Raute (0..1), zw = Kennung; ri = Faserrichtung, o = Lage im Würfel
vec4 raute(vec2 p,out float art,out vec2 ri,out vec2 o){ ZELL=floor(PER*D_()+.5); vec2 g=p*D_(),m=vec2(1.,1.7320508),a=floor(g/m+.5),b=floor(g/m)+.5,u=g-a*m,v=g-b*m; bool k=dot(u,u)<dot(v,v); vec2 c=k?a:b; o=k?u:v;
  vec2 e0=vec2(.8660254,.5),e1=vec2(-.8660254,.5),e2=vec2(0,-1),x,y; vec3 d=vec3(dot(o,e0),dot(o,e1),dot(o,e2));
  if(d.z<=d.x&&d.z<=d.y){ art=0.; x=e0; y=e1; } else if(d.x<=d.y){ art=1.; x=e2; y=e1; } else { art=2.; x=e2; y=e0; }
  ri=x; vec2 l=vec2(o.x*y.y-o.y*y.x,x.x*o.y-x.y*o.x)/(x.x*y.y-x.y*y.x)*1.7320508; return vec4(l,rz(vec2(floor(c.x),0)).x,c.y*2.); }
float H(vec2 p){ return .003*gn(p*1.6); }
void M(vec2 p,float h,inout S s){ float art; vec2 ri,o; vec4 k=raute(p,art,ri,o); vec2 id=vec2(k.z*3.+art,k.w); vec3 r=h3(id+11.),r2=h3(id+71.);
  float e=min(min(k.x,k.y),min(1.-k.x,1.-k.y))*.5/D_(),fuge=ss(.0034+px,.0016-px*.4,e),w=(r.x-.5)*.5; ri=mat2(cos(w),sin(w),-sin(w),cos(w))*ri;
  // Jedes Stück stammt aus einer anderen Stelle im Brett: Ringe leicht gebogen, Lage zufällig
  vec2 q=vec2(dot(o,vec2(-ri.y,ri.x)),dot(o,ri))/D_()+r2.xy*vec2(7.,5.); q.x+=.010*gn(q*vec2(9.,5.)); vec2 z=vec2((q.x-r2.x*7.)+(r.y-.5)*.34,(q.y-r2.y*5.+(r.z-.5)*.2)*.30+.05);
  float y=length(z)*mix(105.,72.,art*.5)+r2.z*9.,f=fract(y),en=sat(1.4-px*85.),ring=ss(.15,.92,f)*ss(1.,.94-px*30.,f)*en;
  float fa=vn(q*vec2(210.,9.))*.6+vn(q*vec2(90.,4.))*.4,po=ss(.80,.93,vn(q*vec2(150.,11.)+40.))*art*.5*en;
  vec3 c=art<.5?uC1:art<1.5?uC2:uC3*1.25; c*=(.80+.40*r2.y)*(.82+.36*fa); c=mix(c,c*c*.9+c*.22,ring*mix(.55,.85,art*.5)); c*=1.-.55*po;
  float a=dot(Ht.xy,ri)/max(Ht.z,.35)*1.7+(r2.z-.5)*1.5+.25*gn(q*vec2(14.,5.)),gl=exp(-a*a*2.4);
  c*=.72+.45*gl; s.eigen=c*gl*(.25+.55*fa)*uKey*.55*(1.-fuge); s.c=mix(c,uC3*.18,fuge*.92); s.rauh=.5; s.an=.4; s.ad=ri; s.klar=1.; s.klarR=uRauh; }` },

  gummi: { naht: GLATT, code: /* glsl */ `
// Rauschen, das genau in den Umfang passt: f = Dichte waagerecht und senkrecht, o = Kennung. Hinten läuft es ungestört weiter
float gp(vec2 p,vec2 f,float o){ float z=max(1.,floor(PER*f.x+.5)); vec2 g=vec2(p.x*z/PER,p.y*f.y),i=floor(g),r=g-i,u=r*r*r*(r*(r*6.-15.)+10.); float x=i.x-z*floor((i.x+.25)/z+.5),y=i.x+1.; y-=z*floor((y+.25)/z+.5);
  return 1.4*mix(mix(dot(h3(vec2(x,i.y)+o).xy*2.-1.,r),dot(h3(vec2(y,i.y)+o).xy*2.-1.,r-vec2(1,0)),u.x),mix(dot(h3(vec2(x,i.y+1.)+o).xy*2.-1.,r-vec2(0,1)),dot(h3(vec2(y,i.y+1.)+o).xy*2.-1.,r-1.),u.x),u.y); }
float haut(vec2 p){ return gp(p,vec2(2.4,2.),0.)+.40*gp(p,vec2(5.3,4.3),40.)+.07*gp(p,vec2(15.,13.),41.); }
// Zuckerkristalle: kleine gekippte Quader. x = Höhe, y = Kennung, zw = Neigung der Deckfläche
vec4 zucker(vec2 p){ vec4 b=vec4(0); if(uFx<.005) return b; float f=64.; ZELL=floor(PER*f+.5); vec2 g=vec2(p.x*ZELL/PER,p.y*f),n=floor(g); float d=uFx*1.05*(1.+.7*(1.-uFx)*gp(p,vec2(4.,4.),70.));
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=n+vec2(x,y); vec3 r=h3(rz(c)); if(r.z>d) continue; vec3 q=h3(rz(c)+91.); float a=q.x*6.3; vec2 v=g-c-.5-(r.xy-.5)*.8; v=mat2(cos(a),-sin(a),sin(a),cos(a))*v; vec2 w=vec2(.34+.34*q.y*r.x,.30+.26*q.z),k=w-abs(v); float e=min(k.x,k.y); if(e<=0.) continue;
    vec2 t=(q.yz-.5)*1.1; float hh=min(e*2.6,.34+.3*r.x+dot(v,t)); if(hh>b.x) b=vec4(hh,r.x+q.y*7.,t); }
  return b; }
float H(vec2 p){ return .026*haut(p)+zucker(p).x*.0062; }
void M(vec2 p,float h,inout S s){ vec4 z=zucker(p); vec2 v=Vt.xy/max(Vt.z,.3); float w=haut(p),in_=gp(p-v*.10,vec2(1.7,1.5),20.)+.5*gp(p-v*.16,vec2(3.9,3.1),30.);
  // Dicke, durch die das Licht muss: am Umriss und in Mulden dünn, in der Mitte und unter Wellen dick
  float d=max(0.,.04+.72*Vt.z+.62*w+.42*in_);
  vec3 k=mix(uC2,uC1,ss(-.14,.62,d)); k=mix(k,uC3,.85*ss(.60,1.25,d));
  // Licht tritt vorn ein, streut im Gelee und tritt gegenüber weich wieder aus
  float aus_=ss(1.,.0,Lt.z),rand=1.-Vt.z; float licht=.62+1.05*aus_*(.45+.55*sat(1.-d))+.18*rand*rand+.38*sat(1.-d);
  // winzige Luftblasen in zwei Tiefen: dunkler Saum, Lichtpunkt auf der abgewandten Seite
  float bl=0.,sm=0.; for(int i=0;i<2;i++){ float f=i==0?10.:17.; ZELL=floor(PER*f+.5); vec2 q=p-v*(i==0?.03:.075)+vec2(0,float(i)*3.3); q=vec2(q.x*ZELL/PER,q.y*f); vec2 n=floor(q); vec3 a=h3(rz(n)+50.+float(i)*9.); float R=.055+.08*a.z; vec2 e=(q-n-.5-(a.xy-.5)*.7)/R; float l=length(e),da=step(.70,fract(a.z*7.7+a.x)),x=px*f/R; sm+=da*ss(1.+x,1.,l)*ss(.45,.95,l); bl+=da*ss(.55+x,.1,length(e+normalize(Lt.xy+1e-3)*.42)); }
  float nah=ss(.3,.6,Vt.z); licht*=1.-.35*min(sm,1.)*nah;
  s.eigen=k*licht*(.25+.75*uKey)*.62+mix(uC2,vec3(1),.35)*bl*.45*nah*licht;
  s.c=k*.36; s.huelle=.7; s.rauh=.55; s.f0=.03*ss(.10,.60,Vt.z); s.klar=.55*ss(.10,.60,Vt.z); s.klarR=.04+uRauh*.75; s.klarGlatt=0.;
  if(z.x>0.){ float r=fract(z.y),a=dot(normalize(vec3(-z.zw*1.3,1.)),Ht),gl=pow(sat(a),40.); s.c=mix(s.c,mix(uC2,vec3(1),.60),.26+.34*r); s.eigen*=.88; s.glint=vec3(1)*(gl*2.4+.9*step(.90,r)); s.klar=.6; s.klarR=.12; s.rauh=.35; s.ao=.8+.2*z.x; } }` },

  knitter: { naht: GLATT, code: /* glsl */ `
// Rauschen, das genau in den Umfang passt: f = Dichte waagerecht und senkrecht, o = Kennung. Hinten läuft es ungestört weiter
float gp(vec2 p,vec2 f,float o){ float z=max(1.,floor(PER*f.x+.5)); vec2 g=vec2(p.x*z/PER,p.y*f.y),i=floor(g),r=g-i,u=r*r*r*(r*(r*6.-15.)+10.); float x=i.x-z*floor((i.x+.25)/z+.5),y=i.x+1.; y-=z*floor((y+.25)/z+.5);
  return 1.4*mix(mix(dot(h3(vec2(x,i.y)+o).xy*2.-1.,r),dot(h3(vec2(y,i.y)+o).xy*2.-1.,r-vec2(1,0)),u.x),mix(dot(h3(vec2(x,i.y+1.)+o).xy*2.-1.,r-vec2(0,1)),dot(h3(vec2(y,i.y+1.)+o).xy*2.-1.,r-1.),u.x),u.y); }
// Netz aus Dreiecken mit zufälligen Ecken, dazwischen eben: So bleiben auch verzogene und addierte Lagen lauter Flächen mit scharfen Knicken
vec3 eb(vec2 p,vec2 f,float o){ ZELL=max(2.,floor(PER*f.x+.5)); vec2 g=vec2(p.x*ZELL/PER,p.y*f.y); g.x-=.5*g.y; vec2 n=floor(g),r=g-n;
  float k=step(1.,r.x+r.y); vec3 w=k>.5?vec3(r.x+r.y-1.,1.-r.y,1.-r.x):vec3(1.-r.x-r.y,r.x,r.y); return h3(rz(n+k)+o)*w.x+h3(rz(n+vec2(1,0))+o)*w.y+h3(rz(n+vec2(0,1))+o)*w.z; }
float F_(){return mix(2.1,5.,uFx);}
// Wo der Wert durch die Mitte geht, knickt das Blatt: ein langer, eckig laufender Bruch. y = Abstand zum nächsten Bruch
vec2 falz(vec2 p){ float F=F_(); vec3 v=eb(p,vec2(1.1,1.3)*F,0.)-.5; vec2 q=p+v.xy*.42/F; float h=0.,a=1.,k=9.,f=F;
  for(int i=0;i<4;i++){ vec3 e=eb(q,vec2(1.,.9)*f,float(i)*17.+5.)-.5; float m=abs(e.x+.35*e.z); h+=a*(m+.22*e.y)/F; k=min(k,m/(a*.9+.25)); q+=e.yz*.30/f; a*=.45; f*=1.97; }
  return vec2(h,k); }
vec2 gZ; // aus H, M braucht beides gleich danach wieder
float H(vec2 p){ gZ=falz(p); return gZ.x*.50+.00035*gn(p*95.); }
void M(vec2 p,float h,inout S s){ vec2 z=gZ; float wo=gp(p,vec2(3.,3.),60.)+.5*gp(p,vec2(7.,8.),61.)+.3*gp(p,vec2(19.,17.),62.);
  vec3 k=mix(uC1,uC2,sat(.5+.75*wo)); k*=.965+.07*vn(p*190.); k=mix(k,uC3,.10*ss(.012+px*2.,.0,z.y));
  float fa=0.; for(int i=0;i<2;i++){ float f=i==0?9.:15.; ZELL=floor(PER*f+.5); vec2 g=vec2(p.x*ZELL/PER,p.y*f)+vec2(0,float(i)*.37),n=floor(g); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=n+vec2(x,y); vec3 r=h3(rz(c)+70.+float(i)*7.); float a=r.z*6.3; vec2 v=g-c-r.xy; v=mat2(cos(a),-sin(a),sin(a),cos(a))*v; v.y+=(r.x-.5)*2.4*v.x*v.x; float w=.010+px*f*.7; fa=max(fa,ss(w,w*.3,abs(v.y))*ss(.75,.45,abs(v.x))*(.35+.65*r.y)*min(1.,.02/w)); } }
  k=mix(k,mix(uC3,uC2,.25),fa*.30);
  s.c=k; s.rauh=max(.55,uRauh); s.f0=.02; s.huelle=.16; s.eigen=k*.07*uKey*(1.+wo); s.ao=.92+.08*ss(.0,.10,z.y); }` },

  drehton: { naht: GLATT, code: /* glsl */ `
// Rauschen, das genau in den Umfang passt: f = Dichte waagerecht und senkrecht, o = Kennung. Hinten läuft es ungestört weiter
float gp(vec2 p,vec2 f,float o){ float z=max(1.,floor(PER*f.x+.5)); vec2 g=vec2(p.x*z/PER,p.y*f.y),i=floor(g),r=g-i,u=r*r*r*(r*(r*6.-15.)+10.); float x=i.x-z*floor((i.x+.25)/z+.5),y=i.x+1.; y-=z*floor((y+.25)/z+.5);
  return 1.4*mix(mix(dot(h3(vec2(x,i.y)+o).xy*2.-1.,r),dot(h3(vec2(y,i.y)+o).xy*2.-1.,r-vec2(1,0)),u.x),mix(dot(h3(vec2(x,i.y+1.)+o).xy*2.-1.,r-vec2(0,1)),dot(h3(vec2(y,i.y+1.)+o).xy*2.-1.,r-1.),u.x),u.y); }
// Die Rille läuft als Schraube: Nach einem Umlauf liegt sie genau eine Rille höher
float gang(vec2 p){ return p.y*13.+p.x/PER+.9*gp(p,vec2(1.2,1.9),0.); }
float korn(vec2 p){ return gn(p*88.)+.6*gn(p*171.); }
// Fingerkuppe: breite, flache Mulde, dazwischen bleibt ein schmaler Grat stehen, mal kräftig, mal fast verstrichen
float H(vec2 p){ float g=gang(p),f=abs(fract(g)-.5)*2.,st=sat(.55+1.3*gp(p,vec2(1.3,3.1),9.));
  return .0085*st*f*f*f+.0016*(1.-.6*st)*abs(fract(g*4.)-.5)+.0011*gp(p,vec2(2.,105.),21.)*sat(1.4-px*90.)+.012*gp(p,vec2(1.1,3.2),14.); }
void M(vec2 p,float h,inout S s){ float g=gang(p),f=fract(g),gr=abs(f-.5)*2.; gr*=gr*gr;
  float wo=gp(p,vec2(1.5,1.3),31.)+.5*gp(p,vec2(3.7,3.1),32.);
  vec3 k=uC1*(.93+.28*wo); k*=.92+.16*vn(p*150.); k*=.97+.12*gr;
  s.c=k; s.rauh=max(.5,uRauh); s.f0=.02; s.huelle=.1;
  // Brandwolken: wo die Flamme anlag, dunkler
  float br=gp(p,vec2(1.2,.9),41.)+.30*wo; s.c=mix(s.c,uC3*(.85+.3*vn(p*120.)),.72*ss(.16,.52,br));
  // Schamotte: eckige Körnchen, heller oder dunkler als der Scherben
  float F=74.; vec2 mr; ZELL=floor(PER*F+.5); vec4 v=vor(vec2(p.x*ZELL/PER,p.y*F),1.,mr); vec3 r=h3(v.zw+5.); float ko=step(.80,r.z)*ss(.08,.16+px*F,v.x-.12*r.x); s.c=mix(s.c,r.x<.55?mix(uC1,uC2,.45):uC3*.8,ko*.42);
  // Kalk wandert beim Trocknen nach außen und bleibt auf den Graten und in Schlieren stehen
  float ka=gp(p,vec2(1.9,1.5),51.)-.45*wo+.30*gp(p,vec2(10.,13.),53.)+.22*gp(p,vec2(24.,60.),54.)+.20*korn(p)+.16*gr; float K=ss(.10,1.0,ka+uFx*1.3-.42); s.c=mix(s.c,uC2*(.92+.14*vn(p*210.)),K*.85*ss(0.,.05,uFx)); }` },

  kork: { naht: GLATT, takt: '1./F_()', code: /* glsl */ `
// Rauschen, das genau in den Umfang passt: f = Dichte waagerecht und senkrecht, o = Kennung. Hinten läuft es ungestört weiter
float gp(vec2 p,vec2 f,float o){ float z=max(1.,floor(PER*f.x+.5)); vec2 g=vec2(p.x*z/PER,p.y*f.y),i=floor(g),r=g-i,u=r*r*r*(r*(r*6.-15.)+10.); float x=i.x-z*floor((i.x+.25)/z+.5),y=i.x+1.; y-=z*floor((y+.25)/z+.5);
  return 1.4*mix(mix(dot(h3(vec2(x,i.y)+o).xy*2.-1.,r),dot(h3(vec2(y,i.y)+o).xy*2.-1.,r-vec2(1,0)),u.x),mix(dot(h3(vec2(x,i.y+1.)+o).xy*2.-1.,r-vec2(0,1)),dot(h3(vec2(y,i.y+1.)+o).xy*2.-1.,r-1.),u.x),u.y); }
float F_(){return mix(30.,16.,uFx);}
// Granulat in zwei Mahlgraden: Ein Teil der groben Körner ist durch feine ersetzt. x = Abstand zur Fuge (in Materialeinheiten), y = Dichte des Korns, zw = Korn
// Nächster und zweitnächster Keim reichen für die Fuge, das spart den zweiten Durchgang
vec4 zelle(vec2 q){ vec2 n=floor(q),b=n; float d1=9.,d2=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=n+vec2(x,y),v=c+h3(rz(c)).xy-q; float d=dot(v,v); if(d<d1){d2=d1;d1=d;b=c;} else d2=min(d2,d); } return vec4(sqrt(d2)-sqrt(d1),0.,rz(b)); }
vec4 korn(vec2 p){ float F=F_(); p+=.10/F*vec2(gn(p*F*2.7),gn(p*F*2.7+5.)); ZELL=floor(PER*F+.5); vec4 v=zelle(p*F); float e=v.x/F*.6;
  if(h3(v.zw+7.).z>.50) return vec4(e,F,v.zw); float G=F*2.; ZELL=floor(PER*G+.5); vec4 u=zelle(p*G); return vec4(min(e,u.x/G*.6),G,u.zw+400.); }
float H(vec2 p){ vec4 k=korn(p); return .0016*ss(.0,.0045,k.x)+.0012*(h3(k.zw+3.).x-.5)*ss(0.,.003,k.x)+.0014*gn(p*70.); }
void M(vec2 p,float h,inout S s){ vec4 k=korn(p); vec3 r=h3(k.zw+3.),r2=h3(k.zw+23.); float a=r2.x*6.3; vec2 l=mat2(cos(a),-sin(a),sin(a),cos(a))*(p*k.y);
  float t=r.y+.35*(vn(l*vec2(2.,7.)+r.xy*40.)-.5)+.25*(vn(l*vec2(5.,16.)+r.xy*70.)-.5); vec3 c=mix(uC1,uC2,ss(.35,.95,t)); c=mix(c,uC3,ss(.30,.0,t)*.85);
  c*=.88+.24*vn(p*170.); float po=ss(.70,.82,vn(l*vec2(2.6,9.)+r.yx*90.))*ss(.45,.7,r2.y); po=max(po,ss(.80,.88,vn(p*62.))*.8); c=mix(c,uC3*.38,po*.75);
  float w=.0012+px*.8,fu=ss(w*1.6,w*.2,k.x-.0012*r2.z); c=mix(c,c*.55,fu*.8); s.c=c; s.rauh=max(.45,uRauh); s.f0=.025; s.ao=1.-.3*max(fu,po); s.huelle=.08; }` },

  jupiter: { naht: GLATT, code: /* glsl */ `
// Rauschen, das nach einem Umlauf von selbst wiederkehrt: Zellen je Einheit auf eine ganze Zahl gerundet. Versetzen nur in y
float rn(vec2 p,float f){ float N=max(1.,floor(PER*f+.5)); vec2 g=vec2(p.x*N/PER,p.y*f),i=floor(g),u=g-i,w=u*u*u*(u*(u*6.-15.)+10.),x=vec2(i.x,i.x+1.); x-=N*floor((x+.25)/N+.5);
  return 1.4*mix(mix(dot(h3(vec2(x.x,i.y)).xy*2.-1.,u),dot(h3(vec2(x.y,i.y)).xy*2.-1.,u-vec2(1,0)),w.x),mix(dot(h3(vec2(x.x,i.y+1.)).xy*2.-1.,u-vec2(0,1)),dot(h3(vec2(x.y,i.y+1.)).xy*2.-1.,u-1.),w.x),w.y); }
float H(vec2 p){ return .003*rn(p,1.6); }
vec2 dreh(vec2 v,float a){ float c=cos(a),s=sin(a); return vec2(c*v.x-s*v.y,s*v.x+c*v.y); }
// Der große Wirbel, einer je Umlauf (auf der Welle in Feldern)
vec2 auge(vec2 p){ vec2 q=vec2(umlauf(p.x-.13),p.y+.19); if(uForm==6){ q.x=p.x-.13; q.x-=2.6*floor(q.x/2.6+.5); } q.y-=2.1*floor(q.y/2.1+.5); return q; }
void M(vec2 p,float h,inout S s){ vec2 q=p-Vt.xy/Vt.z*.004,R=vec2(.195,.112)*min(1.,PER*.8),v=auge(q)/R; float l=length(v),tu=mix(.2,1.8,uFx);
  // Um den Wirbel weichen die Bänder aus und wickeln sich auf
  if(l<3.2){ vec2 u=dreh(v,3.*exp(-l*l*.42)*ss(3.2,2.2,l)); q+=(u-v)*R; }
  // Kleine helle Wirbel in einer Kette, zum Zellrand hin auf null
  float ov=9.; { float N=max(1.,floor(PER*4.2+.5)),f=N/PER; ZELL=N; vec2 g=vec2(q.x*f,(q.y+.47)/.86); float ny=floor(g.y+.5),nx=floor(g.x); vec3 r=h3(rz(vec2(nx,ny))+vec2(0,50)); vec2 w=vec2(.17+.10*r.y,.09+.05*r.y),c=vec2(g.x-nx-.5-(r.x-.5)*.16,(g.y-ny)*.86*f-(r.z-.3)*.5)/w; float a=dot(c,c),e=ss(.0,.10,min(g.x-nx,1.-g.x+nx)); if(r.z<.6&&a<12.){ q+=(dreh(c,-3.*exp(-a*.75)*e)-c)*w/f; ov=a; } }
  // Vier Stufen Verwirbelung, jede verzerrt die nächste. Quer gestreckt, weil die Bänder aneinander vorbeiziehen
  for(int i=0;i<5;i++){ float f=2.6*exp2(float(i)*1.05),k=float(i)*7.3; vec2 e=vec2(q.x,q.y*1.6+k); q+=tu*vec2(.34,.15)/f*vec2(rn(e,f),rn(e+vec2(0,3.1),f)); }
  float y=q.y,f1=rn(vec2(q.x,q.y*6.),5.),f2=rn(vec2(q.x,q.y*7.+3.),14.),fein=f1*.5+f2*.4;
  // Helle Zonen und dunkle Gürtel im Wechsel, ungleich breit
  float b=.5+.25*sin(y*21.+2.4*sin(y*5.3+1.)+.1)+.62*(vn(vec2(y*6.,3.))-.5)+.42*(vn(vec2(y*26.,9.))-.5)+.24*fein;
  vec3 k=mix(uC1,uC2,ss(.28,.62,b)); k=mix(k,uC3,ss(.56,.92,b)*.9); k*=.84+.30*vn(vec2(y*75.+fein*4.,5.)); k=mix(k,uC1*1.05,.55*ss(.12,.5,fein)*(1.-ss(.7,.95,b))); k=mix(k,uC3,.35*ss(-.12,-.5,fein));
  if(l<1.7){ float w=l+.16*rn(p,7.)+.06*fein,sp; vec2 u=dreh(v,5.5*l+.9*fein)*vec2(1.,2.6)+40.; sp=vn(u*1.5)*.55+vn(u*4.3)*.45; vec3 o=mix(uC3,mix(uC2,uC3,.45),ss(.25,.85,sp)*ss(.0,.7,l)); k=mix(k,uC3*.75,.45*exp(-(w-1.5)*(w-1.5)*60.)); k=mix(k,uC1*(.86+.24*sp),.75*ss(1.42,1.12,w)); k=mix(k,o,ss(1.10,.86,w)); }
  if(ov<9.) k=mix(k,uC1*1.05,.8*ss(1.1,.5,ov+.5*fein)); k*=.94+.12*vn(p*110.); s.c=k; s.rauh=.42; s.klar=.7; s.klarR=uRauh; s.huelle=.12; }` },
  eismond: { naht: GLATT, code: /* glsl */ `
// Rauschen, das nach einem Umlauf von selbst wiederkehrt: Zellen je Einheit auf eine ganze Zahl gerundet. Versetzen nur in y
float rn(vec2 p,float f){ float N=max(1.,floor(PER*f+.5)); vec2 g=vec2(p.x*N/PER,p.y*f),i=floor(g),u=g-i,w=u*u*u*(u*(u*6.-15.)+10.),x=vec2(i.x,i.x+1.); x-=N*floor((x+.25)/N+.5);
  return 1.4*mix(mix(dot(h3(vec2(x.x,i.y)).xy*2.-1.,u),dot(h3(vec2(x.y,i.y)).xy*2.-1.,u-vec2(1,0)),w.x),mix(dot(h3(vec2(x.x,i.y+1.)).xy*2.-1.,u-vec2(0,1)),dot(h3(vec2(x.y,i.y+1.)).xy*2.-1.,u-1.),w.x),w.y); }
// Lange Risse in Scharen: Jede Schar läuft als Schraube um den Körper und trifft sich nach einem Umlauf wieder
vec3 biege(vec2 p){ return vec3(rn(p+vec2(0,3.3),1.1),rn(p+vec2(0,8.8),2.3)*.4,rn(p+vec2(0,1.8),12.)); }
// x = Rost, y = helle Mitte, z = Höhe, w = Deckung. fl = Unruhe längs des Risses
vec4 schar(vec2 p,vec3 b,int i,float zart,float fl){ float f=float(i),wi=f*2.39996+.45,di=.70+.75*fract(f*.618),n=floor(PER*cos(wi)*di+.5); vec2 g=vec2(n/PER,sin(wi)*di); float t=dot(p,g)+fract(f*.414+.2)+.10*dot(b.xy,vec2(cos(f*1.7),sin(f*2.9)))+.0060*b.z,id=floor(t),gl=max(length(g),.2);
  ZELL=max(abs(n),0.); vec3 z=h3(rz(vec2(id,f+5.))); float d=(t-id-.5-(z.x-.5)*.55)/gl,w=mix(.0050,.027,z.y*z.y*z.y)*zart*(1.+.22*fl),w0=w; w=max(w,px*.7); float bl=w0/w,a=abs(d)/w,m=px/w; // Haarrisse nie schmaler als ein Bildpunkt, dafür blasser
  if(a>7.) return vec4(0);
  float k=a-1.05,zw=exp(-k*k*(k>0.?3.4:12.)/(1.+m*m)); return bl*vec4(max(zw*(.85+.4*fl),(.18+.42*z.z)*exp(-a*a*.10)*(.8+.6*fl)),ss(.62+m,.10,a),(zw-.55*ss(.5,.0,a))*w,ss(2.3,1.5,a)); }
float an(int i){ return sat(mix(3.2,15.,uFx)-float(i)); }
float H(vec2 p){ vec3 b=biege(p); float h=.004*b.x; for(int i=0;i<4;i++) h+=.45*schar(p,b,i,1.,0.).z*an(i); return h; }
void M(vec2 p,float h,inout S s){ vec3 b=biege(p); vec2 v=Vt.xy/Vt.z; float w9=rn(p+vec2(0,5.),9.),w25=rn(p+vec2(0,2.),26.),w=rn(p+vec2(0,12.),1.7)+.5*rn(p,4.)+.35*w9,fl=1.1*rn(p+vec2(0,7.),4.5)+.35*w25,ro=0.,hell=0.;
  for(int i=0;i<15;i++){ int j=14-i; float a=an(j); if(a<=0.) continue; vec4 c=schar(p,b,j,j<4?1.:j<8?.5:.22,fl)*a; ro=mix(1.-(1.-ro)*(1.-min(c.x,1.)),min(c.x,1.),c.w*.85); hell=mix(hell,c.y,c.w); } // junge Risse liegen über den alten
  // Tiefer im Eis liegen ältere Risse, blass und verschoben
  vec2 q=p-v*.05; vec3 bq=vec3(b.yx*1.6,0.); float tief=0.; for(int i=17;i<21;i++) tief=max(tief,schar(q,bq,i,1.3,0.).x);
  // Angetaute Flecken: körnig, vom Rost verfärbt
  float ch=ss(.10,.50,-w+.6*w25+.3*w9);
  vec3 k=mix(uC1,uC2,sat(.16+1.1*w+.25*w25)); k=mix(k,mix(uC2,uC3,.30),.45*tief); k=mix(k,mix(uC1,uC3,.55)*(1.+.5*w25),.62*ch);
  k=mix(k,uC1*1.05,.7*hell); k=mix(k,uC3*(1.+.35*w25),sat(ro)*.96); k*=.95+.10*vn(p*80.);
  s.c=k*.78; s.eigen=k*(.18+.12*Lt.z)*uKey*(1.-.5*sat(ro)); s.rauh=.5; s.klar=1.-.4*sat(ro); s.klarR=uRauh; s.huelle=.45; }` },

  traene: { naht: GLATT, takt: '1./F_()', code: /* glsl */ `
float U_(){ return PER>99.?3.8:PER; }
// Rauschen, das nach einem Umlauf von selbst wiederkehrt: hinten muss nichts überblendet werden. f = Dichte quer und längs
float ru(vec2 p,vec2 f){ float k=max(1.,floor(U_()*f.x+.5)); vec2 g=vec2(p.x*k/U_(),p.y*f.y),i=floor(g),w=g-i,u=w*w*w*(w*(w*6.-15.)+10.); float a=mod(i.x,k),b=mod(i.x+1.,k);
  #define E(x,o) dot(h3(vec2(x,i.y+o.y)).xy*2.-1.,w-o)
  return 1.4*mix(mix(E(a,vec2(0)),E(b,vec2(1,0)),u.x),mix(E(a,vec2(0,1)),E(b,vec2(1,1)),u.x),u.y); }
float rw(vec2 p,vec2 f){ float k=max(1.,floor(U_()*f.x+.5)); vec2 g=vec2(p.x*k/U_(),p.y*f.y),i=floor(g),w=g-i; w=w*w*(3.-2.*w); float a=mod(i.x,k),b=mod(i.x+1.,k); return mix(mix(h3(vec2(a,i.y)).x,h3(vec2(b,i.y)).x,w.x),mix(h3(vec2(a,i.y+1.)).x,h3(vec2(b,i.y+1.)).x,w.x),w.y); }
// Regler: Tränen je Gruppe, 1 bis 5. Bewusst ohne Verzweigungen, sonst übersetzen manche Treiber sekundenlang. Mehr Tränen brauchen ein größeres Feld, damit jede gleich kräftig bleibt
float n_(){return floor(1.+uFx*4.99);}
float F_(){return 37.2/(n_()+3.65);}
// Eine Gruppe paralleler Tränen, l = längs, b = quer. Ergebnis: Abstand zum Rand (innen positiv), gemessen an der Tränenbreite q_()
float q_(){ return min(1.,2.05/n_()); }
float einer(float l,float b){ float n=n_(),sp=.94/n,hw=.165*q_(),hl=mix(.47,.70,step(n,1.5)); b-=(clamp(floor(b/sp+n*.5),0.,n-1.)-(n-1.)*.5)*sp; float a=l/hl; return hw*(1.-a*a)*(1.+.18*a)/q_()-abs(b)/q_(); }
// Das Raster steht schräg: Ein Umlauf verschiebt beide Richtungen um gleich viele Felder, der Wechsel geht darum immer auf
float traene(vec2 p){ vec2 g=vec2(p.x+p.y,p.y-p.x)*F_(),n=floor(g),u=g-n-.5; u=mix(u,u.yx,mod(n.x+n.y,2.));
  return max(einer(u.x,u.y),einer(abs(u.y)-1.,u.x)-9.*step(1.5,n_())); } // einzelne Tränen ragen ins Nachbarfeld
float H(vec2 p){ float d=traene(p); return (.056*ss(-.030,.100,d)+.05*max(d-.03,0.))*q_()/F_()+.0016*gn(p*1.7)+.00016*gn(p*70.); }
// Kratzer: je Feld ein kurzer Strich in zufälliger Richtung
float kratz(vec2 p,float f){ float k=max(1.,floor(U_()*f+.5)); vec2 g=vec2(p.x*k/U_(),p.y*f),i=floor(g),w=g-i-.5; vec3 r=h3(vec2(mod(i.x,k),i.y)+f); float a=(r.x-.5)*2.4; vec2 d=vec2(cos(a),sin(a)); w-=(r.yz-.5)*.3; float b=dot(w,vec2(-d.y,d.x))+.12*(r.y-.5)*dot(w,d)*dot(w,d),br=.012+px*f*.7; return exp(-b*b/(br*br))*ss(.34,.10,abs(dot(w,d)))*min(1.,.02/br)*step(.35,fract(r.z*7.)); }
void M(vec2 p,float h,inout S s){ float d=traene(p),w=px*F_()*1.4/q_(),wo=ru(p,vec2(3.,2.2)),fl=ru(p,vec2(11.,9.)),en=sat(1.4-px*90.);
  float kr=kratz(p,9.)+kratz(p+3.,17.)+kratz(p+7.,31.)*.8,zug=rw(p,vec2(14.,230.))-.5,korn=vn(p*190.)-.5;
  // Walzhaut: matt und wolkig, mit feinen Zügen in Walzrichtung
  vec3 k=uC2*(.92+.45*wo+.25*fl+.30*zug*en+.22*korn*en); k=mix(k,uC1*.8,sat(kr*.45)); float ra=.56+.10*fl+.08*zug,me=.85;
  // Schuhsohlen polieren nur die Kuppen, am Fuß bleibt der Schmutz liegen
  float blank=ss(.030-w,.085+w*.5,d+.012*fl); vec3 kb=uC1*(.94+.10*wo+.10*zug*en); k=mix(k,kb*(1.-.18*sat(kr)),blank); ra=mix(ra,uRauh+.05*fl+.12*sat(kr)+.04*zug*en,blank); me=mix(me,1.,blank);
  float fuss=ss(-.105-w,-.012,d)*ss(.045+w,.000,d)*sat(.62+.9*fl+.7*wo+.5*korn),staub=.30*ss(.05,.5,wo+.5*fl)*(1.-blank);
  k=mix(k,uC3,sat(.85*fuss+staub)); me*=1.-.85*sat(fuss+staub); ra=mix(ra,.92,sat(fuss+staub));
  s.c=k; s.metall=me; s.rauh=ra; s.f0=.03; s.ao=1.-.45*fuss; }` },

  schalung: { naht: GLATT, takt: '1./D_()', code: /* glsl */ `
float U_(){ return PER>99.?3.8:PER; }
// Rauschen, das nach einem Umlauf von selbst wiederkehrt: hinten muss nichts überblendet werden. f = Dichte quer und längs
float ru(vec2 p,vec2 f){ float k=max(1.,floor(U_()*f.x+.5)); vec2 g=vec2(p.x*k/U_(),p.y*f.y),i=floor(g),w=g-i,u=w*w*w*(w*(w*6.-15.)+10.); float a=mod(i.x,k),b=mod(i.x+1.,k);
  #define E(x,o) dot(h3(vec2(x,i.y+o.y)).xy*2.-1.,w-o)
  return 1.4*mix(mix(E(a,vec2(0)),E(b,vec2(1,0)),u.x),mix(E(a,vec2(0,1)),E(b,vec2(1,1)),u.x),u.y); }
float rw(vec2 p,vec2 f){ float k=max(1.,floor(U_()*f.x+.5)); vec2 g=vec2(p.x*k/U_(),p.y*f.y),i=floor(g),w=g-i; w=w*w*(3.-2.*w); float a=mod(i.x,k),b=mod(i.x+1.,k); return mix(mix(h3(vec2(a,i.y)).x,h3(vec2(b,i.y)).x,w.x),mix(h3(vec2(a,i.y+1.)).x,h3(vec2(b,i.y+1.)).x,w.x),w.y); }
float D_(){return mix(4.,10.5,uFx);}
// H läuft mehrmals je Pixel: Verzerrung und Treffer des ersten Laufs merken, M nimmt sie wieder
int gI=0; vec2 gW; vec4 gT; struct Br{ float u,b,e,y; vec2 z; }; // Lage quer (0..1), Breite, Abstand zur Fuge, Lage längs (0..1), Kennung
Br gB;
Br brett(vec2 p){ ZELL=floor(PER*D_()+.5); float x=p.x*D_(),i=floor(x+.5),r=(h3(rz(vec2(i,3))).x-.5)*.40; if(x<i+r) i-=1.; float a=i+(h3(rz(vec2(i,3))).x-.5)*.40,b=i+1.+(h3(rz(vec2(i+1.,3))).x-.5)*.40; float c=rz(vec2(i,3)).x;
  Br o; o.b=b-a; o.u=(x-a)/o.b; float y=p.y*.82+h3(vec2(c,9.)).y*5.,j=floor(y); o.y=y-j; o.z=vec2(c,j); o.e=min(min(x-a,b-x)/D_(),min(o.y,1.-o.y)/.82); return o; }
// Jahresringe des Schalbretts: Fladern, je Brett an anderer Stelle aus dem Stamm geschnitten
float maser(Br o,vec3 r){ vec2 q=vec2((o.u-.5)*o.b+(r.x-.5)*1.1,(o.y-.15-.7*r.y)*.95); return length(q*vec2(1.,.62))*(11.+6.*r.z)+gW.x; }
float ring(float l){ float f=fract(l); return ss(0.,.62,f)*ss(1.,.80,f); }
// Lunker: Luftblasen an der Schalhaut, wenige große, viele kleine, nie ganz rund
float lunker(vec2 p,float f,float d){ float k=max(1.,floor(U_()*f+.5)); vec2 g=vec2(p.x*k/U_(),p.y*f),i=floor(g); vec3 r=h3(vec2(mod(i.x,k),i.y)+f*3.); float t=min(r.z/d,1.),R=.06+.17*t*t*t; vec2 w=g-i-.5-(r.xy-.5)*.5; float a=r.x*6.3; w=mat2(cos(a),sin(a),-sin(a),cos(a))*w*vec2(1.,1.+.7*r.y); float l=length(w)+R*.22*sin(w.x*2.6/R+r.y*40.)*sin(w.y*2.1/R+r.x*30.)+R*.12*sin(w.x*5.1/R-w.y*3.7/R); return step(r.z,d)*ss(R+px*f*.6,R*.45-px*f*.3,l); }
float lu(vec2 p){ float d=.16+.22*gW.y; return max(lunker(p,15.,d),lunker(p+5.,34.,d*1.1)*.7); }
float grat(Br o,vec2 p){ float w=.0026+px*.6,y=p.y*11.+o.z.x*5.,s=sat(.72+.4*sin(y)+.35*sin(y*2.7+1.)); return exp(-o.e*o.e/(w*w))*s*min(1.,.0032/w); }
float H(vec2 p){ if(gI==0) gW=vec2(.60*ru(p,vec2(4.,2.2)),ru(p,vec2(1.8,1.5))); Br o=brett(p); vec3 r=h3(o.z+5.); float en=sat(1.5-px*70.); vec4 t=vec4(ring(maser(o,r)),rw(p,vec2(120.,5.)),lu(p),grat(o,p)); if(gI==0){ gT=t; gB=o; } gI++;
  return .0024*t.x*(.5+.6*r.y)*en+.0014*t.y*en+.0050*(r.z-.5)*ss(.0,.004,o.e)+.0062*t.w-.0075*t.z+.0016*gW.y; }
void M(vec2 p,float h,inout S s){ gI=0; Br o=gB; vec3 r=h3(o.z+5.); float en=sat(1.5-px*70.),ri=gT.x,fa=gT.y,l=gT.z,g=gT.w;
  float wo=.55*ru(p,vec2(1.9,1.6))+.32*ru(p+3.,vec2(4.6,3.6))+.20*ru(p+8.,vec2(11.,8.)),fein=ru(p,vec2(27.,22.));
  vec3 k=mix(uC1,uC2,sat(.40+1.75*wo+.34*(r.x-.5))); k*=.95+.10*fein+.10*(vn(p*170.)-.5)*en; k*=1.+(.05*(ri-.5)+.07*(fa-.5))*en;
  // Zementleim läuft in die Fugen: am Brettrand dunkler, der Grat selbst hell gebrochen
  k*=1.-.24*ss(.013,.003,o.e)*(1.-g); k=mix(k,uC1*1.25,.85*g);
  // Wasserfleck mit dunklem Rand, wie ihn ablaufendes Wasser zurücklässt
  float n=ru(p+11.,vec2(1.5,.85))+.05*fein,in1=ss(.30,.345,n),rand=in1*ss(.42,.335,n); k*=1.-.15*in1-.20*rand; 
  k=mix(k,uC3,.66*l); s.c=k; s.rauh=mix(max(uRauh,.45),.95,sat(l+.3*(1.-in1))); s.f0=.022*(1.-l); s.ao=1.-.45*l; }` },

  sandstein: { naht: GLATT, code: /* glsl */ `
float U_(){ return PER>99.?3.8:PER; }
// Rauschen, das nach einem Umlauf von selbst wiederkehrt: hinten muss nichts überblendet werden. f = Dichte quer und längs
float ru(vec2 p,vec2 f){ float k=max(1.,floor(U_()*f.x+.5)); vec2 g=vec2(p.x*k/U_(),p.y*f.y),i=floor(g),w=g-i,u=w*w*w*(w*(w*6.-15.)+10.); float a=mod(i.x,k),b=mod(i.x+1.,k);
  #define E(x,o) dot(h3(vec2(x,i.y+o.y)).xy*2.-1.,w-o)
  return 1.4*mix(mix(E(a,vec2(0)),E(b,vec2(1,0)),u.x),mix(E(a,vec2(0,1)),E(b,vec2(1,1)),u.x),u.y); }
float rw(vec2 p,vec2 f){ float k=max(1.,floor(U_()*f.x+.5)); vec2 g=vec2(p.x*k/U_(),p.y*f.y),i=floor(g),w=g-i; w=w*w*(3.-2.*w); float a=mod(i.x,k),b=mod(i.x+1.,k); return mix(mix(h3(vec2(a,i.y)).x,h3(vec2(b,i.y)).x,w.x),mix(h3(vec2(a,i.y+1.)).x,h3(vec2(b,i.y+1.)).x,w.x),w.y); }
// Rauschen nur längs einer Schicht, nach einem Umlauf gleich. o = eigene Folge je Schüttung
float r1(float x,float f,float o){ float k=max(1.,floor(U_()*f+.5)),g=x*k/U_(),i=floor(g),w=g-i; w=w*w*(3.-2.*w); return mix(h3(vec2(mod(i,k),o)).x,h3(vec2(mod(i+1.,k),o)).x,w); }
int gI=0; vec3 gW; float gHa;
// Dünen: Jede Schüttung liegt schräg und wird von der nächsten flach gekappt. x = Lage quer zu den Schichten, y = Höhe in der Schüttung, z = Kennung
float kante(float x,float j){ return j+(r1(x,1.2,j+40.)-.5)*.95; }
vec3 duene(vec2 p){ if(gI==0) gW=vec3(.085*ru(p,vec2(1.8,1.6))+.012*ru(p,vec2(8.,6.)),.16*ru(p+4.,vec2(1.2,1.4)),ru(p,vec2(5.,4.))); float y=p.y*4.2+gW.y,j=floor(y+.5),a=kante(p.x,j); if(y<a){ j-=1.; a=kante(p.x,j); } float b=kante(p.x,j+1.),v=sat((y-a)/max(b-a,.08)); vec3 r=h3(vec2(j,6.));
  float hoch=y-a; return vec3(p.x+gW.x+(.28+.85*r.y)*sqrt(hoch+.03),v,j); }
// Härte der Schichten: feine Lagen auf breiten Bändern
float hart(vec3 d,float w){ return .50*r1(d.x,10.,d.z)+.32*r1(d.x,30.,d.z+100.)+.18*mix(.5,r1(d.x,80.,d.z+200.),w); }
float H(vec2 p){ vec3 d=duene(p); float w=sat(1.6-px*110.),a=hart(d,w); if(gI==0) gHa=a; gI++; return .0170*ss(.34,.60,a)+.0022*ss(.0,.10,d.y)+.0045*gW.z*.6+(.0009*gn(p*95.)+.0006*gn(p*210.))*w; }
void M(vec2 p,float h,inout S s){ gI=0; vec3 d=duene(p); vec3 r=h3(vec2(d.z,17.)); float w=sat(1.6-px*110.),a=gHa; gI=0;
  float breit=r1(d.x,5.5,d.z+300.),band=r1(d.x,19.,d.z+400.),fein=mix(.5,r1(d.x,62.,d.z+500.),w);
  float rot=sat((uFx-.5)*1.5+.5+.95*(breit-.5)+.55*(band-.5)+.55*(r.x-.5)+.35*gW.z*.6);
  vec3 k=mix(uC1,uC2,ss(.15,.85,rot)); k=mix(k,uC3,.70*ss(.60,.86,band*.6+fein*.4+.25*(r.y-.5))); k=mix(k,uC2*.62,.32*ss(.66,.96,r1(d.x,40.,d.z+600.))*w);
  k*=.84+.26*a+.10*(fein-.5); k*=1.-.16*ss(.05,.0,d.y);
  float korn=vn(p*230.),k2=vn(p*120.+7.); k*=1.+(.60*(korn-.5)+.42*(k2-.5))*w; 
  s.c=k; s.rauh=max(uRauh,.6); s.f0=.018; s.ao=mix(.72,1.,ss(.28,.55,a)); }` },

  quader: { naht: GLATT, takt: '1./F_()', code: /* glsl */ `
float U_(){ return PER>99.?3.8:PER; }
// Rauschen, das nach einem Umlauf von selbst wiederkehrt: hinten muss nichts überblendet werden. f = Dichte quer und längs
float ru(vec2 p,vec2 f){ float k=max(1.,floor(U_()*f.x+.5)); vec2 g=vec2(p.x*k/U_(),p.y*f.y),i=floor(g),w=g-i,u=w*w*w*(w*(w*6.-15.)+10.); float a=mod(i.x,k),b=mod(i.x+1.,k);
  #define E(x,o) dot(h3(vec2(x,i.y+o.y)).xy*2.-1.,w-o)
  return 1.4*mix(mix(E(a,vec2(0)),E(b,vec2(1,0)),u.x),mix(E(a,vec2(0,1)),E(b,vec2(1,1)),u.x),u.y); }
float rw(vec2 p,vec2 f){ float k=max(1.,floor(U_()*f.x+.5)); vec2 g=vec2(p.x*k/U_(),p.y*f.y),i=floor(g),w=g-i; w=w*w*(3.-2.*w); float a=mod(i.x,k),b=mod(i.x+1.,k); return mix(mix(h3(vec2(a,i.y)).x,h3(vec2(b,i.y)).x,w.x),mix(h3(vec2(a,i.y+1.)).x,h3(vec2(b,i.y+1.)).x,w.x),w.y); }
float F_(){return mix(2.6,6.4,uFx);}
int gI=0; vec2 gW,gH; struct Q{ float e; vec2 l,z; float am; }; // Abstand zur Fuge, Lage im Stein, Kennung, Lage längs der nächsten Kante
Q gQ;
float ry(float j){ return j+(h3(vec2(j,51.)).x-.5)*.44; }
float rx(float i,float j){ return i+(h3(rz(vec2(i,j))+70.).x-.5)*.52; }
// Lagen und Stoßfugen sind je Reihe versetzt und verschieden breit
Q quad(vec2 p){ ZELL=floor(PER*F_()+.5); if(gI==0) gW=.0028*vec2(ru(p,vec2(9.,9.)),ru(p+3.,vec2(9.,9.)))+.0010*ru(p,vec2(37.,37.)); vec2 q=p+gW; float y=q.y*F_()*1.62,j=floor(y+.5); if(y<ry(j)) j-=1.; float a=ry(j),b=ry(j+1.);
  float x=q.x*F_()+.5*mod(j,2.)+.3*h3(vec2(j,52.)).x,i=floor(x+.5); if(x<rx(i,j)) i-=1.; float c=rx(i,j),d=rx(i+1.,j);
  vec2 k=vec2(min(x-c,d-x)/F_(),min(y-a,b-y)/F_()/1.62); const float R=.016; vec2 m=R-k; Q o; o.e=R-length(max(m,0.))-min(max(m.x,m.y),0.); o.l=vec2(x-.5*(c+d),(y-.5*(a+b))/1.62)/F_(); o.z=rz(vec2(i,j)); o.am=k.x<k.y?o.l.y:o.l.x; return o; }
const float FU=.0034,RA=.0225;   // halbe Fuge, Ende des Randschlags
// Scharrierhiebe: Bahnen paralleler Schläge, je Stein in anderer Richtung. x = Relief 0..1, y = Kennung des Hiebs
vec2 hieb(Q o){ vec3 r=h3(o.z+13.); float a=(r.x<.42?.72:r.x<.84?-.72:r.x<.92?.05:1.45)+(r.y-.5)*.35; vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*o.l; float t=q.y/.066+r.z*5.,b=floor(t),fb=t-b; vec3 rb=h3(vec2(b,o.z.x+o.z.y*31.)); 
  float s=q.x/.0140+rb.x+(fb-.5)*(rb.y-.5)*1.1,i=floor(s),f=s-i; vec3 z=h3(vec2(i+b*37.,o.z.x+o.z.y*17.)); f=sat(f+(z.x-.5)*.22); float v=ss(0.,.28,f)*ss(1.04,.36,f); v=1.-(1.-v)*(.55+.45*z.y)*ss(.0,.10+.16*z.z,fb)*ss(1.,.90-.14*z.x,fb); return vec2(v,z.z); }
float H(vec2 p){ Q o=quad(p); vec2 hi=hieb(o); if(gI==0){ gQ=o; gH=hi; } gI++; vec3 r=h3(o.z+29.); float en=sat(1.5-px*75.),st=ss(FU-.0020-px*.3,FU+.0030+px*.3,o.e),sp=ss(RA-.002,RA+.004,o.e); 
  return .022*st+sp*(.0030+.0042*hi.x*en)+(1.-sp)*st*.0004*sin(o.am*760.)*sat(1.5-px*230.)+.004*(r.x-.5)*st+dot(o.l,r.yz-.5)*.05*st+.0006*gn(p*80.)*en; }
void M(vec2 p,float h,inout S s){ gI=0; Q o=gQ; vec3 r=h3(o.z+29.); float en=sat(1.5-px*75.),st=ss(FU-.0020-px,FU+.0020+px,o.e),sp=ss(RA-.002-px*.5,RA+.004+px*.5,o.e); vec2 hi=gH;
  float wo=ru(p,vec2(5.,4.)),ad=ru(p+6.,vec2(13.,34.)),korn=vn(p*210.)-.5,k2=ru(p,vec2(60.,60.));
  vec3 k=mix(uC1,uC2,sat(.05+1.05*r.x*r.x+.55*wo+.40*ad)); k*=.92+.18*r.y+(.20*korn+.12*k2)*en;
  // Frisch gehauen ist der Stein hell, in den Furchen setzt sich Staub ab
  k*=mix(1.05,mix(.66,1.16,hi.x)+.08*(hi.y-.5),sp*en); k=mix(k,uC3,.18*ss(.004,.0,abs(o.e-RA))*en);
  k=mix(uC3*(1.+.5*korn),k,st); k*=mix(.78,1.,ss(FU,FU+.007,o.e));
  s.c=k; s.rauh=mix(1.,max(uRauh,.5),st); s.f0=.02*st; s.ao=mix(.35,1.,ss(.0,FU+.004,o.e))*mix(1.,.80+.20*hi.x,sp*en); }` },
}
