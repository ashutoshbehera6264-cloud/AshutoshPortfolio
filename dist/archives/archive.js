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
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.max(.00001,Math.hypot(...a)));
const pose=([p,q,lens])=>{let v=sub(q,p);return [...p,Math.atan2(v[0],v[1]),Math.atan2(v[2],Math.hypot(v[0],v[1])),lens]};
let current=pose(views[0]),target=current.slice(),drag=null;
function select(i){target=pose(views[i]);$('view').value=String(i)}
$('view').onchange=e=>select(+e.target.value);$('reset').onclick=()=>select(0);
$('render').onclick=()=>$('photo').showModal();$('close').onclick=()=>$('photo').close();
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]});
canvas.addEventListener('pointermove',e=>{if(!drag)return;target[3]=Math.max(-1.3,Math.min(1.3,target[3]-(e.clientX-drag[0])*.003));target[4]=Math.max(-.48,Math.min(.52,target[4]+(e.clientY-drag[1])*.003));drag=[e.clientX,e.clientY]});
canvas.addEventListener('pointerup',()=>drag=null);canvas.addEventListener('pointercancel',()=>drag=null);
window.addEventListener('keydown',e=>{if(e.target.closest('button,select,a,dialog'))return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();target[3]=Math.max(-1.3,Math.min(1.3,target[3]+(e.key==='ArrowLeft'?-.09:.09)))}else if(e.key==='Escape')select(0)});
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
  const {software}=await import('./software.js?v=3');
  software(canvas,meta,buf,getCamera,reduced,status);
  return;
 }
 const {cinema}=await import('./cinema.js?v=3');
 cinema(gl,canvas,meta,buf,getCamera,status);
}
run().catch(e=>{status.textContent=e.message;console.error(e)});
