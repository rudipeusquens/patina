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

  pfau: { naht: GLATT, takt: '1./F_()', schatten: .012, code: SCHUPPE + /* glsl */ `
float ast(vec4 k,out float an){ vec2 v=k.xy+vec2(0.,-.62); an=atan(v.x,-v.y); return vn(vec2(an*46.+h3(k.zw).x*30.,length(v)*5.))*.6+vn(vec2(an*110.,length(v)*9.+k.z))*.4; }
float H(vec2 p){ vec4 k=schuppe(p); float an,a=ast(k,an); return (.060*(1.-dot(k.xy,k.xy)*3.)+.030*a)/F_(); }
float F_(){return mix(2.2,6.,uFx);}
void M(vec2 p,float h,inout S s){ vec4 k=schuppe(p); vec3 r=h3(k.zw+5.); float an,a=ast(k,an); vec2 v=k.xy-vec2((r.x-.5)*.03,-.17); v*=vec2(1.12,1.); float d=length(v)+.028*(a-.5); vec2 u=v-vec2(0.,.045); float n=length(u*vec2(1.,1.15))-.035*ss(.05,.0,abs(u.x))*step(0.,u.y);
  // Auge von innen nach außen: Nachtblau, Türkis, Bronze, Goldgrün, dann die Fahne
  vec3 tk=mix(uC2,uC1,.45)*1.5+vec3(0.,.05,.06); vec3 c=uC1*(.55+.35*r.y); c=mix(c,mix(uC1,uC3,.55)*1.25,ss(.345,.325,d)); c=mix(c,uC1*.45,ss(.300,.290,d)); c=mix(c,uC3,ss(.285,.265,d)); c=mix(c,tk,ss(.190,.175,d)); c=mix(c,uC2*.38,ss(.112,.098,n));
  vec2 di=vec2(cos(an),sin(an)); float ir=dot(Ht.xy,di)/max(Ht.z,.35); vec3 f=duenn(max(Vt.z,.25),330.+120.*d/.5+90.*ir+40.*a); float gl=exp(-ir*ir*2.6); s.c=c*(.42+.62*a)*mix(vec3(1),.45+1.1*f,.40); s.glint=c*(.45+.8*f)*gl*(.15+1.0*a*a)*.95; s.metall=.25; s.rauh=uRauh; s.flor=.25; s.florC=mix(c,uC3,.3); s.huelle=.2; s.ao=mix(.42,1.,ss(.53,.40,length(k.xy))); }` },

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
}
