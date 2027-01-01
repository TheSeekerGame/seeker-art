// One WebGL2 context for every picture, with what it needs kept for the next one: programs,
// textures of each size, and models.

export const GLSL = {
	// Chance and noise, the same on every device: worked out in whole numbers.
	noise: `
uint mixup(uint x){ x^=x>>16; x*=0x7feb352du; x^=x>>15; x*=0x846ca68bu; x^=x>>16; return x; }
float rnd(ivec2 p){ return float(mixup(uint(p.x)*1597334677u ^ uint(p.y)*3812015801u))*2.3283064e-10; }
float rnd(ivec3 p){ return float(mixup(uint(p.x)*1597334677u ^ uint(p.y)*3812015801u ^ uint(p.z)*2798796415u))*2.3283064e-10; }
vec2 rnd2(ivec2 p){ uint h=mixup(uint(p.x)*1597334677u ^ uint(p.y)*3812015801u); return vec2(float(h)*2.3283064e-10, float(mixup(h))*2.3283064e-10); }
float noise(vec2 x){ vec2 i=floor(x), f=x-i; f=f*f*f*(f*(f*6.-15.)+10.); ivec2 p=ivec2(i);
	return mix(mix(rnd(p),rnd(p+ivec2(1,0)),f.x),mix(rnd(p+ivec2(0,1)),rnd(p+ivec2(1,1)),f.x),f.y); }
float noise(vec3 x){ vec3 i=floor(x), f=x-i; f=f*f*(3.-2.*f); ivec3 p=ivec3(i);
	return mix(mix(mix(rnd(p),rnd(p+ivec3(1,0,0)),f.x),mix(rnd(p+ivec3(0,1,0)),rnd(p+ivec3(1,1,0)),f.x),f.y),
	mix(mix(rnd(p+ivec3(0,0,1)),rnd(p+ivec3(1,0,1)),f.x),mix(rnd(p+ivec3(0,1,1)),rnd(p+ivec3(1,1,1)),f.x),f.y),f.z); }
const mat2 SPIN=mat2(.8,.6,-.6,.8);
float fbm(vec2 p,int n){ float s=0.,a=.5,t=0.; for(int i=0;i<n;i++){ s+=a*noise(p); t+=a; p=SPIN*p*2.03+17.3; a*=.5; } return s/t; }
float fbm(vec3 p,int n){ float s=0.,a=.5,t=0.; for(int i=0;i<n;i++){ s+=a*noise(p); t+=a; p=p.zxy*2.03+vec3(7.1,3.3,11.7); a*=.5; } return s/t; }
`,
	color: `
float luma(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
vec3 toLinear(vec3 c){ return pow(max(c,0.),vec3(2.2)); }
vec3 toScreen(vec3 c){ return pow(max(c,0.),vec3(1./2.2)); }
`,
};

const QUAD = `#version 300 es
out vec2 uv; void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.; uv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
float ease(float a,float b,float x){ float t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
#define smoothstep ease
`;

export class Lost extends Error {}

