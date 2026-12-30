/* LATENT: comportamiento del sitio. Los textos viven en i18n.js */
(() => {
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const TX = window.LATENT_TEXT, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches, wide = () => innerWidth > 960;
const store = { get(k, s = localStorage) { try { return s.getItem(k); } catch { return null; } }, set(k, v, s = localStorage) { try { s.setItem(k, v); } catch {} }, del(k, s) { try { s.removeItem(k); } catch {} } };

/* idioma */
let lang = 'es';
const tx = k => TX[lang][k] ?? TX.es[k];
function setLang(l, save) {
  lang = TX[l] ? l : 'es';
  document.documentElement.lang = { es: 'es-AR', en: 'en', pt: 'pt-BR' }[lang];
  $$('[data-i18n]').forEach(e => { e.textContent = tx(e.dataset.i18n); });
  document.title = tx('title.' + document.body.dataset.page);
  $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
  if (save) store.set('latent_lang', lang);
  document.dispatchEvent(new Event('lang'));
}
$$('[data-lang]').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang, true)));

/* videos livianos: cargan y se reproducen solo cuando se ven */
const playing = new IntersectionObserver(es => es.forEach(({ target: v, isIntersecting: on }) => {
  if (on && !v.src) v.src = v.dataset.lazy;
  if (on && !calm) v.play().catch(() => {}); else v.pause();
}), { rootMargin: '10% 0px' });
$$('video[data-lazy]').forEach(v => playing.observe(v));

/* nav */
const nav = $('.nav'), burger = $('.burger');
const toggleMenu = open => { nav.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); burger.dataset.i18n = open ? 'close' : 'menu'; burger.textContent = tx(burger.dataset.i18n); document.body.style.overflow = open ? 'hidden' : ''; };
burger.addEventListener('click', () => toggleMenu(!nav.classList.contains('open')));
addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { toggleMenu(false); burger.focus(); } });

/* transición entre páginas a través del punto */
const veil = $('#veil');
const iris = (el, x, y, from, to, ms, delay = 0) => el.animate({ clipPath: [`circle(${from} at ${x}px ${y}px)`, `circle(${to} at ${x}px ${y}px)`] }, { duration: ms, delay, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'both' });
if (!calm) {
  if (store.get('latent_nav', sessionStorage)) {
    store.del('latent_nav', sessionStorage);
    veil.style.visibility = 'visible';
    iris(veil, innerWidth / 2, innerHeight, '150%', '0%', 600).finished.then(a => { veil.style.visibility = ''; a.cancel(); });
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="/"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const r = a.getBoundingClientRect(), x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + r.height / 2;
    veil.style.visibility = 'visible'; store.set('latent_nav', '1', sessionStorage);
    iris(veil, x, y, '0%', '150%', 480); setTimeout(() => { location.href = a.href; }, 440);
  });
  addEventListener('pageshow', e => { if (e.persisted) { veil.getAnimations().forEach(a => a.cancel()); veil.style.visibility = ''; store.del('latent_nav', sessionStorage); toggleMenu(false); } });
}

