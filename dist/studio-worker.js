
'use strict';
const fit=x=>x,clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
let canvas,gl,eye,need,innerWidth,innerHeight,devicePixelRatio,replaceMedia,paint;
function startLoop(render){paint=render;postMessage({status:'ready',gpu:!!gl})}
self.onmessage=async ({data})=>{
 try{
  if(data.start){
   canvas=new OffscreenCanvas(1,1);
   gl=canvas.getContext('webgl2',{antialias:true,alpha:false});
   await init();return
  }
  eye=data.eye;need=data.moving;innerWidth=data.w;innerHeight=data.h;devicePixelRatio=data.dpr;
  paint();
  const frame=canvas.transferToImageBitmap();
  postMessage({frame},[frame]);
 }catch(e){postMessage({status:'error',message:e.message})}
};
// Software depth-buffer renderer for browsers with hardware graphics disabled.
async function software(g,ab,start,slice){
 const c=new OffscreenCanvas(1,1),ctx=c.getContext('2d',{willReadFrequently:true}),out=canvas.getContext('2d',{alpha:false});
 const draws=[],textures=[];
 c.width=384;c.height=576;
 const unpack=i=>{
  const a=g.accessors[i],v=g.bufferViews[a.bufferView],Ty=({5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array})[a.componentType];
  return new Ty(ab,start+(v.byteOffset||0)+(a.byteOffset||0),a.count*({SCALAR:1,VEC3:3,VEC4:4,VEC2:2}[a.type]))
 };
 replaceMedia=(i,img)=>{const w=c.width=i>=4?1280:384,h=c.height=i>=4?720:576;ctx.drawImage(img,0,0,w,h);textures[i]={w,h,data:new Uint32Array(ctx.getImageData(0,0,w,h).data.buffer)}};

 let mats=[];
 for(const [i,im] of g.images.entries()){
  if(i>=6&&(i-6)%3!==0)continue;
  const img=im.cover||await createImageBitmap(new Blob([slice(g.bufferViews[im.bufferView])],{type:im.mimeType}));
  if(i<6)replaceMedia(i,img);
  else{c.width=c.height=512;ctx.drawImage(img,0,0);mats[i]=ctx.getImageData(0,0,512,512).data;c.width=384;c.height=576}
  img.close()
 }
 function pack(r,g,b){return (255<<24)|(Math.min(255,b)<<16)|(Math.min(255,g)<<8)|Math.min(255,r)}
 for(const mesh of g.meshes)for(const prim of mesh.primitives){
  const m=g.materials[prim.material],pm=m.pbrMetallicRoughness||{},tex=pm.baseColorTexture?g.textures[pm.baseColorTexture.index].source:-1;
  const pos=unpack(prim.attributes.POSITION),n=unpack(prim.attributes.NORMAL),ix=unpack(prim.indices),uv=tex<0||tex>=6?null:unpack(prim.attributes.TEXCOORD_0);

  const C=(m.emissiveFactor||pm.baseColorFactor||[1,1,1]).map(t=>Math.sqrt(t)*255);
  const color=new Float32Array(pos.length),ao=unpack(prim.attributes._LIGHT),metal=pm.metallicFactor??1,em=!!m.emissiveFactor,floor=m.name==='Polished terrazzo',map=mats[tex];
  const base=new Float32Array(pos.length);
  for(let i=0,j=0;i<pos.length;i+=3,j+=4){
   const bounce=prim.material===18?.49*Math.max(0,n[i+2])*(.94+.3*Math.sin(pos[i]*1.6+pos[i+1])):0;
   let gain=em?1.4:((1-.25*metal)*.0085);
   for(let k=0;k<3;k++)base[i+k]=em?C[k]*gain:C[k]*(.034+ao[j+k]*gain+bounce)
  }

  const full={pos,ix,uv,tex,color,base,metal,ao,n,em,proj:new Float32Array(pos.length),floor,map};
  draws.push(full);
  if(ix.length<2200||tex>=0&&tex<6||mesh.name.includes('Signal A'))continue;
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
  full.lod={...full,pos:sub(pos,3),n:sub(n,3),ix:idx.slice(0,ni),ao:sub(ao,4),base:sub(base,3),color:new Float32Array(size*3),proj:new Float32Array(size*3)};

 }
 draws.sort((a,b)=>+a.floor- +b.floor);
 const mirror=new OffscreenCanvas(1,1),mirror2=new OffscreenCanvas(1,1);
 const mc=mirror.getContext('2d'),mm=mirror2.getContext('2d',{willReadFrequently:true});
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
     buf[i]=texture.data[(tx*(texture.w-1)|0)+(ty*(texture.h-1)|0)*texture.w]
    }else{
     let A=ia*3,B=ib*3,C=ic*3,l=v*az/z,m=u*bz/z,k=1-l-m;
     let R=l*color[A]+m*color[B]+k*color[C],G=l*color[A+1]+m*color[B+1]+k*color[C+1],D=l*color[A+2]+m*color[B+2]+k*color[C+2];
     if(active.map&&!need){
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
     buf[i]=pack(R,G,D)
    }
   }
  }
 }
 function pass(inverse){
  sign=inverse?-1:1;
  const f=Math.min(inverse?595:need?900:1792,Math.max(innerWidth,innerHeight)*Math.max(1.4,devicePixelRatio))/Math.max(innerWidth,innerHeight);
  if(inverse||W!==Math.round(innerWidth*f)||H!==Math.round(innerHeight*f)){
    W=Math.round(innerWidth*f);H=Math.round(innerHeight*f);if(!inverse){canvas.width=W;canvas.height=H}
    frame=out.createImageData(W,H);buf=new Uint32Array(frame.data.buffer);zbuf=new Float32Array(W*H)
  }
  buf.fill(0xffecd4bf);zbuf.fill(0);
  const [X,Y,Z,t,p,F]=eye,ct=Math.cos(t),st=Math.sin(t),cp=Math.cos(p),sp=Math.sin(p);
  focal=.5*H/Math.tan(Math.min(91,F+Math.max(0,1.52-W/H)*36)*Math.PI/360);
  for(const full of draws){
   const d=need&&full.lod?full.lod:full;
   let {pos,proj:q,ix,uv,tex,color,floor,base,em,metal,ao,n}=d;active=d;
   if(inverse&&floor)continue;
   const grain=metal*.38+.014;
   for(let i=0;i<pos.length;i+=3){
    let x=pos[i]-X,y=sign*pos[i+1]-Y,z=pos[i+2]-Z,v=x*st-z*ct;
    q[i]=(ct*x+st*z)*focal;q[i+1]=(sp*v-cp*y)*focal;q[i+2]=cp*v+sp*y;
    let h=0;
    if(!need&&!em&&metal>.05&&q[i+2]>0){
      const nx=n[i],ny=n[i+1]*sign,nz=n[i+2],dist=1/Math.sqrt(x*x+y*y+z*z+.00001),dot=(nx*x+ny*y+nz*z)*2;
      const rx=(x-dot*nx)*dist,ry=(y-dot*ny)*dist,rz=(z-dot*nz)*dist;
      const sky=clamp((-rx-.42)*2.7,0,1)*clamp(1.3-Math.abs(ry-.05)*3.6,0,1);
      const edge=1-Math.abs(dot*dist*.5),lamp=Math.max(0,.998-22*((ry-.8)**2+(rz+.55)**2));
      h=(.16+.84*ao[(i/3)*4+3]/255)*grain*(32+54*ry+165*sky+205*lamp+140*edge**4+36*Math.cos(21*rx+4*ry)*Math.max(0,ry))*Math.min(1,.37+base[i]*.007)
    }
    color[i]=Math.max(0,base[i]+h*.89);color[i+1]=Math.max(0,base[i+1]+h*.96);color[i+2]=Math.max(0,base[i+2]+h*1.09)
   }
   let img=tex<6?textures[tex]:null;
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

  if(inverse){
   fw=mirror.width=mirror2.width=W;fh=mirror.height=mirror2.height=H;mc.putImageData(frame,0,0);
   mm.filter='blur(3px)';mm.drawImage(mirror,0,0);reflected=mm.getImageData(0,0,W,H).data;
   W=H=0;return
  }
  out.putImageData(frame,0,0)
  if(!need){
   out.save();out.globalCompositeOperation='screen';out.globalAlpha=.24;out.filter='brightness(65%) contrast(205%) blur(10px)';out.drawImage(canvas,0,0);out.restore();
  }
 }
 let old='';
 function draw(){
  if(!need&&old!==eye.join()+innerWidth+innerHeight){old=eye.join()+innerWidth+innerHeight;pass(true)}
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
   xyz[j]=cx+(xyz[j]<(ae?-4.26:-5.79)?-.68:.68);
   xyz[j+2]=2.871
  }
  const panel=new OffscreenCanvas(1280,720),c=panel.getContext('2d');
  const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
  const label=(s,x,y,size=15,col='#dce0e5')=>{c.fillStyle=col;c.font='500 '+size+'px sans-serif';c.fillText(s,x,y)};
  const line=(x,y,X,Y,col,w=1)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()};
  const accent=ae?'#a7a0ff':'#fc644b',bg=ae?'#28282c':'#20232a';
  rect(0,0,1280,720,'#0c0d10');rect(0,0,1280,45,'#18191e');
  label(ae?'After Effects':'DaVinci Resolve',15,30,23,ae?'#c8c1ff':'#ffffff');
  label(ae?'File     Edit     Composition     Layer     Effect     Animation     View     Window':'File     Edit     Trim     Timeline     Clip     Mark     View     Playback     Fusion',229,28);
  label('ASHUTOSH   /   '+(ae?'Motion':'Edit'),1062,29,17);
  for(const [x,w,name] of [[0,242,ae?'Project':'Media Pool'],[246,776,ae?'Composition     /     Signal':'Timeline 01     /     Culinary'],[1026,254,ae?'Effects & Presets':'Inspector']]){
   rect(x,48,w,393,bg);label(name,x+13,71,17);rect(x+13,79,91,2,accent)
  }
  rect(250,86,768,313,'#090a0d');
  if(ae){
   const glow=c.createRadialGradient(675,222,1,641,238,287);
   glow.addColorStop(0,'#6421ba');glow.addColorStop(1,'#100a28');rect(355,86,558,313,glow);
   c.save();c.beginPath();c.rect(355,86,558,313);c.clip();
   for(let i=0;i<32;i++){
    c.beginPath();c.ellipse(630,241,214-i*2,52+i*1.5,-.72+i*.041,0,Math.PI*2);
    c.strokeStyle='hsla('+(182+i*5)+',100%,70%,.76)';c.lineWidth=2;c.stroke()
   }
   c.font='bold 74px sans-serif';c.textAlign='center';c.fillStyle='#fff';c.fillText('SIGNAL',634,266);
   c.strokeStyle='#74d9ff';c.strokeRect(471,198,326,85);
   for(let x of [471,634,797])for(let y of [198,283])rect(x-4,y-4,8,8,'#8de6ff');
   c.restore();
   ['Signal','Type • master','Orbit paths','Gradient field','Light sweep','Background'].forEach((s,i)=>{
    rect(14,105+i*34,17,17,['#9977ff','#f88788','#55cfde'][i%3]);label(s,44,120+i*34,17)
   });
   for(let i=0;i<6;i++)rect(16+i*35,348,32,38,'hsl('+(180+i*22)+',78%,65%)')
  }else{
   const photos=await Promise.all([0,1,2,3].map(async i=>{
    const im=g.images[i];return createImageBitmap(new Blob([slice(g.bufferViews[im.bufferView])],{type:im.mimeType}))
   }));
   photos.forEach((img,i)=>{const x=10+i%2*114,y=96+Math.floor(i/2)*135;
    c.drawImage(img,0,img.height*.22,img.width,img.width*.8,x,y,106,86);label('A00'+(i+1)+'.mov',x,y+108,14)
   });
   c.drawImage(photos[0],0,photos[0].height*.28,photos[0].width,photos[0].width*.56,355,86,558,313);
   photos.forEach(img=>img.close());
   label('Smart bins',12,402);label('Master  /  Selects',12,426)
  }
  label('00:00:06:12',266,425,17,accent);label('◀◀       ◀       ▶       ▶▶',545,425,17);label('Full       100%',899,425);
  const props=ae?['Animation Presets','Blur & Sharpen','Channel','Color Correction','Distort','Generate','   Gradient Ramp','   Stroke','Stylize','   Glow']:['Transform','Zoom','Position','Rotation Angle','Anchor Point','Pitch','Yaw','Cropping','Dynamic Zoom','Composite'];
  props.forEach((s,i)=>{const y=107+i*33;label('›  '+s,1038,y);if(!ae){label(i===1?'1.250':'0.000',1191,y,14,'#b0cdee');rect(1040,y+9,207,2,'#3c4149')}});
  rect(0,446,1280,232,bg);label(ae?'Signal   /   Layers':'Timeline 01',12,470,18);label('00:00:06:12',146,470,17,accent);
  for(let i=0;i<100;i++){let x=294+i*9.7;rect(x,479,1,i%10?4:10,'#85858b');if(!(i%10))label('0:'+String(i/5).padStart(2,'0'),x,470,13)}
  const tracks=ae?['Title • Signal','Orbit paths','Light sweep','Gradient field','Background']:['V3     Titles','V2     Cutaways','V1     Master','A1     Dialogue','A2     Atmosphere'];
  tracks.forEach((name,i)=>{
   const y=491+i*37;rect(0,y,1280,34,'#34363c');label('●    ◇     '+name,12,y+23,16);
   if(ae){
    rect(294+i*33,y+2,951-i*57,29,['#bd6773','#6d9bbd','#9474cc','#47a6a0','#866881'][i]);
    for(let j=0;j<5;j++){c.save();c.translate(468+j*141+i*17,y+16);c.rotate(.785);rect(-5,-5,10,10,'#f8e4a6');c.restore()}
   }else{
    for(let j=0;j<6;j++){
     if(i<2&&(j+i)%3===0)continue;
     const x=294+j*162+(i%2)*47;
     rect(x,y+1,158,31,['#aa6596','#5682c6','#4673ad','#288465','#27756a'][i]);
     if(i<3)label(i?'A00'+(j+1)+'.mov':'Text+',x+5,y+18,12,'#fff');
     else for(let k=0;k<156;k+=2){let a=2+11*Math.abs(Math.sin(k*23+i)*Math.cos(k*.13+j));rect(x+k,y+16-a,1,a*2,'#97e6ba')}
    }
   }
  });
  rect(609,477,3,201,accent);rect(603,476,15,10,accent);
  label(ae?'Project       Composition       Render Queue':'Media          Cut          Edit          Fusion          Color          Fairlight          Deliver',ae?420:290,705,17);
  g.images[slot].cover=panel.transferToImageBitmap()
 }
}

