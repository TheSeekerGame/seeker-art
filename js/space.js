// From a model to what is known of every point of a picture of it: which way it faces, how
// far it is, how the light falls on it, and what it is made of. How that looks is up to
// styles.js. Three textures:
//   A  facing (2), distance (2)
//   B  key light with its shadow, reflections, light from around, glow of its own
//   C  material, grain of the surface, number of the part, whether anything is there

import { GLSL } from './gl.js';

const VERTEX = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aE;
uniform vec3 uMid; uniform float uBig;
out vec3 vP; out vec3 vN; flat out vec2 vM; out vec2 vU;
#ifdef SHADOW
uniform mat4 uSun;
void main(){ vec3 p=(aP-uMid)*uBig; gl_Position=uSun*vec4(p,1.); if(aE.x>6.5) gl_Position=vec4(0.,0.,9.,1.); }
#else
uniform vec3 uEye,uRight,uUp,uAhead; uniform vec2 uHalf,uShift; uniform vec2 uRange; uniform float uFoc;
void main(){ vec3 p=(aP-uMid)*uBig; vP=p; vN=aN; vM=aE.xy; vU=aE.zw;
	vec3 q=p-uEye; float z=dot(q,uAhead); vec2 xy=vec2(dot(q,uRight),dot(q,uUp))*uFoc+uShift*z;
	float n=max(.02,uRange.x*.5), f=uRange.y*1.5;
	gl_Position=vec4(xy/uHalf,(z*(f+n)-2.*f*n)/(f-n),z); }
#endif`;

// What every kind of model shares when it writes down what it is.
export const WRITE = `${GLSL.noise}
layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; layout(location=2) out vec4 oC;
uniform vec3 uEye,uRight,uUp,uAhead; uniform vec2 uHalf,uShift,uRange; uniform float uFoc;
uniform vec3 uL; uniform float uRoom,uSeed;
// kind of surface, bumps, roughness, shine
uniform vec4 uMade[8];
vec2 oct(vec3 n){ n/=abs(n.x)+abs(n.y)+abs(n.z); vec2 p=n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return p*.5+.5; }
// A studio around the model: a soft sky, a big lamp where the light is, a strip on the side.
float room(vec3 r,float rough){
	float w=.06+rough*.9;
	float s=mix(.16,.62,smoothstep(-.25-w,.75+w,r.y));
	s*=mix(1.,.45,smoothstep(w,-w,r.y+.08)*(1.-rough));
	float big=smoothstep(.72-w*.9,.86+w*.35,dot(r,uL));
	vec3 side=normalize(vec3(-uL.z,uL.y*.3,uL.x)+uRight*.2);
	float a=dot(r,side), b=dot(r,cross(side,vec3(0.,1.,0.)));
	float strip=smoothstep(.5-w,.62+w,a)*smoothstep(.17+w,.1-w*.4,abs(b));
	vec3 back=normalize(-uL+vec3(0.,.5,0.));
	float rim=smoothstep(.8-w,.95+w*.4,dot(r,back));
	float lines=uRoom>.5?smoothstep(.02+w*.5,0.,abs(fract(atan(r.z,r.x)*1.9+r.y*.4)-.5)-.1)*.5*smoothstep(.9,.2,abs(r.y)):0.;
	return s+big*(2.1-rough*1.2)+strip*(1.2-rough*.7)+rim*.7+lines*(1.-rough);
}
// The grain of what a thing is made of, and its bumps.
float grainOf(int kind,vec3 p,inout vec3 n,float bump){
	if(kind==0) return .5;
	float t=.5;
	if(kind==1){ // concrete
		float big=fbm(p*3.+uSeed,4), fine=fbm(p*34.,3), stain=fbm(vec3(p.x*9.,p.y*1.4,p.z*9.)+3.,3);
		t=clamp(.5+(big-.5)*.5+(fine-.5)*.35+(stain-.5)*.6,0.,1.);
		float e=.008; vec3 g=vec3(fbm((p+vec3(e,0,0))*48.,3),fbm((p+vec3(0,e,0))*48.,3),fbm((p+vec3(0,0,e))*48.,3))-fbm(p*48.,3);
		n=normalize(n-g*bump*1.7);
	} else if(kind==2){ // brushed metal
		t=.5+.3*(fbm(vec3(p.x*4.,p.y*150.,p.z*4.),3)-.5)+.25*(fbm(p*5.,3)-.5);
	} else if(kind==3){ // stone
		float e=.01; vec3 q=p*9.+uSeed; float h=fbm(q,5);
		vec3 g=vec3(fbm(q+vec3(e*9.,0,0),5),fbm(q+vec3(0,e*9.,0),5),fbm(q+vec3(0,0,e*9.),5))-h;
		n=normalize(n-g*bump*7.); t=clamp(.5+(h-.5)*1.5,0.,1.);
	} else if(kind==4){ // worn paint
		float w=smoothstep(.56,.66,fbm(p*7.+uSeed,5)); t=mix(.55,.1,w)+.15*(fbm(p*40.,2)-.5);
	} else if(kind==5){ // paper
		t=.5+.25*(fbm(p*60.,3)-.5)+.2*(fbm(p*6.,3)-.5);
		float e=.01; vec3 g=vec3(noise((p+vec3(e,0,0))*12.),noise((p+vec3(0,e,0))*12.),noise((p+vec3(0,0,e))*12.))-noise(p*12.); n=normalize(n-g*bump*2.);
	} else { // earth: layers of it
		float h=fbm(p*vec3(5.,22.,5.)+uSeed,4); t=clamp(.5+(h-.5)*1.7,0.,1.); n=normalize(n+vec3(h-.5)*bump);
	}
	return t;
}
void note(vec3 p,vec3 n,float m,float part,float shadow,float grain,float glow){
	float z=clamp((dot(p-uEye,uAhead)-uRange.x)/(uRange.y-uRange.x),0.,1.);
	float hi=floor(z*255.)/255.; 
	vec4 made=uMade[int(m+.5)];
	vec3 v=normalize(p-uEye);
	float nl=max(0.,dot(n,uL));
	vec3 r=reflect(v,n);
	float f=.04+.96*pow(1.-max(0.,-dot(n,v)),5.);
	float shine=room(r,made.z)*mix(f,1.,made.w);
	shine*=mix(1.,.35+.65*shadow,.5*(1.-made.w));
	float sky=.5+.5*n.y; sky=mix(sky,.5+.5*dot(n,-v),.35);
	oA=vec4(oct(n),hi,(z-hi)*255.);
	oB=vec4(nl*shadow,clamp(shine*.4,0.,1.),sky,glow);
	oC=vec4(m/7.,grain,part,1.);
}
`;

