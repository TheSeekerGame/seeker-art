// Models that are not triangles but a rule for how far away they are: liquids, marbled
// ink, heads. Each is a shader that finds the surface and hands it to note() in space.js.

import { made } from './built.js';

const join = `
float both(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float less(float a,float b,float k){ return -both(-a,b,k); }
float ball(vec3 p,vec3 c,vec3 r){ p-=c; float k=length(p/r); return k<.001?-min(r.x,min(r.y,r.z)):k*(k-1.)/length(p/(r*r)); }
float stick(vec3 p,vec3 a,vec3 b,float r1,float r2){ vec3 q=p-a, d=b-a; float h=clamp(dot(q,d)/dot(d,d),0.,1.); return length(q-d*h)-mix(r1,r2,h); }
`;

// Walks a ray to where far() is nothing. A model gives far(), what it is made of there,
// and how big a ball holds it.
const march = (steps, fine = 0.0012) => `
vec3 facing(vec3 p){ vec2 e=vec2(${fine},-${fine}); return normalize(e.xyy*far(p+e.xyy)+e.yyx*far(p+e.yyx)+e.yxy*far(p+e.yxy)+e.xxx*far(p+e.xxx)); }
void main(){
	vec3 d=rayAt(uv), at=uEye; float b=dot(at,d), c=dot(at,at)-HOLD*HOLD, h=b*b-c; if(h<0.){ nothing(); return; }
	float t=max(0.,-b-sqrt(h)), end=-b+sqrt(h); float gap=1.; 
	for(int i=0;i<${steps};i++){ gap=far(at+d*t); if(gap<.0008||t>end) break; t+=gap*STEP; }
	if(t>end||gap>.02){ nothing(); return; }
	vec3 p=at+d*t, n=facing(p); float shade=1.; float s=.03;
	for(int i=0;i<28;i++){ float g=far(p+n*.012+uL*s); shade=min(shade,g*11./s); s+=clamp(g,.015,.12); if(shade<.01||s>1.6) break; }
	vec2 m=stuff(p); vec4 made_=uMade[int(m.x+.5)]; vec3 q=n; float g=grainOf(int(made_.x+.5),p,q,made_.y);
	note(p,q,m.x,m.y,clamp(shade,0.,1.),g,m.x>5.5&&m.x<6.5?1.:0.);
}`;

export function liquid(roll, { face = false } = {}) {
	const n = face ? roll.int(3, 6) : roll.int(4, 8);
	const long = roll.chance(0.45);
	const blobs = Array.from({ length: 8 }, (_, i) => {
		if (i >= n) return [9, 9, 9, 0.01];
		const a = i * 2.4 + roll();
		const q = (i / n) ** 0.7 * (face ? 0.5 : roll.between(0.5, 0.95));
		return [Math.cos(a) * q, (roll() - 0.5) * (long ? 1.9 : 1.2) * (face ? 0.6 : 1), Math.sin(a) * q * 0.7, roll.between(0.12, 0.42) * (i ? 1 : 1.25)];
	});
	return {
		name: 'liquid',
		made: made(roll.pick(['chrome', 'chrome', 'gloss', 'smooth'])),
		values: { uBlob: blobs, uRing: [roll.between(0.5, 0.95), roll.chance(0.45) ? roll.between(0.035, 0.11) : 0, roll.between(0.3, 1.4), roll() * 3], uMelt: roll.between(0.2, 0.5), uRipple: roll.pick([0, 0, 0.012, 0.03]) },
		shader: `uniform vec4 uBlob[8]; uniform vec4 uRing; uniform float uMelt,uRipple; ${join}
#define HOLD 1.7
#define STEP .85
float far(vec3 p){ float d=9.; for(int i=0;i<8;i++) if(uBlob[i].w>.02) d=both(d,length(p-uBlob[i].xyz)-uBlob[i].w,uMelt);
	if(uRing.y>0.){ vec3 q=p; float c=cos(uRing.z),s=sin(uRing.z); q.yz=mat2(c,-s,s,c)*q.yz; d=both(d,length(vec2(length(q.xz)-uRing.x,q.y))-uRing.y*(1.+.5*sin(atan(q.z,q.x)*2.+uRing.w)),uMelt*.5); }
	return d+uRipple*sin(p.x*9.+uSeed)*sin(p.y*11.)*sin(p.z*10.); }
vec2 stuff(vec3 p){ return vec2(0.,.1); }
${march(84)}`,
	};
}
liquid.look = (roll, format) => ({ yaw: roll(), pitch: roll.between(-0.07, 0.1), fov: roll.pick([18, 32]), zoom: format === 'face' ? 1.15 : roll.between(0.7, 1.35), x: format === 'face' ? 0 : roll.between(-0.2, 0.2), y: roll.between(-0.12, 0.12) });

