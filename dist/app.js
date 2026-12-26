(()=>{
'use strict';
const $=id=>document.getElementById(id), clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), lerp=(a,b,t)=>a+(b-a)*t, ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}, mix3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const films={
 shadab:{id:'shadab',title:'Culinary storytelling'},food:{id:'food',title:'Food in motion'},tea:{id:'tea',title:'Beverage craft'},
 kanuma:{id:'kanuma',title:'Dining experiences'},theos:{id:'theos',title:'Living spaces'},architecture:{id:'architecture',title:'Architectural perspectives'}
};
const projectData=[
 {id:'food',name:'Food & Beverage',category:'FOOD & BEVERAGE',blurb:'Food, drinks and culinary stories, brought to life through motion.',films:['food','shadab','tea']},
 {id:'kanuma',name:'Hospitality',category:'HOSPITALITY',blurb:'Atmosphere, culture and memorable dining experiences.',films:['kanuma']},
 {id:'theos',name:'Interiors',category:'INTERIORS',blurb:'Detail and perspective bring thoughtfully designed living spaces to life.',films:['theos']},
 {id:'architecture',name:'Real Estate',category:'REAL ESTATE',blurb:'Architectural spaces and properties through moving images.',films:['architecture']}
];
const direct=location.hash==='#workshop'||new URLSearchParams(location.search).get('view')==='workshop';
if(direct)document.body.classList.add('direct-room');
let currentFilm=null, opening=true, openingFinishedAt=0;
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

