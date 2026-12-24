function createExhibition(){
const shots=[
 ['Entrance',-.18,2.55,9.38,0,2.11,-1.55,54],
 ['Overlook',6.65,4.11,8,-1.1,1.73,-1.17,54],
 ['Projection deck',-2.21,1.89,4.61,0,1.83,0,53],
 ['Film archive',0,3.55,-2.06,0,2.11,-8.5,84],
 ['Edit console',-5.54,1.76,5.86,-4.57,1.43,2.85,50],
 ['Robotics',6.49,2.12,3,3.96,1.94,.43,62],
 ['Reverse angle',1,2.66,-7.65,0,1.8,2.4,54],
 ...['Food & Beverage','Hospitality','Interiors','Real Estate'].map((name,i)=>{const x=[-5.58,-3.06,3.06,5.58][i];return [name,x,2.2,-4.63,x,2.12,-8.45,61]})
];
 const $=id=>document.getElementById(id),clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
 const canvas=$('roomMesh'),ctx=canvas.getContext('2d',{alpha:false}),hero=document.querySelector('.hero'),bar=$('cameraBar'),look=$('look'),views=$('views');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let worker,busy=false,gpu=false,ready=false,enabled=false,angle=0,target,eye,keys={},old='',drag=null,previous=0,lastSent=0,viewTime=0;
 function pose(index){
  const [name,x,y,z,X,Y,Z,f]=shots[index];
  return [x,y,z,Math.atan2(X-x,z-Z),Math.atan2(Y-y,Math.hypot(X-x,Z-z)),f]
 }
 function choose(i){
  angle=(i+shots.length)%shots.length;views.selectedIndex=angle;target=pose(angle);
  if(eye)eye[3]+=2*Math.PI*Math.round((target[3]-eye[3])/(2*Math.PI))
 }
 shots.forEach((s,i)=>views.add(new Option(s[0],i)));choose(0);eye=target.slice();
 function exit(focus){
  if(!enabled)return;
  enabled=false;hero.classList.remove('looking');keys={};drag=null;bar.hidden=true;
  choose(0);if(focus)requestAnimationFrame(()=>look.focus({preventScroll:true}))
 }
 function fail(){
  exit(false);ready=false;look.hidden=true;worker?.terminate();
  console.warn('Using the workshop render on this device.');
 }
 try{
  worker=new Worker('studio-worker.js?v=covers1');
  worker.onmessage=({data})=>{
    if(data.status==='error'){console.warn(data.message);fail();return}
    if(data.status==='ready'){gpu=data.gpu;ready=true;return}
    const {frame}=data;
    if(canvas.width!==frame.width||canvas.height!==frame.height){canvas.width=frame.width;canvas.height=frame.height}
    ctx.drawImage(frame,0,0);frame.close();busy=false;
    if(look.disabled){
     look.disabled=false;look.querySelector('span').textContent='Look around';canvas.classList.add('loaded')
    }
  };
  worker.onerror=fail;worker.postMessage({start:true});
 }catch(e){fail()}
 function shift(forward,side,up=0){
  const a=target[3],s=Math.sin(a),c=Math.cos(a);
  target[0]=clamp(target[0]+s*forward+c*side,-7.91,8.92);
  target[2]=clamp(target[2]-c*forward+s*side,-7.62,9.38);
  target[1]=clamp(target[1]+up,.87,4.52)
 }
 look.onclick=()=>{
  enabled=true;choose(0);hero.classList.add('looking');bar.hidden=false;
  if(matchMedia('(pointer:coarse)').matches)$('cameraHint').textContent='Drag to look around or choose a view';
  views.focus({preventScroll:true})
 };
 $('done').onclick=()=>exit(true);
 views.onchange=()=>choose(views.selectedIndex);
 document.querySelectorAll('header a').forEach(a=>a.addEventListener('click',()=>exit(false)));
 document.addEventListener('keydown',e=>{
  if(!enabled||$('player').open||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='Escape'){exit(true);return}
  const key=e.key.toLowerCase();
  if('wasdqe'.includes(key)){keys[key]=1;e.preventDefault()}
  if(key==='arrowleft'||key==='arrowright'){e.preventDefault();choose(angle+(key==='arrowright'?1:-1))}
  if(/^[1-9]$/.test(key)){e.preventDefault();choose(+key-1)}
 });
 window.addEventListener('keyup',e=>delete keys[e.key.toLowerCase()]);
 window.addEventListener('blur',()=>{keys={};drag=null});
 hero.addEventListener('pointerdown',e=>{
  if(!enabled||bar.contains(e.target))return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};hero.setPointerCapture(e.pointerId)
 });
 hero.addEventListener('pointermove',e=>{
  if(!enabled||!drag||drag.id!==e.pointerId)return;
  target[3]-=(e.clientX-drag.x)*.004;target[4]=clamp(target[4]+(e.clientY-drag.y)*.004,-1.36,1.36);
  drag.x=e.clientX;drag.y=e.clientY
 });
 for(const type of ['pointerup','pointercancel'])hero.addEventListener(type,()=>drag=null);
 hero.addEventListener('wheel',e=>{
  if(!enabled||bar.contains(e.target))return;
  e.preventDefault();shift(clamp(e.deltaY*(e.deltaMode?16:1)*.006,-1.45,1.45),0)
 },{passive:false});
 return (w,h,j,px,py,paused)=>{
  const now=performance.now(),dt=Math.min(.08,(now-previous)/1000);previous=now;
  if(enabled&&(j>1.45||j<.64))exit(false);
  if(!ready)return;
  let desired;
  if(enabled){
    shift(((keys.w||0)-(keys.s||0))*dt*3,((keys.d||0)-(keys.a||0))*dt*3,((keys.e||0)-(keys.q||0))*dt*1.9);
    desired=target.slice();
  }else{
    const depth=clamp(j-1,0,1),close=clamp(j-2,0,1);
    desired=pose(0);desired[2]-=3.89*depth+1.34*close;desired[1]+=depth*.37;
    desired[3]+=close*(clamp(j-3,0,3)-1.5)*.18;
    desired[4]-=.103*depth;desired[5]-=4*depth;
    if(gpu&&!paused&&j>.83){desired[0]+=px*.29;desired[1]+=py*.1;desired[3]-=px*.026}
    if(w/h<.94)desired[5]+=6;
  }
  let moving=false;
  for(let i=0;i<6;i++){
   const delta=desired[i]-eye[i];
   if(Math.abs(delta)<.001||reduced.matches||(!enabled&&paused)){eye[i]=desired[i]}
   else {eye[i]+=delta*(1-Math.exp(-dt*(gpu?10:14)));moving=true}
  }
  if(busy||now-lastSent<(gpu?25:55))return;
  const hash=[w,h,...eye.map(x=>x.toFixed(gpu?4:3)),moving].join(',');
  if(hash===old)return;
  old=hash;busy=true;lastSent=now;
  worker.postMessage({w,h,eye,moving,dpr:devicePixelRatio||1});
 };
}
