// What is done to a finished picture: the paper under it, and everything that happens after.
// Every effect takes a picture and gives one; how much is from 0 to 1.

import { GLSL } from './gl.js';

const COMMON = `in vec2 uv; out vec4 o; ${GLSL.noise}${GLSL.color}
uniform sampler2D uT,uU; uniform vec2 uSize; uniform float uShort,uSeed,uAmt; uniform vec4 uArg; uniform vec3 uPal[6];
vec2 pic(vec2 q){ return q*uSize/uShort; }
vec2 back(vec2 p){ return p*uShort/uSize; }
vec3 at(vec2 q){ return texture(uT,clamp(q,.0005,.9995)).rgb; }
float rnd1(float x){ return rnd(ivec2(int(x),int(uSeed*997.))); }
`;

// --- Paper ------------------------------------------------------------------------------

export const SURFACES = ['plain', 'paper', 'squared', 'graph', 'lined', 'card', 'cloth', 'newsprint', 'copied', 'contour', 'plaster', 'smoke'];

const PAPER = `
float tooth(vec2 p){ return (fbm(p*420.,2)-.5)*.55+(fbm(p*vec2(60.,150.)+3.,3)-.5)*.45; }
float ruled(float x,float w){ float d=abs(fract(x+.5)-.5); float f=fwidth(x); return smoothstep(w+f*.9,max(0.,w-f*.4),d)*min(1.,w/max(f*.5,1e-5)+.35); }
`;
const SURFACE = `${PAPER} uniform int uKind;
void main(){ vec2 p=pic(uv); vec3 g=toScreen(uPal[0]), ink=toScreen(uPal[1]), two=toScreen(uPal[3]), hot=toScreen(uPal[4]); float pale=smoothstep(.25,.6,luma(g)); float big=fbm(p*1.7+uSeed,4)-.5; vec3 c=g*(1.+big*.07); float a=uAmt;
	float t=tooth(p); vec3 thin=mix(mix(two,ink,.25),vec3(.35,.45,.62)*(.5+.5*pale),.3);
	if(uKind==0) c=g*(.985+.03*uv.y+big*.03);
	else if(uKind==1) c*=1.+t*.16*a;
	else if(uKind==2){ vec2 w=(noise(p*3.)-.5)*.002+p; float s=24.; float k=max(ruled(w.x*s+.3,.018),ruled(w.y*s+.1,.018)); c*=1.+t*.1*a; c=mix(c,thin,k*.62*a*(.75+.5*noise(p*40.))); float m=smoothstep(.0035,.0015,abs(w.x-uArg.x)); c=mix(c,hot,m*.7*a*step(.5,uArg.y)); }
	else if(uKind==3){ float s=uArg.z>.5?14.:9.; float k=max(ruled(p.x*s*5.,.03),ruled(p.y*s*5.,.03))*.34; k=max(k,max(ruled(p.x*s,.012),ruled(p.y*s,.012))*.75); c*=1.+t*.08*a; c=mix(c,mix(thin,two,.5),k*a*.8); }
	else if(uKind==4){ float s=19.; c*=1.+t*.1*a; c=mix(c,thin,ruled(p.y*s,.02)*.65*a); c=mix(c,hot,smoothstep(.0035,.0015,abs(p.x-uArg.x))*.6*a); }
	else if(uKind==5){ float f=fbm(p*vec2(7.,260.),3)-.5; float s=.5+.5*sin(p.x*150.); c*=1.+(f*.34+t*.25+(s-.5)*.045)*a; float stain=smoothstep(.55,.75,fbm(p*3.+uSeed*2.,5)); c*=1.-stain*.13*a; c=mix(c,ink,step(.987,noise(p*210.))*.28*a); float e=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)); c=mix(c,mix(g,vec3(1.),.35*pale+.08),smoothstep(.028,.0,e+(fbm(p*30.,3)-.5)*.03)*.6*a); }
	else if(uKind==6){ vec2 q=p*115.; q+=vec2(fbm(p*6.,2),fbm(p*6.+9.,2))*1.6; vec2 f=fract(q), i=floor(q); float over=mod(i.x+i.y,2.); float h=over>.5?sin(f.x*3.14)*(.72+.28*sin(f.y*3.14)):sin(f.y*3.14)*(.72+.28*sin(f.x*3.14)); float n=rnd(ivec2(over>.5?i.y:i.x,over>.5?3:5)); c*=mix(1.,.66+.44*h+.16*(n-.5)+big*.1,a*.85); }
	else if(uKind==7){ vec2 q=mat2(.8,.6,-.6,.8)*p*170.; float d=length(fract(q)-.5); float ghost=smoothstep(.45,.62,fbm(vec2(-p.x,p.y)*vec2(3.,5.)+uSeed,4))*step(.3,fract(p.y*26.))*.5; c*=1.+t*.2*a; c=mix(c,ink,(smoothstep(.27,.2,d)*.16+ghost*.1)*a); }
	else if(uKind==8){ float s=step(.9925-.005*a,rnd(ivec2(p*560.)))*step(.42,noise(p*9.)); float bar=smoothstep(.62,.9,noise(vec2(p.x*26.,uSeed)))*.1; float e=smoothstep(.06,0.,min(uv.x,uv.y)+(fbm(p*14.,3)-.5)*.08); c*=1.+t*.1; c=mix(c,ink,clamp(s*.8+bar+e*.85+max(0.,big)*.12,0.,1.)*a); }
	else if(uKind==9){ float h=fbm(p*1.7+uSeed,4)*17.; float w=fwidth(h); float l=smoothstep(w*1.1,w*.2,abs(fract(h)-.5)); float five=step(.5,mod(floor(h),5.))*.55; c*=1.+t*.1*a; c=mix(c,thin,l*(1.-five)*.7*a); }
	else if(uKind==10){ float h=fbm(p*7.+uSeed,6); float h2=fbm(p*7.+uSeed+vec2(.02,.03),6); float crack=smoothstep(.012,.0,abs(fbm(p*2.3+uSeed*3.,5)-.5))*.5; c*=1.+((h-h2)*3.4+(h-.5)*.4+t*.2)*a*.8-crack*.45*a; }
	else { float s=fbm(vec3(p*1.5,uSeed)+fbm(p*2.+uSeed,4)*1.3,5); c=mix(g*.55,mix(g,two,.34),smoothstep(.3,.75,s)*a); }
	o=vec4(clamp(c,0.,1.),1.); }`;

