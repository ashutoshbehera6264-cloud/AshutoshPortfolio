const $=id=>document.getElementById(id),canvas=$('room'),status=$('loading');
const gl=canvas.getContext('webgl2',{alpha:false,antialias:true});
const views=[
 [[0,-11.6,3.65],[0,4,3.20],28],
 [[0,-5.7,2.7],[0,-.15,1.85],40],
 [[-5.0,.2,2.5],[-6.4,6.7,1.65],47],
 [[0,3.25,3.1],[0,10.3,4.1],45],
 [[-4,-2.9,2.4],[-6.4,2.2,1.85],46],
 [[4,-2.9,2.4],[6.4,2.2,1.85],46],
 [[5.0,.2,2.5],[6.4,6.7,1.85],46]
];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const pose=([p,q,lens])=>{const [x,y,z]=q.map((v,i)=>v-p[i]);return [...p,Math.atan2(x,y),Math.atan2(z,Math.hypot(x,y)),lens]};
let current=pose(views[0]),target=current.slice(),drag=null;
function select(i){target=pose(views[i]);$('view').value=String(i)}
$('view').onchange=e=>select(+e.target.value);$('reset').onclick=()=>select(0);
$('render').onclick=()=>$('photo').showModal();$('close').onclick=()=>$('photo').close();

// Room coordinates match the original set. Reserve clearance around the console,
// department furniture, rear cabinets, chairs and architectural pillars.
const obstacles=[[-3.95,3.95,-2.95,1.55]];
for(const x of [-6.4,6.4]){
 for(const y of [2.2,6.7])obstacles.push([x-1.88,x+1.88,y-1.15,y+.85]);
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
canvas.addEventListener('wheel',e=>{
 if(e.ctrlKey||e.metaKey||$('photo').open)return;
 e.preventDefault();
 const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);
 move(clamp(pixels*.009,-1.45,1.45));
},{passive:false});
canvas.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0)return;
 canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};
});
canvas.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 target[3]=clamp(target[3]-dx*.003,-1.3,1.3);
 if(e.pointerType==='touch')move(clamp(-dy*.020,-1.45,1.45));
 else target[4]=clamp(target[4]+dy*.003,-.48,.52);
 drag.x=e.clientX;drag.y=e.clientY;
});
function endDrag(e){if(drag?.id===e.pointerId)drag=null}
canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);canvas.addEventListener('lostpointercapture',endDrag);
window.addEventListener('keydown',e=>{
 if(e.target.closest('button,select,a,dialog')||$('photo').open||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.key==='ArrowUp'||e.key==='ArrowDown'||e.key.toLowerCase()==='w'||e.key.toLowerCase()==='s'){
  e.preventDefault();move((e.key==='ArrowUp'||e.key.toLowerCase()==='w')?.65:-.65);
 }else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault();target[3]=clamp(target[3]+(e.key==='ArrowLeft'?-.09:.09),-1.3,1.3);
 }else if(e.key==='Escape')select(0);
});
async function run(){
 const meta=await fetch('room.json').then(r=>{if(!r.ok)throw Error('Missing room');return r.json()});
 const parts=await Promise.all(meta.parts.map(p=>fetch(p).then(r=>{if(!r.ok)throw Error('Room asset unavailable');return r.arrayBuffer()})));
 const buf=await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();if(buf.byteLength!==meta.bytes)throw Error('Room asset incomplete');
 const getCamera=dt=>{
   current=current.map((v,i)=>reduced.matches?target[i]:v+(target[i]-v)*(1-Math.exp(-dt*5.7)));
   if(current.every((v,i)=>Math.abs(v-target[i])<.002))current=target.slice();
   return {current,moving:current.some((v,i)=>Math.abs(v-target[i])>.002)}
 };
 if(!gl){
  const {software}=await import('./software.js?v=5');
  software(canvas,meta,buf,getCamera,reduced,status);
  return;
 }
 const {cinema}=await import('./cinema.js?v=5');
 cinema(gl,canvas,meta,buf,getCamera,status);
}
run().catch(e=>{status.textContent=e.message;console.error(e)});