async function init(){

 
 const parts=await Promise.all([0,1,2].map(async i=>{
  const r=await fetch('assets/studio-hd-0'+i+'.bin',{priority:'low'});
  if(!r.ok)throw Error('Workshop asset '+r.status);
  return await r.arrayBuffer()
 }));
 const zipped=new Blob(parts);
 const ab=await new Response(zipped.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const jlen=new DataView(ab).getUint32(12,true),g=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,20,jlen))),start=28+jlen;
 const slice=v=>new Uint8Array(ab,start+(v.byteOffset||0),v.byteLength);
 // Compose the category art once, directly on the four wall meshes.
 await Promise.all(g.images.slice(0,4).map(async(im,i)=>{
  const panel=new OffscreenCanvas(384,576),c=panel.getContext('2d');
  let img;
  try{
   const response=await fetch('assets/cover-'+i+'.jpg');
   if(!response.ok)throw Error('Cover unavailable');
   img=await createImageBitmap(await response.blob())
  }catch{
   img=await createImageBitmap(new Blob([slice(g.bufferViews[im.bufferView])],{type:im.mimeType}))
  }
  const scale=Math.max(384/img.width,576/img.height);
  c.drawImage(img,(384-img.width*scale)/2,(576-img.height*scale)/2,img.width*scale,img.height*scale);
  img.close();
  const shade=c.createLinearGradient(0,370,0,576);
  shade.addColorStop(0,'rgba(4,5,9,0)');shade.addColorStop(1,'rgba(4,5,9,.97)');
  c.fillStyle=shade;c.fillRect(0,370,384,206);
  c.fillStyle='#b71920';c.fillRect(0,0,102,112);
  c.fillStyle='#fff';c.textAlign='center';c.font='bold 90px sans-serif';c.fillText(String(i+1),51,88);
  c.textAlign='left';c.font='bold 40px sans-serif';
  c.fillText(['FOOD & BEVERAGE','HOSPITALITY','INTERIORS','REAL ESTATE'][i],18,544,348);
  im.cover=panel.transferToImageBitmap()
 }));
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
 uniform vec3 eye,F,U,R;uniform vec2 lens;uniform float mirror;
 layout(location=3) in vec4 Light;out vec4 illum;out vec3 p,n;out vec2 uv;
 void main(){
 illum=Light;p=P;n=N;uv=T;vec3 d=P*vec3(1.,mirror,1.)-eye;
 float z=dot(d,F);
 gl_Position=vec4(vec2(dot(d,R),dot(d,U))*lens,1.00023*z-.07001,z);
 }`,`
 in vec3 p,n;in vec2 uv;in vec4 illum;
 uniform vec3 eye,col,emit;
 uniform float metal,rough,mirror;
 uniform int mode;
 uniform sampler2D poster,reflection,normalMap,roughMap;uniform vec2 res;
 out vec4 frag;
 float spike(float d,float x){return 1./(1.+d*d*x);}
 vec3 filmic(vec3 x){
   vec3 v=x*(2.04*x+.06)/(x*(2.18*x+.61)+.17);
   return pow(clamp(v,0.,1.),vec3(.454545));
 }
 void main(){
  if(mirror<0.&&p.y<.01)discard;
  if(mode==2){frag=vec4(texture(poster,uv).rgb,1.);return;}
  if(mode==3){frag=vec4(.39,.555,.646,1.);return;}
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
  lit+=vec3(.6,.022,.01)*exp(-6.*abs(radius-2.87)-5.*abs(p.y-.21));
  lit+=vec3(.32,.017,.01)*exp(-2.2*radius-2.8*abs(p.y-.6));
  float centerlight=exp(-3.5*abs(radius-1.1)-5.6*abs(p.y-.54));
  lit+=vec3(.27,.13,.13)*centerlight;
  vec3 rgb=filmic(lit*1.19);
  if(length(emit)>.01)rgb=pow(emit,vec3(.46))*1.29;
  frag=vec4(rgb,1.);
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
  let t=gl.createTexture(),img=im.cover||await createImageBitmap(new Blob([slice(g.bufferViews[im.bufferView])],{type:im.mimeType}));tex(t,img);if(images.length>=6){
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
  draws.push({vao,a,m,pm,t,mode});
 }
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
 gl.enable(gl.DEPTH_TEST);gl.clearColor(.771,.852,.939,1);
 function draw(){
 if(W===undefined||W!==Math.round(innerWidth*Math.min(1.6,devicePixelRatio,1850/Math.max(innerWidth,innerHeight)))||H!==Math.round(innerHeight*Math.min(1.6,devicePixelRatio,1850/Math.max(innerWidth,innerHeight))))resize();
 let [x,y,z,t,p,f]=eye,sy=Math.sin(t),cy=Math.cos(t),sp=Math.sin(p),cp=Math.cos(p);
 gl.uniform3f(u('eye'),x,y,z);gl.uniform3f(u('F'),sy*cp,sp,-cy*cp);gl.uniform3f(u('U'),-sy*sp,cp,cy*sp);gl.uniform3f(u('R'),cy,0,sy);
 let lens=1/Math.tan(Math.min(91,f+Math.max(0,1.52-W/H)*36)*Math.PI/360);gl.uniform2f(u('lens'),lens*H/W,lens);
 for(let sign of [-1,1]){
 gl.uniform1f(u('mirror'),sign);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,sign===1?mirror:images[0]);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,images[0]);
 gl.bindFramebuffer(gl.FRAMEBUFFER,sign===1?null:fb);gl.viewport(0,0,sign===1?W:W>>1,sign===1?H:H>>1);
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 for(const {vao,a,m,pm,t,mode} of draws){
   if(mode===1&&sign===-1)continue;
   gl.uniform3fv(u('col'),(pm.baseColorFactor||[1,1,1,1]).slice(0,3));gl.uniform3fv(u('emit'),m.emissiveFactor||[0,0,0]);
   gl.uniform1f(u('rough'),pm.roughnessFactor??1);gl.uniform1f(u('metal'),pm.metallicFactor??1);gl.uniform1i(u('mode'),mode);
   let src=pm.baseColorTexture?g.textures[pm.baseColorTexture.index].source:0;
   gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,images[src+2]||images[0]);
   gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,images[src+1]||images[0]);
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t||images[0]);
   gl.bindVertexArray(vao);gl.drawElements(gl.TRIANGLES,a.count,a.componentType,a.byteOffset||0)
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
