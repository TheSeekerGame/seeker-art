// How a model is drawn. Each style reads what space.js knows of every point and answers with
// a color and how much of it covers what is under it: inks leave the paper to be seen.

import { GLSL } from './gl.js';
import { READ } from './space.js';

const COMMON = `in vec2 uv; out vec4 o;
${GLSL.noise}${GLSL.color}${READ}
uniform sampler2D uNook; uniform vec4 uMade[8];
// ground, ink, body, second, accent, light: all linear
uniform vec3 uPal[6]; uniform vec3 uTint[8]; uniform vec3 uL;
uniform vec2 uSize; uniform float uShort,uSeed,uFog,uContrast,uCut,uDetail,uWay,uStrong; uniform vec2 uSunAt;
struct Spot { vec3 n,p; float z,key,shine,sky,glow,grain,part,nook; int m; bool on; };
Spot look(vec2 q){ Spot s; vec4 a=texture(uA,q), b=texture(uB,q), c=texture(uC,q); s.on=c.a>.5; s.n=unoct(a.xy); s.z=farAt(a); s.p=placeAt(q,s.z);
	s.key=b.r; s.shine=b.g*2.5; s.sky=b.b; s.glow=b.a; s.m=int(c.r*7.+.5); s.grain=c.g; s.part=c.b; s.nook=texture(uNook,q).r; return s; }
// In pictures: the shorter side is 1.
vec2 pic(vec2 q){ return q*uSize/uShort; }
vec2 back(vec2 p){ return p*uShort/uSize; }
float tintLuma(int m){ return luma(toScreen(uTint[m])); }
// How light a point is, 0 to 1, for styles that only know light and dark.
float tone(Spot s){
	if(!s.on) return 1.;
	// The ground is the paper: only shadows are seen on it.
	if(s.m==7) return mix(1.,mix(.34,1.,clamp(s.key/max(.12,dot(s.n,uL)),0.,1.))*mix(.55,1.,s.nook),exp(-max(0.,s.z-.3)*3.));
	float w=uMade[s.m].w; float a=mix(.42,1.,tintLuma(s.m));
	float t=(s.key*.72+s.sky*s.nook*.34)*mix(.72,1.18,s.grain)*a;
	t=mix(t,s.shine*.62*mix(.6,1.,s.nook),clamp(w,0.,.9))+s.shine*.3*(1.-w)*step(.02,s.shine-.02);
	t=max(t,s.glow); t=t*mix(.55,1.,s.nook);
	t=clamp((t-.5)*uContrast+.5,0.,1.);
	return mix(t,1.,clamp(1.-exp(-uFog*max(0.,s.z-.12)*2.2),0.,1.)*.9);
}
float toneAt(vec2 q){ return tone(look(clamp(q,0.,1.))); }
// Lines where things end: between near and far, between parts, over corners.
float edge(vec2 q,float w,float corners){
	vec2 e=w/uSize; vec4 a=texture(uA,q), c=texture(uC,q); vec3 n=unoct(a.xy); float z=farAt(a); float most=0.;
	float lean=max(.15,abs(dot(n,normalize(placeAt(q,z)-uEye))));
	for(int i=0;i<4;i++){ vec2 d=i==0?vec2(e.x,0.):i==1?vec2(0.,e.y):i==2?vec2(e.x,e.y)*.7:vec2(e.x,-e.y)*.7;
		vec4 a1=texture(uA,q+d),a2=texture(uA,q-d),c1=texture(uC,q+d),c2=texture(uC,q-d);
		float bend=abs(farAt(a1)+farAt(a2)-2.*z)*(uRange.y-uRange.x);
		most=max(most,smoothstep(.012,.03,bend*lean));
		most=max(most,step(.5,abs(c1.a-c2.a)));
		most=max(most,step(.002,abs(c1.b-c2.b))*step(.5,c1.a)*step(.5,c2.a)*.85);
		most=max(most,smoothstep(.25,.6,1.-dot(unoct(a1.xy),unoct(a2.xy)))*corners*step(.5,c1.a)*step(.5,c2.a));
	}
	return most;
}
// Lines that go round a thing like cuts through it, always about as dense in the picture:
// 1 in the middle of a line, 0 between two.
float cuts(Spot s,vec3 axis,float dense,float wob){
	float c=dot(s.p,axis)+wob; vec3 v=normalize(s.p-uEye);
	vec3 g=axis-s.n*dot(axis,s.n); float far=length(s.p-uEye);
	float across=length(vec2(dot(g,uRight),dot(g,uUp)))+.08;
	// How much c changes over the picture's shorter side here.
	float per=across*far*2./uFoc/max(.3,abs(dot(s.n,v)))*.8;
	float want=log2(dense/per); float k=floor(want); float f=want-k;
	return mix(abs(fract(c*exp2(k))-.5)*2.,abs(fract(c*exp2(k+1.))-.5)*2.,smoothstep(.35,.65,f));
}
// A line as wide as \`width\`, of what cuts() gives.
float line(float near,float width,float soft){ return smoothstep(width+soft,width-soft,1.-near); }
float rows(float x){ return abs(fract(x)-.5)*2.; }
vec3 sky(vec2 q){
	// At night fog is lighter than what is behind it.
	vec3 g=mix(uPal[0],uPal[3],.34*min(1.,uFog)*smoothstep(.12,.0,luma(uPal[0]))); vec2 d=pic(q)-uSunAt;
	float sun=exp(-dot(d,d)*1.6);
	float cloud=fbm(vec3(pic(q)*vec2(1.3,2.1)+uSeed,uSeed*.1),4)-.5;
	return g*(.86+.22*q.y+.3*sun*uWay+cloud*.22*uFog);
}
// Light on a surface as a camera would have it.
vec3 lit(Spot s,float gloss){
	float w=uMade[s.m].w; vec3 c=uTint[s.m]*mix(.62,1.32,s.grain);
	vec3 fill=mix(uPal[0],vec3(luma(uPal[0])),.35)*.55+.05;
	vec3 d=c*(uPal[5]*s.key*1.4+fill*s.sky*s.nook*1.35)*(1.-w*.85);
	d+=s.shine*mix(vec3(1.),c*1.5+.1,w)*mix(uPal[5],vec3(1.),.4)*gloss*mix(.35,1.,s.nook);
	d+=s.glow*mix(uPal[4],vec3(1.),.35)*2.6;
	return d;
}
vec3 film(vec3 c){ c=max(vec3(0.),c*uStrong); return (c*(2.3*c+.05))/(c*(2.2*c+.62)+.12); }
`;

