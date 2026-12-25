function createExhibition(openWall){
const shots=[
 ['Entrance',-.18,2.55,9.38,0,2.11,-1.55,54],
 ['Overlook',6.65,4.11,8,-1.1,1.73,-1.17,54],
 ['Projection deck',-2.21,1.89,4.61,0,1.83,0,53],
 ['Film archive',0,3.55,-2.06,0,2.11,-8.5,84],
 ['Edit console',-4.685,1.86,5.6,-4.685,1.68,2.85,44],
 ['Robotics',6.49,2.12,3,3.96,1.94,.43,62],
 ['Reverse angle',1,2.66,-7.65,0,1.8,2.4,54],
 ...['Food & Beverage','Hospitality','Interiors','Real Estate'].map((name,i)=>{const x=[-5.58,-3.06,3.06,5.58][i];return [name,x,2.32,-4.01,x,2.32,-8.358,47]})
];
 const $=id=>document.getElementById(id),clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
 const canvas=$('roomMesh'),ctx=canvas.getContext('2d',{alpha:false}),hero=document.querySelector('.hero'),bar=$('cameraBar'),views=$('views');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let spinTime=0,spinTick=0;
 let power=0,powerTick=0;
 let stormTime=0,stormTick=0;
 let worker,busy=false,gpu=false,ready=false,enabled=false,angle=0,target,eye,keys={},old='',drag=null,previous=0,lastSent=0,sent=null,shown=null;
 function pose(index){
  const [name,x,y,z,X,Y,Z,f]=shots[index];
  return [x,y,z,Math.atan2(X-x,z-Z),Math.atan2(Y-y,Math.hypot(X-x,Z-z)),f]
 }
 function choose(i){
  angle=(i+shots.length)%shots.length;views.selectedIndex=angle;target=pose(angle);
  $('cameraHint').textContent=angle>=7?'Tap the photo again to open · ↺ to return':matchMedia('(pointer:coarse)').matches?'Drag to turn · Swipe to move · Tap to zoom':'Drag to look · Scroll to move · Click to zoom';
  if(eye)eye[3]+=2*Math.PI*Math.round((target[3]-eye[3])/(2*Math.PI))
 }
 shots.forEach((s,i)=>views.add(new Option(s[0],i)));choose(0);eye=target.slice();
 function exit(focus){
  if(!enabled)return;
  enabled=false;hero.classList.remove('looking');keys={};drag=null;bar.hidden=true;
  choose(0)
 }
 function fail(){
  exit(false);ready=false;hero.classList.add('fallback');worker?.terminate();
  console.warn('Using the workshop render on this device.');
 }
 try{
  worker=new Worker('studio-worker.js?v=rainbow1');
  worker.onmessage=({data})=>{
    if(data.status==='error'){console.warn(data.message);fail();return}
    if(data.status==='ready'){gpu=data.gpu;ready=true;return}
    const {frame}=data;
    if(canvas.width!==frame.width||canvas.height!==frame.height){canvas.width=frame.width;canvas.height=frame.height}
    ctx.drawImage(frame,0,0);frame.close();busy=false;
    shown=sent;canvas.classList.add('loaded')
  };
  worker.onerror=fail;worker.postMessage({start:true});
 }catch(e){fail()}
 function shift(forward,side,up=0){
  const a=target[3],s=Math.sin(a),c=Math.cos(a);
  target[0]=clamp(target[0]+s*forward+c*side,-7.91,8.92);
  target[2]=clamp(target[2]-c*forward+s*side,-7.62,9.38);
  target[1]=clamp(target[1]+up,.87,4.52)
 }
 $('done').onclick=()=>choose(0);
 views.onchange=()=>choose(views.selectedIndex);
 document.querySelectorAll('header a').forEach(a=>a.addEventListener('click',()=>exit(false)));
 document.addEventListener('keydown',e=>{
  if(!enabled||$('player').open||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='Escape'){choose(0);return}
  const key=e.key.toLowerCase();
  if(key==='enter'&&angle>=7&&e.target!==views&&e.target!==$('done')){const i=angle-7;exit(false);openWall(i);return}
  if('wasdqe'.includes(key)){keys[key]=1;e.preventDefault()}
  if(key==='arrowleft'||key==='arrowright'){e.preventDefault();choose(angle+(key==='arrowright'?1:-1))}
  if(/^[1-9]$/.test(key)){e.preventDefault();choose(+key-1)}
 });
 window.addEventListener('keyup',e=>delete keys[e.key.toLowerCase()]);
 window.addEventListener('blur',()=>{keys={};drag=null});

 // Intersect the displayed camera ray with the four back-wall meshes.
 function panelAt(e){
  if(!shown)return -1;
  const r=canvas.getBoundingClientRect(),[x,y,z,t,p,f]=shown;
  const k=Math.tan(Math.min(91,f+Math.max(0,1.52-r.width/r.height)*36)*Math.PI/360);
  const u=(2*(e.clientX-r.left)-r.width)*k/r.height,v=(1-2*(e.clientY-r.top)/r.height)*k;
  const a=Math.cos(p)-v*Math.sin(p),dz=u*Math.sin(t)-a*Math.cos(t);
  if(dz>=0)return -1;
  const d=(-8.358-z)/dz,Y=y+d*(Math.sin(p)+v*Math.cos(p)),X=x+d*(a*Math.sin(t)+u*Math.cos(t));
  return Y<.53||Y>3.86?-1:[-5.58,-3.06,3.06,5.58].findIndex(cx=>Math.abs(X-cx)<1.13)
 }
 hero.addEventListener('pointerdown',e=>{
  if(!enabled||!e.isPrimary||e.button!==0||bar.contains(e.target))return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,travel:0};hero.setPointerCapture(e.pointerId)
 });
 hero.addEventListener('pointermove',e=>{
  if(!enabled)return;
  if(!drag){hero.classList.toggle('hit',panelAt(e)>=0);return}
  if(drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  drag.travel+=Math.hypot(dx,dy);
  target[3]-=dx*.004;
  if(e.pointerType==='touch')shift(-dy*.021,0);
  else target[4]=clamp(target[4]+dy*.004,-1.36,1.36);
  drag.x=e.clientX;drag.y=e.clientY
 });
 hero.addEventListener('pointerup',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const i=drag.travel<9?panelAt(e):-1;drag=null;
  if(i<0)return;
  const close=angle===7+i&&Math.hypot(shown[0]-target[0],shown[1]-target[1],shown[2]-target[2])<.18;
  if(close){exit(false);openWall(i)}
  else choose(7+i)
 });
 hero.addEventListener('pointercancel',()=>drag=null);
 hero.addEventListener('wheel',e=>{
  if(!enabled||bar.contains(e.target))return;
  e.preventDefault();shift(clamp(e.deltaY*(e.deltaMode?16:1)*.006,-1.45,1.45),0)
 },{passive:false});
 let departure=null;
 return (w,h,j,px,py,paused,flight=null)=>{
  if(!flight&&departure){eye=pose(0);departure=null;old=''}
  const now=performance.now(),dt=Math.min(.08,(now-previous)/1000);previous=now;
  if(enabled&&Math.abs(j-1)>.055){exit(false);hero.classList.remove('hit')}
  if(!flight&&!enabled&&shown&&Math.abs(j-1)<.012&&ready){
   enabled=true;hero.classList.add('looking');bar.hidden=false
  }
  if(!ready)return;
  let desired;
  if(enabled){
    shift(((keys.w||0)-(keys.s||0))*dt*3,((keys.d||0)-(keys.a||0))*dt*3,((keys.e||0)-(keys.q||0))*dt*1.9);
    desired=target.slice();
    if(angle>=7)desired[5]=Math.max(47,Math.min(85,Math.atan(.30*h/w)*360/Math.PI))-Math.max(0,1.52-w/h)*36;
    else if(w/h<.94)desired[5]+=6;
  }else{
    const depth=clamp(j-1,0,1),close=clamp(j-2,0,1);
    desired=pose(0);desired[2]-=3.89*depth+1.34*close;desired[1]+=depth*.37;
    desired[3]+=close*(clamp(j-3,0,3)-1.5)*.18;
    desired[4]-=.103*depth;desired[5]-=4*depth;
    if(gpu&&!paused&&j>.83){desired[0]+=px*.29;desired[1]+=py*.1;desired[3]-=px*.026}
    if(w/h<.94)desired[5]+=6;
  }
  let beam=null;
  if(flight){
   departure??=(shown||eye).slice();
   const [x,y,z,yaw,pitch,fov]=departure;
   const forward=Math.sin(yaw),back=Math.cos(yaw),s=flight.rise;
   // Keep the initial point of view even after the header releases camera controls.
   const distance=Math.min(6.75,y/Math.max(.23,.32+Math.max(0,-pitch)));
   const f=Math.min(91,fov+Math.max(0,1.52-w/h)*36);
   const side=(2*flight.x-1)*w/h*Math.tan(f*Math.PI/360)*distance;
   beam=[x+forward*distance+back*side,z-back*distance+forward*side,flight.light];
   const push=s*s*Math.min(2.8,distance*.58);
   desired=[clamp(x+forward*push,-7.91,8.92),y+(4.1-y)*s*s,
    clamp(z-back*push,-7.62,9.38),yaw,pitch+(.76-pitch)*s*s,fov+12*s]
  }
  let moving=false;
  for(let i=0;i<6;i++){
   const delta=desired[i]-eye[i];
   if(Math.abs(delta)<.001||reduced.matches||(!enabled&&paused)){eye[i]=desired[i]}
   else {eye[i]+=delta*(1-Math.exp(-dt*(enabled&&angle>=7?5:gpu?10:14)));moving=true}
  }
  if(busy||now-lastSent<(gpu?25:55))return;
  // Latch on entry. Cap elapsed time so slow renders still show each cue.
  if(j>=.82||powerTick){
   if(paused||reduced.matches||j>1.35)power=8;
   else if(powerTick)power=Math.min(8,power+Math.min(175,now-powerTick)/480);
   powerTick=now;
  }
  const cue=Math.round(power*24)/24;
  // Four distinct single strikes, 2.1–2.7 seconds apart.
  // Limit time jumps on slow renders so camera motion cannot skip a strike.
  const animateStorm=!paused&&!reduced.matches&&j>.05;
  if(animateStorm&&stormTick)stormTime=(stormTime+Math.min(.12,(now-stormTick)/1000))%9.6;
  stormTick=animateStorm?now:0;
  const time=stormTime;
  let flash=0,strike=0;
  if(animateStorm){
   for(const [i,start] of [.65,2.95,5.65,7.75].entries()){
    const t=time-start;
    if(t>=0&&t<1.25){
     strike=i;
     const rise=Math.min(1,t/.11);
     flash=rise*rise*(3-2*rise)*Math.exp(-Math.max(0,t-.31)*4.6)*Math.min(1,(1.25-t)/.25)
    }
   }
  }
  // Keep the arm running even with a stationary camera.
  const hz=gpu?30:12;
  const robot=animateStorm&&cue>3&&j<1.99?Math.floor(now*hz/1000)/hz:-1;
  if(animateStorm&&cue>0&&j<1.99)spinTime=(spinTime+Math.min(.15,(now-(spinTick||now))/1000))%18;
  spinTick=now;
  const spin=Math.floor(spinTime*hz)/hz;
  const hash=[w,h,beam,spin,robot,cue,flash,strike,...eye.map(x=>x.toFixed(gpu?4:3)),moving].join(',');
  if(hash===old)return;
  old=hash;busy=true;lastSent=now;
  sent=eye.slice();worker.postMessage({w,h,eye,beam,moving,spin,robot,cue,flash,strike,dpr:devicePixelRatio||1});
 };
}
