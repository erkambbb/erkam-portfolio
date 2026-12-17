'use strict';

const one = (query, root = document) => root.querySelector(query);
const all = (query, root = document) => [...root.querySelectorAll(query)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const topbar = one('.top');
const menu = one('.hamburger');
const portrait = one('.portrait');
const projects = all('.project');
const shortcuts = all('.jump a');
const about = one('.about');
const contact = one('footer');
const work = one('.work');
const demo = one('#demo');
const switchers = all('.language button');

// The server sets the initial locale from the request's country when available.
function initialLanguage() {
  try {
    const saved = localStorage.getItem('portfolio-language');
    if (saved === 'tr' || saved === 'en') return saved;
  } catch {}
  const fromServer = document.documentElement.dataset.language;
  if (fromServer) return fromServer;
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (zone && zone !== 'UTC') return ['Europe/Istanbul','Asia/Istanbul','Turkey'].includes(zone) ? 'tr' : 'en';
  return navigator.language.startsWith('tr') ? 'tr' : 'en';
}
const translations = all('[data-en],[data-label]').map(el => {
  const attr = el.hasAttribute('data-label') ? 'aria-label' : null;
  return {el, attr, tr: el.dataset.tr ?? (attr ? el.getAttribute(attr) : el.textContent), en: attr ? el.dataset.label : el.dataset.en};
});
const description = one('meta[name=description]');
const trTitle = one("title").dataset.tr ?? document.title;
const trDescription = description.dataset.tr ?? description.content;
function translate(lang) {
  document.documentElement.lang = lang;
  document.title = lang === 'tr' ? trTitle : 'Erkam Bilal Bal — Designer and Software Developer';
  description.content = lang === 'tr' ? trDescription : 'Web design, software and UAV projects by Erkam Bilal Bal. Explore FilmLocate, ZekPen’s, ÇiPOS and the Kovan ground control station.';
  for (const item of translations) {
    if (item.attr) item.el.setAttribute(item.attr, item[lang]);
    else item.el.textContent = item[lang];
  }
  switchers.forEach(button => button.setAttribute('aria-pressed',button.lang === lang));
}
translate(initialLanguage());
switchers.forEach(button => button.addEventListener('click', () => {
  translate(button.lang);
  try { localStorage.setItem('portfolio-language',button.lang); } catch {}
  schedule();
}));

function menuState(open) {
  topbar.classList.toggle('expanded',open);
  menu.setAttribute('aria-expanded',open);
}
menu.addEventListener('click',() => menuState(!topbar.classList.contains('expanded')));
document.addEventListener('click',event => {
  if (!menu.contains(event.target)) menuState(false);
});
document.addEventListener('focusin',event => {
  if (!topbar.contains(event.target)) menuState(false);
});
document.addEventListener('keydown',event => {
  if (event.key === 'Escape' && topbar.classList.contains('expanded')) {
    menuState(false);
    menu.focus();
  }
});

function toggleScreen(mode) {
  all('[data-view]').forEach(b => b.setAttribute('aria-pressed',b.dataset.view === mode));
  all('[data-screen]').forEach(img => { img.hidden = img.dataset.screen !== mode; });
}
all('[data-view]').forEach(b => b.addEventListener('click',() => toggleScreen(b.dataset.view)));
one('.close').addEventListener('click',() => demo.close());
demo.addEventListener('click',event => {
  if (event.target !== demo) return;
  const rect = demo.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) demo.close();
});

// Ordinary visits depart in the same tab. Modified clicks retain native link behavior.
const curtain = one('.takeoff');
let timer, resetTimer;
function reset() {
  clearTimeout(timer);
  clearTimeout(resetTimer);
  document.body.classList.remove('departing');
}
window.addEventListener('pageshow',reset);
window.addEventListener('pagehide',reset);
document.addEventListener('keydown', event => { if (event.key === 'Escape') reset(); });
all('[data-travel]').forEach(link => link.addEventListener('click',event => {
  if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const local = link.hasAttribute('aria-haspopup');
  if (local && !demo.showModal) return;
  if (!local && reduced.matches) return;
  event.preventDefault();
  if (document.body.classList.contains('departing')) return;
  function arrive() {
    if (local) {
      reset();
      toggleScreen(matchMedia('(max-width: 620px)').matches ? 'mobile' : 'desktop');
      demo.showModal();
      demo.scrollTop = 0;
    } else {
      resetTimer = setTimeout(reset,2000);
      window.location.assign(link.href);
    }
  }
  if (reduced.matches) return arrive();
  curtain.style.setProperty('--px',event.detail ? event.clientX + 'px' : '50%');
  curtain.style.setProperty('--py',event.detail ? event.clientY + 'px' : '50%');
  one('strong',curtain).textContent = link.dataset.travel;
  document.body.classList.add('departing');
  timer = setTimeout(arrive,700);
}));

