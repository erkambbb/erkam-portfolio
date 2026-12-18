'use strict';

const one = (query, root = document) => root.querySelector(query);
const all = (query, root = document) => [...root.querySelectorAll(query)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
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
const main=one('main'),canvas=one('canvas'),poster=one('.poster'),shadow=one('.shadow');
const pins=all('.pin'), controls=all('[data-camera]'), demo=one('#demo');
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const small=matchMedia('(max-width:720px) and (orientation:portrait)');
const compact=matchMedia('(max-height:510px) and (orientation:landscape)');
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const rad=Math.PI/180;
let w,h,topEdge,bottomEdge,frame=0,previous=0,renderer=null,drag=null;
let time=0,spin=0,active=0,flight=null,arriveTimer,backTimer,firstFrame=true;
let audio=null,sound=false;
const defaults={yaw:45,pitch:30.7,zoom:1};
const camera={...defaults}, goal={...defaults};
const hover={x:0,y:0};
const stations={
  1:[0,-2.59,1.78],2:[-6.25,-2.68,2.15],3:[-5.21,3.12,2.33],
  4:[5.01,4.91,2.37],5:[5.98,-2.5,1.5]
};
const pinByID=id=>pins.find(el=>Number(el.dataset.id)===id);
function ping(freq=540,duration=.14,to=freq*1.5){
  if(!sound||!audio)return;
  const tone=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
  tone.type='sine';tone.frequency.setValueAtTime(freq,now);
  tone.frequency.exponentialRampToValueAtTime(to,now+duration);
  gain.gain.setValueAtTime(.001,now);gain.gain.exponentialRampToValueAtTime(.09,now+.012);
  gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
  tone.connect(gain).connect(audio.destination);tone.start();tone.stop(now+duration);
}
one('#audio').onclick=async event=>{
  const button=event.currentTarget;
  audio??=new AudioContext();await audio.resume();sound=!sound;
  button.setAttribute('aria-pressed',String(sound));ping();
};

one('#fullscreen').onclick=async()=>{
  if(document.fullscreenElement)await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
  resize();
};
one('#fullscreen').hidden=!document.fullscreenEnabled;
document.addEventListener('fullscreenchange',()=>one('#fullscreen').setAttribute('aria-pressed',!!document.fullscreenElement));
switchers.forEach(button=>button.onclick=()=>{
  translate(button.lang);
  try{localStorage.setItem('portfolio-language',button.lang)}catch{}
  resize();
});
function openDialog(name){
  mark(0);one('#'+name).showModal();ping(410);
}
all('[data-open]').forEach(button=>button.onclick=()=>openDialog(button.dataset.open));
all('dialog').forEach(dialog=>{
  one('.close',dialog).onclick=()=>dialog.close();
  dialog.addEventListener('click',event=>{
    if(event.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
  });
  dialog.addEventListener('close',schedule);
});
const slides=all('.slides article');
let page=0;
all('[data-step]').forEach(button=>button.onclick=()=>{
  page=(page+Number(button.dataset.step)+slides.length)%slides.length;
  slides.forEach((el,i)=>el.hidden=page!==i);
  one('output').textContent=(page+1)+' / '+slides.length;
  ping(500+page*90);
});
function screenMode(mode){
  all('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===mode));
  all('[data-screen]').forEach(el=>el.hidden=el.dataset.screen!==mode);
}
all('[data-view]').forEach(b=>b.onclick=()=>screenMode(b.dataset.view));

// The same basis drives both WebGL and the DOM callouts. Match the fit to the
// projected bounds instead of hard-coding a screen or device aspect ratio.
function project(v,p){
  return [v.cx+v.scale*dot(p,v.right),v.cy-v.scale*dot(p,v.up)];
}
function viewAt(t){
  const yaw=camera.yaw*rad,pitch=camera.pitch*rad;
  const c=Math.cos(yaw),s=Math.sin(yaw),b=Math.sin(pitch),a=Math.cos(pitch);
  const right=[c,s,0],up=[-s*b,c*b,a],eye=[s*a,-c*a,b];
  const span=14.6*s+12.6*c;
  const height=span*b+4.64*a;
  const width=14.6*c+12.6*s;
  const room=bottomEdge-topEdge;
  const scale=Math.min(w*(small.matches?.963:.94)/width,room/height)*camera.zoom;
  const v={w,h,scale,cx:w/2,cy:topEdge+room/2+1.65*a*scale,right,up,eye};
  if(flight){
    const k=1-Math.pow(1-clamp((t-flight.start)/690,0,1),3);
    const p=stations[flight.id];
    v.scale*=1+1.47*k;
    v.cx-=dot(p,right)*v.scale*k;
    v.cy=topEdge+room/2+(1.65*a*(1-k)+dot(p,up)*k)*v.scale;
  }
  return v;
}
function locate(v){
  const {scale,up,right}=v;
  const [left,top]=project(v,[-6.92,-5.91,-.8]);
  shadow.style.cssText='width:'+13.84*scale+'px;height:'+11.82*scale+'px;transform:matrix('+[right[0],-up[0],right[1],-up[1],left,top]+')';
  if(!renderer){
    const width=20.75*scale;
    poster.style.cssText='width:'+width+'px;left:'+(v.cx-width/2)+'px;top:'+(v.cy-width/2*1200/1560-1.59*up[2]*scale)+'px';
  }
  if(flight)return;
  const mobile=small.matches;
  const len=mobile?clamp((h-w*.71-240)*.32,62,112):clamp(scale*.98,41,80);
  const positions=mobile?{1:[-.76,.91],2:[-.54,-.6],3:[-.1,-1],4:[.34,-.81],5:[.55,.86]}:
    {1:[-2.32,.82],2:[-1.59,-1.2],3:[-.35,-1.07],4:[1.67,-1.02],5:[1.86,1.39]};
  const ordered=[];
  for(const pin of pins){
    const id=Number(pin.dataset.id),[x,y]=project(v,stations[id]);
    const [dx,dy]=positions[id],pad=pin.boxHalf;
    const bound=n=>clamp(n,pad,w-pad);
    const tx=bound(x+dx*len);
    const topMin=mobile?topEdge+26:compact.matches?72:90;
    const bottomMax=mobile?bottomEdge-22:h-(compact.matches?68:99);
    let ty=clamp(y+dy*len,topMin,bottomMax);
    // Resolve overlaps in projected space even when the camera turns.
    for (let tries=0;tries<5;tries++){
      const near=ordered.find(q=>Math.abs(tx-q.x)<pad+q.pad-6&&Math.abs(ty-q.y)<45);
      if(!near)break;
      const delta=ty<=near.y?-46:46;
      ty=near.y+delta;
      if(ty<topMin||ty>bottomMax)ty=near.y-delta;
    }
    ordered.push({x:tx,y:ty,pad});
    const l=x-tx,m=y-ty;
    pin.style.cssText='left:'+tx+'px;top:'+ty+'px;--angle:'+Math.atan2(-l,m)+'rad;--line:'+Math.hypot(l,m)+'px;--dx:'+l+'px;--dy:'+m+'px';
  }
}
function resize(){
  w=main.clientWidth;h=main.clientHeight;
  pins.forEach(p=>p.boxHalf=p.offsetWidth/2+8);
  const mobile=small.matches,short=compact.matches;
  topEdge=mobile?one('header').getBoundingClientRect().bottom+5:short?40:Math.max(46,h*.063);
  bottomEdge=mobile?one('footer').getBoundingClientRect().top-6:h-(short?60:Math.max(94,h*.115));
  dirty=true;
  if(!renderer)locate(viewAt(0));
  schedule();
}
function schedule(){if(!frame)frame=requestAnimationFrame(draw)}
function draw(now){
  frame=0;
  if(document.hidden||one('dialog[open]'))return;
  const elapsed=Math.min(64,now-previous);
  if(!reduced.matches&&renderer&&elapsed<(wasMoving||drag||active?15:32)&&!dirty&&!firstFrame&&!flight){schedule();return}
  previous=now;firstFrame=false;
  const amount=reduced.matches?1:1-Math.exp(-elapsed/(drag?44:123));
  let moving=false;
  for(const key in camera){
    const target=goal[key]+(reduced.matches||!renderer||drag?0:key==='yaw'?hover.x:key==='pitch'?hover.y:0);
    const delta=target-camera[key];
    camera[key]+=delta*amount;
    if(Math.abs(delta)>.0002)moving=true;
  }
  if(!reduced.matches){
    time+=elapsed*.001;spin+=elapsed*(flight?.019:active===1?.009:.00134);
  }
  const view=viewAt(now);
  if(moving||!renderer||flight||dirty||wasMoving){locate(view);dirty=false}
  wasMoving=moving;
  renderer?.render(view,time,spin,active);
  if(renderer&&(!reduced.matches||moving))schedule();
}
let dirty=true,wasMoving=false;
function refresh(){dirty=true;schedule()}
function mark(id){
  if(active===id)return;
  active=id;
  pins.forEach(p=>p.classList.toggle('focus',Number(p.dataset.id)===active));
  document.body.classList.toggle('target',!!id);
  if(id&&!flight)ping(540+id*40,.09);
  schedule();
}
function reset(){
  clearTimeout(arriveTimer);clearTimeout(backTimer);flight=null;
  document.body.classList.remove('departing');mark(0);refresh();
}
function visit(link,event){
  if(event&&(event.ctrlKey||event.shiftKey||event.metaKey||event.altKey||event.button))return;
  event?.preventDefault();
  if(flight)return;
  const id=Number(link.dataset.id);
  const arrive=()=>{
    if(id===5){
      reset();screenMode(small.matches?'mobile':'desktop');openDialog('demo');
    }else{
      backTimer=setTimeout(reset,2300);window.location.assign(link.href);
    }
  };
  one('dialog[open]')?.close();
  if(reduced.matches)return arrive();
  const [x,y]=project(viewAt(0),stations[id]);
  one('.takeoff').style.setProperty('--from',x+'px '+y+'px');
  one('.takeoff strong').textContent=pinByID(id).textContent;
  flight={start:performance.now(),id};
  document.body.classList.add('departing');ping(294,.69,1175);
  schedule();arriveTimer=setTimeout(arrive,965);
}
all('[data-id]').forEach(a=>a.addEventListener('click',e=>visit(a,e)));
pins.forEach(a=>{
  for(const ev of ['pointerenter','focus'])a.addEventListener(ev,()=>{if(!drag)mark(Number(a.dataset.id))});
  for(const ev of ['pointerleave','blur'])a.addEventListener(ev,()=>mark(0));
});
function moveCamera(action){
  if(!renderer)return;

  if(action==='cube'){Object.assign(goal,defaults);hover.x=hover.y=0}
  if(action==='left'||action==='right')goal.yaw=clamp(goal.yaw+(action==='left'?-13:13),16,74);
  if(action==='minus'||action==='plus')goal.zoom=clamp(goal.zoom+(action==='minus'?-.15:.15),.7,1.75);
  controls.forEach(b=>b.disabled=({left:goal.yaw<=16,right:goal.yaw>=74,minus:goal.zoom<=.701,plus:goal.zoom>=1.749})[b.dataset.camera]||false);
  if(action)ping(440,.1);refresh();
}
controls.forEach(b=>b.onclick=()=>moveCamera(b.dataset.camera));
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&flight)reset();
  if(one('dialog[open]')||event.metaKey||event.altKey||event.ctrlKey||flight)return;
  const action=({ArrowLeft:'left',ArrowRight:'right','+':'plus','=':'plus','-':'minus','0':'cube'})[event.key];
  if(action){event.preventDefault();moveCamera(action)}
});
canvas.addEventListener('pointerdown',e=>{
  if(!renderer||drag||e.button||flight)return;
  drag={x:e.clientX,y:e.clientY,yaw:goal.yaw,pitch:goal.pitch,id:e.pointerId,moved:false};
  canvas.setPointerCapture(e.pointerId);
});
let pickTime=-100;
canvas.addEventListener('pointermove',e=>{
  if(!renderer||flight)return;
  if(drag&&drag.id===e.pointerId){
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<6)return;
    drag.moved=true;document.body.classList.add('dragging');mark(0);
    goal.yaw=clamp(drag.yaw-dx*93/w,16,74);goal.pitch=clamp(drag.pitch+dy*58/h,22,52);
    moveCamera();return;
  }
  if(e.pointerType!=='mouse'||drag)return;
  hover.x=(e.clientX/w-.5)*3;hover.y=(e.clientY/h-.5)*2;
  if(e.timeStamp-pickTime>105){
    pickTime=e.timeStamp;mark(renderer.pick(e.clientX,e.clientY));schedule();
  }
});
function release(){
  drag=null;document.body.classList.remove('dragging');
}
canvas.addEventListener('pointerup',e=>{
  if(drag?.id!==e.pointerId)return;
  const id=drag.moved?0:renderer.pick(e.clientX,e.clientY);
  release();schedule();if(id)visit(pinByID(id));
});
canvas.addEventListener('lostpointercapture',release);
canvas.addEventListener('pointerleave',()=>{
  if(!drag){hover.x=hover.y=0;mark(0)}
});
function fallback(){
  renderer=null;Object.assign(camera,defaults);Object.assign(goal,defaults);
  document.body.classList.remove('ready');document.body.classList.add('fallback');
  resize();
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()});
canvas.addEventListener('webglcontextrestored',loadHangar);
async function loadHangar(){
  try{
    renderer=await createHangar(canvas,all('.list img').slice(0,4));
    document.body.classList.remove('fallback');
    if(!reduced.matches)Object.assign(camera,{yaw:40,pitch:34,zoom:.95});
    resize();refresh();document.body.classList.add('ready');
  }catch(err){console.warn('Blender preview:',err.message);fallback()}
}
window.addEventListener('resize',()=>{resize();refresh()});
window.addEventListener('pagehide',reset);
window.addEventListener('pageshow',reset);
document.addEventListener('visibilitychange',schedule);
reduced.addEventListener('change',refresh);
document.fonts.ready.then(resize);
resize();loadHangar();
