(()=>{
'use strict';
const $=id=>document.getElementById(id), clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), lerp=(a,b,t)=>a+(b-a)*t, ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}, mix3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const projectData=[
 {id:'food',name:'Food & Beverage',category:'FOOD & BEVERAGE',blurb:'Food, drinks and culinary stories, brought to life through motion.'},
 {id:'kanuma',name:'Hospitality',category:'HOSPITALITY',blurb:'Atmosphere, culture and memorable dining experiences.'},
 {id:'theos',name:'Interiors',category:'INTERIORS',blurb:'Detail and perspective bring thoughtfully designed living spaces to life.'},
 {id:'architecture',name:'Real Estate',category:'REAL ESTATE',blurb:'Architectural spaces and properties through moving images.'}
];
$('contactLink').onclick=e=>{e.preventDefault();$('contact').showModal()};
$('contact').onclick=e=>{if(e.target!==$('contact'))return;const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()};
const entry=new URLSearchParams(location.search);
const direct=location.hash==='#workshop'||entry.get('view')==='workshop';
const entrySection=entry.get('section'),entryGuide=entry.get('guide')==='1';
// Internal return links skip the intro once, not on subsequent reloads.
if(direct){const clean=new URL(location.href);for(const key of ['view','section','guide'])clean.searchParams.delete(key);if(clean.hash==='#workshop')clean.hash='';try{history.replaceState(history.state,'',clean.pathname+clean.search+clean.hash)}catch{}}
if(direct)document.body.classList.add('direct-room');
let opening=true, openingFinishedAt=0;
if('scrollRestoration' in history)history.scrollRestoration='manual';
window.scrollTo({top:0,behavior:'instant'});
const loader=$('openingLoader'),openingVideo=$('openingVideo'),skip=$('skipOpening');
// Bring the red stage up with the original film's red title reveal.
function matchTitle(){
 if(!opening)return;
 loader.classList.toggle('title-arrival',openingVideo.currentTime>=6.12);
 if(openingVideo.requestVideoFrameCallback)openingVideo.requestVideoFrameCallback(matchTitle);
}
if(openingVideo.requestVideoFrameCallback)openingVideo.requestVideoFrameCallback(matchTitle);
else openingVideo.addEventListener('timeupdate',matchTitle);
const introEvents=new AbortController(),introHint=$('introHint');
const finishOpening=()=>{
 if(!opening)return;
 introEvents.abort();
 hideHint();
 openingVideo.pause();
 // The displayed still is the final decoded frame of the approved film.
 // Maintain its exact size and position as the portal begins on top of it.
 loader.classList.add('freeze-frame');openingFinishedAt=performance.now();
 opening=false; // The scroll lock is released after the real portal finishes forming.
 document.querySelector('main').inert=false;document.querySelector('footer').inert=false;
 requestAnimationFrame(()=>{loader.classList.add('finished');setTimeout(()=>loader.hidden=true,260)});
 if(typeof sync==='function')sync()
};
document.querySelector('main').inert=true;document.querySelector('header').inert=true;document.querySelector('footer').inert=true;
openingVideo.addEventListener('ended',finishOpening);openingVideo.addEventListener('error',finishOpening);
skip.addEventListener('click',finishOpening);
// Never advance the film silently. An audible play request either succeeds
// or leaves frame zero on screen until a trusted user gesture.
const duringIntro={signal:introEvents.signal};
let playAttempt=0;
function hideHint(){
 loader.classList.remove('awaiting-sound');
 introHint.hidden=true;
}
function showHint(){
 loader.classList.add('awaiting-sound');
 const action=matchMedia('(pointer:coarse)').matches?'Tap':'Click';
 introHint.textContent=action+' anywhere to begin with sound';
 introHint.hidden=false;
}
async function runOpening(){
 if(!opening||document.hidden||openingVideo.ended)return;
 const attempt=++playAttempt;
 openingVideo.muted=false;
 try{
  await openingVideo.play();
  if(opening&&attempt===playAttempt)hideHint();
 }catch(error){
  if(!opening||attempt!==playAttempt||!openingVideo.paused||document.hidden)return;
  if(openingVideo.error||error.name==='NotSupportedError'){finishOpening();return}
  showHint();
 }
}
function beginOnGesture(event){
 if(!opening||skip.contains(event.target)||!openingVideo.paused)return;
 runOpening();
}
openingVideo.addEventListener('playing',hideHint,duringIntro);
openingVideo.addEventListener('pause',()=>{
 if(opening&&!openingVideo.ended&&!openingVideo.error&&!document.hidden)showHint();
},duringIntro);
loader.addEventListener('click',beginOnGesture,duringIntro);
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'){finishOpening();return}
 if(event.repeat||skip.contains(event.target))return;
 if((event.key===' '||event.key==='Enter')&&openingVideo.paused){
  event.preventDefault();beginOnGesture(event);
 }
},duringIntro);
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&openingVideo.paused&&!openingVideo.ended)runOpening();
},duringIntro);
if(direct){introEvents.abort();opening=false;loader.hidden=true;document.body.classList.remove("opening-active");document.querySelector("main").inert=false;document.querySelector("footer").inert=false}
else if(openingVideo.error)requestAnimationFrame(finishOpening);
else runOpening();

