/* 3D portrait of Varuna: her own photo, laid over a relief measured from her face and figure.
   It turns with the pointer, a drag or the tilt of a phone, only as far as the photo stays true.
   The plain photo stays in place if WebGL is missing or the visitor prefers less motion. */
(() => {
  const arch = document.querySelector('.arch'), img = arch && arch.querySelector('.me');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  if (!img || calm.matches) return;
  const canvas = document.createElement('canvas'); canvas.className = 'turn'; canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
  if (!gl) return;

  const COLS = 171, ROWS = 219, PW = 1020, PH = 1310;
  const vert = `#version 300 es
  layout(location=0) in vec2 t;layout(location=1) in float z;layout(location=2) in vec3 n;
  uniform vec2 T,V;out vec3 vN,vO;out vec2 vT;
  vec3 turn(vec3 a){float c=cos(T.x),s=sin(T.x);a=vec3(a.x*c+a.z*s,a.y,a.z*c-a.x*s);c=cos(T.y);s=sin(T.y);return vec3(a.x,a.y*c-a.z*s,a.z*c+a.y*s);}
  void main(){
    /* photo pixels, measured from the middle of the figure; the turn is about the neck */
    vec3 p=vec3(t.x*1020.-550.,708.-t.y*1310.,z);
    vec3 q=turn(p-vec3(20.,0.,40.))+vec3(20.,0.,40.);
    vN=turn(n); vO=n; vT=t;
    float w=(1.-(q.z)/4200.)*(1./(1.-z/4200.));
    gl_Position=vec4(q.xy/V.x*vec2(1.,1.13333),-q.z/2000.*w,w);
  }`;
  const frag = `#version 300 es
  precision highp float;in vec3 vN,vO;in vec2 vT;uniform sampler2D S;out vec4 o;
  float light(vec3 n){return .58+.46*max(dot(n,normalize(vec3(-.5,.45,.75))),0.)+.10*max(dot(n,normalize(vec3(.85,.1,.4))),0.);}
  void main(){
    vec4 c=texture(S,vT); if(c.a<.01)discard;
    float k=clamp(light(normalize(vN))/light(normalize(vO)),.80,1.16);
    o=vec4(min(c.rgb*k,vec3(c.a)),c.a);
  }`;
  const make = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, make(gl.VERTEX_SHADER, vert)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const uT = gl.getUniformLocation(prog, 'T'), uV = gl.getUniformLocation(prog, 'V');

  let count = 0, seen = false, frame = 0, before = 0, touched = -1e9, born = 0, hold = null, home = null;
  const MOST = .24, MID = .035; /* radians: about 16 degrees one way and 12 the other */
  let aim = [0, 0], now = [0, 0], rest = 0, shown = 9, painted = 0;
  const scene = arch.closest('.scene');
  const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
  const look = (x, y) => { aim = [MID + clamp(x) * MOST, clamp(y) * .07]; touched = performance.now(); };
  /* The canvas shows 1632 by 1440 photo pixels, centred on the figure. */
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
    if (!w || !h) return;
    canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); draw();
  };
  const draw = () => {
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(uT, now[0], now[1]); gl.uniform2f(uV, 816, 0);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    const t = performance.now(); if (scene && Math.abs(now[0] - shown) > .02 && t - painted > 90) { shown = now[0]; painted = t; scene.dispatchEvent(new Event('turned')); }
    const s = Math.sin(now[0]); arch.style.setProperty('--sx', (-s * 13).toFixed(2) + '%'); arch.style.setProperty('--sy', (2 + now[1] * 12).toFixed(2) + '%');
  };
  const loop = t => {
    frame = 0; if (!seen || document.hidden || calm.matches) return;
    const dt = Math.min(.05, (t - before) / 1000 || .016); before = t; born += dt;
    if (!hold && performance.now() > rest) {
      const own = performance.now() - touched > 2600;
      const to = own ? [MID + Math.sin(born / 1.7) * MOST * .85, Math.sin(born / 2.7) * .03] : aim, k = 1 - Math.exp(-dt * (own ? 2 : 5));
      now = now.map((v, i) => v + (to[i] - v) * k);
    }
    draw(); frame = requestAnimationFrame(loop);
  };
  const wake = () => { if (!frame) frame = requestAnimationFrame(loop); };

  const begin = (data, pic) => {
    const z = new Int16Array(data), n = COLS * ROWS, v = new Float32Array(n * 6), ix = [];
    const at = (x, y) => z[Math.max(0, Math.min(ROWS - 1, y)) * COLS + Math.max(0, Math.min(COLS - 1, x))] / 32, sx = PW / (COLS - 1), sy = PH / (ROWS - 1);
    for (let y = 0, i = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++, i += 6) {
      const dx = (at(x + 2, y) - at(x - 2, y)) / (4 * sx), dy = (at(x, y + 2) - at(x, y - 2)) / (4 * sy), l = Math.hypot(dx, dy, 1);
      v.set([x / (COLS - 1), y / (ROWS - 1), at(x, y), -dx / l, dy / l, 1 / l], i);
      if (x < COLS - 1 && y < ROWS - 1) { const a = y * COLS + x, b = a + COLS; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    count = ix.length;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    [[2, 0], [1, 8], [3, 12]].forEach(([c, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, c, gl.FLOAT, false, 24, o); });
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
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
        const t = performance.now(), dx = (e.clientX - hold.x) / arch.clientWidth * .9; now[0] = clamp(now[0] + dx, MID - MOST, MID + MOST); now[1] = clamp(now[1] + (e.clientY - hold.y) / arch.clientHeight * (e.pointerType === 'touch' ? 0 : .8), -.09, .09); hold = { x: e.clientX, y: e.clientY, t };
      } else if (seen && e.pointerType !== 'touch' && performance.now() > rest) {
        const b = arch.getBoundingClientRect(); look((e.clientX - b.left - b.width / 2) / (innerWidth * .45), (e.clientY - b.top - b.height * .35) / (innerHeight * .6));
      }
    }, { passive: true });
    arch.addEventListener('pointerdown', e => { hold = { x: e.clientX, y: e.clientY, t: performance.now() };  arch.classList.add('held'); try { arch.setPointerCapture(e.pointerId); } catch {} });
    arch.addEventListener('mousedown', e => e.preventDefault()); /* no text selection while turning */
    arch.addEventListener('dragstart', e => e.preventDefault());
    for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { if (!hold) return; aim = [now[0], 0]; hold = null; touched = performance.now(); rest = touched + 1200; arch.classList.remove('held'); });
    if ('DeviceOrientationEvent' in window && !DeviceOrientationEvent.requestPermission && matchMedia('(pointer: coarse)').matches) addEventListener('deviceorientation', e => {
      if (e.gamma === null || hold) return;
      if (!home) home = [e.gamma, e.beta];
      const x = e.gamma - home[0], y = e.beta - home[1]; home[0] += x * .01; home[1] += y * .01;
      if (Math.abs(x) + Math.abs(y) > 4) look(x / 20, y / 30);
    });
    arch.view = (a, b = 0) => { seen = false; now = [a, b]; draw(); };
  };
  fetch(img.dataset.relief).then(r => { if (!r.ok) throw 0; return Promise.all([r.arrayBuffer(), img.decode()]); }).then(([d]) => begin(d, img)).catch(() => {});
})();
