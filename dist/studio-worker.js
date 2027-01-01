
'use strict';
importScripts('covers.js');
const fit=x=>x,clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
let canvas,gl,eye,need,innerWidth,innerHeight,devicePixelRatio,replaceMedia,paint;
// Ceiling XZ, target XZ at desk height, beam radii and intensity.
const pools=[
 [-5.2,3,-4.78,3.35,2.62,1.65,1.04],
 [5.2,3,3.87,4.05,2.03,1.45,1.22],
 [5.2,-3,4.06,-2.91,2.08,1.46,1.22],
 [0,0,0,0,2.95,2.95,1.1],
 [5.2,0,4.1,.39,2.65,1.95,1.08]
];
// Center, desk, near camera, far camera, four panels. Robot shares far camera.
const lights=new Float32Array(8).fill(1),channels=[1,2,3,0,3];
const nominal=pools.map(b=>b[6]);
// One cue unit is 480 ms. The fourth silver screen reaches full power at 7.625.
let goldGain=0;
function goldPower(cue){
 // Uneven ignition, a weak sputter, then a hard cut to steady power.
 const ms=Math.round((cue-8)*480);
 if(ms<0)return 0;
 if(ms<40)return .68;
 if(ms<100)return 0;
 if(ms<140)return .94;
 if(ms<180)return .42;
 if(ms<220)return .5;
 if(ms<340)return 0;
 return 1
}
function setPower(cue){
 goldGain=goldPower(cue);
 for(let i=0;i<8;i++){
  const t=clamp((cue-i)*1.6,0,1);
  lights[i]=t*t*(3-2*t)
 }
 pools.forEach((b,i)=>b[6]=nominal[i]*lights[channels[i]])
}
function zone(x,z){
 if(z < -7 && Math.abs(x)>1.7)return x<0?(x<-4.32?4:5):(x<4.32?6:7);
 return x < -2.6?1:x>2.6?(z>2?2:3):0
}
function poolAt(x,y,z){
 if(y>=4.85)return 0;
 const t=(4.85-y)/3.75,spread=.42+.58*t;
 let sum=0;
 for(const [lx,lz,tx,tz,rx,rz,power] of pools){
  const u=(x-lx-(tx-lx)*t)/(spread*rx),v=(z-lz-(tz-lz)*t)/(spread*rz);
  const d=clamp((1-u*u-v*v)/.92,0,1);
  sum+=power*d*d*(3-2*d)
 }
 return Math.min(1.3,sum)
}
// Scattering along the portion of each light shaft in front of the visible surface.
// Coordinates are sheared so an angled spotlight has a vertical axis.
function shaftHaze(X,Y,Z,dx,dy,dz,depth,beam){
 const [lx,lz,tx,tz,rx,rz,strength]=beam;
 const ax=(tx-lx)/3.75,az=(tz-lz)/3.75;
 const ox=(X-lx-ax*(4.85-Y))/rx,oz=(Z-lz-az*(4.85-Y))/rz;
 const vx=(dx+ax*dy)/rx,vz=(dz+az*dy)/rz;
 const speed=Math.sqrt(vx*vx+vz*vz+.0001);
 const t=-(ox*vx+oz*vz)/(speed*speed);
 const h=4.85-Y-dy*t;
 if(h<=0||h>=4.85)return 0;
 const radius=(lx===0?.46:.14)+h*.17;
 const u=ox+t*vx,v=oz+t*vz,d=(u*u+v*v)/(radius*radius);
 if(d>=1)return 0;
 const half=radius/speed;
 const visible=clamp(.5+.5*(depth-t)/half,0,1)-clamp(.5-.5*t/half,0,1);
 const profile=(1-d)*(1-d)*(.65+.35/(1+15*d));
 return strength*visible*profile*clamp(h*6,0,1)*clamp((4.85-h)*.75,0,1)/(1+.53*h)
}
// Project a storm beyond the glazing. Both mirror passes use the same exposure.
let strikes,flash=0,strike=0;
const stormW=2560,stormH=800;
function weatherLayer(index){
 const w=stormW,h=stormH,sea=348;
 const layer=new OffscreenCanvas(w,h),c=layer.getContext('2d');
 let seed=12345+index*741;
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const x=[1640,1580,1780,1700][index];
 if(index<0){
  const bg=c.createLinearGradient(0,0,0,sea);
  bg.addColorStop(0,'#050917');bg.addColorStop(.64,'#182237');bg.addColorStop(1,'#586780');
  c.fillStyle=bg;c.fillRect(0,0,w,sea)
 }else{
  c.fillStyle='black';c.fillRect(0,0,w,h);
  const glow=c.createRadialGradient(x,220,0,x,220,550);
  glow.addColorStop(0,'#6585bc');glow.addColorStop(.35,'#344978');glow.addColorStop(1,'#10172c');
  c.fillStyle=glow;c.fillRect(0,0,w,sea)
 }
 // Layered, uneven storm clouds.
 for(let size=128;size>=2;size/=2){
  const noise=new OffscreenCanvas(Math.ceil(w/size),Math.ceil(sea/size*2));
  const brush=noise.getContext('2d');
  const pixels=brush.createImageData(noise.width,noise.height),rgba=pixels.data;
  for(let i=0;i<rgba.length;i+=4){
   rgba[i]=2;rgba[i+1]=6;rgba[i+2]=18;rgba[i+3]=rnd()*.43*255
  }
  brush.putImageData(pixels,0,0);
  c.drawImage(noise,0,0,w,sea)
 }
 if(index>=0&&strikes){
  // Align the foot of each bolt with its reflection at the horizon.
  c.save();
  c.globalCompositeOperation='lighter';
  // Place the main arc within the entrance sightline. A smaller branch
  // covers the side panes when the camera turns toward the windows.
  function bolt(i,foot,scale,alpha){
   const offset=[300,230,455,330][i]*scale*460/640;
   c.globalAlpha=alpha;
   c.drawImage(strikes,i%2*640,(i>>1)*360,640,360,
    foot-offset,sea-218*scale,460*scale,230*scale)
  }
  for(const dx of [-1.5,0,1.5])bolt(index,x+dx,.96,dx===0?1:.42);
  bolt((index+2)%4,[1190,1010,1340,1120][index],.76,.85);
  c.restore()
 }else if(index>=0){
  function fork(a,b,endX,endY,weight){
   const pts=[[a,b]];
   function split(x1,y1,x2,y2,scale){
    if(scale<2){pts.push([x2,y2]);return}
    const mx=(x1+x2)/2+(rnd()-.5)*scale*.73,my=(y1+y2)/2+(rnd()-.5)*scale*.28;
    split(x1,y1,mx,my,scale*.56);split(mx,my,x2,y2,scale*.56)
   }
   split(a,b,endX,endY,endY-b);
   if(weight>1)for(let j=0;j<9;j++){
    const [u,v]=pts[Math.floor((.18+.66*rnd())*pts.length)];
    fork(u,v,u+(rnd()-.5)*174,Math.min(sea,v+22+rnd()*64),.62)
   }
   c.beginPath();c.moveTo(a,b);for(const pt of pts)c.lineTo(...pt);
   c.lineJoin='round';
   for(const [width,color] of [[12,'#4f70ff24'],[4,'#8bcaff66'],[1,'#ffffff']]){
    c.lineWidth=width*weight;c.strokeStyle=color;c.stroke()
   }
  }
  fork(x+95,30,x,sea,1.7)
 }
 // Broken vertical reflections in the sea.
 const source=new OffscreenCanvas(w,sea);source.getContext("2d").drawImage(layer,0,0);
 for(let j=0;j<h-sea;j++){
  const jitter=(rnd()-.5)*(9+j*.72);
  c.drawImage(source,0,Math.max(0,sea-1-j*.79),w,1,jitter,sea+j,w,1);
  c.fillStyle='rgba(0,4,12,'+(.34+rnd()*.44)+')';c.fillRect(0,sea+j,w,1)
 }
 for(let i=0;i<7000;i++){
  const u=rnd()*w,v=sea+rnd()*(h-sea);
  c.fillStyle=index<0?'#92b6df20':'rgba(159,201,255,'+(.68*rnd()*Math.exp(-Math.abs(u-x)/68))+')';
  c.fillRect(u,v,1+rnd()*16,1)
 }
 return layer
}
// Build the sky and reflected strikes before the first frame. Never
// rasterize clouds, read pixels or upload a sky texture during a strike.
function prepareWeather(store){
 const layers=[];
 for(let i=-1;i<4;i++){
  const layer=weatherLayer(i);
  layers.push(store(layer));
  layer.width=layer.height=1
 }
 return layers
}
const isArm=mesh=>/Manipulator|Service hardware/.test(mesh.name);
let yaw=0,arcs=[];
function updateArm(time){
 arcs=[];
 if(time<0){yaw=0;return}
 const t=time*Math.PI/3,level=lights[3];
 yaw=level*(.136*Math.sin(t)+.025*Math.sin(2*t));
 if(!level)return;
 const c=Math.cos(yaw),s=Math.sin(yaw);
 function point(x,y,z,r){
  arcs.push(4.13+c*(x-4.13)-s*(z-.43),y,.43+s*(x-4.13)+c*(z-.43),r*level)
 }
 // A wandering plasma filament between the two jaws, with brief drifting sparks.
 let seed=1+Math.floor(time*14)%84;
 const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
 let a=[2.66,2.525,.335];
 for(let i=1;i<=9;i++){
  const v=i/9,bend=Math.sin(v*Math.PI);
  const b=[2.66-bend*(.035+.04*noise()),2.525-bend*(.065+.035*Math.sin(t*6)+.046*noise()),.335+.19*v];
  for(let k=0;k<4;k++)point(...a.map((x,j)=>x+(b[j]-x)*k/4),.036);
  a=b
 }
 for(let i=0;i<6;i++){
  const u=(time*2+i*.37)%1;
  for(let j=0;j<4;j++){
   const f=u-j*.018;
   if(f>0)point(2.63-.19*f+Math.sin(i*8)*.14*f,2.47+.14*f*Math.cos(i*5)-.27*f*f,.43+.22*f*Math.sin(i*3.4),.026*(1-u)*(1-j*.17))
  }
 }
}
// The trim mesh contains both fixed hardware and parts of the floating logo.
const projector=(mesh,m)=>mesh.name.includes('Signal A')||
 (mesh.name.includes('Projector trim')&&(m===10||m===15));
