/* Úvodná stránka: konfigurátor domu, ukážka katalógu, svojpomocné etapy. */
{
  /* ---------- fotky v úvode ---------- */
  const imgs = $$('#slides img'); let cur = 0, timer = 0;
  $('#dots').innerHTML = imgs.map((_, i) => `<button aria-label="Fotka ${i + 1}" aria-pressed="${i === 0}"></button>`).join('');
  const show = i => { imgs[cur].classList.remove('on'); cur = (i + imgs.length) % imgs.length; imgs[cur].classList.add('on'); $$('#dots button').forEach((b, k) => b.setAttribute('aria-pressed', k === cur)); };
  const auto = () => { clearInterval(timer); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => show(cur + 1), 6500); };
  $('#dots').onclick = e => { const b = e.target.closest('button'); if (b) { show([...b.parentNode.children].indexOf(b)); auto(); } };
  imgs.forEach(im => im.addEventListener('error', () => { im.onerror = null; im.src = 'img/hero.jpg'; }));
  auto();

  /* ---------- ukážka katalógu ---------- */
  $('#teaser').innerHTML = ['bungalov-6', 'laguna-40', 'bungalov-2', 'laguna-8', 'bungalov-3', 'laguna-420'].map(id => karta(DOMY.find(h => h.id === id))).join('');

  /* ---------- svojpomocne ---------- */
  const diy = new Set(Vyber.get().diy || []);
  $('#diy').innerHTML = ETAPY.map((e, i) => `<button class="et" data-k="${e.k}"><b>${String(i + 1).padStart(2, '0')}</b><span class="n">${e.n}</span><span class="who"></span></button>`).join('');
  function diyUpdate() {
    $$('#diy .et').forEach(b => { const on = diy.has(b.dataset.k); b.setAttribute('aria-pressed', on); $('.who', b).textContent = on ? 'Urobím sám' : 'Robíme my'; });
    const n = diy.size; $('#diyMeter').style.width = (n / ETAPY.length * 100) + '%';
    $('#diyCnt').textContent = n ? `Vy: ${n} ${n === 1 ? 'etapa' : n < 5 ? 'etapy' : 'etáp'} · my: ${ETAPY.length - n}` : 'Kliknite na etapy, ktoré si urobíte sami';
    Vyber.set('diy', [...diy]);
  }
  $('#diy').onclick = e => { const b = e.target.closest('.et'); if (!b) return; diy.has(b.dataset.k) ? diy.delete(b.dataset.k) : diy.add(b.dataset.k); diyUpdate(); };
  diyUpdate();
}
