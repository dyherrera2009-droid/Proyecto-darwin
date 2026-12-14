// DARWIN · cámara de scroll, parallax y revelados (sin librerías, funciona sin internet)
(() => {
  const root = document.documentElement;
  const body = document.body;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const narrow = matchMedia('(max-width: 760px)');
  const label = document.getElementById('stageLabel');
  const burst = document.getElementById('burst');
  const bar = document.getElementById('progressBar');
  const panels = [...document.querySelectorAll('.panel')];
  const tocLinks = [...document.querySelectorAll('.toc a')];

  document.querySelectorAll('.draw').forEach((p) => p.setAttribute('pathLength', '1'));

  // ---------- Revelados escalonados ----------
  const staggerGroups = document.querySelectorAll('.col, .cover-bottom > div, .ch-title, .cover-top');
  staggerGroups.forEach((g) => {
    [...g.children].forEach((el, i) => {
      if (el.classList.contains('mask')) return;
      el.classList.add('rv');
      el.style.setProperty('--d', i % 6);
    });
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -10% 0px' });
  document.querySelectorAll('.rv, .mask, .plate').forEach((el) => io.observe(el));
  requestAnimationFrame(() => document.querySelectorAll('#portada .rv').forEach((el) => el.classList.add('in')));

  // ---------- Sección activa ----------
  let current = null;
  const setActive = (panel) => {
    if (panel === current) return;
    current = panel;
    body.dataset.panel = panel.id;
    const sys = panel.dataset.system;
    const changed = body.dataset.active !== sys;
    body.dataset.active = sys;
    label.textContent = panel.dataset.label || '';
    const id = panel.classList.contains('system') ? 'cap-' + panel.id : panel.id;
    tocLinks.forEach((a) => {
      const href = a.getAttribute('href').slice(1);
      a.classList.toggle('on', href === id || (href === 'conclusion' && id === 'conclusion-texto'));
    });
    if (changed && panel.classList.contains('chapter') && sys !== 'none' && !reduce) {
      burst.classList.remove('pop'); void burst.offsetWidth; burst.classList.add('pop');
    }
  };
  const activeIo = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) setActive(e.target); });
  }, { rootMargin: '-50% 0px -50% 0px' });
  panels.forEach((p) => activeIo.observe(p));

  // ---------- Cámara ----------
  // data-cam="fx fy escala desplazamientoX(vw)"
  const cams = panels.map((p) => {
    const [fx, fy, s, tx] = (p.dataset.cam || '50 50 1 0').split(' ').map(Number);
    return { p, fx, fy, s, tx };
  });
  const layers = {};
  document.querySelectorAll('.layer').forEach((g) => { layers[g.dataset.layer] = [...g.querySelectorAll('.draw')]; });
  const parallax = [...document.querySelectorAll('[data-speed]')];

  const ease = (t) => t * t * (3 - 2 * t);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  let tops = [];
  const measure = () => { tops = cams.map((c) => c.p.offsetTop); };

  const cam = { fx: 50, fy: 50, s: 1, tx: 0 };
  const target = { ...cam };

  const computeTarget = () => {
    const y = scrollY + innerHeight * 0.5;
    let i = 0;
    while (i < tops.length - 1 && tops[i + 1] <= y) i++;
    const a = cams[i];
    const b = cams[Math.min(i + 1, cams.length - 1)];
    const start = tops[i];
    const end = tops[i + 1] ?? start + 1;
    // la cámara se queda quieta y solo viaja en el último 45 % de cada sección
    const t = ease(clamp(((y - start) / (end - start) - 0.55) / 0.45));
    target.fx = lerp(a.fx, b.fx, t);
    target.fy = lerp(a.fy, b.fy, t);
    target.s = lerp(a.s, b.s, t);
    target.tx = narrow.matches ? 0 : lerp(a.tx, b.tx, t);
  };

  const drawLayers = () => {
    panels.forEach((p) => {
      if (!p.classList.contains('chapter') || p.dataset.system === 'all') return;
      const r = p.getBoundingClientRect();
      const t = clamp((innerHeight - r.top) / (r.height * 0.8));
      const paths = layers[p.dataset.system] || [];
      const steps = Math.max(...paths.map((q, i) => (q.dataset.k ? +q.dataset.k : i))) + 1;
      paths.forEach((path, i) => {
        const k = path.dataset.k ? +path.dataset.k : i;
        const local = clamp(t * (steps + 1) - k);
        path.style.strokeDashoffset = 1 - local;
      });
    });
    if (body.dataset.active === 'all') Object.values(layers).flat().forEach((p) => { p.style.strokeDashoffset = 0; });
  };

  const frame = () => {
    computeTarget();
    const k = reduce ? 1 : 0.09;
    cam.fx = lerp(cam.fx, target.fx, k);
    cam.fy = lerp(cam.fy, target.fy, k);
    cam.s = lerp(cam.s, target.s, k);
    cam.tx = lerp(cam.tx, target.tx, k);
    root.style.setProperty('--fx', cam.fx.toFixed(2));
    root.style.setProperty('--fy', cam.fy.toFixed(2));
    root.style.setProperty('--s', cam.s.toFixed(3));
    root.style.setProperty('--tx', cam.tx.toFixed(2));

    // palabra DARWIN de la portada se desvanece al bajar
    root.style.setProperty('--word', clamp(1 - scrollY / (innerHeight * 0.7)).toFixed(3));

    const max = root.scrollHeight - innerHeight;
    bar.style.width = (max > 0 ? (scrollY / max) * 100 : 0) + '%';

    if (!reduce) {
      parallax.forEach((el) => {
        const r = el.getBoundingClientRect();
        const off = r.top + r.height / 2 - innerHeight / 2;
        const v = (off * Number(el.dataset.speed)).toFixed(1);
        if (el.classList.contains('plate')) el.style.setProperty('--py', v);
        else el.style.transform = `translateY(${v}px)`;
      });
    }
    drawLayers();
    requestAnimationFrame(frame);
  };

  // ---------- Títulos que siempre caben en el ancho de la pantalla ----------
  const fitTargets = [...document.querySelectorAll('.ch-name, #stageWord')];
  const fit = () => {
    fitTargets.forEach((el) => {
      el.style.fontSize = '';
      const box = el.id === 'stageWord' ? innerWidth * 0.94 : el.clientWidth;
      let size = parseFloat(getComputedStyle(el).fontSize);
      let guard = 0;
      while (el.scrollWidth > box + 1 && size > 14 && guard++ < 60) { size *= 0.95; el.style.fontSize = size + 'px'; }
    });
  };
  fit();
  addEventListener('resize', fit);
  if (document.fonts) document.fonts.ready.then(fit);

  measure();
  addEventListener('resize', measure);
  addEventListener('load', measure);
  requestAnimationFrame(frame);


  // ---------- Flujo de tres pasos: se anima al entrar ----------
  const flowIo = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); flowIo.unobserve(e.target); } });
  }, { threshold: 0.35 });
  document.querySelectorAll('.flow').forEach((f) => flowIo.observe(f));

  // ---------- Láminas: partes con nombre y etimología ----------
  const KIND = { pre: 'Prefijo', raiz: 'Raíz', suf: 'Sufijo' };
  document.querySelectorAll('.plate').forEach((plate) => {
    const tip = document.createElement('div');
    tip.className = 'term-tip';
    tip.setAttribute('role', 'status');
    plate.appendChild(tip);
    const parts = [...plate.querySelectorAll('.part')];
    let pinned = null;
    const show = (g) => {
      parts.forEach((x) => x.classList.toggle('on', x === g));
      if (!g) { tip.classList.remove('show'); return; }
      const rows = g.dataset.ety.split('|').map((r) => {
        const [k, w, m] = r.split(':');
        return `<li><em>${KIND[k]}</em>${w} “${m}”</li>`;
      }).join('');
      tip.innerHTML = `<b>${g.dataset.term}</b><ul>${rows}</ul>`;
      const pr = plate.getBoundingClientRect();
      const tr = g.querySelector('text').getBoundingClientRect();
      tip.classList.add('show');
      const w = tip.offsetWidth, hgt = tip.offsetHeight;
      let x = tr.left - pr.left + tr.width / 2 - w / 2;
      x = clamp(x, 6, pr.width - w - 6);
      let y = tr.top - pr.top - hgt - 10;
      if (y < 4) y = tr.bottom - pr.top + 10;
      tip.style.left = x + 'px';
      tip.style.top = y + 'px';
    };
    parts.forEach((g) => {
      g.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !pinned) show(g); });
      g.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !pinned) show(null); });
      g.addEventListener('click', (e) => { e.stopPropagation(); pinned = pinned === g ? null : g; show(pinned); });
      g.addEventListener('focus', () => show(g));
      g.addEventListener('blur', () => { if (!pinned) show(null); });
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); g.dispatchEvent(new MouseEvent('click')); } });
    });
    document.addEventListener('click', () => { if (pinned) { pinned = null; show(null); } });
  });

  // ---------- Índice Función / Limitaciones / Propuesta ----------
  const sysnav = document.getElementById('sysnav');
  const navLinks = [...sysnav.querySelectorAll('a')];
  const navFill = document.getElementById('sysnavFill');
  const systems = [...document.querySelectorAll('.read.system')];
  const updateNav = () => {
    const mid = innerHeight * 0.45;
    const sec = systems.find((s) => { const r = s.getBoundingClientRect(); return r.top < mid && r.bottom > mid; });
    body.classList.toggle('in-system', !!sec);
    if (!sec) return;
    let active = 'f';
    navLinks.forEach((a) => {
      const blk = document.getElementById(sec.id + '-' + a.dataset.k);
      a.setAttribute('href', '#' + blk.id);
      if (blk.getBoundingClientRect().top < mid) active = a.dataset.k;
    });
    navLinks.forEach((a) => a.classList.toggle('on', a.dataset.k === active));
    const r = sec.getBoundingClientRect();
    const t = clamp((mid - r.top) / r.height) * 100;
    if (narrow.matches || innerWidth <= 1100) { navFill.style.width = t + '%'; navFill.style.height = ''; }
    else { navFill.style.height = t + '%'; navFill.style.width = ''; }
  };
  addEventListener('scroll', updateNav, { passive: true });
  addEventListener('resize', updateNav);
  updateNav();

  // ---------- Comparadores humano normal contra Darwin ----------
  document.querySelectorAll('.compare').forEach((fig) => {
    const range = fig.querySelector('input');
    const box = fig.querySelector('.compare-box');
    const set = (v) => { range.value = v; box.style.setProperty('--split', v + '%'); };
    range.addEventListener('input', () => set(range.value));
    let dragging = false;
    const fromPointer = (e) => {
      const r = box.getBoundingClientRect();
      set(Math.round(clamp((e.clientX - r.left) / r.width) * 100));
    };
    box.addEventListener('pointerdown', (e) => { dragging = true; box.setPointerCapture(e.pointerId); fromPointer(e); });
    box.addEventListener('pointermove', (e) => { if (dragging) fromPointer(e); });
    box.addEventListener('pointerup', () => { dragging = false; });
    // pequeño "barrido" de invitación la primera vez que aparece
    const hint = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || reduce) return;
      hint.disconnect();
      let t0 = null;
      const anim = (ts) => {
        t0 ??= ts;
        const p = (ts - t0) / 1600;
        set(Math.round(50 + Math.sin(p * Math.PI * 2) * 22 * (1 - p)));
        if (p < 1 && !dragging) requestAnimationFrame(anim); else if (!dragging) set(50);
      };
      requestAnimationFrame(anim);
    }, { threshold: 0.6 });
    hint.observe(box);
    set(range.value);
    // las animaciones (CSS y SVG) solo corren cuando el comparador está en pantalla
    const svgs = [...fig.querySelectorAll('svg')];
    const run = (on) => svgs.forEach((sv) => { if (sv.pauseAnimations) on && !reduce ? sv.unpauseAnimations() : sv.pauseAnimations(); });
    run(false);
    new IntersectionObserver(([e]) => { fig.classList.toggle('in', e.isIntersecting); run(e.isIntersecting); }, { threshold: 0.15 }).observe(fig);
  });
})();