const speed=y=>y<.78?4:y<.85?-5:y<.96?6:y<1.07?-4:y<1.16?3:1;
let phase=0;
function spinRings(seconds){
 phase=seconds*Math.PI/9;
}
function startLoop(render){paint=render;postMessage({status:'ready',gpu:!!gl})}
self.onmessage=async ({data})=>{
 try{
  if(data.start){
   canvas=new OffscreenCanvas(1,1);
   gl=canvas.getContext('webgl2',{antialias:true,alpha:false});
   await init();return
  }
  setPower(data.cue??9);updateArm(data.robot??-1);spinRings(data.spin||0);
  flash=data.flash||0;if(flash)strike=data.strike;eye=data.eye;need=data.moving;innerWidth=data.w;innerHeight=data.h;devicePixelRatio=data.dpr;
  paint();
  const frame=canvas.transferToImageBitmap();
  postMessage({frame},[frame]);
 }catch(e){postMessage({status:'error',message:e.message})}
};
// Software depth-buffer renderer for browsers with hardware graphics disabled.
function windowSpill(pos,n,i,metal){
 return clamp((11-pos[i])/18,.1,1)*(.35+.85*Math.max(0,-n[i])+.55*Math.max(0,n[i+1]))*(45+metal*24)
}
async function software(g,ab,start,slice){
 const c=new OffscreenCanvas(1,1),ctx=c.getContext('2d',{willReadFrequently:true}),out=canvas.getContext('2d',{alpha:false});
 const draws=[],textures=[];
 c.width=384;c.height=576;
 const unpack=i=>{
  const a=g.accessors[i],v=g.bufferViews[a.bufferView],Ty=({5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array})[a.componentType];
  return v.data||new Ty(ab,start+(v.byteOffset||0)+(a.byteOffset||0),a.count*({SCALAR:1,VEC3:3,VEC4:4,VEC2:2}[a.type]))
 };
 replaceMedia=(i,img)=>{const w=c.width=img.width,h=c.height=img.height;ctx.drawImage(img,0,0,w,h);textures[i]={w,h,data:new Uint32Array(ctx.getImageData(0,0,w,h).data.buffer)}};

 let mats=[];
 for(const [i,im] of g.images.entries()){
  if(i!==g.goldSlot&&i>=6&&(i-6)%3!==0)continue;
  const img=im.cover||await createImageBitmap(new Blob([slice(g.bufferViews[im.bufferView])],{type:im.mimeType}));
  if(i<6||i===g.goldSlot)replaceMedia(i,img);
  else{c.width=c.height=512;ctx.drawImage(img,0,0);mats[i]=ctx.getImageData(0,0,512,512).data;c.width=384;c.height=576}
  img.close()
 }
 function pack(r,g,b){return (255<<24)|(Math.min(255,b)<<16)|(Math.min(255,g)<<8)|Math.min(255,r)}
 for(const mesh of g.meshes)for(const prim of mesh.primitives){
  const m=g.materials[prim.material],pm=m.pbrMetallicRoughness||{},tex=pm.baseColorTexture?g.textures[pm.baseColorTexture.index].source:-1;
  const pos=unpack(prim.attributes.POSITION),n=unpack(prim.attributes.NORMAL),ix=unpack(prim.indices),uv=tex<0||tex>=6&&tex!==g.goldSlot?null:unpack(prim.attributes.TEXCOORD_0);

  const C=(m.emissiveFactor||pm.baseColorFactor||[1,1,1]).map(t=>Math.sqrt(t)*255);
  const color=new Float32Array(pos.length),ao=unpack(prim.attributes._LIGHT),metal=pm.metallicFactor??1,em=!!m.emissiveFactor,floor=m.name==='Polished terrazzo',map=mats[tex];
  const base=new Float32Array(pos.length);
  for(let i=0,j=0;i<pos.length;i+=3,j+=4){
   const spot=em||floor?0:poolAt(pos[i],pos[i+1],pos[i+2])*(.53+.47*Math.max(0,n[i+1]));
   const bounce=prim.material===18?.49*Math.max(0,n[i+2])*(.94+.3*Math.sin(pos[i]*1.6+pos[i+1])):0;
   let gain=em?1.4:((1-.25*metal)*.0085);
   for(let k=0;k<3;k++)base[i+k]=em?C[k]*gain:C[k]*(.034+ao[j+k]*gain+bounce)*(.44+1.12*spot)+spot*(7+metal*10)*(1-k*.065)
  }

  const full={arm:isArm(mesh),logo:projector(mesh,prim.material),pos,ix,uv,tex,color,base,metal,ao,n,em,proj:new Float32Array(pos.length),floor,map};
  // Only moving parts need their window-light response evaluated each frame.
  if(!em&&!full.arm&&!full.logo){
   full.spill=new Float32Array(pos.length/3);
   for(let i=0;i<pos.length;i+=3)full.spill[i/3]=windowSpill(pos,n,i,metal)
  }
  draws.push(full);
  if(full.logo||full.arm||ix.length<2200||tex>=0&&tex<6||mesh.name.includes('Signal A'))continue;
  // Spatial clustering gives camera moves a lighter mesh. The static view always uses every triangle.
  const grid=floor?4:mesh.name.includes('Shell')?5:mesh.name.includes('turntable')?28:20;
  const id=new Map(),count=pos.length/3,ids=new Uint32Array(count),links=new Uint32Array(count);
  let size=0;
  for(let i=0;i<count;i++){
   const j=i*3;
   let key=(Math.round(pos[j]*grid)*2048+Math.round(pos[j+1]*grid))*2048+Math.round(pos[j+2]*grid);
   let t=id.get(key);if(t===undefined){t=size++;id.set(key,t);links[t]=i}
   ids[i]=t;
  }
  const idx=new Uint32Array(ix.length);let ni=0;
  for(let i=0;i<ix.length;i+=3){
    const a=ids[ix[i]],b=ids[ix[i+1]],c=ids[ix[i+2]];
    if(a===b||b===c||a===c)continue;
    idx[ni++]=a;idx[ni++]=b;idx[ni++]=c;
  }
  function sub(arr,len){let a=new arr.constructor(size*len);for(let i=0;i<size;i++)for(let j=0;j<len;j++)a[i*len+j]=arr[links[i]*len+j];return a}
  full.lod={...full,spill:full.spill&&sub(full.spill,1),pos:sub(pos,3),n:sub(n,3),ix:idx.slice(0,ni),ao:sub(ao,4),base:sub(base,3),color:new Float32Array(size*3),proj:new Float32Array(size*3)};

 }
 draws.sort((a,b)=>+a.floor- +b.floor);
 const mirror=new OffscreenCanvas(1,1),mirror2=new OffscreenCanvas(1,1);
 const mc=mirror.getContext('2d'),mm=mirror2.getContext('2d',{willReadFrequently:true});
 const weather=prepareWeather(c=>new Uint32Array(c.getContext('2d').getImageData(0,0,stormW,stormH).data.buffer));
 let reflected,fw,fh,active,sign;
 let W,H,frame,buf,zbuf,focal,zNear=.058;
 function tri(ax,ay,az,bx,by,bz,cx,cy,cz,color,texture,uv,ia,ib,ic,floor){
  az=1/az;bz=1/bz;cz=1/cz;
  ax=W*.5+ax*az;bx=W*.5+bx*bz;cx=W*.5+cx*cz;
  ay=H*.5+ay*az;by=H*.5+by*bz;cy=H*.5+cy*cz;
  if(Math.max(ax,bx,cx)<0||Math.max(ay,by,cy)<0)return;
  let x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(W-1,Math.max(ax,bx,cx)|0);
  if(x0>x1)return;
  let y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(H-1,Math.max(ay,by,cy)|0);
  if(y0>y1)return;
  let d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(d)<.015)return;
  let a=(by-cy)/d,b=(cx-bx)/d,r=(cy-ay)/d,s=(ax-cx)/d;
  for(let y=y0;y<=y1;y++){
   let v=a*(x0-cx)+b*(y-cy),u=r*(x0-cx)+s*(y-cy),i=y*W+x0;
   for(let x=x0;x<=x1;x++,i++,v+=a,u+=r){
    if(v<-.000001||u<-.000001||v+u>1.000001)continue;
    let w=1-v-u,z=v*az+u*bz+w*cz;if(z<zbuf[i])continue;zbuf[i]=z;
    if(texture){
     let tx=(v*az*uv[ia*2]+u*bz*uv[ib*2]+w*cz*uv[ic*2])/z;
     let ty=(v*az*uv[ia*2+1]+u*bz*uv[ib*2+1]+w*cz*uv[ic*2+1])/z;
     const pixel=texture.data[(tx*(texture.w-1)|0)+(ty*(texture.h-1)|0)*texture.w];
     const gain=displayLight(active.tex,g);
     buf[i]=gain===1?pixel:pack(5+(pixel&255)*gain,6+((pixel>>8)&255)*gain,9+((pixel>>16)&255)*gain)
    }else{
     let A=ia*3,B=ib*3,C=ic*3,l=v*az/z,m=u*bz/z,k=1-l-m;
     let R=l*color[A]+m*color[B]+k*color[C],G=l*color[A+1]+m*color[B+1]+k*color[C+1],D=l*color[A+2]+m*color[B+2]+k*color[C+2];
     if(active.map){
      let P=active.pos,n=active.n,X=P[A]*l+P[B]*m+P[C]*k,Y=P[A+1]*l+P[B+1]*m+P[C+1]*k,Z=P[A+2]*l+P[B+2]*m+P[C+2]*k;
      let scale=floor?152:227,U=Math.abs(n[A])>.73?Z:X,T=Math.abs(n[A+1])>.73?Z:Y;
      let lum=active.map[(((U*scale|0)&511)+((T*scale|0)&511)*512)*4];
      let gain=.24+lum*.00345;
      R*=gain;G*=gain;D*=gain;
      if(floor&&reflected){
       let xx=clamp((x*fw/W)|0,0,fw-1),yy=clamp((y*fh/H+(lum-225)*.092)|0,0,fh-1);
       let q=(xx+fw*yy)*4,fc=.37+Math.max(0,.64-y/H)*.35;
       let opacity=fc*clamp((R+G+D)*.004,0,1);
       R=R*.81+reflected[q]*opacity;G=G*.81+reflected[q+1]*opacity;D=D*.81+reflected[q+2]*opacity
      }
     }
     if(floor){
      const P=active.pos,light=poolAt(P[A]*l+P[B]*m+P[C]*k,0,P[A+2]*l+P[B+2]*m+P[C+2]*k);
      R+=(R*1.3+10)*light;G+=(G*1.26+10)*light;D+=(D*1.18+9)*light
     }
     buf[i]=pack(R,G,D)
    }
   }
  }
 }
 function pass(inverse){
  sign=inverse?-1:1;
  const f=Math.min(inverse?(need?350:595):need?820:1792,Math.max(innerWidth,innerHeight)*Math.max(1.4,devicePixelRatio))/Math.max(innerWidth,innerHeight);
  if(inverse||W!==Math.round(innerWidth*f)||H!==Math.round(innerHeight*f)){
    W=Math.round(innerWidth*f);H=Math.round(innerHeight*f);if(!inverse){canvas.width=W;canvas.height=H}
    frame=out.createImageData(W,H);buf=new Uint32Array(frame.data.buffer);zbuf=new Float32Array(W*H)
  }
  buf.fill(0xff665246);zbuf.fill(0);
  const [X,Y,Z,t,p,F]=eye,ct=Math.cos(t),st=Math.sin(t),cp=Math.cos(p),sp=Math.sin(p);
  focal=.5*H/Math.tan(Math.min(91,F+Math.max(0,1.52-W/H)*36)*Math.PI/360);
  for(const full of draws){
   const d=need&&full.lod?full.lod:full;
   let {pos,proj:q,ix,uv,tex,color,floor,base,em,metal,ao,n}=d;active=d;
   if(inverse&&floor)continue;
   const grain=metal*.195+.008;
   for(let i=0;i<pos.length;i+=3){
    let x=pos[i]-X,y=sign*pos[i+1]-Y,z=pos[i+2]-Z,v=x*st-z*ct;
    q[i]=(ct*x+st*z)*focal;q[i+1]=(sp*v-cp*y)*focal;q[i+2]=cp*v+sp*y;
    let h=0;
    if(!em&&metal>.05&&q[i+2]>0){
      const nx=n[i],ny=n[i+1]*sign,nz=n[i+2],dist=1/Math.sqrt(x*x+y*y+z*z+.00001),dot=(nx*x+ny*y+nz*z)*2;
      const rx=(x-dot*nx)*dist,ry=(y-dot*ny)*dist,rz=(z-dot*nz)*dist;
      const sky=clamp((-rx-.42)*2.7,0,1)*clamp(1.3-Math.abs(ry-.05)*3.6,0,1);
      const edge=1-Math.abs(dot*dist*.5),lamp=Math.max(0,.998-22*((ry-.8)**2+(rz+.55)**2));
      h=(.16+.84*ao[(i/3)*4+3]/255)*grain*(32+54*ry+165*sky+205*lamp+140*edge**4+36*Math.cos(21*rx+4*ry)*Math.max(0,ry))*Math.min(1,.37+base[i]*.007)
    }
    const on=lights[zone(pos[i],pos[i+2])];
    const gain=em?on:floor?(.78+.22*lights[0]):(.48+.52*on);
    h*=.55+.45*on;
    if(flash&&!em)h+=flash*(d.spill?d.spill[i/3]:windowSpill(pos,n,i,metal));
    color[i]=Math.max(0,base[i]*gain+h*.89);color[i+1]=Math.max(0,base[i+1]*gain+h*.96);color[i+2]=Math.max(0,base[i+2]*gain+h*1.09)
   }
   let img=textures[tex];
   for(let j=0;j<ix.length;j+=3){
    let a=ix[j]*3,b=ix[j+1]*3,c=ix[j+2]*3;

    if(inverse&&pos[a+1]<.01&&pos[b+1]<.01&&pos[c+1]<.01)continue;
    if(q[a+2]<zNear&&q[b+2]<zNear&&q[c+2]<zNear)continue;
    if(q[a+2]<zNear||q[b+2]<zNear||q[c+2]<zNear){
     let prev=c,poly=[];
     for(let pt of [a,b,c]){
      let z1=q[prev+2],z2=q[pt+2];
      if((z1>=zNear)!=(z2>=zNear)){
       let u=(zNear-z1)/(z2-z1);
       poly.push([q[prev]+(q[pt]-q[prev])*u,q[prev+1]+(q[pt+1]-q[prev+1])*u,zNear])
      }
      if(z2>=zNear)poly.push([q[pt],q[pt+1],z2]);prev=pt
     }
     for(let k=2;k<poly.length;k++)tri(...poly[0],...poly[k-1],...poly[k],color,null,null,ix[j],ix[j+1],ix[j+2],floor);
    }else tri(q[a],q[a+1],q[a+2],q[b],q[b+1],q[b+2],q[c],q[c+1],q[c+2],color,img,uv,ix[j],ix[j+1],ix[j+2],floor)
   }
  }

  // Intersect sight lines with the sky plane only beyond the glass.
  const sky=weather[0],bolt=weather[1+strike];
  for(let y=0;y<H;y++){
   const v=(H*.5-y)/focal,forward=cp-v*sp,dy=(sp+v*cp)*sign;
   for(let x=0;x<W;x++){
    const u=(x-W*.5)/focal,dx=u*ct+forward*st;
    if(dx>=0)continue;
    const depth=(-13-X)/dx,i=y*W+x;
    if(zbuf[i]*depth>1)continue;
    const z=Z+depth*(u*st-forward*ct),height=Y*sign+depth*dy;
    const id=(clamp(1280-40*z,0,2559)|0)+(clamp(400-40*height,0,799)|0)*2560;
    const a=sky[id],b=bolt[id];
    buf[i]=pack((a&255)+(b&255)*flash,((a>>8)&255)+((b>>8)&255)*flash,((a>>16)&255)+((b>>16)&255)*flash)
   }
  }
  for(let k=0;k<arcs.length;k+=4){
   const x=arcs[k]-X,y=sign*arcs[k+1]-Y,z=arcs[k+2]-Z,v=x*st-z*ct,d=cp*v+sp*y;
   if(d<zNear)continue;
   const u=W*.5+focal*(ct*x+st*z)/d,b=H*.5+focal*(sp*v-cp*y)/d;
   const r=Math.min(42,Math.max(1.3,focal*arcs[k+3]/d));
   for(let j=Math.max(0,Math.floor(b-r));j<=Math.min(H-1,b+r);j++)
    for(let i=Math.max(0,Math.floor(u-r));i<=Math.min(W-1,u+r);i++){
     const id=j*W+i;if(zbuf[id]*d>1)continue;
     const q=((i-u)**2+(j-b)**2)/(r*r),p=buf[id];
     if(q<1)buf[id]=pack((p&255)+170*Math.exp(-24*q),((p>>8)&255)+220*Math.exp(-14*q),((p>>16)&255)+220*Math.exp(-6*q))
    }
  }
  if(inverse){
   fw=mirror.width=mirror2.width=W;fh=mirror.height=mirror2.height=H;mc.putImageData(frame,0,0);
   mm.filter='blur(3px)';mm.drawImage(mirror,0,0);reflected=mm.getImageData(0,0,W,H).data;
   W=H=0;return
  }
  // Half-resolution shaft sampling, clipped by the software depth buffer.
  const step=need?4:2;
  for(let y=0;y<H;y+=step){
   const v=(H*.5-y)/focal,forward=cp-v*sp,dy=sp+v*cp;
   for(let x=0;x<W;x+=step){
    const u=(x-W*.5)/focal,dx=u*ct+forward*st,dz=u*st-forward*ct;
    const depth=1/(zbuf[y*W+x]||.001);
    let warm=0,cool=0;
    for(const lamp of pools){
     const amount=shaftHaze(X,Y,Z,dx,dy,dz,depth,lamp);
     if(lamp[0]===0)cool+=amount;else warm+=amount
    }
    if(warm+cool<.002)continue;
    for(let j=y;j<Math.min(y+step,H);j++)for(let k=x;k<Math.min(x+step,W);k++){
     const idx=(j*W+k)*4,pixels=frame.data;
     pixels[idx]+=warm*112+cool*77;pixels[idx+1]+=warm*98+cool*92;pixels[idx+2]+=warm*78+cool*109
    }
   }
  }
  out.putImageData(frame,0,0)
  {
   out.save();out.globalCompositeOperation='screen';out.globalAlpha=.24;out.filter='brightness(65%) contrast(205%) blur(10px)';out.drawImage(canvas,0,0);out.restore();
  }
 }
 let old='';
 function draw(){
  for(const d of draws)if(d.arm){
   d.rest??=d.pos.slice();d.norm??=d.n.slice();
   const c=Math.cos(yaw),s=Math.sin(yaw);
   for(let i=0;i<d.pos.length;i+=3){
    const x=d.rest[i]-4.13,z=d.rest[i+2]-.43;
    if(d.rest[i+1]<.42||x*x+z*z>3.5)continue;
    d.pos[i]=4.13+c*x-s*z;d.pos[i+2]=.43+s*x+c*z;
    d.n[i]=c*d.norm[i]-s*d.norm[i+2];d.n[i+2]=s*d.norm[i]+c*d.norm[i+2]
   }
  }
  for(const d of draws)if(d.logo){
   d.rest??=d.pos.slice();d.norm??=d.n.slice();
   for(let i=0;i<d.pos.length;i+=3){
    const y=d.rest[i+1];if(y<.71)continue;
    const a=phase*speed(y),c=Math.cos(a),s=Math.sin(a),x=d.rest[i],z=d.rest[i+2];
    d.pos[i]=c*x-s*z;d.pos[i+2]=s*x+c*z;
    d.n[i]=c*d.norm[i]-s*d.norm[i+2];d.n[i+2]=s*d.norm[i]+c*d.norm[i+2]
   }
  }
  const key=phase+':'+yaw+':'+eye.join()+':'+innerWidth+':'+innerHeight+':'+lights.join()+':'+goldGain+':'+flash+':'+strike+':'+need;
  if(old!==key){old=key;pass(true)}
  pass(false)

 }
 startLoop(draw)
}
// Render both workstation interfaces once. The model originally used narrow inset images.
async function composeDesk(g,ab,start,slice){
 for(const mesh of g.meshes)for(const p of mesh.primitives){
  const tex=g.materials[p.material].pbrMetallicRoughness?.baseColorTexture;
  if(!tex)continue;
  const slot=g.textures[tex.index].source;
  if(slot!==4&&slot!==5)continue;
  const a=g.accessors[p.attributes.POSITION],v=g.bufferViews[a.bufferView];
  const xyz=new Float32Array(ab,start+(v.byteOffset||0)+(a.byteOffset||0),12);
  const ae=slot===5,cx=ae?-3.92:-5.45;
  for(let j=0;j<12;j+=3){
   xyz[j]=cx+(xyz[j]<(ae?-4.26:-5.79)?-.685:.685);
   xyz[j+1]=xyz[j+1]<1.684?1.299:2.069;
   xyz[j+2]=2.871
  }
  // Fit the supplied captures to the physical display without stretching.
  try {
   const response=await fetch(ae?'assets/after-effects.webp':'assets/resolve.webp');
   if(!response.ok)continue;
   const img=await createImageBitmap(await response.blob());
   const panel=new OffscreenCanvas(1280,720),c=panel.getContext('2d');
   const scale=Math.max(panel.width/img.width,panel.height/img.height);
   const w=img.width*scale,h=img.height*scale;
   c.drawImage(img,(panel.width-w)/2,(panel.height-h)/2,w,h);
   img.close();
   g.images[slot].cover=panel.transferToImageBitmap()
  }catch{ /* Keep the embedded display when the network is unavailable. */ }

 }
}

