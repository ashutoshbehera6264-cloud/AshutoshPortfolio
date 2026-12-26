// Time Door uses the live workshop and archive views in the same viewport.
window.createTimeDoor=function({prepare,freeze,unfreeze,best}){
 const overlay=document.createElement('section');overlay.id='timeDoor';overlay.hidden=true;
 overlay.innerHTML='<div class="temporal-spill"></div><div class="temporal-gate"><div class="temporal-aperture"></div><div class="temporal-edge"></div></div>';
 document.body.append(overlay);
 const gate=overlay.querySelector('.temporal-gate'),aperture=overlay.querySelector('.temporal-aperture');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');let frame=null,open=false,opening=false,ready=false,timeout;
 let audio;
 function sound(reverse=false){try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume();const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.setValueAtTime(reverse?140:48,t);o.frequency.exponentialRampToValueAtTime(reverse?40:165,t+.85);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.09,t+.12);g.gain.exponentialRampToValueAtTime(.0001,t+1.1);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+1.15)}catch{}}
 function relays(){if(!audio||audio.state!=='running'||reduced.matches)return;for(let i=1;i<=13;i++){const t=audio.currentTime+i*.4,o=audio.createOscillator(),g=audio.createGain();o.type='square';o.frequency.setValueAtTime(100,t);o.frequency.exponentialRampToValueAtTime(50,t+.055);g.gain.setValueAtTime(.015,t);g.gain.exponentialRampToValueAtTime(.0001,t+.065);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.07)}}
 function expand(){
  if(!opening||!ready)return;clearTimeout(timeout);
  overlay.classList.add('travel');const duration=reduced.matches?10:1250;
  setTimeout(()=>{if(!opening)return;opening=false;open=true;overlay.classList.add('arrived');overlay.classList.remove('travel');freeze(true);relays();frame.focus();frame.contentWindow.postMessage({type:'archive:activate'},location.origin)},duration);
 }
 function enter(){
  if(open||opening)return;opening=true;ready=false;prepare();overlay.hidden=false;overlay.className='forming';document.body.classList.add('temporal-active');sound();
  frame=document.createElement('iframe');frame.title='Temporal Archives';frame.src='archives/?entry=door';frame.allow='autoplay; microphone';frame.setAttribute('allowfullscreen','');aperture.append(frame);frame.addEventListener('load',()=>{if(!ready)frame.contentWindow.postMessage({type:'archive:check'},location.origin)});
  timeout=setTimeout(()=>{if(opening){opening=false;overlay.hidden=true;overlay.className='';document.body.classList.remove('temporal-active');frame?.remove();frame=null;location.href='archives/'}},20000);
 }
 function close(toBest=false){
  if(!open||!frame)return;open=false;unfreeze();sound(true);overlay.classList.remove('arrived');overlay.classList.add('returning');
  setTimeout(()=>{frame?.remove();frame=null;overlay.hidden=true;overlay.className='';document.body.classList.remove('temporal-active');if(toBest)best();else document.querySelector('nav a[href="#about"]')?.focus({preventScroll:true})},reduced.matches?20:1150)
 }
 window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==frame?.contentWindow)return;const type=e.data?.type;if(type==='archive:ready'){ready=true;expand()}else if(type==='archive:return')close(false);else if(type==='archive:best')close(true)});
 return {enter,close};
};