const S = {};

// A photograph through fog.
S.fog = `void main(){ Spot s=look(uv); vec3 b=sky(uv); if(!s.on){ o=vec4(toScreen(b),1.-uCut); return; }
	vec3 c=film(lit(s,.55)); float drift=fbm(vec3(s.p.xz*1.6,s.p.y*2.2)+uSeed,4);
	float f=1.-exp(-uFog*(max(0.,s.z-.06)*3.4+.1)*(.45+1.1*drift)); f=mix(f,1.,smoothstep(.45,-.9,s.p.y)*uFog*.35);
	c=mix(vec3(luma(c)),c,mix(.9,.5,uFog)); o=vec4(toScreen(mix(c,b,clamp(f,0.,1.)*(1.-s.glow*.6))),1.); }`;

// In a studio, before a flat ground, with the shadow it throws there.
S.studio = `void main(){ Spot s=look(uv); vec3 b=uPal[0]*(.97+.06*uv.y);
	if(!s.on){ o=vec4(toScreen(b),1.-uCut); return; }
	if(s.m==7){ float d=mix(.45,1.,s.key/max(.2,uL.y))*mix(.6,1.,s.nook); o=vec4(toScreen(b*clamp(d,0.,1.)),1.-uCut); return; }
	vec3 c=film(lit(s,1.)); c=mix(c,b,clamp(1.-exp(-uFog*max(0.,s.z-.3)*2.),0.,1.)*.7); o=vec4(toScreen(c),1.); }`;

// Nearly no light: what shines, and what glows.
S.night = `void main(){ Spot s=look(uv); float h=fbm(vec3(pic(uv)*1.1+uSeed,1.),4); vec3 b=uPal[0]*.35*h*h;
	if(!s.on){ o=vec4(toScreen(b),1.-uCut); return; }
	vec3 v=normalize(s.p-uEye); float rim=pow(1.-max(0.,-dot(s.n,v)),3.);
	float hot=smoothstep(.9,2.1,s.shine); float w=uMade[s.m].w;
	vec3 c=uTint[s.m]*(.05*s.sky*s.nook+.3*s.key*s.key)*mix(.6,1.3,s.grain);
	c+=mix(uPal[5],uPal[4],.25+.5*h)*pow(s.shine*.42,2.2)*mix(1.3,.75,w);
	c+=mix(uPal[4],uPal[5],hot)*hot*.55+rim*mix(uPal[4],uPal[5],.35)*.5*s.nook*smoothstep(-.3,.6,dot(s.n,normalize(vec3(uL.x,.6,uL.z))));
	c+=s.glow*mix(uPal[4]*1.5+.05,uPal[5]*1.1,.28)*(.3+1.25*fbm(pic(uv)*2.3+uSeed,3));
	float f=1.-exp(-uFog*max(0.,s.z-.1)*3.); o=vec4(toScreen(mix(film(c*.85),b,f*(1.-s.glow))),1.); }`;

