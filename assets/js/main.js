// Menú móvil
const toggle = document.querySelector('.nav__toggle');
const menu = document.getElementById('menu');
toggle.addEventListener('click', () => {
  const open = menu.classList.toggle('is-open');
  toggle.setAttribute('aria-expanded', open);
});
menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
  menu.classList.remove('is-open');
  toggle.setAttribute('aria-expanded', 'false');
}));

// Aparición al hacer scroll
const io = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
  });
}, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

// Link activo en la nav
const links = [...menu.querySelectorAll('a')];
const spy = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    links.forEach(l => l.classList.toggle('is-active', l.getAttribute('href') === '#' + e.target.id));
  });
}, { rootMargin: '-45% 0px -50% 0px' });
document.querySelectorAll('main section[id], footer[id]').forEach(s => spy.observe(s));

document.getElementById('year').textContent = new Date().getFullYear();

// Visor de capturas: toma solo las imágenes de .project__shots, también las de proyectos nuevos
(() => {
  const figures = [...document.querySelectorAll('.project__shots figure')];
  if (!figures.length || typeof HTMLDialogElement === 'undefined') return;

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

  const viewer = document.createElement('dialog');
  viewer.className = 'viewer';
  viewer.setAttribute('aria-label', 'Captura ampliada');
  viewer.innerHTML = `
    <button type="button" class="viewer__btn viewer__bar viewer__btn--close" aria-label="Cerrar">${icon('M5 5l14 14M19 5L5 19')}</button>
    <button type="button" class="viewer__btn viewer__bar viewer__btn--prev" aria-label="Captura anterior">${icon('M15 5l-7 7 7 7')}</button>
    <button type="button" class="viewer__btn viewer__bar viewer__btn--next" aria-label="Captura siguiente">${icon('M9 5l7 7-7 7')}</button>
    <div class="viewer__stage"><img class="viewer__img" alt=""></div>
    <p class="viewer__caption viewer__bar" aria-live="polite"><strong></strong><span></span><small hidden>Toca la imagen para acercarla</small></p>`;
  document.body.append(viewer);

  const stage = viewer.querySelector('.viewer__stage');
  const big = viewer.querySelector('.viewer__img');
  const title = viewer.querySelector('.viewer__caption strong');
  const text = viewer.querySelector('.viewer__caption span');
  const tip = viewer.querySelector('.viewer__caption small');
  let group = [], index = 0, busy = false;

  const thumb = () => group[index].querySelector('img');

  // Mueve la imagen grande desde (o hacia) el lugar de la miniatura
  function fly(back) {
    if (calm.matches) return Promise.resolve();
    const a = thumb().getBoundingClientRect(), b = big.getBoundingClientRect();
    const from = { transformOrigin: '0 0', transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})` };
    const to = { transformOrigin: '0 0', transform: 'none' };
    return big.animate(back ? [to, from] : [from, to], {
      duration: back ? 280 : 420,
      easing: back ? 'ease-in' : 'cubic-bezier(.2, .9, .25, 1.08)',
      fill: back ? 'forwards' : 'none'
    }).finished;
  }

  async function show() {
    const img = thumb();
    unzoom();
    big.src = img.currentSrc || img.src;
    big.alt = img.alt;
    title.textContent = group[index].closest('.project').querySelector('h3').textContent;
    text.textContent = group[index].querySelector('figcaption').textContent + (group.length > 1 ? ` (${index + 1} de ${group.length})` : '');
    await big.decode().catch(() => {});
    // En pantallas chicas, otro toque la amplía a un tamaño legible
    const width = Math.min(big.naturalWidth, 1100);
    big.style.setProperty('--zoom-w', width + 'px');
    const zoom = width > big.clientWidth * 1.3;
    big.classList.toggle('can-zoom', zoom);
    tip.hidden = !(zoom && matchMedia('(pointer: coarse)').matches);
  }

  function unzoom() { big.classList.remove('is-zoomed'); stage.scrollTo(0, 0); }

  async function open(figure) {
    if (busy || viewer.open) return;
    busy = true;
    group = [...figure.parentElement.querySelectorAll('figure')];
    index = group.indexOf(figure);
    viewer.querySelectorAll('.viewer__btn--prev, .viewer__btn--next').forEach(b => { b.hidden = group.length < 2; });
    const bar = innerWidth - document.documentElement.clientWidth;
    document.documentElement.classList.add('is-viewing');
    document.body.style.paddingRight = bar ? bar + 'px' : '';
    big.style.visibility = 'hidden';
    viewer.showModal();
    await show();
    big.style.visibility = '';
    thumb().style.visibility = 'hidden';
    await fly(false);
    thumb().style.visibility = '';
    busy = false;
  }

  async function close() {
    if (busy || !viewer.open) return;
    busy = true;
    unzoom();
    viewer.classList.add('is-closing');
    await fly(true);
    viewer.close();
    viewer.classList.remove('is-closing');
    big.getAnimations().forEach(a => a.cancel());
    document.documentElement.classList.remove('is-viewing');
    document.body.style.paddingRight = '';
    group[index].querySelector('.shot').focus({ preventScroll: true });
    busy = false;
  }

  async function step(n) {
    if (busy || group.length < 2) return;
    busy = true;
    const slide = (x, o) => ({ transform: `translateX(${x}px)`, opacity: o });
    if (!calm.matches) await big.animate([slide(0, 1), slide(-60 * n, 0)], { duration: 140, easing: 'ease-in' }).finished;
    big.style.visibility = 'hidden';
    index = (index + n + group.length) % group.length;
    await show();
    big.style.visibility = '';
    if (!calm.matches) await big.animate([slide(60 * n, 0), slide(0, 1)], { duration: 220, easing: 'ease-out' }).finished;
    busy = false;
  }

  figures.forEach(figure => {
    const img = figure.querySelector('img');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'shot';
    button.setAttribute('aria-label', 'Ampliar: ' + img.alt);
    img.replaceWith(button);
    button.append(img);
    button.insertAdjacentHTML('beforeend', `<span class="shot__hint">${icon('M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7')}</span>`);
    button.addEventListener('click', () => open(figure));
  });

  viewer.querySelector('.viewer__btn--close').addEventListener('click', close);
  viewer.querySelector('.viewer__btn--prev').addEventListener('click', () => step(-1));
  viewer.querySelector('.viewer__btn--next').addEventListener('click', () => step(1));
  stage.addEventListener('click', e => {
    if (e.target !== big) return close();
    if (busy || !big.classList.contains('can-zoom')) return;
    const box = big.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width, y = (e.clientY - box.top) / box.height;
    if (big.classList.toggle('is-zoomed')) stage.scrollTo(big.offsetWidth * x - stage.clientWidth / 2, big.offsetHeight * y - stage.clientHeight / 2);
    else unzoom();
  });
  viewer.addEventListener('cancel', e => { e.preventDefault(); close(); });
  viewer.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });
})();