const MESH = `in vec3 vP; in vec3 vN; flat in vec2 vM; in vec2 vU;
${WRITE}
uniform sampler2DShadow uShade; uniform mat4 uSun; uniform float uSoft;
float shadowAt(vec3 p,vec3 n){
	vec4 q=uSun*vec4(p+n*.012,1.); vec3 s=q.xyz*.5+.5; if(s.z>1.||any(lessThan(s.xy,vec2(0.)))||any(greaterThan(s.xy,vec2(1.)))) return 1.;
	float sum=0.; float a=rnd(ivec2(gl_FragCoord.xy))*6.283; 
	for(int i=0;i<12;i++){ float r=sqrt((float(i)+.5)/12.)*uSoft; float t=a+float(i)*2.3999; sum+=texture(uShade,vec3(s.xy+vec2(cos(t),sin(t))*r,s.z-.0016-r*.1)); }
	return sum/12.; }
void main(){
	vec3 n=normalize(vN); vec3 g=cross(dFdx(vP),dFdy(vP)); if(dot(g,uEye-vP)<0.) g=-g; if(dot(n,g)<0.) n=-n;
	float m=vM.x; vec4 made=uMade[int(m+.5)];
	vec3 flatN=n; float t=grainOf(int(made.x+.5),vP,n,made.y);
	note(vP,n,m,fract(vM.y*.61803+.11),shadowAt(vP,flatN)*smoothstep(-.02,.12,dot(flatN,uL)),t,m>5.5&&m<6.5?1.:0.);
}`;

const NIGHT = 'void main(){}';