// --- Putting pieces on it ----------------------------------------------------------------

// A piece of a picture, or a flat color, with a shape, torn or clean, and its shadow.
const PLACE = `uniform vec4 uBox,uCrop,uInk,uEdge,uUnder; uniform vec2 uTurn; uniform vec4 uShape; uniform float uFade,uMirror;
// uShape: kind, roundness, torn, shadow. uEdge: color of a thin border, and how wide.
float sides(vec2 p,vec2 b){ float r=min(uShape.y,min(b.x,b.y)); vec2 d=abs(p)-b+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
float shape(vec2 p,vec2 b){ float n=uShape.z>0.?((fbm(p*9.+uSeed,5)-.5)*1.3+(noise(p*70.+uSeed)-.5)*.16)*uShape.z*.07:0.; int k=int(uShape.x+.5); float d;
	if(k==1) d=(length(p/b)-1.)*min(b.x,b.y); else if(k==2) d=max(sides(p,b),dot(p,normalize(vec2(.62,.78)))-uShape.y*0.); else if(k==3) d=abs((length(p/b)-.78)*min(b.x,b.y))-.22*min(b.x,b.y); else if(k==4) d=max(sides(p,b),-(p.y-p.x*(uArg.x)-uArg.y)*uArg.z/sqrt(1.+uArg.x*uArg.x)); else d=sides(p,b); return d+n; }
void main(){ vec2 p=pic(uv)-uBox.xy; p=vec2(p.x*uTurn.x+p.y*uTurn.y,p.y*uTurn.x-p.x*uTurn.y); vec2 b=uBox.zw; float px=1./uShort; float d=shape(p,b); float in_=smoothstep(px*.7,-px*.7,d); vec4 c;
	vec2 q=p/b*.5+.5; if(uMirror>.5) q.x=uMirror<1.5?1.-q.x:abs(q.x-.5)*2.; q=uCrop.xy+q*uCrop.zw; c=uInk.a>=0.?vec4(uInk.rgb*uInk.a,uInk.a):texture(uT,q); 
	c+=vec4(uUnder.rgb,1.)*uUnder.a*(1.-c.a);
	if(uShape.z>0.){ float rim=smoothstep(-.012*uShape.z-px,-px,d); c=mix(c,vec4(mix(toScreen(uPal[0]),vec3(1.),.45),1.),rim*.85*in_); }
	if(uEdge.a>0.) c=mix(c,vec4(uEdge.rgb,1.),smoothstep(px*.8,0.,abs(d+uEdge.a*.5)-uEdge.a*.5));
	c*=in_; float sh=0.; if(uShape.w>0.){ float e=shape(p-vec2(.006,-.011)*(.5+uShape.w),b); sh=smoothstep(.03*uShape.w+.004,-.012,e)*.5*uShape.w*(1.-in_); }
	o=(c+vec4(0.,0.,0.,sh*(1.-c.a)))*uFade; }`;