// Ballpoint: hatched round the form, crossed where it is dark, outlines gone over twice.
S.pen = `void main(){ vec2 p=pic(uv); vec2 w1=vec2(noise(p*9.+uSeed),noise(p*9.+40.))-.5, w2=vec2(noise(p*13.+70.),noise(p*13.+90.))-.5;
	Spot s=look(uv); float ink=0.; float px=max(1.,uShort/1000.);
	float press=.62+.55*fbm(p*mat2(.6,.8,-.8,.6)*vec2(46.,17.)+uSeed,3);
	ink=max(ink,edge(uv+back(w1*.006),1.25*px,1.)*.95); ink=max(ink,edge(uv+back(w2*.008),px,.3)*.6);
	if(s.on){ float d=1.-tone(s); vec3 a1=normalize(vec3(.35,.9,.2)), a2=normalize(vec3(.9,.25,-.35)), a3=normalize(vec3(-.5,.4,.8)); float n=(fbm(s.p*5.,3)-.5)*.05;
		float dense=110.*uDetail;
		float l1=line(cuts(s,a1,dense,n),clamp(d*.95-.08,0.,.8),.2), l2=line(cuts(s,a2,dense*.9,n*1.3),clamp(d*1.25-.55,0.,.75),.2)*step(.4,d), l3=line(cuts(s,a3,dense*1.1,n),clamp(d*1.5-.95,0.,.8),.2)*step(.6,d);
		float broken=smoothstep(.1,.35,noise(vec2(dot(s.p,a1)*60.,dot(s.p,a2)*7.)+uSeed)+d*.5);
		ink=max(ink,max(l1*step(.07,d)*broken*.8,max(l2*.8,l3*.85))); ink=max(ink,smoothstep(.86,1.,d)*.82); }
	ink*=press; ink=clamp(ink*1.12,0.,.97); vec3 c=mix(uPal[1],uPal[1]*.55,smoothstep(.6,1.,ink));
	if(s.on&&s.m==2){ float h=.5+.2*noise(p*vec2(160.,30.)); o=vec4(toScreen(mix(uPal[4],c,ink)),max(ink,h*.85)); return; }
	o=vec4(toScreen(c),ink); }`;

// Dots, closer where it is darker.
S.dots = `void main(){ vec2 p=pic(uv); float ink=0.;
	for(int k=0;k<2;k++){ float f=(k==0?150.:235.)*uDetail; vec2 g=p*f+float(k)*31.7, c=floor(g);
		for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ vec2 q=c+vec2(i,j); vec2 r=rnd2(ivec2(q)+k*977); vec2 m=q+.5+(r-.5)*.9; vec2 at=back((m-float(k)*31.7)/f); if(any(lessThan(at,vec2(0.)))||any(greaterThan(at,vec2(1.)))) continue;
			Spot s=look(at); float d=s.on?1.-tone(s):0.; d=pow(d,1.25); if(rnd(ivec2(q)+k*977+311)>d*1.25) continue;
			float size=mix(.2,.62,d)*(.75+.5*r.x); ink=max(ink,smoothstep(size+.14,size-.14,length(g-m))); } }
	float e=edge(uv+back((vec2(noise(p*14.),noise(p*14.+50.))-.5)*.004),max(1.,uShort/1100.),.8)*smoothstep(.3,.5,noise(p*40.)+.15); ink=max(ink,e*.8);
	Spot s=look(uv); float a=s.on&&s.m==2?.9:0.; o=vec4(toScreen(mix(uPal[4],uPal[1],ink/max(.001,max(ink,a)))),max(ink*.95,a)); }`;