// Ink stirred in water, with a relief of its own.
export function marble(roll) {
	return {
		name: 'marble',
		made: made(roll.pick(['gloss', 'smooth', 'chrome', 'gloss'])),
		values: { uFlow: [roll.between(0.45, 1.1), roll.between(0.7, 1.7), roll.between(2, 6), roll.between(0.4, 1.3)], uBulge: roll.between(0.035, 0.09), uHole: [roll.between(-0.5, 0.5), roll.between(-0.5, 0.5), roll.chance(0.5) ? roll.between(0.15, 0.4) : 0] },
		shader: `uniform vec4 uFlow; uniform float uBulge; uniform vec3 uHole;
float stir(vec2 p,out float band){ vec2 h=p-uHole.xy; float r=length(h); if(uHole.z>0.) p=uHole.xy+h*(1.+uHole.z*.6/(r*r+.06));
	vec2 q=vec2(fbm(p*uFlow.x+uSeed,4),fbm(p*uFlow.x+uSeed+5.2,4)); vec2 w=vec2(fbm(p*uFlow.x+q*uFlow.y*2.+1.7,4),fbm(p*uFlow.x+q*uFlow.y*2.+9.2,4));
	float v=fbm(p*uFlow.x+w*uFlow.y*2.,4); band=v*uFlow.z*2.+w.x*uFlow.w*2.; float f=abs(fract(band)-.5)*2.; float s=f*f*(3.-2.*f); if(uHole.z>0.) s*=smoothstep(uHole.z*.5,uHole.z*.9,r); return s*.75+v*.9; }
void main(){ vec3 d=rayAt(uv); float t=-uEye.z/d.z; if(t<0.){ nothing(); return; } vec3 p=uEye+d*t; float b,c; float h=stir(p.xy,b); float e=.004; 
	vec2 g=vec2(stir(p.xy+vec2(e,0.),c)-h,stir(p.xy+vec2(0.,e),c)-h)/e; vec3 n=normalize(vec3(-g*uBulge,1.)); p.z=h*uBulge*1.2; float m=mod(floor(b),5.)==2.?2.:mod(floor(b),2.)==1.?1.:0.; 
	float s=1.; for(int i=1;i<9;i++){ float k=float(i)*.022; float u=stir(p.xy+uL.xy*k,c)*uBulge*1.2; s=min(s,1.-smoothstep(0.,.02,u-p.z-uL.z*k*.55)); }
	note(p,n,m,fract(floor(b)*.37),s,.5,0.); }`,
	};
}
marble.look = (roll) => ({ yaw: roll.between(-0.06, 0.06), pitch: roll.between(-0.07, 0.02), roll: roll(), fov: 30, zoom: roll.between(0.8, 1.6), depth: [1, 1] });