// TAIGA-ZOE's emblem, aligned to the workshop's vertical axis.
// Reuse the original letter's allocation, retaining the separate ring triangles.
function installEmblem(g,ab,start,model){
 const view=i=>{
  const a=g.accessors[i],v=g.bufferViews[a.bufferView];
  const T={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array}[a.componentType];
  return new T(ab,start+(v.byteOffset||0)+(a.byteOffset||0),a.count*({VEC3:3,VEC4:4,SCALAR:1}[a.type]))
 };
 const mesh=g.meshes.find(m=>m.name.includes('Signal A'));
 const body=mesh.primitives.find(p=>p.material===17);
 const count=3337,faces=11472,trim=1056;
 if(model.byteLength!==24*count+2*(faces+trim))throw Error('Invalid emblem');
 for(const m of g.meshes)for(const p of m.primitives){
  if(p===body||!projector(m,p.material))continue;
  const pos=view(p.attributes.POSITION),idx=view(p.indices);
  let end=0;
  for(let i=0;i<idx.length;i+=3){
   if(pos[3*idx[i]+1]>=1.16)continue;
   for(let k=0;k<3;k++)idx[end++]=idx[i+k]
  }
  g.accessors[p.indices].count=end
 }
 for(const [key,offset] of [['POSITION',0],['NORMAL',12*count]]){
  const id=body.attributes[key];
  view(id).set(new Float32Array(model,offset,count*3));
  g.accessors[id].count=count
 }
 const xyz=view(body.attributes.POSITION);
 for(let i=0;i<xyz.length;i+=3){
  xyz[i]*=.62;xyz[i+1]=1.2+(xyz[i+1]-1.2)*.62;xyz[i+2]*=.87
 }
 const light=view(body.attributes._LIGHT);
 for(let i=0;i<count;i++)light.set([156,149,145,244],4*i);
 const idx=view(body.indices);
 idx.set(new Uint16Array(model,count*24));
 const a=g.accessors[body.indices];a.count=faces;
 const edge=g.accessors.push({...a,byteOffset:(a.byteOffset||0)+faces*2,count:trim})-1;
 mesh.primitives.push({...body,material:15,indices:edge});
 // Reuse the outline on the back, with reversed normals and winding.
 function rear(id,data){
  const bufferView=g.bufferViews.push({data,byteLength:data.byteLength})-1;
  return g.accessors.push({...g.accessors[id],bufferView,byteOffset:0})-1
 }
 const back=xyz.slice(),normals=view(body.attributes.NORMAL).slice(),outline=idx.slice(faces,faces+trim);
 for(let i=2;i<back.length;i+=3){back[i]=-back[i]-.021;normals[i]*=-1}
 for(let i=0;i<outline.length;i+=3)[outline[i],outline[i+1]]=[outline[i+1],outline[i]];
 mesh.primitives.push({...body,material:15,indices:rear(edge,outline),attributes:{...body.attributes,POSITION:rear(body.attributes.POSITION,back),NORMAL:rear(body.attributes.NORMAL,normals)}})
}
// Bake the same foil artwork and unnumbered plates as the Work gallery.
async function mountCards(g){
 const load=async name=>{
  const r=await fetch('assets/'+name+'.webp');
  if(!r.ok)throw Error('Missing card artwork');
  return createImageBitmap(await r.blob())
 };
 const font=new FontFace('CardDisplay','url(assets/display.ttf)',{weight:'700'});
 const [gold]=await Promise.all([load('gold'),font.load().then(f=>self.fonts.add(f)).catch(()=>{})]);
 function face(i){
  const panel=new OffscreenCanvas(524,750),c=panel.getContext('2d');
  if(i!==4){drawCover(panel,i,'CardDisplay');return panel.transferToImageBitmap()}
  const special=true;c.drawImage(gold,0,0,524,750);
  function plate(x,y,w,h,points,colors){
   const grad=c.createLinearGradient(x,y,x+w,y+h);
   colors.forEach((color,n)=>grad.addColorStop(n/(colors.length-1),color));
   c.fillStyle=grad;c.beginPath();
   for(const [a,b] of points)c.lineTo(x+a*w,y+b*h);
   c.closePath();c.fill()
  }
  const y=special?644:638;
  plate(177,y,167,35,[[.13,0],[.87,0],[1,1],[0,1]],special?['#ca8513','#ffed97','#ffd052','#c88414']:['#858389','#dedcd7','#b7b6b4','#79787b']);
  c.fillStyle=special?'#865008':'#494650';
  c.fillRect(215,y+17,31,2);c.fillRect(276,y+17,31,2);
  c.translate(261,y+18);c.rotate(Math.PI/4);c.fillRect(-7,-7,14,14);
  return panel.transferToImageBitmap()
 }
 for(let i=0;i<4;i++)g.images[i].cover=face(i);
 // Share a side display's indices, normals and UVs, with a wider center panel.
 const source=g.meshes.find(m=>m.name==='Screen • food').primitives[0];
 const xyz=new Float32Array([-1.04,.835,-8.26,1.04,.835,-8.26,1.04,3.805,-8.26,-1.04,3.805,-8.26]);
 const bufferView=g.bufferViews.push({data:xyz,byteLength:xyz.byteLength})-1;
 const POSITION=g.accessors.push({bufferView,count:4,componentType:5126,type:'VEC3'})-1;
 g.goldSlot=g.images.push({cover:face(4)})-1;
 const index=g.textures.push({source:g.goldSlot})-1;
 const material=g.materials.push({name:'Gold edition',pbrMetallicRoughness:{baseColorTexture:{index}}})-1;
 g.meshes.push({name:'Best Work',primitives:[{...source,material,attributes:{...source.attributes,POSITION}}]});
 gold.close()
}
function displayLight(slot,g){return slot===g.goldSlot?goldGain:lights[slot<4?4+slot:1]}
async function init(){
 const emblem=fetch('assets/emblem.bin').then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()).catch(()=>null);

 const plates=fetch('assets/strikes.jpg').then(r=>r.blob()).then(b=>createImageBitmap(b)).catch(()=>null);


 
 const parts=await Promise.all([0,1,2].map(async i=>{
  const r=await fetch('assets/studio-hd-0'+i+'.bin',{priority:'low'});
  if(!r.ok)throw Error('Workshop asset '+r.status);
  return await r.arrayBuffer()
 }));
 strikes=await plates;
 const zipped=new Blob(parts);
 const ab=await new Response(zipped.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const jlen=new DataView(ab).getUint32(12,true),g=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,20,jlen))),start=28+jlen;
 const slice=v=>v.data||new Uint8Array(ab,start+(v.byteOffset||0),v.byteLength);
 await mountCards(g).catch(e=>console.warn('Using embedded screens',e));
 const model=await emblem;if(model)installEmblem(g,ab,start,model);
 await composeDesk(g,ab,start,slice);
 if(!gl)return software(g,ab,start,slice);
 try {
 function program(v,f){
  const p=gl.createProgram();
  for(const [src,type]of [[v,gl.VERTEX_SHADER],[f,gl.FRAGMENT_SHADER]]){
   const sh=gl.createShader(type);gl.shaderSource(sh,'#version 300 es\nprecision highp float;\n'+src);gl.compileShader(sh);
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(p,sh)
  }
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p
 }
 const prog=program(`
 layout(location=0) in vec3 P;layout(location=1) in vec3 N;layout(location=2) in vec2 T;
 uniform vec3 eye,F,U,R;uniform vec2 lens;uniform float mirror,turn,pointScale,spinAngle;
 layout(location=3) in vec4 Light;out vec4 illum;out vec3 p,n;out vec2 uv;
 void main(){
 illum=Light;p=P;n=N;uv=T;
 vec2 delta=P.xz-vec2(4.13,.43);
 if(turn!=0.&&P.y>=.42&&dot(delta,delta)<=3.5){
  mat2 rot=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
  p.xz=rot*delta+vec2(4.13,.43);n.xz=rot*N.xz;
 }
 if(spinAngle!=0.&&P.y>=.71){
  float k=P.y<.78?4.:P.y<.85?-5.:P.y<.96?6.:P.y<1.07?-4.:P.y<1.16?3.:1.;
  float a=spinAngle*k;
  mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
  p.xz=rot*P.xz;n.xz=rot*N.xz;
 }
 vec3 d=p*vec3(1.,mirror,1.)-eye;
 float z=dot(d,F);
 gl_PointSize=clamp(pointScale*T.x/max(.05,z),2.,84.);
 gl_Position=vec4(vec2(dot(d,R),dot(d,U))*lens,1.00023*z-.07001,z);
 }`,`
 in vec3 p,n;in vec2 uv;in vec4 illum;
 uniform vec3 eye,col,emit;
 uniform float metal,rough,mirror,flash;
 uniform int mode;
 uniform float cueLevel[8],screenGain,goldPhase;
 float zonePower(){
  if(p.z < -7. && abs(p.x)>1.7)return p.x<0.?(p.x< -4.32?cueLevel[4]:cueLevel[5]):(p.x<4.32?cueLevel[6]:cueLevel[7]);
  return p.x< -2.6?cueLevel[1]:p.x>2.6?(p.z>2.?cueLevel[2]:cueLevel[3]):cueLevel[0];
 }
 uniform sampler2D poster,reflection,normalMap,roughMap;uniform vec2 res;
 out vec4 frag;
 float spike(float d,float x){return 1./(1.+d*d*x);}
 // Integrate a soft cone along the camera ray up to its first surface.
 vec3 shaft(vec2 lamp,vec2 aim,vec2 size,float intensity,vec3 ray,float depth){
   vec2 slope=(aim-lamp)/3.75;
   vec2 o=(eye.xz-lamp-slope*(4.85-eye.y))/size;
   vec2 v=(ray.xz+slope*ray.y)/size;
   float speed2=dot(v,v)+.0001;
   float t=-dot(o,v)/speed2;
   float h=4.85-eye.y-ray.y*t;
   if(h<=0.||h>=4.85)return vec3(0.);
   bool ring=lamp.x==0.;
   float radius=(ring?.46:.14)+h*.17;
   vec2 q=(o+t*v)/radius;
   float d=dot(q,q);
   if(d>=1.)return vec3(0.);
   float len=radius*inversesqrt(speed2);
   float coverage=smoothstep(-len,len,depth-t)-smoothstep(-len,len,-t);
   float profile=(1.-d)*(1.-d)*(.65+.35/(1.+15.*d));
   float fade=smoothstep(0.,.20,h)*(1.-smoothstep(3.45,4.85,h));
   vec3 tint=ring?vec3(.30,.36,.43):vec3(.44,.385,.31);
   return tint*coverage*profile*intensity*fade/(1.+.53*h);
 }
 vec3 haze(){
   if(mirror<0.)return vec3(0.);
   float depth=length(p-eye);
   vec3 ray=(p-eye)/max(depth,.001),sum=vec3(0.);
   ${pools.map(([x,z,a,b,w,h,i],k)=>'sum+=cueLevel['+channels[k]+']*shaft(vec2('+x+','+z+'),vec2('+a+','+b+'),vec2('+w+','+h+'),'+i.toFixed(2)+',ray,depth);').join('\n   ')}
   return sum;
 }
 // Elliptical beams widen from the actual ceiling fixtures.
 vec3 downlight(vec2 lamp,vec2 aim,vec2 size,float intensity,vec3 N,vec3 V,float roughness,vec3 albedo,vec3 f0){
   float t=(4.85-p.y)/3.75;
   if(t<=0.)return vec3(0.);
   vec2 q=(p.xz-mix(lamp,aim,t))/(size*(.42+.58*t));
   float cone=1.-smoothstep(.08,1.,dot(q,q));
   vec3 L=normalize(vec3(lamp.x,4.85,lamp.y)-p);
   float diffuse=max(0.,dot(N,L));
   float shine=pow(max(0.,dot(N,normalize(L+V))),mix(95.,9.,roughness));
   vec3 tint=lamp.x==0.?vec3(.89,.95,1.):vec3(1.,.925,.835);
   return tint*cone*intensity*(albedo*(.22+.82*diffuse)+f0*(.13+1.55*shine)*diffuse);
 }
 vec3 filmic(vec3 x){
   vec3 v=x*(2.04*x+.06)/(x*(2.18*x+.61)+.17);
   return pow(clamp(v,0.,1.),vec3(.454545));
 }
 void main(){
  if(mode==6){
   vec2 q=2.*gl_PointCoord-1.;
   frag=vec4(vec3(.67,.86,1.)*exp(-dot(q,q)*vec3(24.,14.,6.)),1.);return;
  }
  if(mode==5){
   vec2 skyUV=vec2(.5-p.z/64.,.5-p.y/20.);
   frag=vec4(texture(poster,skyUV).rgb+flash*texture(normalMap,skyUV).rgb,1.);return;
  }
  if(mirror<0.&&p.y<.01)discard;
  if(mode==2){
   vec3 card=texture(poster,uv).rgb;
   if(goldPhase>=0.){
    float d=abs(uv.x+.45*uv.y-(goldPhase*4.4-.25));
    card+=(1.-smoothstep(0.,.12,d))*vec3(.33,.27,.15);
   }
   frag=vec4(mix(vec3(.02,.024,.035),card,screenGain),1.);return;
  }
  if(mode==3){frag=vec4(vec3(.14,.195,.245)+haze(),1.);return;}
  vec3 N=normalize(n),V=normalize(eye*vec3(1.,mirror,1.)-p);
  if(dot(N,V)<0.)N=-N;
  vec3 tangent=normalize(cross(abs(N.y)>.76?vec3(0,0,1):vec3(0,1,0),N));
  vec3 B=cross(N,tangent);
  vec3 body=col;
  float r=rough;
  if(mode==1||mode==4){
   vec2 st=abs(N.y)>.72?p.xz:(abs(N.x)>.72?p.zy:p.xy);
   st*=mode==1||metal<.12?.282:.832;
   vec3 pattern=texture(poster,st).rgb;
   vec3 micro=texture(normalMap,st).xyz*2.-1.;
   N=normalize(N+(micro.x*tangent+micro.y*B)*.45);
   body*=pattern*pattern*1.164;
   r=clamp(rough*texture(roughMap,st).g,.104,.9);
  }
  vec3 D=reflect(-V,N);
  float nov=clamp(dot(N,V),0.,1.);
  vec3 power=3.84*illum.rgb*illum.rgb;
  float ao=illum.w;
  vec3 lit=body*(.76*power+.025)*(.94-.49*metal);
  vec3 spec=mix(vec3(.045),body,metal);
  vec3 F=spec+(1.-spec)*pow(1.-nov,5.);
  float sky=smoothstep(.43,.87,-D.x)*(1.-smoothstep(.23,.69,abs(D.y-.022)));
  vec3 env=mix(vec3(.022,.024,.033),vec3(.4,.42,.47),smoothstep(-.42,.9,D.y));
  env+=vec3(1.01,1.34,1.71)*sky;
  env+=vec3(.98,.88,.79)*spike(D.y-.55,85.)*spike(D.x-.66,23.);
  float falloff=clamp(.068+ao*ao*.84,0.,1.);
  float glint=1./(.024+r*r);
  float reflectionSpread=max(.04,r*.53);
  vec3 wOrigin=eye*vec3(1.,mirror,1.);
  if(D.y>0.){
   vec2 ceilHit=p.xz+D.xz*(5.18-p.y)/D.y;
   float ring=abs(length(ceilHit)-2.0);
   vec2 lamp=mod(ceilHit+vec2(2.6,1.5),vec2(5.2,3.))-vec2(2.6,1.5);
   env+=vec3(.81,.92,1.)*spike(ring,7.*glint)*min(5.,glint*.34);
   env+=vec3(1.,.79,.56)*spike(length(lamp),3.*glint)*min(4.,glint*.34);
  }
  if(col.r>.66&&col.g<.43&&col.b<.09)lit+=body*(.41+.08*sin(p.x*1.6+p.y))*max(0.,N.z);
  float radius=length(p.xz);
  env+=vec3(.65,.024,.011)*spike(radius-1.13,4.)*spike(p.y-.6,7.);
  lit+=F*env*falloff*(1.-r*.63);
  if(mode==1){
    vec2 coord=gl_FragCoord.xy/res;
    vec3 refl=textureLod(reflection,clamp(coord+N.xz*.035,.012,.988),1.15+5.55*r).rgb;
    lit=lit*(.7-.16*pow(1.-nov,3.))+refl*refl*(.135+.265*pow(1.-nov,2.))*ao;
  }
  lit+=cueLevel[0]*vec3(.6,.022,.01)*exp(-6.*abs(radius-2.87)-5.*abs(p.y-.21));
  lit+=cueLevel[0]*vec3(.32,.017,.01)*exp(-2.2*radius-2.8*abs(p.y-.6));
  float centerlight=exp(-3.5*abs(radius-1.1)-5.6*abs(p.y-.54));
  lit+=cueLevel[0]*vec3(.27,.13,.13)*centerlight;
  vec3 beams=vec3(0.);
  ${pools.map(([x,z,a,b,w,h,i],k)=>'beams+=cueLevel['+channels[k]+']*downlight(vec2('+x+','+z+'),vec2('+a+','+b+'),vec2('+w+','+h+'),'+i.toFixed(2)+',N,V,r,body,spec);').join('\n  ')}
  vec3 windowDir=normalize(vec3(-13.,4.,0.)-p);
  float reach=clamp((11.-p.x)/18.,.09,1.);
  float sheen=pow(max(0.,dot(D,windowDir)),9.);
  vec3 spill=flash*reach*vec3(.38,.58,1.)*(.16+.84*falloff)*
   (body*(.14+.82*max(0.,dot(N,windowDir)))+F*(sky*.7+sheen*1.25)+.028);
  vec3 rgb=filmic(((.145+.1*cueLevel[0])*lit+spill+beams*(.27+1.02*falloff))*1.19);
  if(length(emit)>.01)rgb=pow(emit,vec3(.46))*1.29*zonePower();
  frag=vec4(rgb+haze()*(1.-rgb),1.);
 }
`);
 const u=name=>gl.getUniformLocation(prog,name);
 gl.useProgram(prog);gl.uniform1i(u('poster'),0);gl.uniform1i(u('reflection'),1);gl.uniform1i(u('normalMap'),2);gl.uniform1i(u('roughMap'),3);
 let images=[],draws=[];
 function tex(t,img){
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  for(const v of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,v,gl.CLAMP_TO_EDGE)
 }
 for(let im of g.images){
  let t=gl.createTexture(),img=im.cover||await createImageBitmap(new Blob([slice(g.bufferViews[im.bufferView])],{type:im.mimeType}));tex(t,img);if(images.length>=6||images.length<4){if(images.length>=6&&images.length!==g.goldSlot)
   for(const v of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,v,gl.REPEAT);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
  }images.push(t);img.close()
 }
 replaceMedia=(slot,v)=>tex(images[slot],fit(v));
 for(const mesh of g.meshes)for(const prim of mesh.primitives){
  let m=g.materials[prim.material],pm=m.pbrMetallicRoughness||{},vao=gl.createVertexArray();gl.bindVertexArray(vao);
  function buf(idx,target){
    const a=g.accessors[idx],v=g.bufferViews[a.bufferView];
    gl.bindBuffer(target,gl.createBuffer());gl.bufferData(target,slice(v),gl.STATIC_DRAW);return a
  }
  for(let [i,key] of ['POSITION','NORMAL','TEXCOORD_0','_LIGHT'].entries()){
    if(prim.attributes[key]===undefined)continue;
    let a=buf(prim.attributes[key],gl.ARRAY_BUFFER);gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,i===3?4:i===2?2:3,a.componentType,!!a.normalized,g.bufferViews[a.bufferView].byteStride||0,a.byteOffset||0)
  }
  let a=buf(prim.indices,gl.ELEMENT_ARRAY_BUFFER),t=pm.baseColorTexture?images[g.textures[pm.baseColorTexture.index].source]:null;
  let mode=m.name==='Polished terrazzo'?1:m.name==='Ocean'?3:pm.metallicRoughnessTexture?4:t?2:0;
  draws.push({arm:isArm(mesh),logo:projector(mesh,prim.material),vao,a,m,pm,t,mode});
 }
 const sparks=gl.createVertexArray(),particles=gl.createBuffer();
 gl.bindVertexArray(sparks);gl.bindBuffer(gl.ARRAY_BUFFER,particles);
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0);
 gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,1,gl.FLOAT,false,16,12);
 const skyVAO=gl.createVertexArray();
 gl.bindVertexArray(skyVAO);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-13,-20,-70,-13,20,-70,-13,-20,70,-13,20,70]),gl.STATIC_DRAW);
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
 const weather=prepareWeather(c=>{const t=gl.createTexture();tex(t,c);return t});
 const fb=gl.createFramebuffer(),mirror=gl.createTexture(),depth=gl.createRenderbuffer();
 let W,H;
 function resize(){
 const s=Math.min(1.6,devicePixelRatio,1850/Math.max(innerWidth,innerHeight));W=canvas.width=Math.round(innerWidth*s);H=canvas.height=Math.round(innerHeight*s);
 gl.bindTexture(gl.TEXTURE_2D,mirror);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W>>1,H>>1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,mirror,0);
 gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,W>>1,H>>1);
 gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 gl.uniform2f(u('res'),W,H)
 }
 gl.enable(gl.DEPTH_TEST);gl.clearColor(.03,.045,.08,1);
 function draw(){
 if(W===undefined||W!==Math.round(innerWidth*Math.min(1.6,devicePixelRatio,1850/Math.max(innerWidth,innerHeight)))||H!==Math.round(innerHeight*Math.min(1.6,devicePixelRatio,1850/Math.max(innerWidth,innerHeight))))resize();
 let [x,y,z,t,p,f]=eye,sy=Math.sin(t),cy=Math.cos(t),sp=Math.sin(p),cp=Math.cos(p);
 gl.uniform3f(u('eye'),x,y,z);gl.uniform3f(u('F'),sy*cp,sp,-cy*cp);gl.uniform3f(u('U'),-sy*sp,cp,cy*sp);gl.uniform3f(u('R'),cy,0,sy);
 let lens=1/Math.tan(Math.min(91,f+Math.max(0,1.52-W/H)*36)*Math.PI/360);gl.uniform2f(u('lens'),lens*H/W,lens);
 const night=weather[0],bolt=weather[1+strike];
 gl.uniform1fv(u('cueLevel[0]'),lights);
 gl.uniform1f(u('flash'),flash);
 if(arcs.length){
  gl.bindBuffer(gl.ARRAY_BUFFER,particles);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arcs),gl.DYNAMIC_DRAW)
 }
 for(let sign of [-1,1]){
 gl.uniform1f(u('pointScale'),0);gl.uniform1f(u('spinAngle'),0);gl.uniform1f(u('turn'),0);
 gl.uniform1f(u('mirror'),sign);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,sign===1?mirror:images[0]);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,images[0]);
 gl.bindFramebuffer(gl.FRAMEBUFFER,sign===1?null:fb);gl.viewport(0,0,sign===1?W:W>>1,sign===1?H:H>>1);
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.uniform1i(u('mode'),5);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,night);
 gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,bolt);
 gl.bindVertexArray(skyVAO);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
 for(const {arm,logo,vao,a,m,pm,t,mode} of draws){
   gl.uniform1f(u('spinAngle'),logo?phase:0);
   gl.uniform1f(u('turn'),arm?yaw:0);
   if(mode===1&&sign===-1)continue;
   gl.uniform3fv(u('col'),(pm.baseColorFactor||[1,1,1,1]).slice(0,3));gl.uniform3fv(u('emit'),m.emissiveFactor||[0,0,0]);
   gl.uniform1f(u('rough'),pm.roughnessFactor??1);gl.uniform1f(u('metal'),pm.metallicFactor??1);gl.uniform1i(u('mode'),mode);
   let src=pm.baseColorTexture?g.textures[pm.baseColorTexture.index].source:0;
   if(mode===2){gl.uniform1f(u('screenGain'),displayLight(src,g));gl.uniform1f(u('goldPhase'),src===g.goldSlot?(phase*3/(2*Math.PI))%1:-1)}
   gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,images[src+2]||images[0]);
   gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,images[src+1]||images[0]);
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t||images[0]);
   gl.bindVertexArray(vao);gl.drawElements(gl.TRIANGLES,a.count,a.componentType,a.byteOffset||0)
 }
 if(arcs.length){
  gl.uniform1f(u('spinAngle'),0);gl.uniform1f(u('turn'),0);gl.uniform1i(u('mode'),6);
  gl.uniform1f(u('pointScale'),lens*(sign===1?H:H>>1));
  gl.bindVertexArray(sparks);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
  gl.drawArrays(gl.POINTS,0,arcs.length/4);
  gl.disable(gl.BLEND);gl.depthMask(true)
 }
 if(sign===-1){gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,mirror);gl.generateMipmap(gl.TEXTURE_2D)}
 }
 }
 startLoop(draw)

 }catch(error){
   canvas=new OffscreenCanvas(1,1);gl=null;
   return software(g,ab,start,slice)
 }
}