// Engraved: one set of lines round the form, thicker where it is darker.
S.engrave = `void main(){ vec2 p=pic(uv); Spot s=look(uv); float ink=edge(uv,max(1.1,uShort/900.),.9);
	if(s.on){ float d=1.-tone(s); vec3 a1=normalize(vec3(uWay-.5,.85,.3)), a2=normalize(vec3(.8,uWay-.3,-.4)); float n=(noise(s.p*14.)-.5)*.006;
		float dense=128.*uDetail; float l1=line(cuts(s,a1,dense,n),clamp(d*.92,.04,.94),.16); float l2=line(cuts(s,a2,dense,n),clamp(d*1.6-.95,0.,.75),.16)*step(.6,d);
		ink=max(ink,max(l1*step(.07,d),l2));
	} else if(uFog>.3){ float h=p.y*90.*uDetail+.35*noise(p*3.); float d=.34*smoothstep(1.1,.2,uv.y)+.3*(fbm(p*2.5+uSeed,3)-.45); ink=max(ink,line(rows(h),clamp(d,0.,.5),.16)*step(.02,d)); }
	bool a=s.on&&(s.m==2||s.m==6); vec3 c=a?mix(uPal[4],uPal[1],ink*.9):uPal[1]; o=vec4(toScreen(c),a?1.:ink); }`;

// A technical drawing: even lines, a few flat fills.
S.plan = `void main(){ Spot s=look(uv); float px=max(1.,uShort/1000.); float e1=edge(uv,px*1.5,0.), e2=edge(uv,px*.75,1.);
	float a=0.; vec3 c=uPal[1];
	if(s.on&&s.m!=7){ float d=1.-tone(s); vec3 f=s.m==2?uPal[4]:s.m==3?mix(uPal[1],uPal[3],.25):s.m==1?uPal[3]:uPal[2];
		f=mix(f,f*.62,step(.62,d)); f=mix(f,uPal[1],line(rows((pic(uv).x+pic(uv).y)*95.),.16,.12)*step(.8,d)*.6); c=f; a=1.;
		if(s.m==6) c=mix(uPal[4],vec3(1.),.5); }
	else if(s.on) a=line(rows((pic(uv).x-pic(uv).y)*80.),.25,.12)*step(s.key,.1)*.7;
	float ink=max(e1,e2*.7); o=vec4(toScreen(mix(c,uPal[1],ink)),max(a,ink)); }`;

// Two or three flat inks through a screen of dots, not quite in register.
S.riso = `float mesh(vec2 p,float a,float d,float f){ mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a)); vec2 q=fract(r*p*f)-.5; float n=rnd(ivec2(p*1400.))*.2-.1; return smoothstep(.13,-.13,length(q)*1.5-sqrt(d)*1.12+.04+n*step(.02,d)); }
void main(){ vec2 p=pic(uv); vec2 off=back(vec2(.0045,-.003)*(uWay*2.-1.)*2.); Spot s=look(uv), q=look(clamp(uv+off,0.,1.)); float f=92.*uDetail;
	float d=s.on?1.-tone(s):0.; float k=mesh(p,.35,pow(d,1.5),f); k=max(k,edge(uv,max(1.,uShort/1000.),.4)*.8);
	float d2=q.on?(q.m==2||q.m==6?1.:q.m==3?.2:smoothstep(.95,.1,tone(q))*.75+.12):0.; float m=mesh(p+.003,1.3,d2,f);
	float d3=q.on&&q.m!=2?smoothstep(.3,.9,tone(q))*.5:0.; float l=mesh(p,.8,d3,f);
	vec3 c=vec3(1.); float a=0.;
	c=mix(c,uPal[3],l); a=max(a,l*.9); c=mix(c,mix(uPal[4],c*uPal[4],.3),m); a=max(a,m*.96); c=mix(c,uPal[1],k*.94); a=max(a,k*.96);
	float dry=smoothstep(.28,.42,fbm(p*220.,2)+.1); o=vec4(toScreen(c),a*mix(.72,1.,dry)); }`;