export class Glass {
	constructor() {
		this.canvas = typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(16, 16);
		const gl = this.canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
		if (!gl) throw new Error('no webgl2');
		this.gl = gl;
		this.lost = false;
		this.canvas.addEventListener('webglcontextlost', (e) => {
			e.preventDefault();
			this.lost = true;
		});
		// Dark pictures need more than 256 steps between black and white on the way.
		this.deep = gl.getExtension('EXT_color_buffer_float') ? gl.RGBA16F : gl.getExtension('EXT_color_buffer_half_float') ? gl.RGBA16F : gl.RGBA8;
		gl.getExtension('OES_texture_float_linear');
		this.parallel = gl.getExtension('KHR_parallel_shader_compile');
		this.most = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 8192);
		this.programs = new Map();
		this.spare = [];
		this.nothing = gl.createVertexArray();
		gl.disable(gl.DITHER);
	}

	// --- Programs ----------------------------------------------------------------------

	start(name, fragment, vertex = QUAD, defines = '') {
		let p = this.programs.get(name);
		if (p) return p;
		const { gl } = this;
		const make = (type, text) => {
			const s = gl.createShader(type);
			gl.shaderSource(s, text);
			gl.compileShader(s);
			return s;
		};
		const parts = [make(gl.VERTEX_SHADER, vertex.replace('#version 300 es\n', HEAD + defines)), make(gl.FRAGMENT_SHADER, HEAD + defines + fragment)];
		const program = gl.createProgram();
		parts.forEach((s) => gl.attachShader(program, s));
		gl.linkProgram(program);
		p = { name, program, parts, ready: false, at: new Map() };
		this.programs.set(name, p);
		return p;
	}

	// Resolves when a program can be used without holding up the page.
	async wait(p) {
		const { gl } = this;
		if (p.ready) return p;
		while (this.parallel && !gl.getProgramParameter(p.program, this.parallel.COMPLETION_STATUS_KHR) && !gl.isContextLost()) await new Promise((r) => setTimeout(r, 4));
		if (gl.isContextLost()) throw new Lost('lost');
		if (!gl.getProgramParameter(p.program, gl.LINK_STATUS)) {
			const why = p.parts.map((s) => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(p.program);
			this.programs.delete(p.name);
			throw new Error(`${p.name}: ${why}`);
		}
		p.ready = true;
		return p;
	}

	// Sets what a program is given. Numbers, lists of them, and textures.
	use(p, values) {
		const { gl } = this;
		gl.useProgram(p.program);
		if (!p.kinds) {
			p.kinds = new Map();
			let unit = 0;
			for (let i = 0; i < gl.getProgramParameter(p.program, gl.ACTIVE_UNIFORMS); i++) {
				const { name, type } = gl.getActiveUniform(p.program, i);
				const sampler = type === gl.SAMPLER_2D || type === gl.SAMPLER_2D_SHADOW;
				p.kinds.set(name.replace('[0]', ''), { at: gl.getUniformLocation(p.program, name), type, unit: sampler ? unit++ : null });
			}
			for (const k of p.kinds.values()) if (k.unit !== null) gl.uniform1i(k.at, k.unit);
		}
		for (const [name, k] of p.kinds) {
			const v = values[name];
			if (v === undefined || v === null) continue;
			if (k.unit !== null) {
				gl.activeTexture(gl.TEXTURE0 + k.unit);
				gl.bindTexture(gl.TEXTURE_2D, v.texture || v);
			} else if (k.type === gl.FLOAT) typeof v === 'number' ? gl.uniform1f(k.at, v) : gl.uniform1fv(k.at, v);
			else if (k.type === gl.INT || k.type === gl.BOOL) gl.uniform1i(k.at, v);
			else if (k.type === gl.FLOAT_VEC2) gl.uniform2fv(k.at, v.flat ? v.flat() : v);
			else if (k.type === gl.FLOAT_VEC3) gl.uniform3fv(k.at, v.flat ? v.flat() : v);
			else if (k.type === gl.FLOAT_VEC4) gl.uniform4fv(k.at, v.flat ? v.flat() : v);
			else if (k.type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(k.at, false, v);
		}
	}

	// --- Places to draw ------------------------------------------------------------------

	// A page of `w` by `h`; give it back with `free`. `count` textures are drawn at once.
	page(w, h, { count = 1, deep = false, depth = false } = {}) {
		const kind = `${w} ${h} ${count} ${deep} ${depth}`;
		const have = this.spare.findIndex((p) => p.kind === kind);
		if (have >= 0) return this.spare.splice(have, 1)[0];
		const { gl } = this;
		const page = { kind, w, h, frame: gl.createFramebuffer(), textures: [] };
		gl.bindFramebuffer(gl.FRAMEBUFFER, page.frame);
		for (let i = 0; i < count; i++) {
			const texture = gl.createTexture();
			gl.activeTexture(gl.TEXTURE0);
			gl.bindTexture(gl.TEXTURE_2D, texture);
			gl.texStorage2D(gl.TEXTURE_2D, 1, deep ? this.deep : gl.RGBA8, w, h);
			const how = count > 1 ? gl.NEAREST : gl.LINEAR;
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, how);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, how);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
			gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, texture, 0);
			page.textures.push(texture);
		}
		if (depth) {
			page.depth = gl.createRenderbuffer();
			gl.bindRenderbuffer(gl.RENDERBUFFER, page.depth);
			gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
			gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, page.depth);
		}
		gl.drawBuffers(page.textures.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
		page.texture = page.textures[0];
		return page;
	}

	free(...pages) {
		for (const page of pages) if (page) this.spare.push(page);
		// A few sizes are enough to keep.
		while (this.spare.length > 14) this.drop(this.spare.shift());
	}

	drop(page) {
		const { gl } = this;
		page.textures.forEach((t) => gl.deleteTexture(t));
		if (page.depth) gl.deleteRenderbuffer(page.depth);
		gl.deleteFramebuffer(page.frame);
	}

	// Where the light does not reach.
	shade(size) {
		if (this.shadow) return this.shadow;
		const { gl } = this;
		const texture = gl.createTexture();
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
		const frame = gl.createFramebuffer();
		gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
		gl.drawBuffers([gl.NONE]);
		gl.readBuffer(gl.NONE);
		return (this.shadow = { texture, frame, size });
	}

	// --- Drawing ---------------------------------------------------------------------------

	onto(page) {
		const { gl } = this;
		gl.bindFramebuffer(gl.FRAMEBUFFER, page ? page.frame : null);
		gl.viewport(0, 0, page ? page.w : this.canvas.width, page ? page.h : this.canvas.height);
	}

	// Runs a program over everything.
	fill(page, p, values) {
		const { gl } = this;
		this.onto(page);
		gl.disable(gl.DEPTH_TEST);
		gl.disable(gl.BLEND);
		this.use(p, values);
		gl.bindVertexArray(this.nothing);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	}

	model({ data, index }) {
		const { gl } = this;
		const vao = gl.createVertexArray();
		gl.bindVertexArray(vao);
		const points = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, points);
		gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
		const faces = gl.createBuffer();
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, faces);
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
		for (const [i, size, at] of [[0, 3, 0], [1, 3, 12], [2, 4, 24]]) {
			gl.enableVertexAttribArray(i);
			gl.vertexAttribPointer(i, size, gl.FLOAT, false, 40, at);
		}
		gl.bindVertexArray(null);
		return { vao, points, faces, count: index.length };
	}

	forget(model) {
		const { gl } = this;
		gl.deleteVertexArray(model.vao);
		gl.deleteBuffer(model.points);
		gl.deleteBuffer(model.faces);
	}

	// A picture from a 2D canvas as a texture, to be deleted by whoever asked.
	upload(canvas) {
		const { gl } = this;
		const texture = gl.createTexture();
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
		gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
		gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
		gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		return texture;
	}
}