const F = {};

// Pixels in order of their light, along lines that end where the thing does; some lines are
// dragged on past its edge. Where the thing is, a small copy tells (uU), the same at any size.
F.sort = `bool in_(vec2 q){ vec3 c=texture(uU,back(q)).rgb; return distance(c,toScreen(uPal[0]))>uArg.z&&luma(c)<uArg.w; }
void main(){ vec2 dir=uArg.xy, side=vec2(-dir.y,dir.x), p=pic(uv), e=uSize/uShort; float thick=1./760.; float id=floor(dot(p,side)/thick); float lane=(id+.5)*thick; float s=dot(p,dir); vec2 base=side*lane;
	float r=rnd(ivec2(int(id)+4000,int(uSeed*900.))); float group=noise(vec2(lane*13.+uSeed*3.,2.))*.7+noise(vec2(lane*61.,uSeed*9.))*.3; vec3 here=at(back(base+dir*s));
	float region=fbm(vec2(lane*2.1+uSeed*7.,s*1.1),3)*.6+group*.4; float need=.66-.42*uAmt; if(region<need){ o=vec4(at(uv),1.); return; }
	float st=.0085; float reach=mix(.12,.6,uAmt)*(.35+.65*group);
	if(!in_(base+dir*s)){ float far=reach*pow(r,1.7)*smoothstep(need,need+.16,region)*1.25; for(int i=1;i<72;i++){ float k=float(i)*st*.7; if(k>far) break; vec2 q=base+dir*(s-k); if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,e))) break; if(in_(q)){ vec3 c=at(back(base+dir*(s-k-.006-k*.22))); o=vec4(mix(c,here,smoothstep(.65,1.,k/far)*.55),1.); return; } } o=vec4(at(uv),1.); return; }
	float a=0.,b=0.; 
	for(int i=1;i<64;i++){ float k=float(i)*st; if(k>reach) break; vec2 q=base+dir*(s-k); if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,e))||!in_(q)) break; a=k; }
	for(int i=1;i<64;i++){ float k=float(i)*st; if(k>reach) break; vec2 q=base+dir*(s+k); if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,e))||!in_(q)) break; b=k; }
	float all=a+b; if(all<.02){ o=vec4(at(uv),1.); return; } vec4 bin[12]; for(int i=0;i<12;i++) bin[i]=vec4(0.);
	for(int i=0;i<30;i++){ vec3 c=at(back(base+dir*(s-a+all*(float(i)+.5)/30.))); int k=int(clamp(pow(luma(c),.8)*12.,0.,11.)); bin[k]+=vec4(c,1.); }
	float want=a/all*30., sum=0.; vec3 c=here, last=vec3(-1.); for(int i=0;i<12;i++){ if(bin[i].a<.5) continue; vec3 m=bin[i].rgb/bin[i].a; if(last.x<0.) last=m; if(want<sum+bin[i].a){ c=mix(last,m,smoothstep(0.,1.,(want-sum)/bin[i].a*1.4)); break; } sum+=bin[i].a; last=m; c=m; }
	o=vec4(c,1.); }`;

// Blocks of a film that lost its place.
F.mosh = `void main(){ vec2 p=pic(uv), q=p; float moved=0.; for(int k=0;k<4;k++){ float s=k==0?.21:k==1?.105:k==2?.0525:.02625; vec2 b=floor(p/s); vec2 m=(b+.5)*s; float here=fbm(m*2.1+uSeed*5.,3); float r=rnd(ivec3(ivec2(b),k+int(uSeed*99.))); if(r<uAmt*.72*smoothstep(.34,.62,here)){ float a=noise(m*1.5+uSeed)*9.; vec2 v=vec2(cos(a),sin(a)*.5)*(.05+.26*uAmt)*(.4+r); q=p-v; moved=1.; if(r<.06) q=(floor(q/.0131)+.5)*.0131; if(r>.2&&r<.28) q.x=m.x+(q.x-m.x)*.08; } }
	vec3 c=at(back(q)); if(moved>.5){ vec2 g=floor(p/.0131)*.0131; vec3 was=at(back(g)); float l=luma(c); c=mix(c,was-luma(was)+l,.55); c+=(at(uv)-at(back(g+.0065)))*.35; } o=vec4(c,1.); }`;