// Photocopied once too often.
S.copy = `void main(){ vec2 p=pic(uv); ivec2 cell=ivec2(p*900.); vec2 j=back((vec2(rnd(cell),rnd(cell+77))-.5)*.003); float t=toneAt(uv+j); Spot s=look(uv);
	float m=0.; for(int i=0;i<8;i++){ float a=float(i)*.785+.3; m+=toneAt(uv+back(vec2(cos(a),sin(a))*.035)); } m/=8.;
	float n=fbm(p*260.,2)-.5, big=fbm(p*5.+uSeed,4)-.5; float v=(t-m)*1.5+t-.46+n*.42+big*.3;
	float ink=smoothstep(.05,-.05,v); ink=max(ink,edge(uv+j,max(1.2,uShort/800.),.8)*smoothstep(.3,.5,noise(p*50.)+.2));
	if(!s.on) ink=step(.985-.02*uFog,rnd(ivec2(p*520.)))*step(.45,noise(p*8.)+.1);
	float streak=smoothstep(.72,.8,noise(vec2(p.x*90.,p.y*1.3+uSeed)))*.5; ink*=1.-streak*step(.1,ink)*.7;
	vec3 c=uPal[1]; if(s.on&&(s.m==2||s.m==6)){ c=uPal[4]; ink=max(ink*.9,step(.35,1.-t+n)); } o=vec4(toScreen(c),ink); }`;

// Chalk on a dark ground: every edge, and the grain of things as fine lines.
S.chalk = `void main(){ vec2 p=pic(uv); vec2 j=back((vec2(noise(p*70.),noise(p*70.+33.))-.5)*.0035); Spot s=look(uv+j); float px=max(1.,uShort/1000.);
	float e=edge(uv+j,px*2.2,1.)*.85+edge(uv-j,px*1.1,1.)*.5; float t=s.on?tone(s):0.; float dust=fbm(p*190.,2);
	float l=0.; if(s.on){ float c=fract((t*.7+s.grain*.9)*9.); l=smoothstep(.16,.02,abs(c-.5))*.55+smoothstep(.55,1.,t)*.35;
		l+=line(cuts(s,normalize(vec3(.3,.8,.5)),90.*uDetail,(s.grain-.5)*.05),.22*t,.2)*.35; }
	float a=clamp(e*1.15+l*1.3,0.,1.)*smoothstep(.2,.56,dust+.14); if(s.on) a*=mix(1.,exp(-max(0.,s.z-.1)*2.),min(1.,uFog+.25));
	vec3 c=s.on&&(s.m==2||s.m==6)?uPal[4]:uPal[2]; o=vec4(toScreen(c),clamp(a*1.05,0.,.94)); }`;

// Shapes cut out of flat color.
S.cut = `void main(){ Spot s=look(uv); if(!s.on||s.m==7){ float sh=s.on&&s.key<.12?.5:0.; o=vec4(toScreen(uPal[1]),sh*(1.-uCut)); return; }
	float t=tone(s); vec3 b=s.m==2?uPal[4]:s.m==3?uPal[1]:s.m==1?uPal[3]:s.m==4?mix(uPal[2],uPal[0],.35):s.m==5?mix(uPal[1],uPal[3],.3):uPal[2]; if(s.m==6) b=mix(uPal[4],vec3(1.),.35);
	vec3 c=t>.66?mix(b,vec3(1.),.16*step(.05,luma(b))):t>.34?b:mix(b,uPal[1],.62); if(t<.13) c=uPal[1]*.9; c=mix(c,uPal[0],clamp(1.-exp(-uFog*max(0.,s.z-.15)*2.4),0.,1.)*.8); o=vec4(toScreen(c),1.); }`;

// Light through a thing, so that only its skin is seen.
S.xray = `void main(){ Spot s=look(uv); if(!s.on||s.m==7){ o=vec4(toScreen(uPal[0]*.8),1.-uCut); return; } vec3 v=normalize(s.p-uEye); float k=max(0.,-dot(s.n,v));
	float skin=pow(1.-k,1.6); float deep=fbm(s.p*vec3(3.,7.,3.)+uSeed,4); float e=edge(uv,max(1.,uShort/900.),1.); float a=.1+.85*skin+e*.35+(s.grain-.5)*.25+.16*deep*(1.-skin); a*=mix(1.,.55,smoothstep(.1,.9,s.z));
	a=max(a,s.glow); vec3 c=mix(uPal[0]*.8,mix(uPal[3],uPal[5],smoothstep(.2,.9,a)),clamp(a,0.,1.)); if(s.m==2||s.m==6) c=mix(c,uPal[4],.75*clamp(a*1.3,0.,1.));
	o=vec4(toScreen(c),1.); }`;

