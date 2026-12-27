/* The portrait is made of small cubes. They rise out of the water and become the photo,
   part around the pointer, and every few seconds rearrange into a second photo and back.
   Clicking changes the photo straight away. Without WebGL, or when the visitor prefers
   less motion, the first photo is simply there. */
(() => {
  const arch = document.querySelector('.arch'), one = arch && arch.querySelector('.me'), scene = arch && arch.closest('.scene');
  if (!one) return;
  const mirror = () => scene && scene.dispatchEvent(new Event('turned'));
  const show = () => { arch.classList.remove('live'); arch.classList.add('shown'); mirror(); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return show();
  const canvas = document.createElement('canvas'); canvas.className = 'turn'; canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
  if (!gl) return show();

  const PW = 1020, PH = 1310, S = 22, COLS = Math.ceil(PW / S), ROWS = Math.ceil(PH / S), INTRO = 3.1, SWAP = 2.2, STAY = 7;
  const vert = `#version 300 es
  layout(location=0) in vec3 a;layout(location=1) in vec3 n;layout(location=2) in vec4 h;layout(location=3) in vec4 r;layout(location=4) in vec4 k;layout(location=5) in vec4 m;
  uniform float T,Q;uniform vec3 M;out vec2 vT;out vec3 vN,vC;out float vF,vL,vB;
  mat3 spin(vec3 w){vec3 s=sin(w),q=cos(w);return mat3(q.y,0.,-s.y,0.,1.,0.,s.y,0.,q.y)*mat3(1.,0.,0.,0.,q.x,s.x,0.,-s.x,q.x)*mat3(q.z,s.z,0.,-s.z,q.z,0.,0.,0.,1.);}
  void main(){
    /* arriving: h.xy is the cube's place in the first photo, h.zw in the second */
    float t=clamp((T-k.w)/1.35,0.,1.), e=1.-pow(1.-t,3.2), left=1.-e;
    /* changing photo */
    float u=clamp((Q-m.w)/1.3,0.,1.), g=u*u*u*(u*(u*6.-15.)+10.), loose=sin(u*3.14159); loose*=loose;
    vec2 at=mix(h.xy,h.zw,g);
    vec3 from=vec3(h.x*1.15+(r.x-.5)*760.,-760.-r.y*260.,(r.z-.35)*620.);
    vec3 p=mix(from,vec3(at,-${S / 2}.),e);
    float w=left*(3.+r.w*4.); p.x+=sin(w+r.x*6.3)*left*230.; p.y+=sin(t*3.14159)*(90.+r.y*190.); p.z+=sin(t*3.14159)*(r.z-.2)*420.;
    p+=loose*vec3((r.x-.5)*330.,(r.y-.4)*260.,60.+r.z*420.);
    /* parting around the pointer */
    vec2 d=p.xy-M.xy; float f=M.z*smoothstep(.10,1.,exp(-dot(d,d)/15000.))*mix(.06,1.,smoothstep(.30,.75,r.y)); /* some fly, some only stir */
    p.xy+=d/(length(d)+12.)*f*(62.+r.w*70.); p.z+=f*(40.+r.z*230.);
    float L=max(max(left,loose),f);
    mat3 q=spin((r.xyz-.5)*vec3(11.,13.,9.)*left+(r.zxy-.5)*vec3(6.,0.,6.)*loose+vec3(0.,g*6.28319*(r.x>.5?1.:-1.),0.)+(r.yzx-.5)*vec3(7.,8.,6.)*f);
    float size=mix(1.,.38+.42*r.w,smoothstep(.0,.65,L))*smoothstep(0.,.10,t);
    vec3 v=p+q*(a*${S}.*1.012*size);
    vN=q*n; vF=n.z>.5?1.:0.; vL=L; vB=step(.5,g); vC=mix(k.rgb,m.rgb,g);
    vec2 c=mix(h.xy,h.zw,vB)+vec2(550.,-708.)+a.xy*${S}.*1.012; vT=vec2(c.x/${PW}.,-c.y/${PH}.);
    float z=1.-v.z/2600.; gl_Position=vec4(v.x/816.,(v.y-150.)/870.,-v.z/2000.*z,z);
  }`;
  const frag = `#version 300 es
  precision highp float;in vec2 vT;in vec3 vN,vC;in float vF,vL,vB;uniform sampler2D A,B;out vec4 o;
  void main(){
    vec3 n=normalize(vN); float l=.55+.55*max(dot(n,normalize(vec3(-.4,.6,.7))),0.);
    vec4 c=vec4(vC,1.);
    if(vF>.5){vec4 ta=texture(A,vT),tb=texture(B,vT),t=vB>.5?tb:ta; float loose=smoothstep(.02,.22,vL); c=vec4(mix(t.rgb,vC*max(t.a,loose),loose*.35),max(t.a,loose)); c.rgb+=vC*(c.a-t.a)*step(.001,c.a-t.a)*(1.-loose*.35);}
    c.rgb*=mix(1.,l,smoothstep(0.,.12,vL));
    if(vF<.5)c*=smoothstep(.015,.10,vL); /* sides melt away as a cube lands */
    if(c.a<.02)discard; o=vec4(min(c.rgb,vec3(c.a)),c.a);
  }`;
  const make = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(h)); return h; };
  const prog = gl.createProgram(); gl.attachShader(prog, make(gl.VERTEX_SHADER, vert)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return show();
  gl.useProgram(prog); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const at = Object.fromEntries(['T', 'Q', 'M', 'A', 'B'].map(n => [n, gl.getUniformLocation(prog, n)]));
  gl.uniform1i(at.A, 0); gl.uniform1i(at.B, 1);

  /* The squares of a photo that hold some of her, with their colour, row by row. */
  const cells = img => {
    const s = document.createElement('canvas'); s.width = COLS; s.height = ROWS;
    const x = s.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, PW / S, PH / S);
    const px = x.getImageData(0, 0, COLS, ROWS).data, v = [];
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const o = (j * COLS + i) * 4; if (px[o + 3] >= 10) v.push({ x: (i + .5) * S - 550, y: 708 - (j + .5) * S, j, c: [px[o] / 255, px[o + 1] / 255, px[o + 2] / 255] }); }
    return v;
  };
  const texture = (unit, img) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  };
  const attr = (i, n, st, off, each) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, off); gl.vertexAttribDivisor(i, each); };
  const cubes = gl.createBuffer();
  let count = 0;
  const fill = (a, b) => {
    const n = count = Math.max(a.length, b.length), v = [], q = Math.random;
    for (let i = 0; i < n; i++) {
      const A = a[Math.floor(i * a.length / n)], B = b[Math.floor(i * b.length / n)];
      v.push(A.x, A.y, B.x, B.y, q(), q(), q(), q(), ...A.c, .1 + (1 - A.j / ROWS) * 1.05 + q() * .5, ...B.c, (A.x + 550) / PW * .5 + q() * .4);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, cubes); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    [2, 3, 4, 5].forEach((i, j) => attr(i, 4, 64, j * 16, 1));
  };
  const box = () => {
    const f = [], quad = (n, a, b) => { for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) f.push(...n.map((m, i) => (m + a[i] * s + b[i] * t) / 2), ...n); };
    quad([0, 0, 1], [1, 0, 0], [0, 1, 0]); quad([0, 0, -1], [-1, 0, 0], [0, 1, 0]); quad([1, 0, 0], [0, 0, -1], [0, 1, 0]); quad([-1, 0, 0], [0, 0, 1], [0, 1, 0]); quad([0, 1, 0], [1, 0, 0], [0, 0, -1]); quad([0, -1, 0], [1, 0, 0], [0, 0, 1]);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(f), gl.STATIC_DRAW); attr(0, 3, 24, 0, 0); attr(1, 3, 24, 12, 0);
  };

  let intro = 0, swap = 0, goal = 0, two = null, ready = false, seen = true, lost = false;
  let push = 0, want = 0, spot = null, aim = [0, 0], frame = 0, before = 0, painted = 0, idle = 0;
  const draw = () => {
    const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(at.T, intro); gl.uniform1f(at.Q, swap); gl.uniform3f(at.M, ...(spot || aim), push);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, count);
  };
  const loop = now => {
    frame = 0; if (lost || !seen || document.hidden) return;
    const dt = Math.min(.05, (now - before) / 1000 || .016); before = now;
    if (intro < INTRO) { intro += dt; if (intro >= INTRO) arch.classList.add('shown'); }
    else if (swap !== goal) { swap = goal > swap ? Math.min(goal, swap + dt) : Math.max(goal, swap - dt); arch.classList.toggle('second', swap > SWAP / 2); }
    push += (want - push) * (1 - Math.exp(-dt * (want ? 7 : 4)));
    if (spot) spot = spot.map((v, i) => v + (aim[i] - v) * (1 - Math.exp(-dt * 14)));
    const busy = intro < INTRO || swap !== goal || want || push > .004;
    if (busy) {
      idle = 0; draw(); arch.classList.add('live');
      if (now - painted > 80) { painted = now; mirror(); }
    } else {
      if (arch.classList.contains('live')) { push = 0; spot = null; draw(); show(); }
      if (ready && (idle += dt) > STAY) change();
    }
    frame = requestAnimationFrame(loop);
  };
  const wake = () => { if (!frame) { before = performance.now(); frame = requestAnimationFrame(loop); } };
  const change = () => { if (ready && intro >= INTRO) goal = goal ? 0 : SWAP; };

  /* The pointer, in the photo's own units. */
  const point = e => { const b = canvas.getBoundingClientRect(); aim = [((e.clientX - b.left) / b.width - .5) * 1632, 150 + (.5 - (e.clientY - b.top) / b.height) * 1740]; if (!spot) spot = aim.slice(); };
  const inside = e => { const b = arch.getBoundingClientRect(); return e.clientX > b.left - 10 && e.clientX < b.right + 10 && e.clientY > b.top - b.height * .12 && e.clientY < b.bottom && +getComputedStyle(arch).opacity > .3; };
  const begin = () => {
    texture(0, one); texture(1, one); const a = cells(one); box(); fill(a, a); one.after(canvas);
    if (scrollY > innerHeight * .6) { intro = INTRO; show(); }
    addEventListener('pointermove', e => {
      if (e.pointerType === 'touch' && !want) return;
      if (inside(e) && intro >= INTRO) { point(e); want = 1; } else want = 0;
    }, { passive: true });
    arch.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && intro >= INTRO) { point(e); want = 1; } });
    for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (e.pointerType === 'touch') want = 0; });
    document.documentElement.addEventListener('pointerleave', () => { want = 0; });
    arch.addEventListener('click', change);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (!seen) want = 0; wake(); }).observe(arch);
    document.addEventListener('visibilitychange', wake); wake();
    /* the second photo loads once the first is on its way */
    two = new Image(); two.className = 'me two'; two.alt = ''; two.width = PW; two.height = PH; two.src = one.dataset.second;
    two.decode().then(() => {
      const next = () => { if (intro < INTRO) return setTimeout(next, 200); texture(1, two); fill(a, cells(two)); one.after(two); ready = true; };
      next();
    }).catch(() => {});
    arch.at = (i, q, p) => { seen = false; intro = i; swap = q; push = p ? 1 : 0; if (p) spot = p; arch.classList.toggle('second', q > SWAP / 2); arch.classList.add('live'); draw(); };
  };
  canvas.addEventListener('webglcontextlost', () => { lost = true; show(); });
  one.decode().then(begin).catch(show);
})();