// Corners and gaps that little light gets into, worked out from the distances around.
export const READ = `
uniform sampler2D uA,uB,uC; uniform vec3 uEye,uRight,uUp,uAhead; uniform vec2 uHalf,uShift,uRange; uniform float uFoc;
vec3 unoct(vec2 e){ e=e*2.-1.; vec3 n=vec3(e,1.-abs(e.x)-abs(e.y)); float t=max(-n.z,0.); n.x+=n.x>=0.?-t:t; n.y+=n.y>=0.?-t:t; return normalize(n); }
float farAt(vec4 a){ return a.z+a.w/255.; }
vec3 placeAt(vec2 q,float z){ float d=mix(uRange.x,uRange.y,z); vec2 s=((q*2.-1.)*uHalf-uShift)/uFoc; return uEye+(uAhead+uRight*s.x+uUp*s.y)*d; }
vec2 seenAt(vec3 p){ vec3 q=p-uEye; float z=dot(q,uAhead); return ((vec2(dot(q,uRight),dot(q,uUp))*uFoc/z+uShift)/uHalf)*.5+.5; }
`;

const NOOK = `in vec2 uv; out vec4 o; ${GLSL.noise} ${READ} uniform float uReach;
void main(){
	vec4 a=texture(uA,uv); vec4 c=texture(uC,uv); if(c.a<.5){ o=vec4(1.); return; }
	vec3 n=unoct(a.xy), p=placeAt(uv,farAt(a)); float sum=0.; float turn=rnd(ivec2(gl_FragCoord.xy))*6.283;
	vec3 t=normalize(cross(n,abs(n.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.))), b=cross(n,t); float all=0.;
	for(int i=0;i<16;i++){ float k=(float(i)+.5)/16.; float h=1.-k*.94; float r=sqrt(1.-h*h); float w=turn+float(i)*2.3999;
		float far=uReach*(.12+.88*fract(float(i)*.7549+turn)); vec3 q=p+(t*cos(w)*r+b*sin(w)*r+n*h)*far; vec2 s=seenAt(q);
		if(any(lessThan(s,vec2(0.)))||any(greaterThan(s,vec2(1.)))) { all+=1.; continue; }
		vec4 e=texture(uA,s); float there=mix(uRange.x,uRange.y,farAt(e)); float here=dot(q-uEye,uAhead); float gap=here-there;
		if(texture(uC,s).a>.5&&gap>.004) sum+=smoothstep(uReach*2.2,0.,gap); all+=1.; }
	o=vec4(1.-sum/all); }`;

const SOFTEN = `in vec2 uv; out vec4 o; uniform sampler2D uT,uA; uniform vec2 uStep;
void main(){ float s=0.,w=0.; vec4 a=texture(uA,uv); float z=a.z+a.w/255.; for(int i=-3;i<=3;i++){ vec2 q=uv+uStep*float(i); vec4 b=texture(uA,q); float k=exp(-abs(b.z+b.w/255.-z)*140.)*(1.-abs(float(i))*.18); s+=texture(uT,q).r*k; w+=k; } o=vec4(s/w); }`;

// Other kinds of models are written whole as shaders (fields.js) and end in `note`.
const VIEW = `in vec2 uv;
vec3 rayAt(vec2 q){ vec2 s=((q*2.-1.)*uHalf-uShift)/uFoc; return normalize(uAhead+uRight*s.x+uUp*s.y); }
void nothing(){ oA=vec4(.5,.5,1.,1.); oB=vec4(0.); oC=vec4(0.); }
`;

export function spaceProgram(glass, model) {
	if (model.shader) return [glass.start(`field ${model.name}`, `${WRITE}${VIEW}${model.shader}`)];
	return [glass.start('mesh', MESH, VERTEX), glass.start('night', NIGHT, VERTEX, '#define SHADOW\n')];
}

export const nookPrograms = (glass) => [glass.start('nook', NOOK), glass.start('soften', SOFTEN)];

