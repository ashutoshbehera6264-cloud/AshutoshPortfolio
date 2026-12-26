import {LAST,cues} from './activation.js?v=2';
import {createGuideUI} from './assistant.js?v=5';
import {loadGuide,home} from './guide.js?v=4';
const $=id=>document.getElementById(id),status=$('loading');
let canvas=$('room'),gl=null;
try{gl=canvas.getContext('webgl2',{alpha:false,antialias:true})}catch(error){console.warn('WebGL unavailable',error)}
const views=[
 [[0,-12.25,3.65],[0,4,3.20],25],
 [[0,-5.7,2.7],[0,-.15,1.85],40],
 [[-5.0,.2,2.5],[-6.4,6.7,1.65],47],
 [[0,3.25,3.1],[0,10.3,4.1],45],
 [[-5,-4.15,2.4],[-6.4,.35,1.85],46],
 [[4,-4.15,2.4],[6.4,.35,1.85],46],
 [[5.0,.2,2.5],[6.4,6.7,1.85],46],
 [[4.95,-7.8,2.15],[4.95,-2.55,1.55],38]
];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const pose=([p,q,lens])=>{const [x,y,z]=q.map((v,i)=>v-p[i]);return [...p,Math.atan2(x,y),Math.atan2(z,Math.hypot(x,y)),lens]};
let current=pose(views[0]),target=current.slice(),drag=null;
const embedded=window.parent!==window&&new URLSearchParams(location.search).get('entry')==='door';
const session={power:0,guide:false,station:0,mode:'idle',speaking:false,reduced:reduced.matches,materialized:0,dirty:true,suspended:false};
let ready=false,activated=false,guideUI,activationTimer;
const post=type=>window.parent.postMessage({type},location.origin);
function goBack(e){if(embedded){e.preventDefault();guideUI?.stop();post('archive:return')}}
document.querySelector('a.back').addEventListener('click',goBack);
function travel(where){guideUI?.stop();if(embedded)post('archive:'+where);else location.href='../?view=workshop&section='+where+'&guide=1'}
function openBest(){travel('best')}
function unlockAudio(){guideUI?.unlock()}
function activate(){
 if(activated||!ready)return;session.suspended=false;session.dirty=true;activated=true;const cue=$('activationStatus');
 const finish=()=>{session.power=LAST;session.dirty=true;cue.hidden=true;$('askGuide').hidden=false;guideUI?.greet()};
 if(reduced.matches){finish();return}
 session.power=0;cue.hidden=true;
 // Keep each fixture independent, but measure the sequence against real
 // elapsed time so a slower graphics device cannot stretch the start-up.
 const started=performance.now(),darkPause=300,step=100;
 function advance(){
  const elapsed=performance.now()-started;
  const phase=Math.min(LAST,Math.max(0,Math.floor((elapsed-darkPause)/step)+1));
  if(phase!==session.power){session.power=phase;session.dirty=true}
  if(phase>=LAST){finish();return}
  activationTimer=setTimeout(advance,Math.max(10,darkPause+phase*step-elapsed));
 }
 activationTimer=setTimeout(advance,darkPause);
}
window.addEventListener('message',e=>{if(!embedded||e.origin!==location.origin||e.source!==parent)return;if(e.data?.type==='archive:activate'){guideUI?.unlock();activate()}else if(e.data?.type==='archive:check'&&ready)post('archive:ready')});
window.addEventListener('pagehide',()=>{clearTimeout(activationTimer);guideUI?.stop()});

function select(i){target=pose(views[i]);$('view').value=String(i);$('inspect').hidden=i===0}
$('view').onchange=e=>select(+e.target.value);$('reset').onclick=()=>{select(0);guideUI?.stop();$('terminal').hidden=true;$('subtitle').hidden=true;session.station=0;session.materialized=performance.now();session.dirty=true};
$('inspect').onclick=()=>{if(session.power>=LAST){unlockAudio();(+$('view').value===7?$('askGuide').click():guideUI?.showStation(+$('view').value,{talk:true}))}};


