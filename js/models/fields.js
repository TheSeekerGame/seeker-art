// Models that are not triangles but a rule for how far away they are: liquids, smoke,
// tar, carved forms, what is eaten through. Each is a shader that finds the surface and hands it to note() in space.js.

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
		values: { uBlob: blobs, uMelt: roll.between(0.2, 0.5), uRipple: roll.pick([0, 0, 0.012, 0.03]) },
		shader: `uniform vec4 uBlob[8]; uniform float uMelt,uRipple; ${join}
#define HOLD 1.7
#define STEP .85
float far(vec3 p){ float d=9.; for(int i=0;i<8;i++) if(uBlob[i].w>.02) d=both(d,length(p-uBlob[i].xyz)-uBlob[i].w,uMelt);
	return d+uRipple*sin(p.x*9.+uSeed)*sin(p.y*11.)*sin(p.z*10.); }
vec2 stuff(vec3 p){ return vec2(0.,.1); }
${march(84)}`,
	};
}
liquid.look = (roll, format) => ({ yaw: roll(), pitch: roll.between(-0.07, 0.1), fov: roll.pick([18, 32]), zoom: format === 'face' ? 1.15 : roll.between(0.7, 1.35), x: format === 'face' ? 0 : roll.between(-0.2, 0.2), y: roll.between(-0.12, 0.12) });

// A block something has been at for a long time.
export function eaten(roll, { face = false } = {}) {
	const ball = roll.chance(0.3);
	return {
		name: 'eaten',
		made: made(roll.pick(['concrete', 'stone', 'smooth', 'metal', 'gloss']), { second: roll.pick(['gloss', 'stone', 'matte']) }),
		values: { uBlock: face ? [0.72, 0.72, 0.72, 0] : ball ? [0.95, 0, 0, 1] : [roll.between(0.5, 0.95), roll.between(0.6, 1), roll.between(0.4, 0.8), 0], uBite: [roll.between(1.1, 2.6), roll.between(0.42, 0.56), roll.between(-0.6, 0.6), roll.between(-0.7, 0.7)], uTurn3: [roll() * 1.5, roll.between(-0.3, 0.3)], uGlow: roll.chance(0.3) ? roll.between(0.12, 0.26) : 0 },
		shader: `uniform vec4 uBlock,uBite; uniform vec2 uTurn3; uniform float uGlow; ${join}
#define HOLD 1.55
#define STEP .55
vec3 set(vec3 p){ float c=cos(uTurn3.x),s=sin(uTurn3.x); p.xz=mat2(c,-s,s,c)*p.xz; c=cos(uTurn3.y); s=sin(uTurn3.y); p.xy=mat2(c,-s,s,c)*p.xy; return p; }
float bite(vec3 p){ float n=fbm(p*uBite.x+uSeed,4); return (uBite.y+.26*dot(p,vec3(uBite.z,uBite.w,.35))-n)/uBite.x*1.25; }
float whole(vec3 p){ if(uBlock.w>.5) return length(p)-uBlock.x; vec3 b=abs(p)-uBlock.xyz; return length(max(b,0.))+min(max(b.x,max(b.y,b.z)),0.)-.012; }
float far(vec3 p){ p=set(p); float d=less(whole(p),-bite(p),.03); return uGlow>0.?min(d,length(p)-uGlow):d; }
vec2 stuff(vec3 p){ p=set(p); if(uGlow>0.&&length(p)-uGlow<.01) return vec2(6.,.9); return whole(p)<-.02?vec2(1.,.3):vec2(0.,.1); }
${march(110, 0.002)}`,
	};
}
eaten.look = (roll, format) => ({ yaw: roll.between(-0.1, 0.1), pitch: roll.between(-0.04, 0.09), fov: roll.pick([18, 32]), zoom: format === 'face' ? 1.1 : roll.between(0.75, 1.6), x: format === 'face' ? 0 : roll.between(-0.2, 0.2), y: roll.between(-0.1, 0.1) });

