const T = [['profile', 'my profile'], ['approach', 'my approach'], ['goals', 'career goals']];
const V = document.body.dataset.v;
const $ = (s, r = document) => r.querySelector(s);
const tpl = $('template');
const dlg = $('dialog'), body = $('.rbody'), port = $('.rport'), main = $('.rmain');
const phone = innerWidth < 768 ? 'm' : 'd';
const icon = (k) => (k ? `<i class="i" style="--m:var(--i-${k})"></i>` : '<i class="at" style="font-style:normal">@</i>');
const src = tpl.content;
const first = (k) => src.querySelectorAll('[data-topic]')[k].querySelector('p').textContent;
const arms = { d: [[421, 67, 'my profile'], [549, 39, 'my approach'], [664, 116, 'career goals']], m: [] };
let q;
if (V !== '0') {
  q = document.createElement('nav');
  q.className = 'q';
  q.setAttribute('aria-label', 'About');
  q.innerHTML =
    V === 'c'
      ? T.map(([k, l], n) => `<a href="#${k}" data-k="${k}"><span class="n">${icon(k)}<b>${l}</b><u>→</u></span><span class="s"><span>${first(n)}</span></span></a>`).join('')
      : [['', 'overview'], ...T].map(([k, l]) => `<a href="#${k}" data-k="${k}">${icon(k)}${l}</a>`).join('');
  if (V === 'b') {
    const sig = document.createElement('div');
    sig.className = 'sig';
    sig.append(src.querySelector('.banner').cloneNode(true));
    sig.insertAdjacentHTML('beforeend', '<p>Software engineering<br>Applied AI</p>');
    q.append(sig);
  }
  (V === 'c' ? body : main).prepend(q);
}
let cur;
function show(k) {
  cur = k;
  const topic = T.find((t) => t[0] === k);
  dlg.classList.toggle('sys', !!k);
  dlg.classList.toggle('has-logo', !!k);
  dlg.classList.toggle('all', !k);
  const head = k || (V === '0' ? 'about' : 'about-low');
  port.style.backgroundImage = `var(--h-${phone}-${head})`;
  $('.pk').textContent = k ? 'About · item' : V === '0' || V === 'b' || phone === 'm' ? '3 topics' : 'Software engineering · Applied AI';
  $('.pt').textContent = k ? topic[1] : 'About';
  $('.pl').innerHTML = k ? `<i class="i" style="color:var(--accent);--m:var(--i-${k})"></i>` : '';
  const A = V === '0' ? [[293, 98, 'my profile'], [615, 100, 'my approach'], [749, 269, 'career goals']] : arms.d;
  $('.parms').innerHTML = k || phone === 'm' || V === 'c' ? '' : A.map(([x, y, l]) => `<div class="parm" style="transform:translate(${x}px,${y}px)"><i></i><span style="transform:translate(-40px,-30px)">${l}</span></div>`).join('');
  $('.crumb').innerHTML = `home / ${k ? `<a href="#">about</a> / <b>${topic[1]}</b>` : '<b>about</b>'}`;
  body.querySelector('.about-summary')?.remove();
  const s = src.cloneNode(true);
  s.querySelectorAll('[data-topic]').forEach((sec, n) => {
    if (k) {
      if (T[n][0] !== k) sec.remove();
      else sec.querySelector('h2').remove();
    } else for (const x of sec.querySelectorAll('p:first-of-type ~ *')) x.remove();
  });
  if (k || V !== '0') s.querySelector('.about-heading').remove();
  if (!k || V !== '0') s.querySelector('.about-nav').remove();
  else s.querySelectorAll('.about-nav a').forEach((a) => a.textContent === topic[1] && a.setAttribute('aria-current', 'page'));
  body.append(s);
  body.scrollTop = 0;
  q?.querySelectorAll('a').forEach((a) => {
    const on = a.dataset.k === k;
    if (on) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
    if (V === 'c') $('u', a).textContent = on ? '×' : '→';
    if (on && V === 'a') q.scrollLeft = a.offsetLeft - 60;
  });
  parent.postMessage({ topic: k }, '*');
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a, button');
  if (!a) return;
  e.preventDefault();
  if (a.matches('[data-reader-back]')) return show('');
  const label = decodeURIComponent(a.getAttribute('href') || '');
  if (a.dataset.k !== undefined) return show(V === 'c' && a.dataset.k === cur ? '' : a.dataset.k);
  if (label === '#' || label === '#about') return show('');
  const t = T.find((x) => label === `#about/${x[1]}`);
  if (t) show(t[0]);
});
dlg.addEventListener('cancel', (e) => { e.preventDefault(); show(''); });
dlg.showModal();
document.activeElement?.blur();
show(document.body.dataset.t);
