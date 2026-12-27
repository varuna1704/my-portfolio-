/* 3D portrait: the photo is laid over a relief made from its depth map and turned
   towards the pointer, a dragging finger or the tilt of the phone. The plain photo
   stays in place if WebGL is missing or the visitor prefers less motion. */
(() => {
  const arch = document.querySelector('.arch'), img = arch && arch.querySelector('.me');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  if (!img || calm.matches) return;
  const PADX = .07, PADY = .05, COLS = 90, ROWS = 116;
  const canvas = document.createElement('canvas'); canvas.className = 'turn'; canvas.setAttribute('aria-hidden', 'true');
  const opts = { alpha: true, premultipliedAlpha: true, antialias: true };
  const gl2 = canvas.getContext('webgl2', opts), gl = gl2 || canvas.getContext('webgl', opts);
  if (!gl || !gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)) return;

  const vert = `attribute vec2 a;uniform sampler2D Z;uniform vec2 T,P;uniform float A;varying vec2 v;
  void main(){
    v=a; float z=(texture2D(Z,a).r-.45)*.21;
    vec3 p=vec3(a.x-.5,(.62-a.y)*A,z);
    float c=cos(T.x),s=sin(T.x); p=vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s);
    c=cos(T.y);s=sin(T.y); p=vec3(p.x,p.y*c-p.z*s,p.z*c+p.y*s);
    float w=1.-p.z/2.6; vec2 q=vec2(p.x,p.y/A-.12)/w;
    q.y+=.12/w-.12+.12*(1.-1./w);
    gl_Position=vec4(q*2./(1.+2.*P),p.z*-.5,1.);
  }`;
  const frag = `precision highp float;uniform sampler2D S,Z;uniform vec2 T;varying vec2 v;
  void main(){
    vec4 c=texture2D(S,v); if(c.a<.02)discard;
    float dx=texture2D(Z,v+vec2(.012,0.)).r-texture2D(Z,v-vec2(.012,0.)).r;
    float l=1.+clamp(dx*T.x*4.,-.12,.12);
    gl_FragColor=vec4(min(c.rgb*l,c.a),c.a);
  }`;
  const make = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, make(gl.VERTEX_SHADER, vert)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, frag));
  gl.bindAttribLocation(prog, 0, 'a'); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);

  const pts = [], idx = [];
  for (let y = 0; y <= ROWS; y++) for (let x = 0; x <= COLS; x++) pts.push(x / COLS, y / ROWS);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const i = y * (COLS + 1) + x, j = i + COLS + 1; idx.push(i, j, i + 1, i + 1, j, j + 1); }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const at = n => gl.getUniformLocation(prog, n), uT = at('T');
  const texture = (unit, pic, mip) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, mip);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    if (mip && gl2) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip && gl2 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  };

  const MAX = [.25, .09]; /* radians: about 14 and 5 degrees */
  let aim = [0, 0], now = [0, 0], touched = -1e9, seen = false, frame = 0, before = 0, home = null;
  const clamp = v => Math.max(-1, Math.min(1, v));
  const look = (x, y) => { aim = [clamp(x), clamp(y)]; touched = performance.now(); };
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(img.clientWidth * (1 + 2 * PADX) * d), h = Math.round(img.clientHeight * (1 + 2 * PADY) * d);
    if (!w || !h) return;
    canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); draw();
  };
  const draw = () => {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(uT, now[0] * MAX[0], now[1] * MAX[1]);
    gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    arch.style.setProperty('--sx', (-now[0] * 5).toFixed(2) + '%'); arch.style.setProperty('--sy', (2 + now[1] * 2).toFixed(2) + '%');
  };
  const loop = t => {
    frame = 0; if (!seen || document.hidden || calm.matches) return;
    const dt = Math.min(.05, (t - before) / 1000 || .016); before = t;
    /* Left alone, she turns slowly from side to side. */
    const own = performance.now() - touched > 2600, to = own ? [Math.sin(t / 1500) * .62, Math.sin(t / 2300) * .3] : aim, k = 1 - Math.exp(-dt * (own ? 1.6 : 6));
    now = now.map((v, i) => v + (to[i] - v) * k); draw(); frame = requestAnimationFrame(loop);
  };
  const wake = () => { if (!frame) frame = requestAnimationFrame(loop); };

  const relief = new Image();
  const start = () => {
    texture(0, img, true); texture(1, relief, false);
    gl.uniform1i(at('S'), 0); gl.uniform1i(at('Z'), 1); gl.uniform1f(at('A'), img.naturalHeight / img.naturalWidth); gl.uniform2f(at('P'), PADX, PADY);
    img.after(canvas); size(); arch.classList.add('live');
    new ResizeObserver(size).observe(img);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(arch);
    document.addEventListener('visibilitychange', wake);
    canvas.addEventListener('webglcontextlost', () => { arch.classList.remove('live'); seen = false; });
    addEventListener('pointermove', e => {
      if (!seen || e.pointerType === 'touch') return;
      const b = arch.getBoundingClientRect(); look((e.clientX - b.left - b.width / 2) / (innerWidth * .45), (e.clientY - b.top - b.height * .35) / (innerHeight * .6));
    }, { passive: true });
    let from = null;
    arch.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') from = [e.clientX, now[0]]; });
    arch.addEventListener('pointermove', e => { if (from && e.pointerType === 'touch') look(from[1] + (e.clientX - from[0]) / 110, 0); }, { passive: true });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { from = null; });
    if ('DeviceOrientationEvent' in window && !DeviceOrientationEvent.requestPermission && matchMedia('(pointer: coarse)').matches) addEventListener('deviceorientation', e => {
      if (e.gamma === null || from) return;
      if (!home) home = [e.gamma, e.beta];
      const x = e.gamma - home[0], y = e.beta - home[1];
      home[0] += x * .01; home[1] += y * .01;
      if (Math.abs(x) + Math.abs(y) > 3) look(x / 18, y / 25);
    });
  };
  Promise.all([img.decode(), new Promise((ok, no) => { relief.onload = ok; relief.onerror = no; relief.src = img.dataset.depth; })]).then(start).catch(() => {});
})();
