// The door is warmed after the opening sequence. The current page stays in
// place and is never replaced by an unrendered archive iframe.
window.createTimeDoor=function({prepare,freeze,unfreeze,best,work,guide}){
 const overlay=document.createElement('section');overlay.id='timeDoor';overlay.hidden=true;overlay.inert=true;overlay.setAttribute('aria-hidden','true');
 overlay.innerHTML='<div class="temporal-spill"></div><div class="temporal-gate"><div class="temporal-aperture"><div class="temporal-energy"></div></div><div class="temporal-edge"></div><div class="temporal-ripple"></div><div class="temporal-sparks"></div></div><div class="temporal-error" role="status" hidden><p>The archives could not open. Please try again.</p><button type="button">Return</button></div>';
 document.body.append(overlay);
 const aperture=overlay.querySelector('.temporal-aperture'),error=overlay.querySelector('.temporal-error');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');let frame=null,open=false,opening=false,ready=false,failed=false,travelling=false,timeout,travelTimer,arrivalTimer,activationTimer,returnTimer,closing=false;
 let audio;
 function sound(reverse=false){try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume();const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.setValueAtTime(reverse?140:48,t);o.frequency.exponentialRampToValueAtTime(reverse?40:165,t+.85);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.09,t+.12);g.gain.exponentialRampToValueAtTime(.0001,t+1.1);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+1.15)}catch{}}
 function resetTimers(){for(const timer of [timeout,travelTimer,arrivalTimer,activationTimer])clearTimeout(timer)}
 function disposeFrame(){frame?.remove();frame=null;ready=false;failed=false}
 function warm(){
  if(frame||closing)return;
  frame=document.createElement('iframe');frame.title='Temporal Archives';frame.src='archives/?entry=door';frame.allow="autoplay; microphone *";frame.setAttribute('allowfullscreen','');frame.tabIndex=-1;
  frame.addEventListener('load',()=>frame?.contentWindow?.postMessage({type:'archive:check'},location.origin));aperture.append(frame);
 }
 function showError(){if(!opening)return;resetTimers();error.hidden=false;overlay.classList.add('failed');}
 function expand(){
  if(!opening||!ready||travelling)return;travelling=true;clearTimeout(timeout);error.hidden=true;overlay.classList.remove('failed');
  // The child has rendered at least one complete frame. Only now is its
  // canvas revealed. The energy veil is what the visitor sees while warming.
  overlay.classList.add('charged');
  const rest=reduced.matches?0:360,travel=reduced.matches?0:1280;
  travelTimer=setTimeout(()=>overlay.classList.add('travel'),rest);
  activationTimer=setTimeout(()=>{if(opening)frame?.contentWindow?.postMessage({type:'archive:activate'},location.origin)},rest+Math.max(0,travel-630));
  arrivalTimer=setTimeout(()=>{
   if(!opening)return;opening=false;open=true;travelling=false;overlay.classList.add('arrived');overlay.classList.remove('travel');freeze(true);frame.tabIndex=0;frame.focus({preventScroll:true});
  },rest+travel+70);
 }
 function enter(){
  if(open||opening||closing)return;
  opening=true;travelling=false;error.hidden=true;prepare();
  overlay.hidden=false;overlay.inert=false;overlay.removeAttribute('aria-hidden');overlay.className='forming';document.body.classList.add('temporal-active');sound();
  if(failed)disposeFrame();warm();
  timeout=setTimeout(showError,35000);
  if(ready)requestAnimationFrame(()=>expand());
 }
 function hide(){
  overlay.hidden=true;overlay.inert=true;overlay.setAttribute('aria-hidden','true');overlay.className='';error.hidden=true;document.body.classList.remove('temporal-active');
 }
 function cancel(){
  opening=false;travelling=false;resetTimers();disposeFrame();hide();unfreeze('source');
 }
 error.querySelector('button').onclick=cancel;
 function close(destination='workshop',withGuide=false){
  if(!open||!frame||closing)return;
  open=false;closing=true;resetTimers();sound(true);unfreeze(destination);overlay.classList.remove('arrived');overlay.classList.add('returning');
  returnTimer=setTimeout(()=>{
   disposeFrame();hide();closing=false;
   if(destination==='best')best();else if(destination==='work')work();else document.querySelector('nav a[href="#about"]')?.focus({preventScroll:true});
   if(withGuide)guide?.();
   // Cached assets make returning quick, without keeping a second renderer
   // active after leaving the archives.
   setTimeout(()=>{if(!open&&!opening&&!closedByPage)warm()},2200);
  },reduced.matches?20:1150)
 }
 let closedByPage=false;
 window.addEventListener('pagehide',()=>{closedByPage=true;resetTimers();clearTimeout(returnTimer);disposeFrame()},{once:true});
 window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==frame?.contentWindow)return;
  const type=e.data?.type;
  if(type==='archive:ready'){ready=true;expand()}
  else if(type==='archive:error'){failed=true;showError()}
  else if(type==='archive:return')close('workshop');
  else if(type==='archive:workshop')close('workshop',true);
  else if(type==='archive:work')close('work',true);
  else if(type==='archive:best')close('best',true)
 });
 return {enter,close,warm};
};
