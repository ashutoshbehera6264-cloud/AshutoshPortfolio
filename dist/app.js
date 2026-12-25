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
const exhibition=createExhibition(i=>jump(i+3)),header=document.querySelector('header'),bar=document.querySelector('.tour-footer');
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
// The gallery is mounted while the light field is opaque. No video seeks or
// scroll interpolation on the critical frame.
let inFlight=false,paintFlight;
const passage=$('passage'),sky=$('bridgeSky'),skipPassage=$('skipPassage');
function preparePassage(){
 if(paintFlight||reduced.matches||inFlight)return;
 try{paintFlight=createFlight(sky)}catch{paintFlight=null}
}
if('requestIdleCallback' in window)requestIdleCallback(preparePassage,{timeout:3500});
else setTimeout(preparePassage,1800);
function beamPath(t,x,y,aspect){
 // Hit the exact link position, hold briefly, then follow the same column down and back up.
 const entry=lerp(-.05,y,ease(t/.28));
 const follow=ease((t-.46)/.85);
 const release=ease((t-3.04)/.90);
 const head=lerp(lerp(lerp(entry,1.12,follow),.83,ease((t-2.26)/.56)),-.12,release);
 const expand=ease((t-.84)/.80)*(1-ease((t-2.08)/.80));
 const narrow=(.026+.245*ease((t-.28)/.62))*Math.min(1,aspect*1.25);
 const radius=lerp(narrow,2*aspect*Math.max(x,1-x)*1.6,expand)*(1-.69*release);
 const cover=ease((t-1.21)/.36)*(1-ease((t-2.16)/.41));
 return {head,radius,cover}
}
function openWork(event){
 if(opening||inFlight)return;
 clearTimeout(snapTimer);
 if(paused||reduced.matches||journey>1.45||!inView){showGallery();projectData[0].el.focus({preventScroll:true});return}
 const rect=event.currentTarget.getBoundingClientRect();
 const pointer=event.detail>0||!!event.pointerType;
 const x=clamp((pointer?event.clientX:rect.left+rect.width/2)/innerWidth,0,1);
 const y=clamp((pointer?event.clientY:rect.top+rect.height/2)/innerHeight,0,1);
 preparePassage();
 inFlight=true;
 const root=document.documentElement,scene=$('realm'),gates=$('displays');
 const previous=root.style.overflow;
 root.style.overflow='hidden';
 root.style.setProperty('--beam-x',100*x+'%');
 root.classList.add('crossing');
 passage.hidden=false;
 skipPassage.focus({preventScroll:true});
 let frame,epoch,landed=false,finished=false,previousFrame=0,slow=0,quality=1;
 const backup=$('beamBackup');
 // Use the same coordinates and timing for the CSS fallback.
 function useBackup(){
  sky.hidden=true;backup.hidden=false;passage.classList.add('backup')
 }
 sky.hidden=false;
 if(!paintFlight)useBackup();
 function land(){
  if(landed)return;
  landed=true;mx=my=px=py=0;
  showGallery()
 }
 function stop(){
  if(finished)return;
  finished=true;cancelAnimationFrame(frame);clearTimeout(watchdog);
  document.removeEventListener('keydown',keys,true);
  backup.hidden=true;
  land();
  root.style.overflow=previous;
  root.classList.remove('crossing');
  root.style.removeProperty('--controls');
  root.style.removeProperty('--beam-x');
  for(const node of [scene,gates])node.style.transform='';
  passage.hidden=true;passage.classList.remove('backup');skipPassage.onclick=null;inFlight=false;
  projectData[0].el.focus({preventScroll:true})
 }
 function keys(e){
  e.stopImmediatePropagation();
  if(e.key==='Escape'){e.preventDefault();stop()}
  if(e.key==='Tab')e.preventDefault()
 }
 document.addEventListener('keydown',keys,true);
 skipPassage.onclick=stop;
 const watchdog=setTimeout(stop,5500);
 function animate(now){
  if(finished)return;
  epoch??=now;
  const t=(now-epoch)/1000;
  if(t>=4||reduced.matches){stop();return}
  if(previousFrame&&now-previousFrame>32&&quality===1&&++slow>=5)quality=.72;
  previousFrame=now;
  const rise=ease((t-.65)/.98);
  const {head,radius,cover}=beamPath(t,x,y,innerWidth/innerHeight);
  const arrival=ease((t-2.23)/1.14);
  const recoil=Math.sin(Math.PI*ease((t-2.83)/.54));
  root.style.setProperty('--controls',1-ease((t-.28)/.34)+ease((t-3.55)/.45));
  if(t<1.58)exhibition(w,h,1,0,0,false,{rise,x,light:ease((t-.44)/.44)});
  if(t>=1.73)land();
  if(landed){
   // The distant horizon settles before the four foreground arches.
   const fall=1-arrival;
   scene.style.transform='translateY('+(-6*fall+.42*recoil)+'%) scale('+(1+.15*fall)+')';
   gates.style.transform='translateY('+(-18*fall+1.32*recoil)+'%) scale('+(1+.32*fall)+')'
  }
  passage.style.setProperty('--veil',cover);
  if(paintFlight){
   try{paintFlight(t,quality,x,head,radius,cover)}
   catch{paintFlight=null;useBackup()}
  }
  if(!paintFlight){
   backup.style.height=Math.max(0,head*100)+'%';
   backup.style.width=radius*innerHeight*1.6+'px'
  }
  frame=requestAnimationFrame(animate)
 }
 frame=requestAnimationFrame(animate)
}
function showGallery(){
 if(opening)return;
 clearTimeout(snapTimer);
 roomOnly=false;
 journey=selected=2;
 window.scrollTo({top:tour.offsetTop+(direct?1:2)*stepHeight,behavior:'instant'});
 renderWorkshop(2);
}
function jump(i){
 if(opening||document.body.classList.contains('opening-active'))return;
 if(entered&&i<1)i=1;
 roomOnly=false;unlockUntil=performance.now()+1000;
 if(i>stopCount){$('catalog').scrollIntoView();return}
 window.scrollTo({top:tour.offsetTop+Math.max(i-(direct?1:0),0)*stepHeight,behavior:paused?'instant':'smooth'});
}
const dots=labels.map((label,i)=>{
 const b=document.createElement('button');b.setAttribute('aria-label','Go to '+label);b.title=label;b.onclick=()=>jump(i+1);$('steps').append(b);return b
});
$('enterPortal').onclick=()=>jump(1);$('next').onclick=()=>jump(selected+1);$('prev').onclick=()=>jump(selected-1);
$('returnRoom').onclick=()=>jump(2);
for(const a of document.querySelectorAll('a[href="#work"],a[href="#home"]'))a.onclick=e=>{e.preventDefault();a.hash==='#home'?jump(1):openWork(e)};
document.querySelectorAll('a[href="#about"],a[href="#catalog"]').forEach(a=>a.addEventListener('click',()=>{roomOnly=false;unlockUntil=performance.now()+1200}));
hero.addEventListener('pointermove',e=>{
 mx=clamp(2*e.clientX/w-1,-1,1);my=clamp(2*(e.clientY-hero.getBoundingClientRect().top)/h-1,-1,1)
});
hero.addEventListener('pointerleave',()=>{mx=my=0});
document.addEventListener('keydown',e=>{
 if(hero.classList.contains('looking')||dialog.open||!inView||opening||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();jump(selected+(e.key==='ArrowRight'?1:-1))}
});
for(const [i,p] of projectData.entries()){
 const el=document.createElement('button');el.className='film-screen';
 el.innerHTML='<img class="category-cover" alt="" src="assets/cover-'+i+'.jpg"><span class="scan"></span><span class="caption">'+p.name+'</span><span class="view-icon" aria-hidden="true"></span>';
 el.style.setProperty('--order','"0'+(i+1)+'"');
 p.el=el;
 el.onclick=()=>{if(active===i){const id=p.selectedFilm||p.id;openPlayer('assets/'+id+'.mp4',p.name+' — '+films[id].title,false,el)}else jump(i+3)};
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
const grade=document.querySelector('.room-grade');
function renderWorkshop(j){
 const grid=ease(j-1),focus=ease(j-2),index=clamp(j-3,0,3);

 const overview=0;
 $('realm').style.opacity=grid*(1-.65*focus);
 hero.classList.toggle('gates',grid>.4&&focus<.45);

 $('exhibition').inert=j<.9;bar.hidden=j<1.55;intro.hidden=true;intro.style.opacity=overview;intro.inert=overview<.45;
 $('galleryHeading').style.opacity=ease((j-1.42)*2.1)*(1-ease((j-2)*2.35));
 grade.style.setProperty('--shade',(.015+.53*grid+.16*focus).toFixed(3));
 const pick=Math.round(index);setActive(focus>.43?pick:-1);
 if(active>=0)info.style.opacity=clamp((focus-.43)*2,0,1)*(.52+.48*(1-ease(Math.abs(pick-index)*2)));
 const tileH=mobile?Math.min(w*.61,h*.287):Math.min(w*.341,h*.51),tileW=mobile?Math.min(w*.406,tileH*.79):tileH*.577;
 const fullH=mobile?Math.min(h*.415,w*.94):Math.min(h*.692,w*.644),fullW=fullH*9/16;
 for(const [i,p] of projectData.entries()){
   const off=i-index,dist=Math.abs(off),col=mobile?i%2-.5:i-1.5;
   const show=ease(grid*2.5)*lerp(1,1-ease(dist),focus);
   const el=p.el;
   el.hidden=show<.01;if(el.hidden)continue;
   el.inert=show<.38||(focus>.42&&i!==active);
   const x0=w*.5+col*(tileW+Math.min(w*.038,h*.049))*grid;
   const y0=h*(mobile?.536:.509)+(mobile?(Math.floor(i/2)-.5)*(tileH+h*.038):Math.abs(col)*h*.017)*grid;
   const scale=lerp(.08,1,grid)*lerp(1,1-.38*Math.min(1,dist),focus);
   const x=lerp(x0,w*(mobile?.5:.69)+off*fullW*.93,focus)-px*h*.024;
   const y=lerp(y0,h*(mobile?.349:.49),focus)-py*h*.009+Math.sin(time*1.13+i)*h*.004;
   const width=lerp(tileW,fullW,focus)*scale,height=lerp(tileH,fullH,focus)*scale;

   const tilt=lerp(-col*(mobile?4:8.5),-4*off,focus)+px*3;
   el.style.cssText='left:'+x+'px;top:'+y+'px;width:'+width+'px;height:'+height+'px;opacity:'+show+';z-index:'+Math.round(10-3*dist)+';transform:translate(-50%,-50%) perspective(1000px) rotateY('+tilt+'deg)';
   el.classList.toggle('large',focus>.5);
   el.setAttribute('aria-label',(active===i?'Play ':'Explore ')+p.name)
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
 clearTimeout(snapTimer);
 roomOnly=true;
 journey=selected=1;
 window.scrollTo({top:tour.offsetTop+(direct?0:stepHeight),behavior:'instant'});
});
window.addEventListener('scroll',()=>{
 clearTimeout(snapTimer);
 const entrance=tour.offsetTop+(direct?0:stepHeight);
 if(entered&&scrollY<entrance-1){window.scrollTo({top:entrance,behavior:'instant'});return}
 if(roomOnly&&!opening&&!hero.classList.contains('fallback')&&scrollY>tour.offsetTop+(direct?0:stepHeight)+2){window.scrollTo({top:tour.offsetTop+(direct?0:stepHeight),behavior:'instant'});return}
 if(inFlight||opening||dialog.open||reduced.matches)return;
 snapTimer=setTimeout(()=>{
  const p=(scrollY-tour.offsetTop)/stepHeight+(direct?1:0);
  if(p>.05&&p<stopCount&&Math.abs(p-Math.round(p))>.015)jump(Math.max(1,Math.round(p)))
 },480)
},{passive:true});
function tick(now){
 requestAnimationFrame(tick);
 if(inFlight||document.hidden||dialog.open||now-last<1000/45)return;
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
function openPlayer(src,label,opening,button){restore=button;main.src=src;title.textContent=label;enter.textContent=opening?'Enter portfolio':'Back to workshop';dialog.showModal();main.play().catch(()=>{});sync()}
$('projectPlay').addEventListener('click',e=>{if(active<0)return;let p=projectData[active],id=currentFilm||p.id;openPlayer('assets/'+id+'.mp4',p.name+' — '+films[id].title,false,e.currentTarget)});
document.querySelectorAll('.case').forEach(b=>b.addEventListener('click',()=>{let p=films[b.dataset.project];openPlayer('assets/'+p.id+'.mp4',p.title,false,b)}));
$('close').addEventListener('click',()=>dialog.close());enter.addEventListener('click',()=>dialog.close());main.addEventListener('ended',()=>{if(main.src.endsWith('/ashutosh-hd.mp4'))dialog.close()});
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});dialog.addEventListener('close',()=>{main.pause();main.removeAttribute('src');main.load();restore?.focus({preventScroll:true});sync()});
document.addEventListener('visibilitychange',sync);new IntersectionObserver(es=>{inView=es[0].isIntersecting;sync()},{threshold:.01}).observe(hero);
sync();requestAnimationFrame(tick);
})();