// Smoke that stands still.
export function plume(roll, { face = false } = {}) {
	const n = 7;
	const lean = roll.between(-0.5, 0.5);
	const kind = face ? 'ball' : roll.pick(['column', 'column', 'ball', 'bank']);
	return {
		name: 'plume',
		made: made(roll.pick(['matte', 'matte', 'earth'])),
		values: { uPuff: Array.from({ length: n }, (_, i) => {
			const t = i / (n - 1);
			if (kind === 'column') return [lean * t * t + roll.between(-0.1, 0.1), t * 2 - 1.1, roll.between(-0.1, 0.1), 0.16 + 0.42 * t ** 1.2 * roll.between(0.8, 1.15)];
			if (kind === 'bank') return [(t - 0.5) * 2.6, roll.between(-0.3, 0.1), roll.between(-0.3, 0.3), roll.between(0.3, 0.55)];
			return [roll.between(-0.4, 0.4), roll.between(-0.35, 0.4), roll.between(-0.3, 0.3), roll.between(0.3, 0.55)];
		}), uRough: [roll.between(0.38, 0.52), roll.between(2.6, 4), 0, 0] },
		shader: `uniform vec4 uPuff[7]; uniform vec4 uRough; ${join}
#define HOLD 1.75
#define STEP .6
float far(vec3 p){ float d=9.; for(int i=0;i<7;i++) d=both(d,length(p-uPuff[i].xyz)-uPuff[i].w,.22); if(d>.45) return d-.25; float n=0.,a=.5; vec3 q=p*uRough.y+uSeed; for(int i=0;i<5;i++){ n+=a*abs(noise(q)*2.-1.); q=q*2.04+3.1; a*=.5; } return d-uRough.x*(n-.42); }
vec2 stuff(vec3 p){ return vec2(0.,.1); }
${march(90, 0.004)}`,
	};
}
plume.look = (roll, format) => ({ yaw: roll(), pitch: roll.between(-0.03, 0.05), fov: roll.pick([20, 36]), zoom: format === 'face' ? 1.2 : roll.between(0.8, 1.5), x: format === 'face' ? 0 : roll.between(-0.2, 0.2), y: roll.between(-0.12, 0.08) });

// Something thick, on its way down.
export function tar(roll) {
	return {
		name: 'tar',
		made: made(roll.pick(['gloss', 'chrome', 'gloss', 'smooth'])),
		values: { uRun: Array.from({ length: 9 }, (_, i) => [(i - 4) * 0.34 + roll.between(-0.12, 0.12), roll.between(-1.15, 0.75), roll.between(-0.45, 0.35), roll.between(0.022, 0.062)]), uMelt: roll.between(0.1, 0.24), uPool: roll.chance(0.5) ? -1.15 : -9 },
		shader: `uniform vec4 uRun[9]; uniform float uMelt,uPool; ${join}
#define HOLD 2.3
#define STEP .8
float far(vec3 p){ float w=.05*sin(p.x*3.1+uSeed)+.05*sin(p.z*4.3+p.x*1.7); float d=max(abs(p.y-1.1-w)-.13,length(p.xz)-2.2); d=max(d,-3.);
	for(int i=0;i<9;i++){ vec4 r=uRun[i]; vec3 q=p; q.x+=.03*sin(p.y*3.+float(i)); d=both(d,stick(q,vec3(r.x,1.2,r.z),vec3(r.x,r.y,r.z),r.w*1.15,r.w*.5),uMelt); d=both(d,ball(q,vec3(r.x,r.y-.03,r.z),vec3(r.w*1.35,r.w*1.9,r.w*1.35)),.06); }
	if(uPool>-5.) d=both(d,max(p.y-uPool-.012*sin(length(p.xz)*14.),length(p.xz)-2.2),uMelt); return d; }
vec2 stuff(vec3 p){ return vec2(0.,.1); }
${march(90, 0.0015)}`,
	};
}
tar.look = (roll) => ({ yaw: roll.between(-0.08, 0.08), pitch: roll.between(-0.03, 0.03), fov: roll.pick([24, 38]), zoom: roll.between(1.15, 1.6), x: roll.between(-0.25, 0.25), y: roll.between(-0.1, 0.15) });

// A block with rooms cut into it.
export function hollow(roll, { face = false } = {}) {
	const s = roll.between(0.34, 0.62);
	return {
		name: 'hollow',
		made: made(roll.pick(['concrete', 'concrete', 'stone', 'metal', 'matte']), { second: roll.pick(['matte', 'gloss', 'smooth']) }),
		values: { uBlock: face ? [0.78, 0.78, 0.78, 0] : [roll.between(0.5, 1), roll.between(0.6, 1.1), roll.between(0.45, 0.8), 0], uCell: [s, roll.between(0.25, 0.6), roll.between(0.3, 0.75), roll() * 50], uTurn3: [roll() * 1.5, roll.pick([0, 0, 0.2, -0.3])], uLit: roll.chance(0.45) ? 1 : 0 },
		shader: `uniform vec4 uBlock,uCell; uniform vec2 uTurn3; uniform float uLit; ${join}
#define HOLD 1.75
#define STEP .7
float of(vec3 i,float k){ return rnd(ivec2(int(i.x*7.+i.z*31.+k*13.+uCell.w)+400,int(i.y*11.+i.z*5.+k*3.)+400)); }
vec3 set(vec3 p){ float c=cos(uTurn3.x),s=sin(uTurn3.x); p.xz=mat2(c,-s,s,c)*p.xz; c=cos(uTurn3.y); s=sin(uTurn3.y); p.xy=mat2(c,-s,s,c)*p.xy; return p; }
float hull(vec3 p){ vec3 b=abs(p)-uBlock.xyz; return length(max(b,0.))+min(max(b.x,max(b.y,b.z)),0.)-.006; }
float room(vec3 p){ vec3 q=p/uCell.x+.5, i=floor(q), f=(fract(q)-.5)*uCell.x; if(of(i,0.)<uCell.y) return uCell.x*.2; float a=of(i,1.); vec3 r=uCell.x*vec3(.2+.27*of(i,2.),.2+.27*of(i,3.),.2+.27*of(i,4.)); if(a<.34) r.x=uCell.x; else if(a<.67) r.z=uCell.x; else if(a<.8) r.y=uCell.x; vec3 b=abs(f)-r; return max(b.x,max(b.y,b.z)); }
float far(vec3 p){ p=set(p); return max(hull(p),-room(p)); }
vec2 stuff(vec3 p){ p=set(p); if(hull(p)>-.012) return vec2(0.,.1); vec3 i=floor(p/uCell.x+.5); if(uLit>.5&&of(i,5.)>.9&&length(p)<length(uBlock.xyz)*.62) return vec2(6.,.8); return vec2(1.,.3); }
${march(130, 0.0012)}`,
	};
}
hollow.look = (roll, format) => ({ yaw: roll.between(-0.1, 0.1), pitch: roll.between(-0.03, 0.1), fov: roll.pick([18, 32]), zoom: format === 'face' ? 1.05 : roll.between(0.75, 1.8), x: format === 'face' ? 0 : roll.between(-0.2, 0.2), y: roll.between(-0.1, 0.1) });