const tour=document.querySelector('.tour'),hero=document.querySelector('.walk'),intro=$('intro'),info=$('projectInfo'),toggle=$('motionToggle'),dialog=$('player'),main=$('mainVideo'),title=$('videoTitle'),enter=$('enter'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const portalFX=createPortal($('portalScene'),$('portalShell'),$('portalSparks'),$('portalControls'),()=>document.body.classList.remove('opening-active'));
const exhibition=createExhibition(i=>openWork(i+3)),header=document.querySelector('header'),bar=document.querySelector('.tour-footer');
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
document.querySelectorAll('a[href="#about"],a[href="#catalog"]').forEach(a=>a.addEventListener('click',()=>{roomOnly=false;unlockUntil=performance.now()+1200}));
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
function bindCard(row,face){
 const trim=document.createElement('span');
 trim.className='card-trim';
 face.append(trim);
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
bindCard(goldCard,goldCard.firstElementChild);
let preview=0;
for(const [i,p] of projectData.entries()){
 const row=p.row=document.createElement('button');
 row.setAttribute('aria-label','Explore '+p.name);
 const face=document.createElement('span');
 face.className='diamond';
 const plaque=document.createElement('span');
 plaque.className='card-plaque';
 plaque.textContent=p.id==='theos'?'INTERIOR':p.category;
 face.append(plaque);
 face.style.backgroundPosition=(i%2?100:0)+'% '+(i>=2?100:0)+'%';
 row.append(face);
 bindCard(row,face);
 row.onclick=()=>openWork(i+3);
 if(i===2)workRows.append(goldCard);
 workRows.append(row);
 const el=document.createElement('button');el.className='film-screen';
 el.innerHTML='<img class="category-cover" alt="" src="assets/cover-'+i+'.jpg"><span class="scan"></span><span class="caption">'+p.name+'</span><span class="view-icon" aria-hidden="true"></span>';
 p.el=el;
 el.onclick=()=>{if(active===i){const id=p.selectedFilm||p.id;openPlayer('assets/'+id+'.mp4',p.name+' — '+films[id].title,false,el)}else openWork(i+3)};
 $('displays').append(el)
}

function setActive(i){
 if(active===i)return;
 active=i;info.hidden=i<0;if(i<0)return;
 const p=projectData[i];currentFilm=p.selectedFilm||p.id;
 $('projectName').textContent=p.name;$('projectBlurb').textContent=p.blurb;
 const choices=$('categoryFilms');choices.replaceChildren();
 if(p.films.length>1)for(const id of p.films){
  const b=document.createElement('button');b.textContent=films[id].title;b.className='film-choice';b.setAttribute('aria-pressed',String(id===currentFilm));
  b.onclick=()=>{
   currentFilm=p.selectedFilm=id;
   for(let el of choices.children)el.setAttribute('aria-pressed',String(el===b));
  };choices.append(b)
 }
}
function sync(){
 toggle.setAttribute('aria-pressed',String(paused));
 toggle.innerHTML='<span class="pause-icon"></span> '+(paused?'Play motion':'Pause motion');
 document.body.classList.toggle('paused',paused);
}
toggle.onclick=()=>{paused=!paused;sync()};reduced.onchange=e=>{paused=e.matches;sync()};
// The featured selection is independent of category order and playback.
const picks=[
 {id:'kanuma',title:'Golden Hour',category:'Hospitality'},
 {id:'tea',title:'The Pour',category:'Beverage craft'},
 {id:'theos',title:'Quiet Spaces',category:'Interiors'}
];
const best=$('best'),film=$('bestFilm'),launch=$('bestOpen'),rail=best.querySelector('.best-nav');
let pickIndex=0;
const chapters=picks.map((item,i)=>{
 const button=document.createElement('button');
 button.textContent='0'+(i+1)+'   '+item.title;
 button.onclick=()=>selectPick(i);
 rail.append(button);return button
});
function selectPick(i){
 pickIndex=(i+picks.length)%picks.length;
 const item=picks[pickIndex];
 chapters.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===pickIndex)));
 film.pause();$('bestError').hidden=true;
 $('bestAction').textContent='Play film';
 $('bestMeta').textContent='0'+(pickIndex+1)+'  /  '+item.category;
 $('bestTitle').textContent=item.title;
 film.setAttribute('aria-label',item.title);
 film.src='assets/'+item.id+'.mp4';
 film.preload='auto';
}
launch.onclick=()=>{
 clearTimeout(snapTimer);
 best.showModal();selectPick(pickIndex);
};
$('bestExit').onclick=()=>best.close();
best.addEventListener('close',()=>{
 film.pause();film.removeAttribute('src');film.load();
 launch.focus({preventScroll:true})
});
best.addEventListener('keydown',e=>{
 if(e.target===film||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault();selectPick(pickIndex+(e.key==='ArrowLeft'?-1:1));chapters[pickIndex].focus()
 }
});
function filmError(){
 if(!best.open)return;
 $('bestError').hidden=false;$('bestAction').textContent='Retry'
}
$('bestPlay').onclick=()=>{
 if(!film.paused){film.pause();return}
 if(film.error||!$('bestError').hidden)selectPick(pickIndex);
 film.play().catch(e=>{if(e.name!=='AbortError')filmError()})
};
film.addEventListener('playing',()=>{$('bestAction').textContent='Pause film';$('bestError').hidden=true});
film.addEventListener('pause',()=>{if($('bestError').hidden)$('bestAction').textContent='Play film'});
film.addEventListener('ended',()=>$('bestAction').textContent='Replay film');
film.addEventListener('error',filmError);
const grade=document.querySelector('.room-grade'),realm=$('realm'),orbit=createIncursion(realm);
function renderWorkshop(j){
 const grid=ease(j-1),focus=ease(j-2),index=clamp(j-3,0,3);

 const overview=0;
 const visibility=ease((j-1.25)/.75)*(1-ease(focus/.44));
 workIndex.hidden=visibility===0;
 workIndex.inert=visibility<.6;
 workIndex.style.opacity=visibility;
 realm.style.opacity=grid;
 realm.classList.toggle('visible',grid>0);
 realm.style.setProperty('--dim',.58*focus);
 if(grid>0)orbit(w,h,time,paused);

 $('exhibition').inert=j<.9;bar.hidden=j<1.55;intro.hidden=true;intro.style.opacity=overview;intro.inert=overview<.45;
 grade.style.setProperty('--shade',(.015+.53*grid+.16*focus).toFixed(3));
 const pick=Math.round(index);setActive(focus>.43?pick:-1);
 if(active>=0)info.style.opacity=clamp((focus-.43)*2,0,1)*(.52+.48*(1-ease(Math.abs(pick-index)*2)));
 const fullH=mobile?Math.min(h*.415,w*.94):Math.min(h*.692,w*.644),fullW=fullH*9/16;
 for(const [i,p] of projectData.entries()){
   const off=i-index,dist=Math.abs(off),el=p.el;
   const show=ease((focus-.34)/.66)*(1-ease(dist));
   el.hidden=show<.01;if(el.hidden)continue;
   el.inert=active!==i;
   const x=w*(mobile?.5:.69)+off*fullW*.93-px*Math.min(h*.024,w*.029);
   const y=h*(mobile?.349:.49)-py*h*.009+Math.sin(time*1.13+i)*h*.004;
   el.style.cssText='left:'+x+'px;top:'+y+'px;width:'+fullW+'px;height:'+fullH+'px;opacity:'+show+';transform:translate(-50%,-50%) perspective(1000px) rotateY('+(-4*off+px*3)+'deg)';
   el.classList.add('large');
   el.setAttribute('aria-label','Play '+p.name)
 }
 if(j<1.99)exhibition(w,h,j,px,py,paused);
}
let snapTimer;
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
 clearTimeout(snapTimer);
 const entrance=tour.offsetTop+(direct?0:stepHeight);
 if(entered&&scrollY<entrance-1){window.scrollTo({top:entrance,behavior:'instant'});return}
 if(roomOnly&&!opening&&!hero.classList.contains('fallback')&&scrollY>tour.offsetTop+(direct?0:stepHeight)+2){window.scrollTo({top:tour.offsetTop+(direct?0:stepHeight),behavior:'instant'});return}
 if(opening||dialog.open||best.open)return;
 snapTimer=setTimeout(()=>{
  const p=(scrollY-tour.offsetTop)/stepHeight+(direct?1:0);
  if(!entered&&!direct&&p>.05&&p<.985){jump(1);return}
  if(reduced.matches)return;
  if(p>.05&&p<stopCount&&Math.abs(p-Math.round(p))>.015)jump(Math.max(1,Math.round(p)))
 },480)
},{passive:true});
function tick(now){
 requestAnimationFrame(tick);
 if(document.hidden||dialog.open||best.open||now-last<1000/45)return;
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
 header.style.opacity=ease((journey-.72)/.28);header.inert=journey<.9;
 bar.style.opacity=ease((journey-.8)/.2);bar.inert=journey<.9;
 for(const [i,dot] of dots.entries())dot.setAttribute('aria-current',selected===i+1?'step':'false');
 $('travelText').textContent=selected<2?'Scroll to explore':selected===2?'Choose a category':selected===6?'Scroll to browse all':'Scroll for next category';
 renderWorkshop(journey);
}
function openPlayer(src,label,opening,button){restore=button;main.src=src;title.textContent=label;enter.textContent=opening?'Enter portfolio':'Back to work';dialog.showModal();main.play().catch(()=>{});sync()}
$('projectPlay').addEventListener('click',e=>{if(active<0)return;let p=projectData[active],id=currentFilm||p.id;openPlayer('assets/'+id+'.mp4',p.name+' — '+films[id].title,false,e.currentTarget)});
document.querySelectorAll('.case').forEach(b=>b.addEventListener('click',()=>{let p=films[b.dataset.project];openPlayer('assets/'+p.id+'.mp4',p.title,false,b)}));
$('close').addEventListener('click',()=>dialog.close());enter.addEventListener('click',()=>dialog.close());main.addEventListener('ended',()=>{if(main.src.endsWith('/ashutosh-hd.mp4'))dialog.close()});
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});dialog.addEventListener('close',()=>{main.pause();main.removeAttribute('src');main.load();restore?.focus({preventScroll:true});sync()});
document.addEventListener('visibilitychange',sync);new IntersectionObserver(es=>{inView=es[0].isIntersecting;sync()},{threshold:.01}).observe(hero);
sync();requestAnimationFrame(tick);
})();