// As if it were drawn on something that flows.
F.melt = `void main(){ vec2 p=pic(uv); vec2 a=vec2(fbm(p*1.5+uSeed,4),fbm(p*1.5+uSeed+7.,4))-.5; vec2 b=vec2(fbm(p*2.2+a*3.+uSeed,4),fbm(p*2.2+a*3.+3.,4))-.5; float where=smoothstep(.35,.65,fbm(p*.9+uSeed*2.,3)+.1*uAmt); vec2 v=b*(.1+.75*uAmt)*where; o=vec4(at(back(p+v)),1.); }`;

// Pulled over the glass while it was being scanned.
F.scan = `void main(){ vec2 p=pic(uv); vec2 q=uArg.z>.5?p.yx:p; float y0=uArg.x, len=mix(.12,.6,uAmt); float t=(q.y-y0)/len*uArg.y; float k=smoothstep(0.,.05,t)*smoothstep(1.,.9,t); float y=y0+uArg.y*len*(t<0.?t:t*t*.16*smoothstep(1.3,.8,t)+.03*noise(vec2(t*7.,uSeed))); float wob=(noise(vec2(q.y*9.,uSeed))-.5)*.16*uAmt+(noise(vec2(q.y*46.,uSeed+4.))-.5)*.02*uAmt; vec2 r=vec2(q.x+wob*k,mix(q.y,y,k)); if(uArg.z>.5) r=r.yx; vec3 c=at(back(r)); c*=1.-.09*k*noise(vec2(q.x*240.,2.)); o=vec4(c,1.); }`;

// The colors of light apart.
F.split = `void main(){ vec2 m=uv-.5; vec2 d=mix(uArg.xy*.5,m*1.3,uArg.z)*(.004+.034*uAmt); vec3 s=vec3(0.),w=vec3(0.); for(int i=0;i<9;i++){ float t=float(i)/8.*2.-1.; vec3 k=vec3(smoothstep(-.1,1.,t),1.-abs(t),smoothstep(.1,-1.,t))+.02; s+=at(uv+d*t)*k; w+=k; } o=vec4(s/w,1.); }`;

// Inks that missed each other.
F.misprint = `void main(){ vec2 p=pic(uv); float k=.0022+.011*uAmt; float a=uSeed*6.28; vec2 d1=vec2(cos(a),sin(a))*k, d2=vec2(cos(a+2.3),sin(a+2.3))*k*.8; d1+=(noise(p*2.)-.5)*k*.6; vec3 c0=at(uv), c1=at(uv+back(d1)), c2=at(uv+back(d2)); vec3 paper=toScreen(uPal[0]); paper=max(paper,vec3(.25)); vec3 i0=c0/paper,i1=c1/paper,i2=c2/paper; float l0=min(1.,luma(i0)); vec3 ink=vec3(min(i1.r,1.3),min(i0.g,1.3),min(i2.b,1.3)); vec3 c=paper*mix(ink,i0,.25); float dry=smoothstep(.24,.4,fbm(p*190.,2)); c=mix(mix(c,paper,.35*(1.-l0)),c,dry); o=vec4(c,1.); }`;

// Cells of one color, large where nothing happens.
F.cells = `void main(){ vec2 p=pic(uv); float s=.009+.013*uAmt; vec3 c=at(uv); vec2 g=(floor(p/.09)+.5)*.09; float where=fbm(g*1.7+uSeed*4.,3)*.75+.25*rnd(ivec2(g*100.)); if(where>.62-uAmt*.2){ float k=where>.76-uAmt*.2?4.:where>.69-uAmt*.2?2.:1.; vec2 b=(floor(p/s/k)+.5)*s*k; c=vec3(0.); for(int i=0;i<9;i++) c+=at(back(b+(vec2(i%3,i/3)-1.)*s*k*.3)); c/=9.; } o=vec4(c,1.); }`;

// Two or three colors only, mixed by eye.
F.dither = `float bay(ivec2 p){ int x=p.x&7,y=p.y&7; int v=0; for(int i=0;i<3;i++){ int b=2-i; int q=((x>>i)&1)^((y>>i)&1); v|=q<<(2*b+1); v|=((y>>i)&1)<<(2*b); } return (float(v)+.5)/64.; }
void main(){ vec2 p=pic(uv); float s=mix(1./330.,1./150.,uAmt); ivec2 g=ivec2(floor(p/s)); vec3 c=at(back((vec2(g)+.5)*s)); float l=smoothstep(.03,.97,luma(c)); float b=bay(g)*.9+.05; vec3 dark=toScreen(uPal[1]), pale=toScreen(uPal[0]), body=toScreen(uPal[2]), hot=toScreen(uPal[4]); if(luma(pale)<.35) { pale=mix(body,toScreen(uPal[5]),.5); dark=toScreen(uPal[0])*.8; }
	float warm=distance(c/max(.08,luma(c)),hot/max(.08,luma(hot))); vec3 r=l<.5?(l*2.>b?body:dark):((l-.5)*2.>b?pale:body); if(warm<.55&&length(hot-vec3(luma(hot)))>.15) { float t=luma(c)/max(.05,luma(hot)); r=t<.8?(t/.8>b?hot:dark):((t-.8)/1.1>b?mix(hot,vec3(1.),.6):hot); } o=vec4(r,1.); }`;