const tour=document.querySelector('.tour'),hero=document.querySelector('.walk'),intro=$('intro'),info=$('projectInfo'),toggle=$('motionToggle'),dialog=$('player'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const portalFX=createPortal($('portalScene'),$('portalShell'),$('portalSparks'),$('portalControls'),()=>document.body.classList.remove('opening-active'));
const exhibition=createExhibition(i=>{
 if(i===4){openWork();goldCard.click()}
 else {openWork();gallery(i)}
}),header=document.querySelector('header'),bar=document.querySelector('.tour-footer');
const labels=['Workshop','Selected work',...projectData.map(p=>p.name)],stopCount=labels.length;
let w,h,stepHeight,mobile,inView=true,paused=reduced.matches,restore=null,active=-1;
let entered=direct,roomOnly=true,unlockUntil=0;
let journey=0,selected=0,px=0,py=0,mx=0,my=0,last=0,time=0;
function resize(){
 w=hero.clientWidth;h=hero.clientHeight;mobile=w/h<.94;
 stepHeight=Math.max(1,(tour.offsetHeight-h)/(stopCount-(direct?1:0)));
 $('work').style.top=stepHeight*(direct?1:2)+'px';
}
new ResizeObserver(resize).observe(hero);resize();
if(direct){journey=selected=1;window.scrollTo({top:0,behavior:'instant'})}
// Explicit selections bypass both smooth scrolling and the camera's scroll easing.
function openWork(stop=2){
 if(opening)return;
 clearTimeout(snapTimer);
 roomOnly=false;
 journey=selected=stop;
 window.scrollTo({top:tour.offsetTop+(stop-(direct?1:0))*stepHeight,behavior:'instant'});
 renderWorkshop(stop);
 if(stop>=3)preview=stop-3;
 const destination=stop===2?projectData[preview].row:projectData[stop-3].el;
 destination.focus({preventScroll:true})
}
function jump(i){
 if(opening||document.body.classList.contains('opening-active'))return;
 if(entered&&i<1)i=1;
 roomOnly=false;unlockUntil=performance.now()+1000;
 if(i>stopCount){$('catalog').scrollIntoView();return}
 window.scrollTo({top:tour.offsetTop+Math.max(i-(direct?1:0),0)*stepHeight,behavior:paused?'instant':'smooth'});
}
const dots=labels.map((label,i)=>{
 const b=document.createElement('button');b.setAttribute('aria-label','Go to '+label);b.title=label;b.onclick=()=>i===0?jump(1):openWork(i+1);$('steps').append(b);return b
});
$('enterPortal').onclick=()=>jump(1);$('next').onclick=()=>jump(selected+1);$('prev').onclick=()=>jump(selected-1);
$('returnRoom').onclick=()=>openWork();
for(const a of document.querySelectorAll('a[href="#work"],a[href="#home"]'))a.onclick=e=>{e.preventDefault();a.hash==='#home'?jump(1):openWork()};
document.querySelectorAll('a[href="#catalog"]').forEach(a=>a.addEventListener('click',()=>{roomOnly=false;unlockUntil=performance.now()+1200}));
hero.addEventListener('pointermove',e=>{
 mx=clamp(2*e.clientX/w-1,-1,1);my=clamp(2*(e.clientY-hero.getBoundingClientRect().top)/h-1,-1,1)
});
hero.addEventListener('pointerleave',()=>{mx=my=0});
document.addEventListener('keydown',e=>{
 if($('best').open||hero.classList.contains('looking')||dialog.open||!inView||opening||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();jump(selected+(e.key==='ArrowRight'?1:-1))}
});
const workIndex=$('workIndex');
const workRows=$('workRows'),goldCard=$('bestOpen');
function addTrim(face){
 const trim=document.createElement('span');
 trim.className='card-trim';
 face.append(trim);
}
function categoryCard(i){
 const p=projectData[i];
 const face=document.createElement('span');
 face.className='diamond cinema-cover';face.dataset.art=i;
 const canvas=document.createElement('canvas');canvas.width=524;canvas.height=750;
 face.append(canvas);
 const paint=()=>drawCover(canvas,i,'Display');
 paint();document.fonts.ready.then(paint);
 face.setAttribute('aria-hidden','true');
 return face
}
function bindCard(row,face){
 row.onpointermove=e=>{
  if(e.pointerType==='touch'||paused||reduced.matches)return;
  const r=row.getBoundingClientRect();
  const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
  face.style.setProperty('--x',x*100+'%');
  face.style.setProperty('--y',y*100+'%');
  face.style.setProperty('--pitch',(0.5-y)*12+'deg');
  face.style.setProperty('--yaw',(x-.5)*14+'deg')
 };
 row.onpointerleave=row.onpointercancel=()=>{
  for(const key of ['--x','--y','--pitch','--yaw'])face.style.removeProperty(key)
 };
 row.onkeydown=e=>{
  const delta={ArrowUp:-1,ArrowDown:1,ArrowLeft:-1,ArrowRight:1}[e.key];
  if(!delta)return;
  e.preventDefault();e.stopPropagation();
  const cards=Array.from(workRows.children);
  cards[(cards.indexOf(row)+delta+cards.length)%cards.length].focus({preventScroll:true})
 };
}
addTrim(goldCard.firstElementChild);
bindCard(goldCard,goldCard.firstElementChild);
let preview=0;
for(const [i,p] of projectData.entries()){
 const row=p.row=document.createElement('button');
 row.setAttribute('aria-label','Explore '+p.name);
 const face=categoryCard(i);
 row.append(face);
 bindCard(row,face);
 row.onclick=()=>gallery(i);
 if(i===2)workRows.append(goldCard);
 workRows.append(row);
 const el=document.createElement('button');el.className='film-screen';
 el.append(categoryCard(i));
 p.el=el;
 el.onclick=()=>gallery(i);
 const card=document.createElement('button');
 card.className='case';
 const media=document.createElement('div');
 media.className='case-media';
 media.append(categoryCard(i));
 const label=document.createElement('div');
 label.className='case-info';
 const heading=document.createElement('h3');
 heading.textContent=p.name;
 label.append(heading);
 card.append(media,label);
 card.onclick=()=>gallery(i);
 $('sectionCovers').append(card);
 $('displays').append(el)
}

function setActive(i){
 if(active===i)return;
 active=i;info.hidden=i<0;if(i<0)return;
 const p=projectData[i];
 $('projectName').textContent=p.name;$('projectBlurb').textContent=p.blurb;
}
function sync(){
 toggle.setAttribute('aria-pressed',String(paused));
 toggle.innerHTML='<span class="pause-icon"></span> '+(paused?'Play motion':'Pause motion');
 document.body.classList.toggle('paused',paused);
}
toggle.onclick=()=>{paused=!paused;sync()};reduced.onchange=e=>{paused=e.matches;sync()};
const best=$('best');
// Each category accepts {title,src,poster,featured}. Featured films also appear in Best Work.
const films={food:[],kanuma:[],theos:[],architecture:[]};
const collections=[...projectData,{name:'Best Work',blurb:'A selection of films from across the four collections.'}];
const style=document.createElement('style');
style.textContent=`
#best.vault{position:fixed;inset:0;width:100%;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:auto;color:#faf7ff;background:radial-gradient(ellipse at 68% 50%,#38224e 0%,#151120 33%,#08080e 70%);--accent:#cea6ff}
#best.vault[open]{display:block}
#best.vault.gold{--accent:#f6ce81;background:radial-gradient(ellipse at 68% 50%,#43321e,#191411 35%,#090809 70%)}
.vault .chamber{position:relative;isolation:isolate;min-height:100%;display:grid;grid-template-rows:auto 1fr auto;padding:4vh 6vw;overflow:hidden}
.chamber canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:-1}
.chamber button{color:inherit;font:inherit;cursor:pointer;background:none;border:0;padding:10px 0}
.chamber button:hover,.chamber button:focus-visible{color:var(--accent)}
.chamber .vaultBar,.chamber .collectionNav{display:flex;align-items:center;gap:2vw;flex-wrap:wrap;font-size:14px}
.chamber .vaultBar{justify-content:space-between;border-bottom:1px solid #ffffff25;padding-bottom:12px}
.vaultBar strong{letter-spacing:.28em;font-size:12px;color:var(--accent)}
.collectionNav{border-top:1px solid #fff3;padding-top:12px}
.collectionNav button[aria-pressed=true]{color:var(--accent);box-shadow:inset 0 -2px}
.chamber .stageBody{display:grid;grid-template-columns:46% 54%;align-items:center;padding:32px 0;gap:0}
.chamber h2{font:clamp(52px,7vw,130px)/.94 VaultDisplay,Impact,sans-serif;text-transform:uppercase;margin:0;letter-spacing:0;color:white}
@font-face{font-family:VaultDisplay;src:url(assets/display.ttf)}
.chamber p{max-width:36ch;line-height:1.55;font-size:clamp(15px,1.3vw,21px);color:#d4cddc;margin:22px 0}
.chamber .filmStatus{font-size:14px;color:var(--accent);border-left:2px solid;padding-left:14px}
.chamber .projection{position:relative;justify-self:center;width:min(37vw,38vh);aspect-ratio:1049/1499;perspective:900px}
.projection .diamond{transform:rotateY(-9deg);border-radius:4%;box-shadow:0 22px 50px #0009,0 0 44px color-mix(in srgb,var(--accent) 24%,transparent)}
.gold .projection .diamond{background:url(assets/gold.webp) center/100% 100%}
.gold .projection .card-trim{left:34%;width:31.5%;top:85.85%;height:4.7%;background:linear-gradient(115deg,#ca8513,#ffed97 36%,#ffd052 62%,#c88414);color:#865008}
.projection:after{content:'';position:absolute;left:-22%;right:-22%;height:9%;bottom:-12%;border:1px solid var(--accent);border-radius:50%;box-shadow:0 0 14px var(--accent),inset 0 0 16px var(--accent);opacity:.5}
.chamber .filmList{display:flex;gap:10px;flex-wrap:wrap}
.chamber .filmList button{border:1px solid #fff4;padding:10px 15px}
.chamber .filmList button[aria-pressed=true]{border-color:var(--accent);color:var(--accent)}
.chamber video{display:block;width:100%;max-height:60dvh;object-fit:contain;background:#050509;box-shadow:0 0 36px #0008}
@media(max-width:740px){.vault .chamber{padding:16px 5vw 84px}.chamber .stageBody{display:flex;flex-direction:column;justify-content:center;text-align:center;gap:22px;padding:24px 0 42px}.chamber h2{font-size:clamp(40px,11vw,68px)}.chamber p{margin:12px auto}.chamber .filmStatus{border:0;padding:0}.chamber .projection{width:min(48vw,23vh)}.chamber .collectionNav{justify-content:center;gap:0 16px;font-size:12px}.vaultBar strong{font-size:10px}.chamber .filmList{justify-content:center}.chamber video{max-height:42dvh}}
`;
document.head.append(style);
best.classList.add('vault');
best.innerHTML='<div class="chamber"><canvas aria-hidden="true"></canvas><div class="vaultBar"><button id="bestExit" autofocus>← All categories</button><strong>ASHUTOSH / FILMS</strong></div><div class="stageBody"><div><h2 id="bestLabel"></h2><p id="filmIntro"></p><div class="filmList"></div></div><div class="screenMount" style="display:grid;width:100%"></div></div><div class="collectionNav" role="group" aria-label="Film collections"></div></div>';
const mount=best.querySelector('.screenMount'),list=best.querySelector('.filmList'),nav=best.querySelector('.collectionNav'),fx=best.querySelector('canvas'),ctx=fx.getContext('2d');
let anim,collection=0,room3D,roomImport;
const volume=document.createElement('canvas');volume.setAttribute('aria-hidden','true');fx.before(volume);
style.textContent+=`#best .chamber canvas{pointer-events:none}.chamber:before{content:'';position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,#04040be8,#06060ca8 32%,transparent 67%),linear-gradient(#06050ad9,transparent 19%,transparent 78%,#05050ce8);pointer-events:none}.chamber canvas:first-child{z-index:-3}.chamber canvas:nth-child(2){z-index:-2;opacity:.47}.chamber .projection:after{display:none}@media(max-width:740px){.chamber:before{background:linear-gradient(#05050af5,#05050abb 28%,transparent 52%,#05050add 86%)}}`;
best.addEventListener('pointermove',e=>room3D?.move(e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1));
function renderChamber(){
 if(!best.open)return;
 if(room3D){room3D.play(collection===4,paused||reduced.matches);return}
 if(!roomImport)roomImport=import('./chamber.js?v=3').then(m=>{room3D=m.buildChamber(volume,mount);if(room3D)renderChamber()}).catch(console.warn)
}
function illuminate(){
 renderChamber();
 cancelAnimationFrame(anim);
 const w=fx.clientWidth,h=fx.clientHeight,d=Math.min(devicePixelRatio,1.5),x=mount.offsetLeft+mount.offsetWidth/2,y=mount.offsetTop+mount.offsetHeight/2;
 fx.width=w*d;fx.height=h*d;ctx.scale(d,d);
 const color=collection===4?'245,192,96':'182,125,255',r=Math.min(w*.28,h*.39),start=performance.now();
 const dots=Array.from({length:530},()=>[Math.random()*6.283,Math.random(),Math.random()]);
 function paint(now){
 const t=paused||reduced.matches?1:Math.min(1,(now-start)/1060);
 ctx.clearRect(0,0,w,h);
 for(let k=0;k<4;k++){
 ctx.strokeStyle='rgba('+color+','+(.21-k*.038)+')';ctx.lineWidth=k===1?2:1;
 for(let i=0;i<72;i++){
 const a=i*Math.PI/36,b=a+.074,R=r*(.96+k*.08);
 ctx.beginPath();ctx.arc(x,y,R,a,b);ctx.stroke();
 if(k===2){ctx.beginPath();ctx.moveTo(x+R*Math.cos(a),y+R*Math.sin(a));ctx.lineTo(x+(R+12)*Math.cos(a+.04),y+(R+12)*Math.sin(a+.04));ctx.lineTo(x+R*Math.cos(b),y+R*Math.sin(b));ctx.stroke()}
 }}
 for(const [a,b,c] of dots){
 const angle=a+(1-t)*(1-t)*2.6,R=r*(.94+b*.36+(1-t)**3*c*2);
 ctx.fillStyle='rgba('+color+','+(.12+c*.58)+')';ctx.fillRect(x+R*Math.cos(angle),y+R*Math.sin(angle),1+c,1+c)
 }
 if(t<1)anim=requestAnimationFrame(paint)
 }
 paint(start)
}
function gallery(i){
 clearTimeout(snapTimer);collection=i;
 const p=collections[i],items=i===4?Object.values(films).flat().filter(f=>f.featured):films[p.id];
 best.classList.toggle('gold',i===4);$('bestLabel').textContent=p.name;$('filmIntro').textContent=p.blurb;
 if(!best.open)best.showModal();
 [...nav.children].forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.index===i)));
 list.replaceChildren();mount.replaceChildren();
 if(items.length){
 const video=document.createElement('video');video.controls=true;video.playsInline=true;video.preload='none';mount.append(video);
 function choose(n){const f=items[n];video.pause();video.poster=f.poster||'';video.src=f.src;video.setAttribute('aria-label',f.title);[...list.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(j===n)))}
 items.forEach((f,n)=>{const b=document.createElement('button');b.textContent=f.title;b.onclick=()=>{choose(n);video.play().catch(()=>{})};list.append(b)});choose(0)
 }else{
 const holder=document.createElement('div');holder.className='projection';holder.append(i===4?goldCard.firstElementChild.cloneNode(true):categoryCard(i));mount.append(holder);
 const msg=document.createElement('p');msg.className='filmStatus';msg.textContent='Films coming soon';list.append(msg)
 }
 illuminate();
 if(!paused&&!reduced.matches)mount.animate([{opacity:0,transform:'translateY(16px) scale(.92)'},{opacity:1,transform:'none'}],{duration:680,easing:'ease-out'})
}
for(const i of [0,1,4,2,3]){const b=document.createElement('button');b.dataset.index=i;b.textContent=collections[i].name;b.onclick=()=>gallery(i);nav.append(b)}
goldCard.onclick=()=>gallery(4);
$('bestExit').onclick=()=>best.close();
best.addEventListener('close',()=>{room3D?.stop();cancelAnimationFrame(anim);mount.replaceChildren();openWork()});
window.addEventListener('resize',()=>{if(best.open)illuminate()});
const grade=document.querySelector('.room-grade'),realm=$('realm'),orbit=createIncursion(realm);
function renderWorkshop(j){
 const grid=ease(j-1),focus=ease(j-2),index=clamp(j-3,0,3);

 const overview=1-ease(Math.abs(j-1)*8);
 const visibility=ease((j-1.25)/.75)*(1-ease(focus/.44));
 workIndex.hidden=visibility===0;
 workIndex.inert=visibility<.6;
 workIndex.style.opacity=visibility;
 realm.style.opacity=grid;
 realm.classList.toggle('visible',grid>0);
 realm.style.setProperty('--dim',.58*focus);
 if(grid>0)orbit(w,h,time,paused);

 $('exhibition').inert=j<.9;bar.hidden=j<1.55||tour.getBoundingClientRect().bottom<h-2;intro.hidden=overview===0;intro.style.opacity=overview;intro.inert=overview<.45;
 grade.style.setProperty('--shade',(.015+.53*grid+.16*focus).toFixed(3));
 const pick=Math.round(index);setActive(focus>.43?pick:-1);
 if(active>=0)info.style.opacity=clamp((focus-.43)*2,0,1)*(.52+.48*(1-ease(Math.abs(pick-index)*2)));
 const fullH=mobile?Math.min(h*.415,w*.94):Math.min(h*.692,w*.55),fullW=fullH*1049/1499;
 for(const [i,p] of projectData.entries()){
   const off=i-index,dist=Math.abs(off),el=p.el;
   const show=ease((focus-.34)/.66)*(1-ease(dist));
   el.hidden=show<.01;if(el.hidden)continue;
   el.inert=active!==i;
   const x=w*(mobile?.5:.69)+off*fullW*.93-px*Math.min(h*.024,w*.029);
   const y=h*(mobile?.349:.49)-py*h*.009+Math.sin(time*1.13+i)*h*.004;
   el.style.cssText='left:'+x+'px;top:'+y+'px;width:'+fullW+'px;height:'+fullH+'px;opacity:'+show+';transform:translate(-50%,-50%) perspective(1000px) rotateY('+(-4*off+px*3)+'deg)';
   el.classList.add('large');
   el.setAttribute('aria-label','Enlarge '+p.name)
 }
 if(j<1.99)exhibition(w,h,j,px,py,paused);
}
let snapTimer,archiveOpen=false,timeDoor,doorLoading,guideLoading,guideReady=false;
// These optional experiences must never block or initialize during the opening.
function loadGuideModule(){
 if(!guideLoading)guideLoading=import('./site-guide.js?v=6').catch(error=>{console.warn('Assistant unavailable',error);guideLoading=null});
 return guideLoading;
}
function enableGuide(){if(guideReady)return;guideReady=true;document.body.classList.add('portfolio-guide-ready');loadGuideModule().then(()=>{if(entryGuide)window.showPortfolioGuide?.()});if(!navigator.connection?.saveData)setTimeout(()=>{if(entered&&!opening&&!document.hidden){const warm=()=>loadDoor().then(door=>door.warm()).catch(()=>{});if(window.requestIdleCallback)requestIdleCallback(warm,{timeout:1400});else warm()}},1700)}
function loadDoor(){
 if(timeDoor)return Promise.resolve(timeDoor);
 if(!doorLoading)doorLoading=import('./temporal-door.js?v=5').then(()=>timeDoor=window.createTimeDoor({
 prepare(){clearTimeout(snapTimer);archiveOpen=true;document.querySelector('main').inert=true;header.inert=true;document.querySelector('footer').inert=true},
 freeze(){archiveOpen=true},
 unfreeze(destination){archiveOpen=false;document.querySelector('main').inert=false;header.inert=false;document.querySelector('footer').inert=false;if(destination==='source')return;if(destination==='work'||destination==='best'){openWork();return}clearTimeout(snapTimer);roomOnly=true;journey=selected=1;window.scrollTo({top:tour.offsetTop+(direct?0:stepHeight),behavior:'instant'});renderWorkshop(1)},
 best(){openWork();goldCard.click()},work(){openWork()},guide(){window.showPortfolioGuide?.()}
 })).catch(error=>{doorLoading=null;throw error});
 return doorLoading
}
async function enterArchive(){
 if(opening||!entered||archiveOpen)return;
 try{const door=await loadDoor();door.enter()}catch(error){console.warn('Time Door unavailable',error);location.href='archives/'}
}
document.querySelectorAll('a[href="#about"]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();enterArchive()}));
if(direct){enableGuide();if(entrySection==='best')requestAnimationFrame(()=>{openWork();goldCard.click()});else if(entrySection==='work')requestAnimationFrame(()=>openWork())}
window.portfolioGuideGo=place=>{if(opening||!entered)return;if(best.open)best.close();if(dialog.open)dialog.close();if(place==='about')enterArchive();else if(place==='best'){openWork();goldCard.click();window.showPortfolioGuide?.()}else if(place==='work'){openWork();window.showPortfolioGuide?.()}else{clearTimeout(snapTimer);roomOnly=true;journey=selected=1;window.scrollTo({top:tour.offsetTop+(direct?0:stepHeight),behavior:'instant'});renderWorkshop(1);window.showPortfolioGuide?.()}};

// Only a deliberate tap on the backdrop dismisses a category.
let backdropStart=null;
function isBackdrop(e){
 return active>=0&&!dialog.open&&!e.target.closest('#projectInfo,.film-screen,button,a,select,.tour-footer,#cameraBar');
}
hero.addEventListener('pointerdown',e=>{
 backdropStart=e.isPrimary&&e.button===0&&isBackdrop(e)?[e.clientX,e.clientY]:null;
});
hero.addEventListener('pointercancel',()=>backdropStart=null);
hero.addEventListener('click',e=>{
 const start=backdropStart;
 backdropStart=null;
 if(!start||!isBackdrop(e)||Math.hypot(e.clientX-start[0],e.clientY-start[1])>9)return;
 openWork();
});
window.addEventListener('scroll',()=>{
 if(archiveOpen)return;clearTimeout(snapTimer);
 const entrance=tour.offsetTop+(direct?0:stepHeight);
 if(entered&&scrollY<entrance-1){window.scrollTo({top:entrance,behavior:'instant'});return}
 if(roomOnly&&!opening&&!hero.classList.contains('fallback')&&scrollY>tour.offsetTop+(direct?0:stepHeight)+2){window.scrollTo({top:tour.offsetTop+(direct?0:stepHeight),behavior:'instant'});return}
 if(opening||dialog.open||best.open||$('contact').open)return;
 snapTimer=setTimeout(()=>{
  const p=(scrollY-tour.offsetTop)/stepHeight+(direct?1:0);
  if(!entered&&!direct&&p>.05&&p<.985){jump(1);return}
  if(reduced.matches)return;
  if(p>.05&&p<stopCount&&Math.abs(p-Math.round(p))>.015)jump(Math.max(1,Math.round(p)))
 },480)
},{passive:true});
function tick(now){
 requestAnimationFrame(tick);
 if(archiveOpen||document.hidden||dialog.open||best.open||now-last<1000/45)return;
 const dt=Math.min(100,now-last);last=now;
 const target=opening?0:clamp((scrollY-tour.offsetTop)/stepHeight+(direct?1:0),entered?1:0,stopCount);
 journey=paused||Math.abs(target-journey)<.001?target:lerp(journey,target,1-Math.exp(-dt/72));
 if(!opening&&journey>=.998&&target>=.998)entered=true;
 selected=Math.round(journey);$('prev').disabled=entered&&selected===1;
 if(selected===1&&Math.abs(target-1)<.01&&Math.abs(journey-1)<.01&&performance.now()>unlockUntil)roomOnly=true;
 const section=$('about').getBoundingClientRect().top<h*.68?'#about':selected>=2?'#work':'#home';
 for(const a of header.querySelectorAll('nav a'))a.classList.toggle('active',a.hash===section);
 if(!inView||!w||!h)return;
 if(!direct)portalFX.update(entered?1:clamp(journey,0,1),w,h,now*.001,paused||reduced.matches,opening,openingFinishedAt*.001);
 else if(direct){$("portalScene").style.display="none";$("portalScene").inert=true}
 if(opening){exhibition(w,h,0,0,0,true);return}
 if(!paused){time+=dt*.001;px=lerp(px,mx,1-Math.exp(-dt/150));py=lerp(py,my,1-Math.exp(-dt/150))}
 if(entered&&journey>=.90&&!opening)enableGuide();header.style.opacity=ease((journey-.72)/.28);header.inert=journey<.9;
 bar.style.opacity=ease((journey-.8)/.2);bar.inert=journey<.9;
 for(const [i,dot] of dots.entries())dot.setAttribute('aria-current',selected===i+1?'step':'false');
 $('travelText').textContent=selected<2?'Scroll to explore':selected===2?'Choose a category':selected===6?'Scroll to browse all':'Scroll for next category';
 renderWorkshop(journey);
}
function showCover(i,button){
 restore=button;
 $('coverTitle').textContent=projectData[i].name;
 $('fullCover').replaceChildren(categoryCard(i));
 dialog.showModal();
}
$('viewCover').onclick=e=>{if(active>=0)gallery(active)};
$('close').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
dialog.addEventListener('close',()=>restore?.focus({preventScroll:true}));
document.addEventListener('visibilitychange',sync);new IntersectionObserver(es=>{inView=es[0].isIntersecting;sync()},{threshold:.01}).observe(hero);
sync();requestAnimationFrame(tick);
})();
