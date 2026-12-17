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
  layout();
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

// The headline is still a single accessible name and remains readable without JS.
let glyph = 0;
all('.name-row').forEach(row => {
  const word = row.firstChild;
  const letters = [...word.textContent].map(char => {
    const span = document.createElement('span');
    span.className = 'glyph';
    span.style.setProperty('--delay',(70 + glyph++ * 37) + 'ms');
    span.textContent = char === ' ' ? '\u00a0' : char;
    return span;
  });
  word.replaceWith(...letters);
});

const clamp = n => Math.min(1, Math.max(0,n));
const offset = (el,key,n) => el.style.setProperty(key,n.toFixed(2)+'px');
const route = one('#route');
const routeLength = route.getTotalLength();
const jet = one('#jet');
const trail = one('#trail');
const tail = 480;
let flightFrame;
trail.style.strokeDasharray = tail+' '+(routeLength + 20);
function drawFlight(progress) {
  const distance = progress * routeLength;
  const pos = route.getPointAtLength(distance);
  const prev = route.getPointAtLength(Math.max(0,distance-9));
  const angle = Math.atan2(pos.y-prev.y,pos.x-prev.x)*180/Math.PI+37;
  jet.setAttribute('transform','translate('+pos.x+' '+pos.y+') rotate('+angle+')');
  trail.style.strokeDashoffset = tail-distance;
}
function fly() {
  cancelAnimationFrame(flightFrame);
  if (reduced.matches || scrollY > innerHeight) return drawFlight(1);
  const start = performance.now();
  function move(now) {
    const t = clamp((now-start)/1660);
    drawFlight(1-(1-t)**1.6);
    if (t<1) flightFrame = requestAnimationFrame(move);
  }
  move(start);
}
fly();

const portraitSwitch = one('.portrait-switch');
portraitSwitch.addEventListener('click',() => {
  const active = portrait.classList.toggle('colour');
  portraitSwitch.setAttribute('aria-pressed',active);
  fly();
  if (reduced.matches) return;
  // Scatter small paper scraps outward from the portrait, with gravity.
  for (let i=0; i<24; i++) {
    const piece = document.createElement('i');
    piece.className = 'scrap';
    const angle = i/24 * 2*Math.PI;
    const radius = portrait.clientWidth*(.5+Math.random()*.27);
    const x = Math.cos(angle)*radius, y = Math.sin(angle)*radius;
    one('.artwork').append(piece);
    const motion = piece.animate([
      {transform:'translate('+x*.31+'px,'+y*.31+'px) scale(0)'},
      {transform:'translate('+x*.94+'px,'+(y*.94-40)+'px) rotate(150deg)',opacity:1,offset:.59},
      {transform:'translate('+x+'px,'+(y+60)+'px) rotate(370deg)',opacity:0}
    ],{duration:660+Math.random()*400,easing:'cubic-bezier(.17,.7,.3,1)'});
    motion.onfinish = () => piece.remove();
  }
});

const markers = projects.map(el=>el.previousElementSibling);
const links = all('nav a');
const finePointer = matchMedia('(hover:hover) and (pointer:fine)');
const palette = projects.map(el=>getComputedStyle(el).getPropertyValue('--panel').trim());
const isCompact = matchMedia('(max-height:650px)');
let step = 0, frame = 0, lastSection = '', active = -1, deck = false;
let width = innerWidth, height = innerHeight;

// The stage stays in normal page scroll. Its five destinations remain native
// anchors, independent of which screenshot is currently on top.
function layout() {
  const oldIndex = active;
  const restore = oldIndex >= 0 && lastSection === '#projeler';
  work.classList.remove('deck');
  projects.forEach((project,i) => {
    project.before(markers[i]);
    project.classList.remove('leaving','current');
    project.style.removeProperty('--depth');
    project.style.removeProperty('--phase');
  });
  const available = innerHeight;
  const heights = projects.map(p=>p.offsetHeight);
  deck = !reduced.matches && !isCompact.matches && Math.max(...heights) <= available+1;
  if (deck) {
    step = Math.round(heights[0]*.8);
    work.style.setProperty('--run',(projects.length-1)*step+'px');
    markers.forEach((marker,i)=>{
      work.append(marker);
      marker.style.top = (i*step)+'px';
    });
    work.classList.add('deck');
  } else {
    markers.forEach(marker=>marker.style.removeProperty('top'));
    work.style.removeProperty('--paint');
  }
  if (restore) markers[oldIndex].scrollIntoView({behavior:'instant'});
  active = -1;
  paint();
}

function selectSlide(index) {
  if (index === active) return;
  const previous = active;
  active = index;
  shortcuts.forEach((link,i) => i===index ? link.setAttribute('aria-current','step') : link.removeAttribute('aria-current'));
  if (!deck) return;
  work.style.setProperty('--direction',previous > index ? -1 : 1);
  work.style.setProperty('--paint',palette[index]);
  projects.forEach((project,i) => {
    project.classList.toggle('leaving',i === previous);
    project.classList.toggle('current',i === index);
  });
}