// Painted over with a wide brush.
F.oil = `void main(){ vec2 p=pic(uv); float r=(.0035+.0085*uAmt); float a=fbm(p*3.+uSeed,3)*6.3; vec2 x=vec2(cos(a),sin(a)), y=vec2(-x.y,x.x)*.6; vec3 best=at(uv); float low=9.; for(int k=0;k<4;k++){ vec2 sx=x*(k<2?1.:-1.), sy=y*((k&1)==0?1.:-1.); vec3 m=vec3(0.); float s=0.; for(int i=0;i<4;i++) for(int j=0;j<4;j++){ vec3 c=at(uv+back((sx*float(i)+sy*float(j))*r*.6)); m+=c; s+=dot(c,c); } m/=16.; s=s/16.-dot(m,m); if(s<low){ low=s; best=m; } } float h=luma(best)+.06*noise(vec2(dot(p,x)*26.,dot(p,y)*420.)); float h2=luma(at(uv+back(vec2(.002,.003)))); best*=1.+(noise(vec2(dot(p,x)*20.,dot(p,y)*330.))-.5)*.14+(h-h2)*.25; o=vec4(best,1.); }`;

// Everything in the colors of the palette.
F.tint = `void main(){ vec3 c=at(uv); float l=luma(c); vec3 dark=toScreen(uPal[1]), mid=toScreen(uPal[3]), high=mix(toScreen(uPal[5]),toScreen(uPal[2]),.25); if(luma(toScreen(uPal[0]))>.5) high=toScreen(uPal[0]); vec3 m=l<.5?mix(dark,mid,l*2.):mix(mid,high,l*2.-1.); o=vec4(mix(c,m,uAmt),1.); }`;

F.negative = `void main(){ vec2 p=pic(uv); vec3 c=at(uv); float d=uArg.w>.5?length(p-uArg.xy)-uArg.z:max(abs(p.x-uArg.x)-uArg.z*1.3,abs(p.y-uArg.y)-uArg.z); vec3 a=toScreen(uPal[1]), b=toScreen(uPal[0]); vec3 n=a+b-c; o=vec4(mix(c,clamp(n,0.,1.),step(d,0.)),1.); }`;

// Light that spills.
F.bloom = `void main(){ vec3 c=at(uv), b=texture(uU,uv).rgb; o=vec4(1.-(1.-c)*(1.-min(b*(.35+1.1*uAmt),1.)),1.); }`;
const SHRINK = `void main(){ vec3 s=vec3(0.); for(int i=0;i<16;i++) s+=at(uv+(vec2(i&3,i>>2)-1.5)*.25/uSize); o=vec4(s/16.,1.); }`;
// What a picture is on the whole, and how far its strongest part is from that.
const MEASURE = `void main(){ vec3 m=vec3(0.); for(int i=0;i<256;i++) m+=at((vec2(i&15,i>>4)+.5)/16.); m/=256.; float far=0., next=0.; for(int i=0;i<256;i++){ float d=abs(luma(at((vec2(i&15,i>>4)+.5)/16.)-m)); if(d>far){ next=far; far=d; } else next=max(next,d); } o=vec4(m,next); }`;
// A faint picture is printed harder, as in a darkroom.
const DEVELOP = `void main(){ vec4 m=texture(uU,vec2(.5)); float k=clamp(uAmt/max(m.a,.01),1.,2.6); vec3 c=at(uv); o=vec4(clamp(m.rgb+(c-m.rgb)*k,0.,1.),1.); }`;
const GLOW = `void main(){ vec3 s=vec3(0.); float w=0.; float turn=rnd(ivec2(gl_FragCoord.xy))*6.283; for(int i=0;i<36;i++){ float r=(float(i)+.5)/36.; float t=turn+float(i)*2.39996; vec3 c=at(uv+back(vec2(cos(t),sin(t))*r*r*uArg.x)); if(uArg.y>.5){ float l=luma(c); c*=smoothstep(uArg.z,uArg.z+.35,l); } float k=exp(-r*2.2)*r; s+=c*k; w+=k; } o=vec4(s/w,1.); }`;

