/* 3D model of Varuna: a full figure built from her portrait. It follows the pointer, can be
   dragged all the way round, and turns once on arrival. The plain photo stays in place if
   WebGL is missing or the visitor prefers less motion. */
(() => {
  const arch = document.querySelector('.arch'), img = arch && arch.querySelector('.me');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  if (!img || calm.matches) return;
  const canvas = document.createElement('canvas'); canvas.className = 'turn'; canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
  if (!gl) return;

  const vert = `#version 300 es
  layout(location=0) in vec4 p;layout(location=1) in vec4 n;layout(location=2) in vec4 c;layout(location=3) in vec2 t;
  uniform vec2 T,V;out vec3 vN,vO,vP;out vec4 vC;out float vK,vB;out vec2 vT;
  vec3 turn(vec3 a){float c=cos(T.x),s=sin(T.x);a=vec3(a.x*c+a.z*s,a.y,a.z*c-a.x*s);c=cos(T.y);s=sin(T.y);return vec3(a.x,a.y*c-a.z*s,a.z*c+a.y*s);}
  void main(){
    vec3 q=turn(p.xyz/16.*vec3(1.,-1.,1.)); vN=turn(n.xyz*vec3(1.,-1.,1.)); vO=n.xyz*vec3(1.,-1.,1.); vP=p.xyz/16.; vK=n.w; vB=p.w/1000.; vC=c; vT=t;
    float w=1.-(q.z-120.)/3600.;
    gl_Position=vec4((q.xy+vec2(0.,V.y))/V.x*vec2(1.,1.13333),-q.z/2000.*w,w);
  }`;
  const frag = `#version 300 es
  precision highp float;in vec3 vN,vO,vP;in vec4 vC;in float vK,vB;in vec2 vT;uniform sampler2D S;out vec4 o;
  float h(float x){return fract(sin(x*127.1)*43758.5);}
  float ns(float x){float i=floor(x),f=fract(x);return mix(h(i),h(i+1.),f*f*(3.-2.*f));}
  float light(vec3 n){
    return .50+.50*max(dot(n,normalize(vec3(-.45,.55,.75))),0.)+.16*max(dot(n,normalize(vec3(.8,.1,.45))),0.)+.10*n.y;
  }
  void main(){
    vec3 n=normalize(vN),m=normalize(vO);
    float hair=smoothstep(.55,.95,vC.a),cloth=(vC.a>.3&&vC.a<.7)?1.:0.;
    vec3 photo=texture(S,vT).rgb;
    float front=clamp(vB,0.,1.);
    vec3 side=vC.rgb; float gloss=0.;
    /* combed strands that run back to the ponytail */
    vec2 k=vK>.5?vec2(vP.x*.83-vP.y*.55+vP.z*.5,0.):vec2(atan(vP.y+430.,length(vP.xz-vec2(45.,-200.))*sign(vP.x-45.))*170.,0.);
    float st=ns(k.x*.9)*.55+ns(k.x*2.3+7.)*.45;
    side=mix(side,side*(.62+.85*st),hair);
    vec3 r=reflect(vec3(0.,0.,-1.),n);
    gloss=hair*pow(max(dot(r,normalize(vec3(-.3,.75,.6))),0.),7.)*(.12+.25*st);
    side*=1.+cloth*(h(dot(floor(vP*1.3),vec3(1.,57.,113.)))-.5)*.10;
    float ln=light(n);
    vec3 a=photo*mix(1.,ln/light(m),.85),b=side*ln*1.02+gloss*vec3(.75,.85,.95);
    vec3 c=mix(b,a,front);
    float rim=pow(1.-max(n.z,0.),3.); c+=rim*vec3(.10,.17,.20)*(.35+.65*max(n.x,0.))*max(hair,cloth);
    o=vec4(c,1.);
  }`;
  const make = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, make(gl.VERTEX_SHADER, vert)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog); gl.enable(gl.DEPTH_TEST);
  const uT = gl.getUniformLocation(prog, 'T'), uV = gl.getUniformLocation(prog, 'V');

  let count = 0, seen = false, frame = 0, before = 0, touched = -1e9, born = 0, spin = 0, hold = null, home = null;
  let aim = [0, 0], now = [0, 0], rest = 0, shown = 9, painted = 0;
  const scene = arch.closest('.scene');
  const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v)), TURN = Math.PI * 2;
  const look = (x, y) => { aim = [clamp(x) * .62, clamp(y) * .12]; touched = performance.now(); };
  /* The canvas shows 1632 by 1440 photo pixels, centred on the figure. */
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
    if (!w || !h) return;
    canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); draw();
  };
  const draw = () => {
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(uT, now[0], now[1]); gl.uniform2f(uV, HALF, SHIFT);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    const t = performance.now(); if (scene && Math.abs(now[0] - shown) > .035 && t - painted > 90) { shown = now[0]; painted = t; scene.dispatchEvent(new Event('turned')); }
    const s = Math.sin(now[0]); arch.style.setProperty('--sx', (-s * 9).toFixed(2) + '%'); arch.style.setProperty('--sy', (2 + now[1] * 12).toFixed(2) + '%');
  };
  const HALF = 816, SHIFT = 0;
  const loop = t => {
    frame = 0; if (!seen || document.hidden || calm.matches) return;
    const dt = Math.min(.05, (t - before) / 1000 || .016); before = t; born += dt;
    if (hold) { /* the finger or mouse has it */ }
    else if (Math.abs(spin) > .15) { now[0] += spin * dt; spin *= Math.exp(-dt * 2.2); touched = performance.now(); rest = touched + 2600; }
    else if (performance.now() < rest) { /* stay where it was left */ }
    else {
      const own = performance.now() - touched > 2600;
      const to = own ? [Math.sin((born - 3.4) / 1.9) * .55, Math.sin(born / 2.7) * .04] : aim, k = 1 - Math.exp(-dt * (own ? 1.8 : 5));
      now[0] -= Math.round((now[0] - to[0]) / TURN) * TURN;
      now = now.map((v, i) => v + (to[i] - v) * k);
      if (born < 3.4 && touched < 0) { const e = born / 3.4, q = e < .5 ? 4 * e * e * e : 1 - (2 - 2 * e) ** 3 / 2; now = [(q - 1) * TURN, 0]; }
    }
    draw(); frame = requestAnimationFrame(loop);
  };
  const wake = () => { if (!frame) frame = requestAnimationFrame(loop); };

  const begin = (data, pic) => {
    const [n, m] = new Uint32Array(data, 0, 2); count = m;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(data, 8, n * 20), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(data, 8 + n * 20), gl.STATIC_DRAW);
    [[4, gl.SHORT, false, 0], [4, gl.BYTE, true, 8], [4, gl.UNSIGNED_BYTE, true, 12], [2, gl.UNSIGNED_SHORT, true, 16]].forEach(([c, t, u, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, c, t, u, 20, o); });
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    img.after(canvas); size(); arch.classList.add('live');
    new ResizeObserver(size).observe(canvas);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(arch);
    document.addEventListener('visibilitychange', wake);
    canvas.addEventListener('webglcontextlost', () => { arch.classList.remove('live'); seen = false; });
    addEventListener('pointermove', e => {
      if (hold) {
        const t = performance.now(), dx = (e.clientX - hold.x) / arch.clientWidth * 3.4; now[0] += dx; now[1] = clamp(now[1] + (e.clientY - hold.y) / arch.clientHeight * (e.pointerType === 'touch' ? 0 : .8), -.2, .2);
        spin = spin * .6 + dx / Math.max(.008, (t - hold.t) / 1000) * .4; hold = { x: e.clientX, y: e.clientY, t };
      } else if (seen && e.pointerType !== 'touch' && born > 3.4 && performance.now() > rest) {
        const b = arch.getBoundingClientRect(); look((e.clientX - b.left - b.width / 2) / (innerWidth * .45), (e.clientY - b.top - b.height * .35) / (innerHeight * .6));
      }
    }, { passive: true });
    arch.addEventListener('pointerdown', e => { hold = { x: e.clientX, y: e.clientY, t: performance.now() }; spin = 0; born = Math.max(born, 3.4); arch.classList.add('held'); try { arch.setPointerCapture(e.pointerId); } catch {} });
    arch.addEventListener('mousedown', e => e.preventDefault()); /* no text selection while turning */
    arch.addEventListener('dragstart', e => e.preventDefault());
    for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { if (!hold) return; if (performance.now() - hold.t > 90) spin = 0; spin = clamp(spin, -9, 9); aim = [now[0], 0]; hold = null; touched = performance.now(); rest = touched + 2600; arch.classList.remove('held'); });
    if ('DeviceOrientationEvent' in window && !DeviceOrientationEvent.requestPermission && matchMedia('(pointer: coarse)').matches) addEventListener('deviceorientation', e => {
      if (e.gamma === null || hold || born < 3.4) return;
      if (!home) home = [e.gamma, e.beta];
      const x = e.gamma - home[0], y = e.beta - home[1]; home[0] += x * .01; home[1] += y * .01;
      if (Math.abs(x) + Math.abs(y) > 4) look(x / 20, y / 30);
    });
    arch.view = (a, b = 0) => { seen = false; now = [a, b]; draw(); };
  };
  const pic = new Image(); pic.src = img.dataset.skin;
  Promise.all([fetch(img.dataset.model).then(r => { if (!r.ok) throw 0; return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }), pic.decode()]).then(([d]) => begin(d, pic)).catch(() => {});
})();