// A head, cast or carved; or what is left of one.
export function head(roll) {
	const skull = roll.chance(0.4);
	return {
		name: 'head',
		made: made(roll.pick(['smooth', 'matte', 'stone', 'gloss', 'metal']), { second: 'smooth', accent: 'gloss' }),
		values: {
			uSkull: skull ? 1 : 0,
			uForm: [roll.between(0.94, 1.08), roll.between(0.94, 1.06), roll.between(0.9, 1.15), roll.between(0.8, 1.2)],
			// Cut into slices that slid, or with a part of it gone.
			uSlice: [roll.chance(0.34) ? roll.between(3, 11) : 0, roll.between(0.05, 0.2), roll() * 9, roll.pick([0, 0, 1])],
			uGone: [roll.chance(0.25) ? 1 : 0, roll.between(-0.5, 0.5), roll.between(-0.2, 0.7), roll.between(0.3, 0.7)],
			uBand: roll.pick([0, 0, 0, 1, 2]),
		},
		shader: `uniform float uSkull,uBand; uniform vec4 uForm,uSlice,uGone; ${join}
#define HOLD 1.55
#define STEP .8
float face(vec3 p){ vec3 q=vec3(abs(p.x),p.yz); p.x*=1./uForm.x; q.x*=1./uForm.x;
	float d=ball(p,vec3(0.,.3,-.1),vec3(.5,.52,.6)); // skull
	d=both(d,ball(p,vec3(0.,-.02,.16),vec3(.4,.55,.38)),.18);
	d=both(d,ball(p,vec3(0.,-.42,.26),vec3(.21,.17,.22)),.22); // chin
	d=both(d,stick(q,vec3(.3,-.3,.02),vec3(.08,-.5,.36),.11,.1),.16); // jaw
	d=both(d,ball(q,vec3(.25,-.02,.34),vec3(.13,.1,.12)),.14); // cheekbones
	d=both(d,stick(q,vec3(.05,.235,.515),vec3(.25,.215,.42),.05,.045),.1); // brow
	d=less(d,ball(q,vec3(.175,.1,.56),vec3(.13,.085,.13)),.09); // sockets
	d=both(d,ball(q,vec3(.17,.095,.4),vec3(.088,.075,.085)),.03); // eyes
	d=less(d,(abs(q.y-.088-.1*(q.x-.17)*(q.x-.17))+max(0.,abs(q.x-.17)-.075)*.9+max(0.,.42-q.z)-.006),.02);
	d=both(d,stick(p,vec3(0.,.17,.53),vec3(0.,-.06,.63*uForm.w*.5+.34),.038,.06),.07); // nose
	d=both(d,ball(q,vec3(.055,-.075,.56),vec3(.05,.04,.055)),.05);
	d=less(d,ball(q,vec3(.035,-.115,.585),vec3(.022,.018,.03)),.02);
	d=both(d,ball(p,vec3(0.,-.215,.5),vec3(.125,.035,.07)),.045); d=both(d,ball(p,vec3(0.,-.275,.49),vec3(.1,.04,.07)),.045); // lips
	d=less(d,(length(vec2(p.y+.243-.25*p.x*p.x,max(0.,.5-p.z)))+max(0.,abs(p.x)-.12)-.008),.025);
	float ear=ball(q,vec3(.47,.05,-.08),vec3(.045,.15,.1)); ear=less(ear,ball(q,vec3(.52,.06,-.055),vec3(.035,.09,.055)),.03); d=both(d,ear,.05);
	d=both(d,stick(p,vec3(0.,-.35,-.08),vec3(0.,-.95,-.16),.24,.26),.13); d=both(d,ball(q,vec3(.34,-1.2,-.18),vec3(.56,.26,.34)),.2); // neck, shoulders
	return d; }
float bone(vec3 p){ vec3 q=vec3(abs(p.x),p.yz); p.x*=1./uForm.x; q.x*=1./uForm.x;
	float d=ball(p,vec3(0.,.32,-.1),vec3(.5,.49,.6)); d=both(d,ball(p,vec3(0.,.1,.18),vec3(.37,.38,.34)),.12);
	d=both(d,stick(q,vec3(.06,.24,.5),vec3(.3,.22,.38),.05,.055),.07); d=both(d,stick(q,vec3(.24,-.06,.42),vec3(.43,-.02,.08),.055,.035),.06); // brow, cheekbones
	d=less(d,ball(q,vec3(.19,.085,.48),vec3(.125,.115,.2)),.05); d=less(d,ball(vec3(q.x-.02*(p.y+.1),p.yz),vec3(.032,-.07,.52),vec3(.045,.095,.14)),.03); // sockets, nose
	d=less(d,ball(q,vec3(.46,-.05,.25),vec3(.1,.16,.2)),.1);
	d=both(d,ball(p,vec3(0.,-.24,.3),vec3(.19,.15,.2)),.07); // upper jaw
	float jaw=stick(q,vec3(.325,-.08,.03),vec3(.25,-.47,.1),.032,.05); jaw=both(jaw,stick(q,vec3(.27,-.48,.1),vec3(.07,-.56,.4),.065,.08),.06); jaw=both(jaw,ball(p,vec3(0.,-.45,.36),vec3(.17,.09,.12)),.06); d=both(d,jaw,.05); d=both(d,ball(q,vec3(.3,.02,.0),vec3(.17,.2,.26)),.12);
	float a=atan(p.x,p.z-.2); float w=abs(fract(a*5.2)-.5); float r=length(vec2(p.x*1.05,p.z-.2)); float teeth=max(abs(r-.275)-.035*(1.-w*w*1.6),max(abs(p.y+.35)-.1,.12-p.z)); teeth=max(teeth,-(abs(p.y+.345)-.006)); teeth=max(teeth,.014-abs(w-.5)*.28); d=min(d,teeth*.7); return d; }
vec3 slid(vec3 p,out float k){ k=0.; if(uSlice.x>0.){ float a=uSlice.w>.5?p.y*.86+p.x*.5:p.y; k=floor(a*uSlice.x+uSlice.z); float r=rnd(ivec2(int(k),7))-.5; p.x-=r*uSlice.y*2.; p.z-=(rnd(ivec2(int(k),9))-.5)*uSlice.y; } return p; }
float far(vec3 p){ float k; vec3 q=slid(p,k); q.y=q.y/uForm.y+.18; float d=uSkull>.5?bone(q):face(q);
	if(uSlice.x>0.){ float a=uSlice.w>.5?p.y*.86+p.x*.5:p.y; float g=(.5-abs(fract(a*uSlice.x+uSlice.z)-.5))/uSlice.x; d=max(d*.8,.006-g); }
	if(uGone.x>.5){ vec3 c=q-vec3(uGone.y,uGone.z,.3); float n=fbm(c*3.+uSeed,3)*.35; d=max(d,uGone.w-.1-length(c)+n); d=min(d,max(length(c)-.06,0.)+.02); }
	return d; }
vec2 stuff(vec3 p){ float k; vec3 q=slid(p,k); q.y=q.y/uForm.y+.18; if(uGone.x>.5&&length(q-vec3(uGone.y,uGone.z,.3))<.12) return vec2(6.,.9); if(uBand>1.5&&q.y>.03&&q.y<.17&&q.z>0.) return vec2(2.,.7); if(uBand>.5&&uBand<1.5&&q.x>0.) return vec2(1.,.4); if(uSlice.x>0.&&mod(k,4.)==1.) return vec2(1.,.3); return vec2(0.,.1); }
${march(96, 0.0015)}`,
	};
}
head.look = (roll, format) => ({ yaw: format === 'face' ? roll.pick([0, 0, roll.between(-0.09, 0.09)]) : roll.pick([0, 0.25, -0.25, roll.between(-0.14, 0.14), roll.between(-0.14, 0.14)]), pitch: roll.between(-0.06, 0.05), roll: roll.chance(0.25) ? roll.between(-0.08, 0.08) : 0, fov: roll.pick([14, 26]), zoom: format === 'face' ? roll.between(1.2, 1.5) : roll.between(0.8, 1.9), x: format === 'face' ? 0 : roll.between(-0.2, 0.2), y: format === 'face' ? -0.02 : roll.between(-0.12, 0.08) });