// --- Camera and sun --------------------------------------------------------------------

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
	const l = Math.hypot(...a) || 1;
	return a.map((v) => v / l);
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// yaw, pitch and roll in turns of a circle; `zoom` 1 fills the shorter side with a model of
// its size; `x` and `y` move it in the picture, 1 being half of the shorter side.
export function lookAt({ yaw = 0, pitch = 0, roll = 0, fov = 30, zoom = 0.85, x = 0, y = 0, at = [0, 0, 0], depth = [1.3, 1.3] }, aspect) {
	const [a, b] = [yaw * 2 * Math.PI, pitch * 2 * Math.PI];
	const back = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)];
	const ahead = back.map((v) => -v);
	let right = unit(cross(ahead, [0, 1, 0]));
	let up = cross(right, ahead);
	const [c, s] = [Math.cos(roll * 2 * Math.PI), Math.sin(roll * 2 * Math.PI)];
	[right, up] = [right.map((v, i) => v * c + up[i] * s), up.map((v, i) => v * c - right[i] * s)];
	const foc = 1 / Math.tan((fov * Math.PI) / 360);
	const far = foc / zoom;
	const eye = back.map((v, i) => at[i] + v * far);
	return {
		uEye: eye, uRight: right, uUp: up, uAhead: ahead, uFoc: foc,
		uHalf: aspect >= 1 ? [aspect, 1] : [1, 1 / aspect],
		uShift: [x, y],
		uRange: [Math.max(0.03, far - depth[0]), far + depth[1]],
		far,
	};
}

// The sun stands by the camera: `side` -1 left to 1 right and beyond, `high` 0 to 1.
export function sunAt(view, { side = -0.6, high = 0.5, front = 0.6 }) {
	const l = unit([0, 1, 2].map((i) => view.uRight[i] * side + view.uUp[i] * high - view.uAhead[i] * front));
	const x = unit(cross(Math.abs(l[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], l));
	const y = cross(l, x);
	const size = 1.35;
	// Columns of a flat projection that holds the model, seen from the sun.
	const m = [];
	for (let i = 0; i < 3; i++) m.push(x[i] / size, y[i] / size, -l[i] / 3, 0);
	m.push(0, 0, 0, 1);
	return { uL: l, uSun: m };
}

// Draws a model into its three textures, and works out the nooks.
export function drawSpace(glass, model, view, sun, { w, h, soft = 0.006, room = 0, seed = 0, nook = 0.35 }) {
	const { gl } = glass;
	const page = glass.page(w, h, { count: 3, depth: !model.shader });
	const made = model.made.flat();
	const values = { ...view, ...sun, uRoom: room, uSeed: seed, uMade: made, ...model.values };
	if (model.shader) glass.fill(page, glass.programs.get(`field ${model.name}`), { ...values, uSize: [w, h] });
	else {
		const night = glass.shade(1536);
		values.uMid = model.center;
		values.uBig = 1 / model.radius;
		gl.enable(gl.DEPTH_TEST);
		gl.disable(gl.BLEND);
		gl.depthFunc(gl.LEQUAL);
		gl.bindFramebuffer(gl.FRAMEBUFFER, night.frame);
		gl.viewport(0, 0, night.size, night.size);
		gl.clearDepth(1);
		gl.clear(gl.DEPTH_BUFFER_BIT);
		glass.use(glass.programs.get('night'), values);
		gl.bindVertexArray(model.on.vao);
		gl.drawElements(gl.TRIANGLES, model.on.count, gl.UNSIGNED_INT, 0);
		glass.onto(page);
		gl.clearBufferfv(gl.COLOR, 0, [0.5, 0.5, 1, 1]);
		gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]);
		gl.clearBufferfv(gl.COLOR, 2, [0, 0, 0, 0]);
		gl.clear(gl.DEPTH_BUFFER_BIT);
		glass.use(glass.programs.get('mesh'), { ...values, uShade: night.texture, uSoft: soft });
		gl.drawElements(gl.TRIANGLES, model.on.count, gl.UNSIGNED_INT, 0);
		gl.disable(gl.DEPTH_TEST);
	}
	const read = { ...view, uA: page.textures[0], uB: page.textures[1], uC: page.textures[2] };
	const [hw, hh] = [Math.ceil(w / 2), Math.ceil(h / 2)];
	const first = glass.page(hw, hh);
	const second = glass.page(hw, hh);
	glass.fill(first, glass.programs.get('nook'), { ...read, uReach: nook });
	glass.fill(second, glass.programs.get('soften'), { uT: first, uA: page.textures[0], uStep: [1.5 / hw, 0] });
	glass.fill(first, glass.programs.get('soften'), { uT: second, uA: page.textures[0], uStep: [0, 1.5 / hh] });
	glass.free(second);
	return { page, nooks: first, read: { ...read, uNook: first } };
}

export { dot };
