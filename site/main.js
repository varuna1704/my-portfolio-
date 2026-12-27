{
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), wide = matchMedia('(min-width: 960px) and (min-height: 560px)');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = x => 1 - (1 - x) ** 3;

  /* Water: fills in on load, then rises over the name as you scroll. */
  const hero = $('.hero'), scene = $('.scene');
  const rise = () => calm.matches ? 0 : clamp(scrollY / Math.max(1, hero.offsetHeight - innerHeight));
  Water(scene, t => {
    const base = parseFloat(getComputedStyle(scene).getPropertyValue('--base')) / 100, r = rise();
    const fill = 1 - (1 - base) * ease(clamp((t - .15) / 1.7));
    scene.style.setProperty('--fade', clamp(1 - r * 2.6) * clamp((t - 1) / .7));
    scene.style.setProperty('--dim', clamp(r * 2.4)); scene.style.setProperty('--role', clamp((.72 - r) * 6));
    scene.style.setProperty('--pic', clamp(1 - r * 5));
    $('.scene .below').style.visibility = r > .4 ? 'hidden' : '';
    return { y: fill * (1 - r) - r * .02, k: clamp(r * 1.9), g: clamp(r * 1.2 - .1) };
  });
  Water($('.shore'), () => ({ y: .56, k: 0 }));

  /* Work: one project at a time, each opening like a ring in water. */
  const pin = $('.pin'), cards = $$('.pin article'), steps = $('.steps');
  pin.style.setProperty('--n', cards.length);
  cards.forEach((c, i) => {
    const b = document.createElement('button'); b.ariaLabel = c.querySelector('h3').textContent;
    b.onclick = () => scrollTo({ top: pin.offsetTop + $('.work').offsetTop + (i + .3) * innerHeight * .85, behavior: calm.matches ? 'auto' : 'smooth' });
    steps.append(b);
    c.style.setProperty('--cx', [20, 85, 30, 75, 50][i % 5] + '%'); c.style.setProperty('--cy', [80, 25, 20, 80, 50][i % 5] + '%');
  });
  let now = -1;
  const show = i => {
    if (i === now) return; now = i;
    cards.forEach((c, j) => { c.classList.toggle('past', j < i); c.classList.toggle('on', j === i); });
    [...steps.children].forEach((b, j) => j === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
  };

  /* About: words surface as they are read. */
  const big = $('.about .big');
  big.innerHTML = big.textContent.trim().split(/\s+/).map(w => `<i>${w}</i>`).join(' ');
  const words = [...big.children];

  const line = $('.line'), top = $('.top'), dark = $$('.work'), nav = $$('.top nav a[href^="#"]');
  const sections = nav.map(a => $(a.getAttribute('href')));
  let was = 0;
  const onScroll = () => {
    const h = innerHeight;
    const r = pin.getBoundingClientRect();
    if (wide.matches) show(clamp(Math.floor(-r.top / (h * .85) + .12), 0, cards.length - 1));
    const a = big.getBoundingClientRect(), lit = calm.matches ? 1 : clamp((h * .82 - a.top) / (a.height + h * .22));
    words.forEach((w, i) => w.classList.toggle('lit', i < lit * words.length));
    const l = line.getBoundingClientRect();
    line.style.setProperty('--p', calm.matches ? 1 : clamp((h * .62 - l.top) / l.height));
    const y = scrollY, past = y > hero.offsetHeight - h * .25;
    const inDark = dark.some(d => { const b = d.getBoundingClientRect(); return b.top < 40 && b.bottom > 40; }) || (rise() > .93 && y < hero.offsetHeight);
    top.classList.toggle('dark', inDark); top.classList.toggle('solid', past);
    let cur = -1; sections.forEach((s, i) => { if (s.getBoundingClientRect().top < h * .4) cur = i; });
    nav.forEach((n, i) => i === cur ? n.setAttribute('aria-current', 'true') : n.removeAttribute('aria-current'));
    was = y;
  };
  let queued = false;
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; onScroll(); }); } }, { passive: true });
  addEventListener('resize', onScroll); calm.addEventListener('change', onScroll); onScroll();

  const jobs = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.classList.add('seen')), { rootMargin: '0px 0px -38% 0px' });
  $$('.job').forEach(j => jobs.observe(j));

  document.addEventListener('pointerover', e => {
    const b = e.target.closest?.('.btn'); if (!b || b.contains(e.relatedTarget)) return;
    const r = b.getBoundingClientRect(); b.style.setProperty('--x', e.clientX - r.left + 'px'); b.style.setProperty('--y', e.clientY - r.top + 'px');
  });

  /* Phone menu */
  const mb = $('.menu-btn');
  const menu = o => { top.classList.toggle('open', o); mb.setAttribute('aria-expanded', o); mb.textContent = o ? 'Close' : 'Menu'; document.documentElement.style.overflow = o ? 'hidden' : ''; };
  mb.onclick = () => menu(!top.classList.contains('open'));
  $('.top nav').addEventListener('click', e => { if (e.target.closest('a')) menu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && top.classList.contains('open')) { menu(false); mb.focus(); } });
  matchMedia('(min-width: 761px)').addEventListener('change', () => menu(false));

  /* Silver and brass */
  $$('[data-look]').forEach(b => b.onclick = () => {
    if (b.getAttribute('aria-pressed') === 'true') return;
    $$('[data-look]').forEach(x => x.setAttribute('aria-pressed', x === b));
    $$('.look').forEach(l => { l.classList.remove('under'); if (l.classList.contains('show')) { l.classList.replace('show', 'under'); setTimeout(() => l.classList.remove('under'), 1150); } });
    $('.look.' + b.dataset.look).classList.add('show');
  });

  /* Project details */
  const info = {
    aura: { did: ['Manage listings, descriptions, collections, pricing and inventory', 'Worked on separate collection and product pages for silver and brass', 'Customise the storefront and keep it on brand', 'Update content and support promotional campaigns', 'Work with the team on the shopping experience'], used: 'Shopify, Shopify admin, theme customisation', links: [['Visit store', 'https://aurablingjewels.com/']], extra: ['aura-silver', 'Silver necklace from the new Rare by Nature page'], text: 'An online jewellery store selling brooches, mangalsutras, bracelets, earrings and more. I look after it as E-commerce Executive at TechnoKeen IT Solutions.' },
    mavena: { did: ['Maintained live stores: Mavena, MidFox, Pawfully and Retromedy', 'Customised themes with Liquid, sections and snippets', 'Managed products, collections, pricing and image optimisation', 'Kept layouts mobile-first and responsive'], used: 'Shopify Liquid, Dawn theme, JavaScript, CSS', links: [['Visit Mavena', 'https://mavenaco.com/']], text: 'At Indigen Services I looked after several live Shopify stores across women’s fashion, pet products and lifestyle.' },
    bharat: { did: ['Search and filters by person, region and category', 'Pages for all 28 states and 8 union territories', 'Festival stories matched with traditional outfits', 'A 3D viewer on each item page'], used: 'React, Vite, Framer Motion, Three.js, Tailwind CSS, Zustand', links: [['Open app', 'https://bharat-vrindavan.vercel.app/'], ['View code', 'https://github.com/varuna1704/bharat-vrindavan']], extra: ['bharat-2', 'Bharat Vrindavan page listing states and territories'], text: 'A cultural heritage gallery covering traditional clothing, jewellery, instruments, paintings, pottery and festivals from across India.' },
    modelmap: { did: ['A small, real language model that runs in the page and shows how it chooses each word', '21 short chapters with diagrams, code and quizzes', '15 labs, 11 of them with real numbers', 'A tutor that searches the lessons inside the browser'], used: 'TypeScript, React, Transformers.js', links: [['Open app', 'https://llm-learning-models.vercel.app/'], ['View code', 'https://github.com/varuna1704/llm-learning-models']], extra: ['modelmap-2', 'ModelMap lab that shows the model’s best guess after each layer'], text: 'A free course that shows how AI language models work. Click any word the model wrote to see which words it looked at and what it nearly said instead.' },
    railexam: { did: ['Subject, full-length and speed tests with a live timer', 'Question navigation and automatic submission', 'Scorecards with charts and weak topics', 'Flashcards, syllabus and saved questions'], used: 'React, TypeScript, Vite, Tailwind CSS, Recharts', links: [['Open app', 'https://rail-exam.vercel.app/'], ['View code', 'https://github.com/varuna1704/Exam-railway']], extra: ['railexam-2', 'RailExam Mastery scorecard'], text: 'A free self-study platform for people preparing for Indian railway recruitment exams. It runs fully in the browser and saves progress there.' }
  };
  const dlg = $('dialog'), body = $('dialog .in');
  const li = a => a.map(x => `<li>${x}</li>`).join('');
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-open]'); if (!o || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    const id = o.dataset.open, p = info[id], card = $(`article[data-id=${id}]`), pic = card.querySelector('img');
    body.innerHTML = `<h2 id="d-title">${card.querySelector('h3').textContent}</h2><p class="kind">${card.querySelector('.kind').textContent}</p>
      <img src="${id}.webp" width="1360" height="742" alt="${pic.alt}">
      <div class="two"><div><h3>What it is</h3><p>${p.text}</p></div><div><h3>${p.links.length > 1 ? 'What I built' : 'What I do'}</h3><ul>${li(p.did)}</ul></div></div>
      <p><strong>Built with</strong> ${p.used}</p>
      <div class="acts" style="margin-top:26px">${p.links.map(([t, u]) => `<a class="btn" href="${u}">${t}</a>`).join('')}</div>
      ${p.extra ? `<img src="${p.extra[0]}.webp" alt="${p.extra[1]}">` : ''}`;
    if (id === 'mavena') body.querySelectorAll('h3')[1].textContent = 'What I did';
    if (id === 'aura') body.querySelector('p strong').textContent = 'Works with';
    dlg.showModal(); dlg.scrollTop = 0;
    const r = dlg.getBoundingClientRect(), b = o.getBoundingClientRect();
    dlg.style.setProperty('--ox', b.left + b.width / 2 - r.left + 'px'); dlg.style.setProperty('--oy', b.top + b.height / 2 - r.top + 'px');
    document.documentElement.style.overflow = 'hidden';
  });
  const shut = () => { if (calm.matches) return dlg.close(); dlg.classList.add('shut'); setTimeout(() => { dlg.classList.remove('shut'); dlg.close(); }, 380); };
  dlg.addEventListener('close', () => { document.documentElement.style.overflow = ''; });
  dlg.addEventListener('cancel', e => { e.preventDefault(); shut(); });
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) shut(); });

  /* Contact */
  const mail = 'nikamvaruna@gmail.com', copy = $('#copy');
  copy.onclick = async () => {
    try { await navigator.clipboard.writeText(mail); copy.textContent = 'Email copied'; }
    catch { getSelection().selectAllChildren($('.mail')); copy.textContent = 'Email selected'; }
    setTimeout(() => copy.textContent = 'Copy email', 2200);
  };
  const form = $('#form'), note = $('.note'), send = form.querySelector('button');
  form.onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form)); if (d._gotcha) return;
    send.disabled = true; send.textContent = 'Sending'; note.className = 'note'; note.textContent = '';
    try {
      const r = await fetch('https://formspree.io/f/myknpnzn', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(d) });
      if (!r.ok) throw 0;
      form.reset(); note.textContent = 'Message sent. Thank you, I’ll reply by email.';
    } catch {
      note.className = 'note bad'; note.textContent = 'The message could not be sent from here. ';
      const a = document.createElement('a'); a.textContent = 'Send it from your email app instead';
      a.href = `mailto:${mail}?subject=${encodeURIComponent('Message from ' + d.name)}&body=${encodeURIComponent(d.message + '\n\n' + d.name + '\n' + d.email)}`;
      note.append(a, '.');
    }
    send.disabled = false; send.textContent = 'Send message';
  };
}