// Sharp only along a line, or in the middle.
F.tilt = `void main(){ vec2 p=pic(uv); vec2 m=pic(vec2(.5))+uArg.xy; float d=uArg.z>.5?abs(dot(p-m,vec2(cos(uArg.w),sin(uArg.w)))):length(p-m); float r=smoothstep(.12,.75,d)*(.006+.05*uAmt); float turn=rnd(ivec2(gl_FragCoord.xy))*6.283; vec3 s=vec3(0.); float w=0.; for(int i=0;i<36;i++){ float k=sqrt((float(i)+.5)/36.); float t=turn+float(i)*2.39996; vec3 c=at(uv+back(vec2(cos(t),sin(t))*k*r)); c*=c; float h=1.+2.*smoothstep(.5,1.,luma(c)); s+=c*h; w+=h; } o=vec4(sqrt(s/w),1.); }`;

// Light let in at the side.
F.leak = `void main(){ vec2 p=pic(uv), e=uSize/uShort; float s=uArg.x<.5?uv.x:uArg.x<1.5?1.-uv.x:uArg.x<2.5?uv.y:1.-uv.y; float n=fbm(vec2(dot(uv,uArg.x<1.5?vec2(0.,1.):vec2(1.,0.))*2.+uSeed,uSeed),3); float k=exp(-s*(5.-2.5*uAmt)/(.3+n)); vec3 hot=mix(toScreen(uPal[4]),vec3(1.,.85,.7),smoothstep(.5,1.,k)*.7); vec3 c=at(uv); o=vec4(1.-(1.-c)*(1.-hot*k*(.35+.75*uAmt)),1.); }`;

// Folded, carried about, and opened again.
F.folds = `void main(){ vec2 p=pic(uv), e=uSize/uShort; vec3 c=at(uv); float l=0.,wear=0.; for(int i=0;i<4;i++){ float f=float(i); if(f>uArg.x) break; bool up=i%2==int(uArg.y); float at_=(up?e.x:e.y)*(i<2?.5:(rnd1(f+9.)>.5?.25:.75)); vec2 q=up?p:p.yx; float d=q.x-at_+(fbm(vec2(q.y*3.,f+uSeed),3)-.5)*.012; float sharp=exp(-abs(d)*260.); l+=(d<0.?-1.:1.)*exp(-abs(d)*16.)*.1+(d<0.?.5:-1.)*sharp*.16; float n=noise(vec2(q.y*60.,f))*.6+.4*noise(vec2(q.y*260.,q.x*260.)); wear=max(wear,smoothstep(.0045,.0005,abs(d)+n*.0036)); } 
	vec2 w=p*2.2; float a=abs(fbm(w+uSeed,4)-.5), b=abs(fbm(w+uSeed+vec2(.006),4)-.5); l+=(a-b)*3.*uArg.z; c*=1.+l*(.45+uAmt); vec3 fibre=mix(toScreen(uPal[0]),vec3(.93,.91,.87),.5); c=mix(c,fibre,wear*(.35+.5*uAmt)); o=vec4(c,1.); }`;

// Scratches, hairs, specks.
F.scratch = `void main(){ vec2 p=pic(uv), e=uSize/uShort; vec3 c=at(uv); float px=max(1./uShort,1./1400.); float k=0.; int n=int(3.+13.*uAmt); for(int i=0;i<25;i++){ if(i>=n) break; float f=float(i)*7.; vec2 m=vec2(rnd1(f),rnd1(f+1.))*e; float t=uArg.x+(rnd1(f+2.)-.5)*(rnd1(f+5.)>.7?6.:.35); vec2 d=vec2(cos(t),sin(t)); vec2 q=p-m; float s=dot(q,d); float bend=(noise(vec2(s*2.+f,f))-.5)*.05+(noise(vec2(s*30.,f+3.))-.5)*.0016; float far=abs(dot(q,vec2(-d.y,d.x))-bend); float len=.08+.9*pow(rnd1(f+3.),2.); float w=px*(.45+.8*rnd1(f+4.)*noise(vec2(s*9.,f))); float there=smoothstep(len,len*.3,abs(s))*smoothstep(.08,.3,noise(vec2(s*(14.+40.*rnd1(f+8.)),f+9.))); k=max(k,smoothstep(w*1.6,w*.2,far)*there*(.25+.75*rnd1(f+6.))); }
	float worn=smoothstep(.72,.8,fbm(p*vec2(5.,90.)*mat2(cos(uArg.x),sin(uArg.x),-sin(uArg.x),cos(uArg.x))+uSeed,3))*.3*uAmt; k=max(k,worn*noise(p*300.)); o=vec4(mix(c,uArg.y>.5?vec3(.95,.94,.9):toScreen(uPal[1]),k*.5),1.); }`;

