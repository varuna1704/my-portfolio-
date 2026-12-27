/* The portrait arrives as small cubes that rise out of the water, tumble into place and
   become the photo. One photo, shown whole at the end; click it to see it again.
   Without WebGL, or when the visitor prefers less motion, the photo is simply there. */
(() => {
  const arch = document.querySelector('.arch'), img = arch && arch.querySelector('.me'), scene = arch && arch.closest('.scene');
  if (!img) return;
  const mirror = () => scene && scene.dispatchEvent(new Event('turned'));
  const show = () => { arch.classList.remove('live'); arch.classList.add('shown'); mirror(); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return show();
  const canvas = document.createElement('canvas'); canvas.className = 'turn'; canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
  if (!gl) return show();

  const PW = 1020, PH = 1310, S = 22, COLS = Math.ceil(PW / S), ROWS = Math.ceil(PH / S), TIME = 3.1;
  const vert = `#version 300 es
  layout(location=0) in vec3 a;layout(location=1) in vec3 n;layout(location=2) in vec4 c;layout(location=3) in vec4 r;layout(location=4) in vec3 k;
  uniform float T;out vec2 vT;out vec3 vN,vC;out float vF,vL;
  mat3 spin(vec3 w){vec3 s=sin(w),q=cos(w);return mat3(q.y,0.,-s.y,0.,1.,0.,s.y,0.,q.y)*mat3(1.,0.,0.,0.,q.x,s.x,0.,-s.x,q.x)*mat3(q.z,s.z,0.,-s.z,q.z,0.,0.,0.,1.);}
  void main(){
    /* c: place in the photo and starting place; r: random; lower rows settle first */
    float t=clamp((T-c.w)/1.35,0.,1.), e=1.-pow(1.-t,3.2), left=1.-e;
    vec3 home=vec3(c.xy,-${S / 2}.), from=vec3(c.x*1.15+(r.x-.5)*760.,-760.-r.y*260.,(r.z-.35)*620.);
    vec3 p=mix(from,home,e);
    float w=left*(3.+r.w*4.); p.x+=sin(w+r.x*6.3)*left*230.; p.y+=sin(t*3.14159)*(90.+r.y*190.); p.z+=sin(t*3.14159)*(r.z-.2)*420.;
    mat3 m=spin((r.xyz-.5)*vec3(11.,13.,9.)*left);
    float size=mix(.30+.45*r.w,1.,smoothstep(.35,1.,e))*smoothstep(0.,.10,t);
    vec3 q=p+m*(a*${S}.*1.012*size);
    vN=m*n; vF=n.z>.5?1.:0.; vC=k; vL=left;
    vec2 g=c.xy+vec2(550.,-708.)+a.xy*${S}.*1.012; vT=vec2(g.x/${PW}.,-g.y/${PH}.);
    float d=1.-q.z/2600.; gl_Position=vec4(q.x/816.,(q.y-150.)/870.,-q.z/2000.*d,d);
  }`;
  const frag = `#version 300 es
  precision highp float;in vec2 vT;in vec3 vN,vC;in float vF,vL;uniform sampler2D P;out vec4 o;
  void main(){
    vec3 n=normalize(vN); float l=.55+.55*max(dot(n,normalize(vec3(-.4,.6,.7))),0.);
    vec4 c=vec4(vC,1.);
    if(vF>.5){vec4 t=texture(P,vT); float loose=smoothstep(.02,.22,vL); c=vec4(mix(t.rgb,vC*max(t.a,loose),loose*.35),max(t.a,loose)); c.rgb+=vC*(c.a-t.a)*step(.001,c.a-t.a)*(1.-loose*.35);}
    c.rgb*=mix(1.,l,smoothstep(0.,.12,vL));
    if(vF<.5)c*=smoothstep(.015,.10,vL); /* sides melt away as a cube lands */
    if(c.a<.02)discard; o=vec4(min(c.rgb,vec3(c.a)),c.a);
  }`;
  const make = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(h)); return h; };
  const prog = gl.createProgram(); gl.attachShader(prog, make(gl.VERTEX_SHADER, vert)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return show();
  gl.useProgram(prog); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const uT = gl.getUniformLocation(prog, 'T');

  let count = 0, from = 0, frame = 0, painted = 0;
  const build = () => {
    /* one cube for every small square that holds some of the photo, coloured from it */
    const s = document.createElement('canvas'); s.width = COLS; s.height = ROWS;
    const x = s.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, PW / S, PH / S);
    const px = x.getImageData(0, 0, COLS, ROWS).data, v = [];
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const o = (j * COLS + i) * 4; if (px[o + 3] < 10) continue;
      const q = Math.random, wait = .1 + (1 - j / ROWS) * 1.05 + q() * .5;
      v.push((i + .5) * S - 550, 708 - (j + .5) * S, 0, wait, q(), q(), q(), q(), px[o] / 255, px[o + 1] / 255, px[o + 2] / 255);
    }
    count = v.length / 11;
    const f = [], quad = (n, a, b) => { for (const [s1, t1] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) f.push(...n.map((m, i) => (m + a[i] * s1 + b[i] * t1) / 2), ...n); };
    quad([0, 0, 1], [1, 0, 0], [0, 1, 0]); quad([0, 0, -1], [-1, 0, 0], [0, 1, 0]); quad([1, 0, 0], [0, 0, -1], [0, 1, 0]); quad([-1, 0, 0], [0, 0, 1], [0, 1, 0]); quad([0, 1, 0], [1, 0, 0], [0, 0, -1]); quad([0, -1, 0], [1, 0, 0], [0, 0, 1]);
    const at = (i, n, st, off, each) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, off); gl.vertexAttribDivisor(i, each); };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(f), gl.STATIC_DRAW); at(0, 3, 24, 0, 0); at(1, 3, 24, 12, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); at(2, 4, 44, 0, 1); at(3, 4, 44, 16, 1); at(4, 3, 44, 32, 1);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  };
  const draw = t => {
    const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(uT, t); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, count);
  };
  const loop = now => {
    const t = (now - from) / 1000; frame = 0; draw(t);
    if (t > TIME) return show();
    if (now - painted > 80) { painted = now; mirror(); }
    frame = requestAnimationFrame(loop);
  };
  const play = () => { if (frame) return; from = performance.now() - 380; arch.classList.remove('shown'); arch.classList.add('live'); frame = requestAnimationFrame(loop); };
  canvas.addEventListener('webglcontextlost', () => { cancelAnimationFrame(frame); frame = 1; show(); });
  img.decode().then(() => {
    build(); img.after(canvas);
    arch.addEventListener('click', play);
    if (scrollY > innerHeight * .6) show(); else play();
    arch.at = t => { cancelAnimationFrame(frame); frame = 1; arch.classList.remove('shown'); arch.classList.add('live'); draw(t); };
  }).catch(show);
})();
