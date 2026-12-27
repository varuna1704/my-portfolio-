/* Reflecting water. Whatever carries data-mirror inside the box is redrawn upside down
   below the waterline and bent by waves; the pointer drops rings into it. */
function Water(box, level) {
  const canvas = box.querySelector('canvas');
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const water = box.querySelector('.water');
  let state = level(0);
  const place = () => { water.style.top = state.y * 100 + '%'; };
  place();
  /* No WebGL: show plain coloured water that still rises on scroll. */
  const flat = () => {
    canvas.remove();
    const set = () => { state = level(1e9); place(); };
    set(); addEventListener('scroll', set, { passive: true }); addEventListener('resize', set);
  };
  if (!gl) return flat();

  const vert = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const frag = `precision highp float;
  uniform vec2 R;uniform float L,T,K,U,G;uniform sampler2D S;uniform vec3 D[10];
  const vec3 deep=vec3(.043,.231,.255),near=vec3(.12,.37,.385);
  void main(){
    vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);
    float lip=L+(sin(p.x/U*.013+T*1.1)+sin(p.x/U*.031-T*.8)*.6)*1.3*U;
    if(p.y<lip){gl_FragColor=vec4(0.);return;}
    float d=max(0.,p.y-L)/R.y, z=.1/(d+.035);
    vec2 q=vec2((p.x-.5*R.x)/R.y*z*3.,z*3.);
    float near1=smoothstep(0.,.16,d);
    vec2 s=vec2(0.);
    s+=vec2(.35,.94)*cos(dot(q,vec2(.35,.94))*7.+T*1.15)*.30;
    s+=vec2(-.6,.8)*cos(dot(q,vec2(-.6,.8))*11.-T*1.4+1.7)*.20;
    s+=vec2(.8,.6)*cos(dot(q,vec2(.8,.6))*17.+T*1.9+4.)*.11*near1;
    s+=vec2(.1,1.)*cos(dot(q,vec2(.1,1.))*27.-T*2.3)*.08*near1;
    s*=.45+.55*near1;
    for(int i=0;i<10;i++){
      float a=T-D[i].z; if(a<0.||a>6.)continue;
      vec2 v=q-D[i].xy; float r=length(v)+.0001, w=a*.5;
      float e=exp(-abs(r-w)*5.)*exp(-a*.75)*smoothstep(0.,.12,a);
      s+=v/r*cos((r-w)*26.)*e*1.1;
    }
    vec2 bend=s*(.006+.085*d)*R.y;
    vec2 u=vec2(p.x+bend.x,L-(p.y-L)*.94+bend.y*1.7);
    u.y=clamp(u.y,R.y*.002,max(R.y*.003,L-1.5*U));
    vec3 refl=texture2D(S,u/R).rgb;
    float f=mix(.62,.07,smoothstep(0.,.17,d))*(1.-K);
    vec3 base=mix(near,deep,clamp(smoothstep(-.03,.13,d)+G*.75,0.,1.));
    vec3 c=mix(base,refl,f);
    float g=s.y*.8+s.x*.35;
    c+=(smoothstep(.28,.75,g)*.20-smoothstep(.2,.7,-g)*.05)*(1.-G)*(.35+near1*.65);
    c+=exp(-(p.y-lip)/(1.6*U))*.22*(1.-G);
    gl_FragColor=vec4(c,1.);
  }`;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  try {
    gl.attachShader(prog, make(gl.VERTEX_SHADER, vert));
    gl.attachShader(prog, make(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('Water could not start');
  } catch { return flat(); }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(prog, 'a'), 2, gl.FLOAT, false, 0, 0);
  const at = Object.fromEntries(['R', 'L', 'T', 'K', 'U', 'D', 'G'].map(n => [n, gl.getUniformLocation(prog, n)]));
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

  const drops = new Float32Array(30).fill(-99);
  let next = 0, W = 0, H = 0, dpr = 1, seen = false, frame = 0, last = null;
  const t0 = performance.now(), now = () => (performance.now() - t0) / 1000;

  /* Paint a flat copy of the scene for the water to mirror. */
  const paint = quick => {
    quick = quick === true;
    const b = box.getBoundingClientRect();
    W = b.width; H = b.height; dpr = Math.min(devicePixelRatio || 1, 1.5);
    if (!W || !H) return;
    if (!quick) { canvas.width = W * dpr; canvas.height = H * dpr; gl.viewport(0, 0, canvas.width, canvas.height); }
    const q = quick || box.querySelector('.live') ? .6 : 1; /* the turning figure is mirrored at a lighter size */
    const c = document.createElement('canvas'); c.width = Math.round(canvas.width * q); c.height = Math.round(canvas.height * q);
    const x = c.getContext('2d'); x.scale(dpr * q, dpr * q);
    const sky = x.createLinearGradient(0, 0, 0, H * .74); sky.addColorStop(0, '#f7fbfb'); sky.addColorStop(1, '#cfe2e1');
    x.fillStyle = sky; x.fillRect(0, 0, W, H);
    for (const el of box.querySelectorAll('[data-mirror]')) {
      const r = el.getBoundingClientRect(), l = r.left - b.left, y = r.top - b.top, img = el.querySelector('.second .two') || el.querySelector('img');
      if (img) {
        if (!img.complete || !img.naturalWidth) continue;
        x.save(); x.beginPath(); x.moveTo(l, y + r.height); x.lineTo(l, y + r.width / 2);
        x.arc(l + r.width / 2, y + r.width / 2, r.width / 2, Math.PI, 0); x.lineTo(l + r.width, y + r.height); x.fillStyle = '#c4d8e4'; x.fill(); x.restore();
        const live = el.classList.contains('live') && el.querySelector('.turn'), pic = live || img, p = pic.getBoundingClientRect(); if (live || el.classList.contains('shown')) x.drawImage(pic, p.left - b.left, p.top - b.top, p.width, p.height);
      } else {
        const s = getComputedStyle(el), size = parseFloat(s.fontSize);
        x.font = `${size}px ${s.fontFamily}`; x.fillStyle = s.color; if ('letterSpacing' in x) x.letterSpacing = s.letterSpacing;
        const m = x.measureText(el.textContent), up = m.fontBoundingBoxAscent, down = m.fontBoundingBoxDescent;
        x.fillText(el.textContent, l, y + (r.height - up - down) / 2 + up);
      }
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c);
    if (!quick) draw();
  };
  box.addEventListener('turned', () => paint(true));
  const draw = () => {
    const t = now(); state = level(calm.matches ? 1e9 : t); place();
    gl.uniform2f(at.R, canvas.width, canvas.height); gl.uniform1f(at.L, state.y * canvas.height);
    gl.uniform1f(at.T, calm.matches ? 3 : t); gl.uniform1f(at.K, state.k); gl.uniform1f(at.G, state.g || 0); gl.uniform1f(at.U, dpr); gl.uniform3fv(at.D, drops);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = () => { frame = 0; if (!seen || calm.matches || document.hidden) return; draw(); frame = requestAnimationFrame(loop); };
  const wake = () => { if (!frame) frame = requestAnimationFrame(loop); };
  const drop = (cx, cy) => {
    const b = canvas.getBoundingClientRect(), d = (cy - b.top) / H - state.y;
    if (d < 0 || cy > b.bottom) return;
    const z = .1 / (d + .035), i = next++ % 10 * 3;
    drops[i] = (cx - b.left - W / 2) / H * z * 3; drops[i + 1] = z * 3; drops[i + 2] = now();
  };
  box.addEventListener('pointermove', e => {
    if (last && Math.hypot(e.clientX - last[0], e.clientY - last[1]) < 70) return;
    last = [e.clientX, e.clientY]; drop(...last);
  }, { passive: true });
  box.addEventListener('pointerdown', e => drop(e.clientX, e.clientY), { passive: true });
  const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }); watch.observe(box);
  document.addEventListener('visibilitychange', wake);
  calm.addEventListener('change', () => { paint(); wake(); });
  const sized = new ResizeObserver(paint); sized.observe(box);
  document.fonts.load('80px Marcellus').then(paint, paint);
  for (const img of box.querySelectorAll('[data-mirror] img')) img.addEventListener('load', paint);
  /* One drop on its own, so people see the water is live. */
  setTimeout(() => { const b = canvas.getBoundingClientRect(); drop(b.left + W * .6, b.top + H * (state.y + .12)); }, 2300);
}