F.dust = `void main(){ vec2 p=pic(uv); vec3 c=at(uv); float k=0.; for(int s=0;s<3;s++){ float f=s==0?60.:s==1?130.:260.; vec2 g=p*f, i=floor(g); vec2 r=rnd2(ivec2(i)+s*71+int(uSeed*500.)); float here=step(1.-(s==0?.035:.1)*uAmt-.015,r.x)*smoothstep(.35,.65,noise(p*3.+uSeed)); vec2 d=fract(g)-vec2(.25+.5*r.y,.25+.5*fract(r.x*77.)); d.x*=1.+2.*fract(r.y*31.); float size=.04+.13*fract(r.y*91.); k=max(k,here*smoothstep(size+.05,size-.05,length(d)+(noise(g*9.)-.5)*.1)*(s==0?1.:.7)); } 
	for(int i=0;i<9;i++){ if(float(i)>uAmt*6.-1.) break; float f=float(i)*5.+300.; vec2 m=vec2(rnd1(f),rnd1(f+1.))*uSize/uShort; vec2 q=p-m; float a=rnd1(f+2.)*6.3; q=vec2(q.x*cos(a)+q.y*sin(a),q.y*cos(a)-q.x*sin(a)); float l=.008+.02*rnd1(f+3.); float y=q.y-sin(q.x*50.*rnd1(f+4.)+f)*.006; k=max(k,smoothstep(1.3/uShort,.3/uShort,abs(y))*step(abs(q.x),l)*.7); }
	float white=uArg.y; o=vec4(mix(c,white>.5?vec3(.92,.91,.88):toScreen(uPal[1]),k*.72),1.); }`;

// Thin plastic pulled over it, creased, with the light on its creases.
F.wrap = `float film(vec2 p){ float h=0.; vec2 q=p+(vec2(fbm(p*1.3+uSeed,3),fbm(p*1.3+uSeed+4.,3))-.5)*.9; float a=.5; mat2 m=mat2(cos(uArg.x),sin(uArg.x),-sin(uArg.x),cos(uArg.x)); q=m*q*vec2(1.3,3.1); for(int i=0;i<5;i++){ float n=noise(q+uSeed*3.); float r=1.-abs(2.*n-1.); h+=a*r*r*r; q=mat2(.72,.69,-.69,.72)*q*1.95+11.3; a*=.52; } return h; }
void main(){ vec2 p=pic(uv); float e=.0022; float h=film(p); vec2 g=vec2(film(p+vec2(e,0.))-h,film(p+vec2(0.,e))-h)/e; float where=.35+.65*smoothstep(.35,.7,fbm(p*1.4+uSeed*2.,3)); g*=where; vec3 n=normalize(vec3(-g*.16,1.)); vec3 c=at(uv+back(n.xy*.016*uAmt)); 
	vec3 l1=normalize(vec3(-.55,.6,.62)), l2=normalize(vec3(.7,.1,.6)); float s=pow(max(0.,dot(n,l1)),26.)*1.5+pow(max(0.,dot(n,l2)),60.)*.9; float soft=pow(max(0.,dot(n,normalize(vec3(-.2,.9,.9)))),5.)*.09; float crest=smoothstep(.62,.95,h)*.1; float k=(s+soft+crest)*(.35+.75*uAmt); k*=.8+.4*noise(p*300.); c*=1.-.1*uAmt*smoothstep(.2,1.,length(g)*.2); o=vec4(1.-(1.-c)*(1.-clamp(k,0.,.93)*vec3(.95,.98,1.)),1.); }`;

// Drops of water, each with the picture upside down in it.
F.dew = `void main(){ vec2 p=pic(uv); vec3 c=at(uv); for(int s=0;s<3;s++){ float f=s==0?34.:s==1?15.:6.5; vec2 g=p*f+float(s)*3.7, i=floor(g); for(int a=-1;a<=1;a++) for(int b=-1;b<=1;b++){ vec2 q=i+vec2(a,b); vec2 r=rnd2(ivec2(q)+s*131+int(uSeed*700.)); float z=fract(r.x*57.); float there=noise(q/f*2.2+uSeed*5.); if(z>(.28+.6*uAmt)*smoothstep(.25,.6,there)) continue; float R=(.13+.34*fract(r.y*43.)*fract(r.x*19.)+.04)/1.; vec2 d=g-(q+.5+(r-.5)*.5); d.y*=1.-.12*r.y; float w=(noise(g*2.3)-.5)*.1; float l=length(d)+w*R; if(l<R*1.25&&l>R){ c*=1.-.32*smoothstep(R*1.25,R,l)*smoothstep(-.2,.6,-d.y/R); } if(l<R){ float k=l/R; float h=sqrt(1.-k*k); vec3 n=vec3(d/R,h); vec2 look=uv-back(d/f*(1.4+1.3*k*k)); vec3 v=at(look); v=mix(v,vec3(luma(v)),.1)*(.72+.5*smoothstep(.5,-.9,n.y)); v*=1.-.45*smoothstep(.72,1.,k)*smoothstep(-.5,.8,n.y); float spec=smoothstep(.93,.985,dot(n,normalize(vec3(-.45,.55,.72)))); v+=spec*.85+smoothstep(.9,1.,k)*smoothstep(.2,1.,-n.y)*.22; c=mix(c,v,smoothstep(1.,1.-1.6*f/uShort/R,k)); } } } o=vec4(c,1.); }`;