// Room coordinates match the original set. Reserve clearance around the console,
// department furniture, rear cabinets, chairs and architectural pillars.
const obstacles=[[-3.95,3.95,-2.95,1.55],[3.66,6.24,-3.84,-1.26]];
for(const x of [-6.4,6.4]){
 for(const y of [.35,6.7])obstacles.push([x-1.88,x+1.88,y-1.15,y+.85]);
}
for(const x of [-4.15,4.15])obstacles.push([x-1.28,x+1.28,8.95,10.65]);
for(const x of [-4.1,4.1])obstacles.push([x-.80,x+.80,4.25,6.05]);
for(const x of [-8.55,8.55])for(const y of [-10,-4,2,8,12])obstacles.push([x-1.1,x+1.1,y-1.15,y+1.15]);
function clear(x,y){return x>=-11.0&&x<=11.0&&y>=-12.65&&y<=9.65&&!obstacles.some(([l,r,b,t])=>x>l&&x<r&&y>b&&y<t)}
function move(forward){
 // Horizontal dolly, not a field-of-view zoom. Small steps prevent tunnelling,
 // and separate axes permit sliding along the edge of furniture.
 const steps=Math.max(1,Math.ceil(Math.abs(forward)/.12)),d=forward/steps;
 const dx=Math.sin(target[3])*d,dy=Math.cos(target[3])*d;
 for(let i=0;i<steps;i++){
  if(clear(target[0]+dx,target[1]+dy)) {target[0]+=dx;target[1]+=dy}
  else if(clear(target[0]+dx,target[1]))target[0]+=dx;
  else if(clear(target[0],target[1]+dy))target[1]+=dy;
 }
}
function bindCanvas(){
canvas.addEventListener('pointerdown',unlockAudio,{passive:true});
canvas.addEventListener('wheel',e=>{
 if(e.ctrlKey||e.metaKey)return;
 e.preventDefault();
 const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);
 move(clamp(pixels*.009,-1.45,1.45));
},{passive:false});
canvas.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0)return;
 canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,travel:0};
});
canvas.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.travel+=Math.hypot(dx,dy);
 target[3]=clamp(target[3]-dx*.003,-1.3,1.3);
 if(e.pointerType==='touch')move(clamp(-dy*.020,-1.45,1.45));
 else target[4]=clamp(target[4]+dy*.003,-.48,.52);
 drag.x=e.clientX;drag.y=e.clientY;
});
function hitStation(e){
 if(session.power<LAST)return;
 const r=canvas.getBoundingClientRect(),[ex,ey,ez,a,b,l]=current,ratio=r.width/r.height,f=(36/l)*.5,horizontal=Math.max(f,f/Math.max(.75,ratio)),vertical=Math.max(horizontal/ratio,.36);
 const u=(2*(e.clientX-r.left)/r.width-1)*vertical*ratio,v=(1-2*(e.clientY-r.top)/r.height)*vertical;
 const sa=Math.sin(a),ca=Math.cos(a),sb=Math.sin(b),cb=Math.cos(b),ray=[sa*(cb-v*sb)+ca*u,ca*(cb-v*sb)-sa*u,sb+cb*v];
 const stations=[[7,home[0],home[1]-.5,1.3,0,3.0],[1,0,-2.45,3.7,0,2.65],[1,0,-1.55,.75,1.6,3.3],[2,-6.4,6.04,1.55,0,3.1],[3,0,10.10,4.35,2.65,4.1],[4,-6.4,-.43,1.55,0,3.1],[5,6.4,-.43,1.55,0,3.1],[6,6.4,5.92,1.55,0,3.1]];
 let hit=0,near=Infinity;
 for(const [i,x,y,r,z0,z1] of stations){const t=(y-ey)/ray[1],wx=ex+t*ray[0],wz=ez+t*ray[2];if(t>0&&t<near&&Math.abs(wx-x)<r&&wz>=z0&&wz<=z1){near=t;hit=i}}
 if(hit){unlockAudio();if(hit===7){$('askGuide').click()}else guideUI?.showStation(hit,{talk:true})}
}
function endDrag(e){if(drag?.id!==e.pointerId)return;const tap=drag.travel<8&&e.type==='pointerup';drag=null;if(tap)hitStation(e)}
canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);canvas.addEventListener('lostpointercapture',endDrag);
}
bindCanvas();
window.addEventListener('keydown',e=>{
 if(e.target.closest('button,select,a,dialog,input,textarea')||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.key==='ArrowUp'||e.key==='ArrowDown'||e.key.toLowerCase()==='w'||e.key.toLowerCase()==='s'){
  e.preventDefault();move((e.key==='ArrowUp'||e.key.toLowerCase()==='w')?.65:-.65);
 }else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault();target[3]=clamp(target[3]+(e.key==='ArrowLeft'?-.09:.09),-1.3,1.3);
 }else if(e.key==='Escape')select(0);
});
async function run(){
 // Network requests run in parallel. The model and records do not delay
 // downloading room geometry, and the room is never shown until rendered.
 const [records,meta]=await Promise.all([fetch('records.json?v=2').then(r=>r.json()),fetch('room.json').then(r=>{if(!r.ok)throw Error('Missing room');return r.json()})]);
 const roomParts=Promise.all(meta.parts.map(p=>fetch(p).then(r=>{if(!r.ok)throw Error('Room asset unavailable');return r.arrayBuffer()})));
 const photo=new Image();photo.src=records.profilePhoto;session.records=records;
 await Promise.all([loadGuide(),photo.decode().then(()=>{session.profilePhoto=photo}).catch(()=>{}),roomParts]);
 guideUI=createGuideUI(session,{navigate:select,openBest,travel,reset:()=>select(0),records});
 const parts=await roomParts;
 const buf=await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();if(buf.byteLength!==meta.bytes)throw Error('Room asset incomplete');
 const getCamera=dt=>{
   current=current.map((v,i)=>reduced.matches?target[i]:v+(target[i]-v)*(1-Math.exp(-dt*5.7)));
   if(current.every((v,i)=>Math.abs(v-target[i])<.002))current=target.slice();
   return {current,moving:current.some((v,i)=>Math.abs(v-target[i])>.002)}
 };
 let fallbackStarted=false,stopCinema;
 async function fallback(error){
  if(fallbackStarted)return;fallbackStarted=true;
  if(error)console.warn('Switching to compatibility renderer',error);
  stopCinema?.();
  if(gl){
   // Once a canvas owns a WebGL context, it cannot acquire a 2D context.
   // Replace the element and rebind all camera controls.
   const old=canvas;canvas=old.cloneNode(false);old.replaceWith(canvas);drag=null;bindCanvas();
   try{gl.getExtension('WEBGL_lose_context')?.loseContext()}catch{}
   gl=null;
  }
  status.hidden=false;status.textContent='Preparing the archive…';
  const {software}=await import('./software.js?v=11');
  software(canvas,meta,buf,getCamera,reduced,status,session);
 }
 function rendererFailed(error){fallback(error).catch(showFailure)}
 if(!gl)await fallback();
 else{
  try{
   const {cinema}=await import('./cinema.js?v=12');
   canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();rendererFailed(new Error('Graphics context lost'))},{once:true});
   stopCinema=cinema(gl,canvas,meta,buf,getCamera,status,session,rendererFailed);
  }catch(error){await fallback(error)}
 }
 const wait=()=>{if(status.hidden){ready=true;if(embedded){session.suspended=true;post('archive:ready')}else activate()}else requestAnimationFrame(wait)};requestAnimationFrame(wait);
}
function showFailure(error){if(embedded)post('archive:error');status.hidden=false;status.textContent='The archive could not load. Return to the Workshop and try again.';console.error(error)}
run().catch(showFailure);