// Plain volumes, put together and cut out of each other.
export function form(roll, { face = false } = {}) {
	const n = 5;
	const kinds = roll.pick([[0, 0, 2, 0, 0], [0, 2, 0, 1, 2], [1, 2, 0, 0, 2], [2, 0, 0, 1, 0], [0, 0, 0, 2, 2]]);
	const turns = roll.pick([0, 0, 0.785, 0.3]);
	const at = Array.from({ length: n }, (_, i) => {
		const first = i === 0;
		const q = first ? 0 : 0.55;
		return [roll.between(-q, q), roll.between(-q, q), roll.between(-q, q) * 0.9, kinds[i]];
	});
	const size = Array.from({ length: n }, (_, i) => {
		const k = i === 0 ? 1 : 0.72;
		return [roll.between(0.42, 0.75) * k, roll.between(0.42, 0.8) * k, roll.between(0.34, 0.68) * k, i === 0 ? 1 : i === 1 ? 1 : i === 4 && roll.chance(0.5) ? 1 : -1];
	});
	return {
		name: 'form',
		made: made(roll.pick(['concrete', 'concrete', 'stone', 'metal', 'gloss', 'matte']), { second: roll.pick(['gloss', 'matte', 'metal']) }),
		values: { uAt: at, uBig: size, uTurn4: [turns, roll.pick([0, 0, 0.785]), face ? 0 : roll.between(-0.1, 0.1), 0], uCourse: roll.chance(0.4) ? roll.between(5, 16) : 0 },
		shader: `uniform vec4 uAt[5],uBig[5],uTurn4; uniform float uCourse; ${join}
#define HOLD 1.7
#define STEP .85
vec3 spin(vec3 p,float a){ float c=cos(a),s=sin(a); p.xy=mat2(c,-s,s,c)*p.xy; return p; }
float solid(vec3 p,int i){ vec3 q=p-uAt[i].xyz; if(i==2) q=spin(q,uTurn4.x); if(i==3) q.zy=spin(q.zyx,uTurn4.y).xy; vec3 b=uBig[i].xyz; float k=uAt[i].w;
	if(k<.5){ vec3 e=abs(q)-b; return length(max(e,0.))+min(max(e.x,max(e.y,e.z)),0.)-.008; }
	if(k<1.5) return length(q)-b.x*1.05;
	float r=length(i%2==0?q.xy:q.yz)-b.x*.85; float h=abs(i%2==0?q.z:q.x)-b.y*1.25; return length(max(vec2(r,h),0.))+min(max(r,h),0.)-.008; }
float far(vec3 p){ p=spin(p,uTurn4.z); float d=min(solid(p,0),solid(p,1)); for(int i=2;i<5;i++) d=uBig[i].w>0.?min(d,solid(p,i)):max(d,-solid(p,i)); if(uCourse>0.) d+=.006*smoothstep(.06,.0,abs(fract(p.y*uCourse*.5)-.5)); return d; }
vec2 stuff(vec3 p){ p=spin(p,uTurn4.z); for(int i=2;i<5;i++) if(uBig[i].w<0.&&abs(solid(p,i))<.012) return vec2(1.,.3); return abs(solid(p,1))<.006?vec2(i_odd,.6):vec2(0.,.1); }
${march(110, 0.0012)}`.replace('vec2(i_odd,.6)', roll.chance(0.3) ? 'vec2(2.,.6)' : 'vec2(0.,.6)'),
	};
}
form.look = (roll, format) => ({ yaw: roll(), pitch: roll.between(-0.02, 0.1), fov: roll.pick([16, 30]), zoom: format === 'face' ? 1.15 : roll.between(0.75, 1.6), x: format === 'face' ? 0 : roll.between(-0.2, 0.2), y: roll.between(-0.1, 0.1) });