// Strips of tape.
F.tape = `void main(){ vec2 p=pic(uv), e=uSize/uShort; vec3 c=at(uv); for(int i=0;i<3;i++){ if(float(i)>uAmt*3.) break; float f=float(i)*9.+50.; float side=floor(rnd1(f)*4.); vec2 m=side<1.?vec2(.05,rnd1(f+1.)*e.y):side<2.?vec2(e.x-.05,rnd1(f+1.)*e.y):side<3.?vec2(rnd1(f+1.)*e.x,.04):vec2(rnd1(f+1.)*e.x,e.y-.04); float a=(rnd1(f+2.)-.5)*1.1+(side<2.?0.:1.57)+(rnd1(f+3.)-.5)*.5; vec2 q=p-m; q=vec2(q.x*cos(a)+q.y*sin(a),q.y*cos(a)-q.x*sin(a)); vec2 b=vec2(.1+.08*rnd1(f+4.),.027); float zig=abs(fract(q.y*150.)-.5)*.006; float d=max(abs(q.x)+zig-b.x,abs(q.y)-b.y); float in_=smoothstep(1./uShort,-1./uShort,d); float n=fbm(q*vec2(14.,90.)+f,3); vec3 t=c*.86+vec3(.16,.15,.115)+(n-.5)*.09; t+=smoothstep(.55,.75,fbm(q*vec2(30.,8.)+f,3))*.05; c*=1.-.16*smoothstep(.012,0.,d)*(1.-in_); c=mix(c,t,in_*.92); } o=vec4(c,1.); }`;

// The last pass: light, contrast, color, the tooth of the paper, grain.
const FINISH = `${PAPER} uniform vec4 uTone; uniform vec4 uLast;
// uTone: exposure, contrast, saturation, warmth. uLast: grain, paper, darker edges, faded.
void main(){ vec2 p=pic(uv); vec3 c=at(uv); c=toScreen(toLinear(c)*exp2(uTone.x)); vec3 m=vec3(luma(c)); c=mix(m,c,uTone.z); float k=uTone.y; vec3 s=c*c*(3.-2.*c); c=k>=0.?mix(c,s,k):mix(c,c*.62+.19,-k); c*=vec3(1.+uTone.w*.06,1.+uTone.w*.01,1.-uTone.w*.07);
	c=mix(c,c*.86+vec3(.075,.07,.072),uLast.w); vec2 d=(uv-.5)*vec2(1.,1.); float v=smoothstep(.35,.95,length(d)*1.25); c*=1.-v*uLast.z*.75; c*=1.+tooth(p)*.3*uLast.y*smoothstep(0.,.25,luma(c)+.1);
	float cell=max(1./uShort,1./1000.); ivec2 g=ivec2(p/cell); float n=rnd(g)+rnd(g+917)-1.; float soft=fbm(p*330.,2)-.5; float l=luma(c); c+=(n*.11+soft*.12)*uLast.x*mix(.45,1.,smoothstep(.0,.3,l))*mix(1.,.55,smoothstep(.7,1.,l)); o=vec4(clamp(c,0.,1.),1.); }`;

export const EFFECTS = F;
export const EFFECT_NAMES = Object.keys(F);

const program = (glass, name, text) => glass.start(name, COMMON + text);
export const surfaceProgram = (glass) => program(glass, 'surface', SURFACE);
export const placeProgram = (glass) => program(glass, 'place', PLACE);
export const finishProgram = (glass) => program(glass, 'finish', FINISH);
export const shrinkProgram = (glass) => program(glass, 'shrink', SHRINK);
export const measureProgram = (glass) => program(glass, 'measure', MEASURE);
export const developProgram = (glass) => program(glass, 'develop', DEVELOP);
export const glowProgram = (glass) => program(glass, 'glow', GLOW);
export const effectProgram = (glass, name) => program(glass, `effect ${name}`, F[name]);
