import {makeTimelines} from './timelines.js?v=3';
import {level,LAST,lampOn} from './activation.js?v=2';
import {guideMesh} from './guide.js?v=4';
// CPU depth-buffer renderer for devices without WebGL 2.
export function software(canvas,meta,buf,getCamera,reduced,status,session){
 const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Canvas rendering is unavailable.');
 const groups=meta.meshes.map(m=>{
  const raw=new DataView(buf,m.vo,m.vc*10),pos=new Float32Array(m.vc*3),light=new Float32Array(m.vc),ix=new Uint32Array(m.ic),view=new DataView(buf,m.io,m.ic*4);
  const palette=new Uint32Array(256);
  for(let i=0;i<256;i++){
   const a=i/255, rgb=m.color.map((c,k)=>{
    let v=m.emit>0?c*(m.emit*.58+.10):c*[1,.75,.47][k]*(.028+a*.99);
    v*=.87; v=(v*(2.51*v+.03))/(v*(2.43*v+.59)+.14);
    return Math.min(255,Math.max(0,Math.round(255*Math.pow(v,1/2.2))))});
   palette[i]=(0xff000000|rgb[2]<<16|rgb[1]<<8|rgb[0])>>>0
  }
  for(let i=0;i<m.vc;i++){const off=i*10,j=i*3;for(let k=0;k<3;k++)pos[j+k]=raw.getInt16(off+2*k,true)/1024;const baked=raw.getUint8(off+9)/255,nx=raw.getInt8(off+6)/127,ny=raw.getInt8(off+7)/127,nz=raw.getInt8(off+8)/127;
   const x=pos[j],y=pos[j+1],z=pos[j+2],dx=Math.round((x+9)/4.5)*4.5-9-x,dy=Math.round((y+8)/6)*6-8-y,dz=7.54-z;
   const dist=Math.hypot(dx,dy,dz),facing=Math.max(0,(dx*nx+dy*ny+dz*nz)/Math.max(.1,dist));
   const diffuse=Math.pow(Math.max(.015,baked),1.25)*.88+.12*facing*5/(dist+3);
   light[i]=Math.max(0,Math.min(255,Math.round(diffuse*255)))}
  for(let i=0;i<m.ic;i++)ix[i]=view.getUint32(i*4,true);
  return {...m,pos,light,ix,palette,q:new Float32Array(m.vc*3)}
 });
 const screens=makeTimelines(reduced.matches,.65,session);
 let last=0,prev='',frame,W,H,pixels,depth,background,guideDepth;
 function draw(now){requestAnimationFrame(draw);if(document.hidden||session.suspended||now-last<45)return;
  const {current,moving}=getCamera(Math.min(.12,(now-last)/1000));last=now;
  const cssW=canvas.clientWidth,cssH=canvas.clientHeight,ratio=cssW/cssH,scale=Math.min(1,(moving?720:1280)/Math.max(cssW,cssH));
  const w=Math.max(1,Math.round(cssW*scale)),h=Math.max(1,Math.round(cssH*scale)),key=current.map(x=>x.toFixed(3)).join(',')+w+','+h+','+session.power;
  const changed=key!==prev;if(!changed&&reduced.matches&&!session.dirty)return;prev=key;session.dirty=false;
  if(W!==w||H!==h){W=canvas.width=w;H=canvas.height=h;frame=ctx.createImageData(W,H);pixels=new Uint32Array(frame.data.buffer);depth=new Float32Array(W*H);background=new Uint32Array(W*H);guideDepth=new Float32Array(W*H)}
  const [ex,ey,ez,a,b,l]=current,sa=Math.sin(a),ca=Math.cos(a),sb=Math.sin(b),cb=Math.cos(b);
  const f=(36/l)*.5,horizontal=Math.max(f,f/Math.max(.75,ratio)),vertical=Math.max(horizontal/ratio,.36),lens=.5*H/vertical;
  if(changed){pixels.fill(0xff020202);depth.fill(0);
  for(const g of groups){let {pos,q,ix,light,palette}=g;
   for(let j=0;j<pos.length;j+=3){const x=pos[j]-ex,y=pos[j+1]-ey,z=pos[j+2]-ez,forward=x*sa+y*ca,dist=forward*cb+z*sb;
    q[j]=W*.5+lens*(x*ca-y*sa)/Math.max(.07,dist);q[j+1]=H*.5-lens*(z*cb-forward*sb)/Math.max(.07,dist);q[j+2]=dist>.075?1/dist:0}
   for(let t=0;t<ix.length;t+=3){
    const ia=ix[t],ib=ix[t+1],ic=ix[t+2],A=ia*3,B=ib*3,C=ic*3,az=q[A+2],bz=q[B+2],cz=q[C+2];if(Math.min(az,bz,cz)<=0)continue;
    const ax=q[A],ay=q[A+1],bx=q[B],by=q[B+1],cx=q[C],cy=q[C+1];
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(W-1,Math.floor(Math.max(ax,bx,cx))),y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(H-1,Math.floor(Math.max(ay,by,cy)));
    if(x1<x0||y1<y0)continue;
    const den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(den)<.0001)continue;
    const dim=session.power===0?0:(session.power>=LAST||session.power>=20&&g.emit===0)?1:Math.pow(level(session.power,(pos[A]+pos[B]+pos[C])/3,(pos[A+1]+pos[B+1]+pos[C+1])/3,(pos[A+2]+pos[B+2]+pos[C+2])/3,g.emit>0),.62);
    const ustep=(by-cy)/den,vstep=(cy-ay)/den,la=light[ia],lb=light[ib],lc=light[ic];
    for(let y=y0;y<=y1;y++){let u=((by-cy)*(x0-cx)+(cx-bx)*(y-cy))/den,v=((cy-ay)*(x0-cx)+(ax-cx)*(y-cy))/den,k=y*W+x0;
     for(let x=x0;x<=x1;x++,k++,u+=ustep,v+=vstep){if(u<0||v<0||u+v>1)continue;const w=1-u-v,z=u*az+v*bz+w*cz;if(z<=depth[k])continue;depth[k]=z;const col=palette[Math.min(255,Math.max(0,Math.round((u*az*la+v*bz*lb+w*cz*lc)/z)))];pixels[k]=dim===1?col:(0xff000000|Math.round((col>>>16&255)*dim)<<16|Math.round((col>>>8&255)*dim)<<8|Math.round((col&255)*dim))>>>0}
    }
   }
  }
  if(session.power>0){
   // Low-resolution, depth-aware volumetric shafts. Rays end at the solid
   // geometry, and only active overhead lights scatter into the atmosphere.
   const gap=8,gw=Math.ceil(W/gap)+1,gh=Math.ceil(H/gap)+1,fog=new Float32Array(gw*gh);
   for(let yy=0;yy<gh;yy++)for(let xx=0;xx<gw;xx++){
    const px=Math.min(W-1,xx*gap),py=Math.min(H-1,yy*gap),z=depth[py*W+px];if(z<=0)continue;
    const u=(px-W*.5)/lens,v=(H*.5-py)/lens,dx=sa*(cb-v*sb)+ca*u,dy=ca*(cb-v*sb)-sa*u,dz=sb+cb*v;
    const d=1/z;let sum=0;
    for(let i=0;i<8;i++){const t=d*(i+.5)/8,X=ex+dx*t,Y=ey+dy*t,Z=ez+dz*t,LX=Math.max(-9,Math.min(9,Math.round(X/4.5)*4.5)),LY=Math.max(-8,Math.min(10,Math.round((Y+8)/6)*6-8)),D=7.54-Z;if(D<0||!lampOn(session.power,LX,LY))continue;const c=Math.hypot(X-LX,Y-LY)/(.77+D*.33);sum+=Math.pow(Math.max(0,1-c*c),2)*Math.exp(-D*.10)}
    fog[yy*gw+xx]=Math.min(.19,sum*d*.0033);
   }
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,gx=x/gap,gy=y/gap,a=Math.floor(gx),b=Math.floor(gy),u=gx-a,v=gy-b,q=b*gw+a,f=(fog[q]*(1-u)+fog[q+1]*u)*(1-v)+(fog[q+gw]*(1-u)+fog[q+gw+1]*u)*v;if(f<.001)continue;const c=pixels[i];pixels[i]=(0xff000000|Math.min(255,(c>>>16&255)+Math.round(f*90))<<16|Math.min(255,(c>>>8&255)+Math.round(f*175))<<8|Math.min(255,(c&255)+Math.round(f*255)))>>>0}
  }
  background.set(pixels);
  }else pixels.set(background);
  // Project only the animated screens over the cached room. This leaves the
  // expensive rasterizer idle while the camera is stationary. Per-pixel depth
  // tests keep the displays behind the desk, columns and any intervening furniture.
  for(const d of screens){
   if(ey>=d.y||session.power<d.stage)continue;
   const corners=[];
   for(const wx of [d.x-d.w/2,d.x+d.w/2])for(const wz of [d.z-d.h/2,d.z+d.h/2]){
    const x=wx-ex,y=d.y-ey,z=wz-ez,front=x*sa+y*ca,dist=front*cb+z*sb;
    if(dist<=.075){corners.length=0;break}
    corners.push([W*.5+lens*(x*ca-y*sa)/dist,H*.5-lens*(z*cb-front*sb)/dist]);
   }
   if(corners.length!==4)continue;
   const x0=Math.max(0,Math.floor(Math.min(...corners.map(v=>v[0])))),x1=Math.min(W-1,Math.ceil(Math.max(...corners.map(v=>v[0]))));
   const y0=Math.max(0,Math.floor(Math.min(...corners.map(v=>v[1])))),y1=Math.min(H-1,Math.ceil(Math.max(...corners.map(v=>v[1]))));
   if(x1<=x0||y1<=y0)continue;
   d.paint(now/1000);const tex=new Uint32Array(d.ctx.getImageData(0,0,d.width,d.height).data.buffer);
   for(let py=y0;py<=y1;py++){
    const v=(H*.5-py)/lens,rayZ=sb+cb*v,rayY0=ca*(cb-sb*v),rayX0=sa*(cb-sb*v);
    for(let px=x0;px<=x1;px++){
     const u=(px-W*.5)/lens,rayY=rayY0-sa*u;if(rayY<=0)continue;
     const t=(d.y-ey)/rayY;if(t<=.075||1/t<=depth[py*W+px])continue;
     const tx=(ex+t*(rayX0+ca*u)-d.x)/d.w+.5,ty=.5-(ez+t*rayZ-d.z)/d.h;
     if(tx<0||tx>=1||ty<0||ty>=1)continue;
     const color=tex[Math.floor(ty*d.height)*d.width+Math.floor(tx*d.width)];
     if((color>>>24)>=128)pixels[py*W+px]=color;
    }
   }
  }
  const mesh=guideMesh(session,now/1000,[ex,ey,ez],true);
  if(mesh.length){
   guideDepth.fill(0);
   const project=i=>{const x=mesh[i]-ex,y=mesh[i+1]-ey,z=mesh[i+2]-ez,forward=x*sa+y*ca,dist=forward*cb+z*sb;return [W*.5+lens*(x*ca-y*sa)/Math.max(.075,dist),H*.5-lens*(z*cb-forward*sb)/Math.max(.075,dist),dist>.075?1/dist:0]};
   for(let j=0;j<mesh.length;j+=18){
    const [ax,ay,az]=project(j),[bx,by,bz]=project(j+6),[cx,cy,cz]=project(j+12);if(Math.min(az,bz,cz)<=0)continue;
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(W-1,Math.floor(Math.max(ax,bx,cx))),y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(H-1,Math.floor(Math.max(ay,by,cy)));
    if(x1<x0||y1<y0)continue;const den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(den)<.0001)continue;
    const du=(by-cy)/den,dv=(cy-ay)/den,scan=.94+.06*Math.sin(mesh[j+2]*175);
    const r=Math.round(Math.min(1,mesh[j+3]*scan)*255),g=Math.round(Math.min(1,mesh[j+4]*scan)*255),b=Math.round(Math.min(1,mesh[j+5]*scan)*255),color=(0xff000000|b<<16|g<<8|r)>>>0;
    for(let y=y0;y<=y1;y++){let u=((by-cy)*(x0-cx)+(cx-bx)*(y-cy))/den,v=((cy-ay)*(x0-cx)+(ax-cx)*(y-cy))/den,k=y*W+x0;
     for(let x=x0;x<=x1;x++,k++,u+=du,v+=dv){if(u<0||v<0||u+v>1)continue;const z=u*az+v*bz+(1-u-v)*cz;if(z>depth[k]&&z>guideDepth[k]){guideDepth[k]=z;pixels[k]=color}}
    }
   }
  }
  ctx.putImageData(frame,0,0);status.hidden=true;
 }
 requestAnimationFrame(draw);
}