// Suspend the slide deck when a short viewport or large text needs more space.
// With reduced motion the page acts as a conventional list of projects.
function paint() {
  frame = 0;
  const h = window.innerHeight;
  const workTop = work.getBoundingClientRect().top;
  const aboutTop = about.getBoundingClientRect().top;
  const contactTop = contact.getBoundingClientRect().top;
  const progress = deck ? Math.max(0,Math.min(projects.length-1,-workTop/step)) : 0;
  const index = deck ? Math.round(progress) : Math.max(0,markers.findLastIndex(m=>m.getBoundingClientRect().top<h*.55));
  const isEnd = h + scrollY >= document.documentElement.scrollHeight-3;
  const section = contactTop < h*.45 || isEnd ? '#iletisim' : aboutTop < h*.45 ? '#hakkimda' : workTop < h*.45 ? '#projeler' : '#giris';
  if (section !== lastSection) {
    lastSection = section;
    links.forEach(link=>link.hash === section ? link.setAttribute('aria-current','location') : link.removeAttribute('aria-current'));
  }
  topbar.classList.toggle('scrolled',scrollY>28);
  selectSlide(index);
  if (reduced.matches) return;
  const first = clamp(scrollY/h);
  offset(portrait,'--float',first*h*.19);
  portrait.style.setProperty('--scroll',first.toFixed(3));
  if (deck) {
    const phase = (progress-index)*2;
    const entry = clamp(workTop/h);
    const exit = clamp(1-aboutTop/h);
    const shift = phase-entry+exit;
    projects[index].style.setProperty('--phase',shift.toFixed(3));
    projects[index].style.setProperty('--depth',(1-Math.abs(shift)*.072).toFixed(3));
    work.style.setProperty('--progress',progress/(projects.length-1));
  } else {
    projects.forEach(project=>{
      const y = project.getBoundingClientRect().top;
      if(y < h && y > -project.offsetHeight) {
        project.style.setProperty('--phase',(-y/h).toFixed(3));
      }
    });
  }
  offset(about,'--photo-y',(clamp(aboutTop/h)-.3)*85);
  offset(contact,'--plane-y',(clamp(contactTop/h)-.45)*140);
}
function schedule() {
  if (!frame) frame = requestAnimationFrame(paint);
}
window.addEventListener('scroll',schedule,{passive:true});
window.addEventListener('resize',()=>{
  // Do not recenter a project just because the phone address bar collapsed.
  if (innerWidth !== width || !matchMedia('(pointer:coarse)').matches || Math.abs(innerHeight-height)>165) {
    width=innerWidth;
    height=innerHeight;
    layout();
  } else schedule();
});
window.addEventListener('pageshow',schedule);
reduced.addEventListener('change',() => {
  [portrait,about,contact].forEach(el=>el.removeAttribute('style'));
  fly();
  layout();
});
projects.forEach((project,i)=>{
  project.addEventListener('focusin',event=>{
    if (event.target.matches(':focus-visible') && (active !== i || lastSection !== '#projeler')) {
      markers[i].scrollIntoView({block:'start',behavior:'instant'});
      paint();
    }
  });
});

// Pointer displacement is anchored to each object, not the whole window.
function parallax(element,event,amount) {
  const box = element.getBoundingClientRect();
  const x = clamp((event.clientX-box.left)/box.width)-.5;
  const y = clamp((event.clientY-box.top)/box.height)-.5;
  offset(element,'--x',x*amount);
  offset(element,'--y',y*amount);
  element.style.setProperty('--turn',(x*10).toFixed(2)+'deg');
  element.style.setProperty('--pitch',(-y*8).toFixed(2)+'deg');
}
function neutral(element) {
  for(const k of ['--x','--y','--turn','--pitch']) element.style.removeProperty(k);
}
const posters = [portrait, ...all('.visual'), one('figure')];
posters.forEach(el=>{
  el.addEventListener('pointermove',event=>{
    if (!finePointer.matches || reduced.matches) return;
    parallax(el,event,el===portrait ? 23 : 18);
  },{passive:true});
  el.addEventListener('pointerleave',()=>neutral(el));
});

const appearances = new IntersectionObserver(entries=>{
  for (const entry of entries) {
    if (entry.isIntersecting) entry.target.classList.add('seen');
    else if (entry.boundingClientRect.top > 0) entry.target.classList.remove('seen');
  }
},{threshold:.08});
[one('.story'),one('figure'),one('.invite')].forEach(el=>appearances.observe(el));
layout();
document.fonts.ready.then(()=>{
  // Recheck measured content if font substitution changed line breaks.
  if (!isCompact.matches && !reduced.matches) {
    const fits = projects.every(p=>p.offsetHeight<=innerHeight+1);
    if (fits !== deck) layout();
  }
  schedule();
});