/* cursor */
if (fine && !calm) {
  const c = document.createElement('div'); c.className = 'cur'; c.setAttribute('aria-hidden', 'true'); c.innerHTML = '<span></span>'; document.body.append(c);
  addEventListener('pointermove', e => { c.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; const big = !!e.target.closest?.('.tile'); c.classList.add('on'); c.classList.toggle('big', big); if (big) c.firstChild.textContent = tx('see'); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => c.classList.remove('on'));
}

/* reproductor */
const box = $('#box'), bv = $('video', box), list = $$('.tile'); let at = -1;
function openBox(el) {
  at = list.indexOf(el); bv.src = el.dataset.src; $('.box-title').textContent = el.dataset.key ? tx(el.dataset.key) : 'Showreel';
  $('.box-prev').hidden = $('.box-next').hidden = at < 0;
  if (!box.open) box.showModal(); bv.play().catch(() => {});
}
$$('button[data-src]').forEach(b => b.addEventListener('click', () => openBox(b)));
const step = d => { if (at >= 0) openBox(list[(at + d + list.length) % list.length]); };
$('.box-prev').onclick = () => step(-1); $('.box-next').onclick = () => step(1); $('.box-close').onclick = () => box.close();
box.addEventListener('click', e => { if (e.target === box) box.close(); });
box.addEventListener('keydown', e => { if (e.target === bv) return; if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
box.addEventListener('close', () => { bv.pause(); bv.removeAttribute('src'); bv.load(); });

/* hero: selector de formatos */
const hero = $('#hero');
if (hero) {
  const stage = $('.hero-stage'), btns = $$('.formats button'), note = $('#fnote'), pb = $('#hpause');
  let cur = 0, paused = calm, seen = true, busy = 0;
  const vid = () => $('video', stage.lastElementChild);
  const sync = () => { const v = vid(); if (paused || !seen || box.open) v.pause(); else v.play().catch(() => {}); };
  const label = () => { pb.dataset.i18n = paused ? 'play' : 'pause'; pb.textContent = tx(pb.dataset.i18n); };
  function mark() { btns.forEach((b, i) => b.setAttribute('aria-pressed', i === cur)); note.dataset.i18n = `f${cur}.s`; note.textContent = tx(note.dataset.i18n); }
  function wire(v) { v.addEventListener('ended', () => { if (v === vid()) go((cur + 1) % btns.length); }); v.addEventListener('playing', () => { const n = btns[(cur + 1) % btns.length].dataset.slug; if (!document.getElementById('pre-' + n)) { const p = document.createElement('video'); p.id = 'pre-' + n; p.preload = 'auto'; p.muted = true; p.src = `/f-${n}.mp4`; p.hidden = true; document.body.append(p); } }, { once: true }); }
  function go(i, x, y) {
    if (i === cur) { vid().currentTime = 0; sync(); return; }
    cur = i; mark(); const id = ++busy, slug = btns[i].dataset.slug;
    if (x == null) { const r = btns[i].getBoundingClientRect(); x = r.left; y = r.top + r.height / 2; }
    const l = document.createElement('div'); l.className = 'layer'; l.innerHTML = `<video muted playsinline preload="auto" poster="/f-${slug}.jpg" src="/f-${slug}.mp4"></video>`;
    const v = $('video', l); v.muted = true; wire(v);
    if (calm) { stage.replaceChildren(l); return; }
    const ring = document.createElement('div'); ring.className = 'ring'; stage.append(ring, l);
    iris(ring, x, y, '0%', '150%', 850); iris(l, x, y, '0%', '150%', 950, 130).finished.then(() => { if (id === busy) stage.replaceChildren(l); });
    sync();
  }
  btns.forEach((b, i) => b.addEventListener('click', e => { const r = hero.getBoundingClientRect(); if (paused && !calm) { paused = false; label(); } go(i, e.clientX || undefined, e.clientX ? e.clientY - r.top : undefined); }));
  pb.addEventListener('click', () => { paused = !paused; label(); sync(); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }).observe(hero);
  $('#reel').addEventListener('click', sync); box.addEventListener('close', sync);
  wire(vid()); mark(); label(); sync();
}

/* escenas y formatos que se expanden */
function expand(group, items) {
  const on = el => items.forEach(i => i.classList.toggle('on', i === el));
  items.forEach(el => { if (fine) el.addEventListener('pointerenter', () => { if (wide()) on(el); }); el.addEventListener('focus', () => on(el)); el.addEventListener('click', () => on(el)); });
  on(items[0]);
}
$$('.reel').forEach(r => expand(r, $$('.shot', r)));
$$('.strips').forEach(s => { expand(s, $$('.strip', s)); const t = location.hash && $(location.hash, s); if (t) t.click(); });
$$('.cast').forEach(c => $$('[data-cast]', c).forEach(b => b.addEventListener('click', () => {
  const k = b.dataset.cast; $$('[data-cast]', c).forEach(o => o.setAttribute('aria-pressed', o === b));
  $$('.reel', c).forEach(r => { r.hidden = r.dataset.set !== k; }); $$('[data-for]', c).forEach(p => { p.hidden = p.dataset.for !== k; });
})));

/* boceto contra pieza final */
$$('.split').forEach(s => { const mv = e => { const r = s.getBoundingClientRect(); s.style.setProperty('--x', Math.max(2, Math.min(98, (e.clientX - r.left) / r.width * 100)) + '%'); }; s.addEventListener('pointermove', mv); s.addEventListener('pointerdown', mv); });

/* scroll: etapas y cierre */
const mk = $('#making'), layers = $$('.mk'), lis = $$('.mk-text li'), cta = $('.cta'), clamp = n => Math.max(0, Math.min(1, n));
let tick = 0;
function onScroll() {
  tick = 0; nav.classList.toggle('solid', scrollY > (hero ? innerHeight * .8 : 20));
  if (mk && !calm) {
    const r = mk.getBoundingClientRect(), p = clamp(-r.top / (r.height - innerHeight)) * 5; let s = 0;
    layers.forEach((l, i) => { if (!i) return; const q = clamp((p - i + .28) / .5); l.style.clipPath = `circle(${q * 75}% at 48% 45%)`; if (q > .35) s = i; });
    lis.forEach((l, i) => l.classList.toggle('on', i === s));
  }
  if (cta) {
    const r = cta.getBoundingClientRect(), q = calm ? 1 : clamp((innerHeight - r.top) / (Math.min(r.height, innerHeight) * .82)), e = q * q * (3 - 2 * q);
    cta.style.setProperty('--s', 1 + e * Math.hypot(r.width, r.height) * 2.1 / 14); cta.classList.toggle('full', e > .3);
  }
}
const ask = () => { tick ||= requestAnimationFrame(onScroll); };
addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask);

/* contacto */
const form = $('#form');
if (form) {
  const st = $('#status'), btn = $('button[type=submit]', form), q = new URLSearchParams(location.search), f = q.get('formato'), msg = $('#msg');
  const slugs = ['hiperrealista', 'animacion-2d', 'animacion-3d', 'motion-graphics', 'hypermotion', 'tecnica-mixta']; let auto = '';
  const say = (k, ok) => { st.textContent = tx(k); st.dataset.i18n = k; st.classList.toggle('ok', ok); };
  const pre = () => { if (msg.value !== auto) return; const i = slugs.indexOf(f); auto = f === 'personaje' ? tx('k.pre.t') : i >= 0 ? tx('k.pre') + tx('f' + i) + '. ' : ''; msg.value = auto; };
  document.addEventListener('lang', pre); if (q.get('sent') === 'true') addEventListener('load', () => say('k.ok', true));
  form.addEventListener('submit', async e => {
    e.preventDefault(); btn.disabled = true; btn.textContent = tx('k.sending');
    try { const r = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } }); if (!r.ok) throw 0; auto = ''; form.reset(); say('k.ok', true); } catch { say('k.err', false); }
    btn.disabled = false; btn.textContent = tx('k.send');
  });
}
const nl = (navigator.language || 'es').slice(0, 2);
setLang(new URLSearchParams(location.search).get('lang') || store.get('latent_lang') || nl); onScroll();
})();