// Lines of equal distance or height, as on a map.
S.levels = `void main(){ Spot s=look(uv); float c=(uWay>.5?s.z*(uRange.y-uRange.x):s.p.y+2.)*mix(22.,46.,uDetail-.5); float w=max(fwidth(c),1e-4); if(!s.on||s.m==7){ o=vec4(0.); return; }
	float px=max(1.,uShort/900.); float e=edge(uv,max(1.,uShort/1000.),.2); float l=smoothstep(1.5,.5,(.5-abs(fract(c)-.5))/w/px)*smoothstep(1.2,.5,w); float big=smoothstep(2.6,1.4,(.5-abs(fract(c/5.)-.5))*5./w/px)*smoothstep(3.,1.,w); float t=tone(s);
	float ink=max(max(l*mix(.9,.35,t),big),e*.9); vec3 k=s.m==2||s.m==6?uPal[4]:uPal[1]; float fill=s.m==2?.9:smoothstep(.5,.1,t)*.22; o=vec4(toScreen(k),max(ink,fill)); }`;

// Measured by a beam: a dot for every place it met.
S.points = `void main(){ vec2 p=pic(uv); vec3 c=uPal[0]*.6; float a=0.; for(int k=0;k<2;k++){ float f=(k==0?125.:190.)*uDetail; vec2 g=p*f+float(k)*13.1, b=floor(g);
	for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ vec2 q=b+vec2(i,j); vec2 r=rnd2(ivec2(q)+k*313); vec2 m=q+.5+(r-.5)*vec2(.95,.25); vec2 at=back((m-float(k)*13.1)/f); Spot s=look(clamp(at,0.,1.)); if(!s.on||s.m==7) continue; float t=tone(s); if(r.x>.35+t*.9) continue;
		float size=.2+.3*t+.2*s.glow; float d=smoothstep(size+.16,size-.1,length(g-m)); float near=exp(-max(0.,s.z-.05)*(1.+uFog*3.)); float v=d*mix(.45,1.,smoothstep(0.,.75,t))*near; if(v>a){ a=v; c=s.m==2||s.m==6?uPal[4]:mix(uPal[3],uPal[5],clamp(t*1.2+.1,0.,1.)); } } }
	o=vec4(toScreen(c),clamp(a*1.3,0.,1.)); }`;

// Graphite rubbed into the paper.
S.graphite = `void main(){ vec2 p=pic(uv); Spot s=look(uv); float tooth=fbm(p*230.,2)*.62+.38*noise(p*mat2(.8,.6,-.6,.8)*vec2(170.,520.)); float d=s.on?1.-tone(s):.05*uFog; d=pow(clamp(d,0.,1.),1.15);
	float ink=smoothstep(tooth-.24,tooth+.3,d*1.08)*mix(.55,.98,d); float e=edge(uv+back((vec2(noise(p*11.),noise(p*11.+9.))-.5)*.005),max(1.1,uShort/900.),.7); ink=max(ink,e*smoothstep(.25,.6,tooth)*.85);
	bool a=s.on&&(s.m==2||s.m==6); o=vec4(toScreen(a?mix(uPal[4],uPal[1],ink*.5):uPal[1]),a?max(.82*smoothstep(.1,.45,tooth+.15),ink):ink*(s.on?1.:.5)); }`;

export const STYLES = S;
export const styleProgram = (glass, name) => glass.start(`style ${name}`, `${COMMON}
#define main drawn
${S[name]}
#undef main
void main(){ drawn(); o.rgb*=o.a; }`);

// Out of focus where it is not at the right distance.
const LENS = `in vec2 uv; out vec4 o; ${GLSL.noise} uniform sampler2D uT,uA; uniform vec2 uSize; uniform float uShort,uFocus,uOpen;
float blurAt(vec2 q){ vec4 a=texture(uA,q); return clamp(abs(a.z+a.w/255.-uFocus)-.02,0.,.6)*uOpen; }
void main(){ float b=blurAt(uv); float most=uOpen*.34; float turn=rnd(ivec2(gl_FragCoord.xy))*6.283; vec4 s=texture(uT,uv); s.rgb*=s.rgb; float w=1.;
	for(int i=0;i<40;i++){ float r=sqrt((float(i)+.5)/40.); float t=turn+float(i)*2.39996; vec2 d=vec2(cos(t),sin(t))*r*most; vec2 q=uv+d*uShort/uSize; float c=blurAt(q); float far=length(d); float k=smoothstep(far*.75,far*1.1+.0006,max(c,b*.55)); vec4 v=texture(uT,q); v.rgb*=v.rgb; float hot=1.+3.*smoothstep(.45,1.,max(v.r,max(v.g,v.b))); s+=v*k*hot; w+=k*hot; }
	s/=w; s.rgb=sqrt(s.rgb); o=s; }`;
export const lensProgram = (glass) => glass.start('lens', LENS);