// Sticky projects move at different rates within the normal page scroll.
// Non-sticky, zero-height targets keep backward jumps and deep links reliable.
const sizeObserver = new ResizeObserver(entries => {
  for (const {target} of entries) {
    target.style.setProperty('--pin', Math.min(0, innerHeight - target.offsetHeight) + 'px');
  }
});
projects.forEach(el=>sizeObserver.observe(el));
const navLinks = all('nav a');
const clamp = n => Math.min(1,Math.max(0,n));
const offset = (el,key,n) => el.style.setProperty(key,n.toFixed(1)+'px');
let frame = 0, currentProject = -1, currentSection = '';
function paint() {
  frame = 0;
  const h = window.innerHeight;
  const workTop = work.getBoundingClientRect().top;
  const aboutTop = about.getBoundingClientRect().top;
  const contactTop = contact.getBoundingClientRect().top;
  const positions = projects.map(p => p.getBoundingClientRect().top);
  const active = positions.findLastIndex(y => y < h * .55);
  const isEnd = h + window.scrollY >= document.documentElement.scrollHeight - 3;
  const section = contactTop < h * .45 || isEnd ? '#iletisim' : aboutTop < h * .45 ? '#hakkimda' : workTop < h * .45 ? '#projeler' : '#giris';
  if (section !== currentSection) {
    currentSection = section;
    navLinks.forEach(link => link.hash === section ? link.setAttribute('aria-current','location') : link.removeAttribute('aria-current'));
  }
  if (currentProject !== active || !shortcuts.some(a=>a.hasAttribute('aria-current'))) {
    currentProject = active;
    shortcuts.forEach((link,i) => i === Math.max(0,active) ? link.setAttribute('aria-current','step') : link.removeAttribute('aria-current'));
  }
  topbar.classList.toggle('scrolled',window.scrollY > 28);
  if (reduced.matches) return;
  offset(portrait,'--float',Math.min(window.scrollY,h)*.15);
  const canPin = h > 650;
  projects.forEach((project,i) => {
    const y = positions[i];
    if (y > 1.2*h || y < -1.2*h) return;
    const enter = clamp(y/h), leave = canPin && i < projects.length-1 ? clamp(1-positions[i+1]/h) : 0;
    const scale = Math.min(1,h/900);
    offset(project,'--recede',-84*leave*scale);
    offset(project,'--art-y',(86*enter-78*leave)*scale);
    offset(project,'--back-y',-125*enter*scale);
    offset(project,'--info-y',(25*enter+45*leave)*scale);
    offset(project,'--detail-y',(-100*enter+50*leave)*scale);
    project.style.setProperty('--fade',1-clamp(leave*1.05));
  });
  offset(about,'--photo-y',(clamp(aboutTop/h)-.3)*65);
  offset(contact,'--plane-y',(clamp(contactTop/h)-.45)*120);
}
function schedule() {
  if (!frame) frame = requestAnimationFrame(paint);
}
window.addEventListener('scroll',schedule,{passive:true});
window.addEventListener('resize',schedule);
window.addEventListener('pageshow',schedule);
document.fonts.ready.then(schedule);
reduced.addEventListener('change',() => {
  [portrait,...projects,about,contact].forEach(el => {
    for (const name of Array.from(el.style)) if (name !== '--pin') el.style.removeProperty(name);
  });
  schedule();
});
projects.forEach(project => {
  project.addEventListener('focusin',event => {
    if (event.target.matches(':focus-visible') && currentProject !== projects.indexOf(project)) {
      project.previousElementSibling.scrollIntoView({block:'start',behavior:'instant'});
    }
  });
});
const finePointer = matchMedia('(hover:hover) and (pointer:fine)');
window.addEventListener('pointermove',event => {
  if (!finePointer.matches || reduced.matches || window.scrollY > window.innerHeight) return;
  offset(portrait,'--x',(event.clientX/innerWidth-.5)*16);
  offset(portrait,'--y',(event.clientY/innerHeight-.5)*13);
},{passive:true});
paint();
