import {LAST} from './activation.js?v=2';
// Real-time skinning of the creator-supplied Miss Minutes rig. Pose matrices
// sampled from its original animation are interpolated, then applied to the
// weighted rest mesh. No sprite, video or substitute model is used.
let model=null,loading=null;
export function loadGuide(){
 if(loading)return loading;
 loading=Promise.all([fetch(new URL('minutes/model.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('Model metadata unavailable');return r.json()}),fetch(new URL('minutes/model.bin',import.meta.url)).then(async r=>{if(!r.ok)throw Error('Model data unavailable');return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()})]).then(([m,b])=>{
  const read=(name,Type)=>new Type(b,...m.layout[name]);
  model={...m,p:read('positions',Float32Array),w:read('weights',Float32Array),j:read('joints',Uint8Array),i:read('triangles',Uint16Array),c:read('colors',Uint8Array),a:read('poses',Float32Array),v:new Float32Array(m.vertices*3)};
  return model;
 });return loading;
}
export const home=[4.95,-2.55,.4];
const stations={0:home,1:home,2:[-5,5.33,.22],3:[0,8.72,.22],4:[-5,-1.25,.22],5:[5,-1.25,.22],6:[5,5.33,.22],7:home};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const TAU=2*Math.PI;
function platform(power){
 const points=[], [x,y]=home;
 const tri=(a,b,c,col)=>{for(const p of [a,b,c])points.push(p[0]+x,p[1]+y,p[2],...col)};
 const cyl=(r0,r1,z0,z1,col)=>{for(let i=0;i<48;i++){const a=i*TAU/48,b=(i+1)*TAU/48,p=[r0*Math.cos(a),r0*Math.sin(a),z0],q=[r0*Math.cos(b),r0*Math.sin(b),z0],r=[r1*Math.cos(b),r1*Math.sin(b),z1],s=[r1*Math.cos(a),r1*Math.sin(a),z1];const shade=.76+.24*Math.cos(a+.7)**2,c=col.map(v=>v*shade);tri(p,q,r,c);tri(p,r,s,c);tri([0,0,z1],s,r,col)}};
 const enabled=power>=LAST,amber=enabled?[.98,.66,.25]:[.19,.11,.045];
 cyl(1.29,1.25,.03,.13,[.24,.19,.14]);cyl(1.22,1.20,.13,.25,[.13,.12,.09]);
 cyl(1.20,1.20,.22,.265,amber);cyl(1.16,1.11,.265,.36,[.34,.25,.14]);cyl(1.09,1.06,.36,.39,[.18,.15,.11]);
 // Concentric inset brass rings inside the floor-mounted projection plinth.
 for(const [radius,width] of [[.95,.018],[.79,.012]])for(let i=0;i<64;i++){let a=i*TAU/64,b=(i+1)*TAU/64;const p=(r,t)=>[r*Math.cos(t),r*Math.sin(t),.395];tri(p(radius,a),p(radius,b),p(radius-width,b),amber);tri(p(radius,a),p(radius-width,b),p(radius-width,a),amber)}
 return new Float32Array(points);
}
let platformOn,platformOff,cache=null,key='';
export function guideMesh(session,time,eye,low=false){
 const base=session.power===0||session.external?new Float32Array():session.power>=LAST?(platformOn??=platform(LAST)):(platformOff??=platform(0));
 if(!model||session.power<LAST||!session.guide)return base;
 const loc=session.external?[0,0,0]:stations[session.station]||home, m=model;
 // Hold the original rest pose occasionally, use its supplied 29-frame
 // animation for greeting/talking, and loop gently with mirrored time.
 const t=session.reduced?0:time,active=session.speaking||session.mode==='wave'||session.mode==='point';
 const phase=(t*(active?.95:.36))%2,frame=(phase<1?phase:2-phase)*(m.frames-1),f0=Math.floor(frame),f1=Math.min(m.frames-1,f0+1),mix=frame-f0;
 const yaw=clamp(Math.atan2(eye[0]-loc[0],loc[1]-eye[1]),-1.1,1.1);
 const k=[session.external,session.station,Math.round(frame*5),Math.round(yaw*80),Math.min(13,Math.round((performance.now()-session.materialized)/40)),session.mode].join('/');
 // Skin at a controlled cadence; the result is reused if the clock sample is unchanged.
 if(k===key&&cache)return cache;key=k;
 const birth=session.reduced?1:clamp((performance.now()-session.materialized)/500,0,1);
 const scale=(session.external?2.38:session.station>=2&&session.station<=6?1.24:1.92)/(m.bounds[1][2]-m.bounds[0][2])*(.88+.12*birth),cs=Math.cos(yaw),sn=Math.sin(yaw),zmin=m.bounds[0][2],bob=session.reduced?0:.035*Math.sin(t*2.4);
 const n=m.bones*12,a=m.a,p=m.p,v=m.v,j=m.j,w=m.w;
 const mat=new Float32Array(n);for(let i=0;i<n;i++)mat[i]=a[f0*n+i]+(a[f1*n+i]-a[f0*n+i])*mix;
 for(let i=0;i<m.vertices;i++){const q=i*3,b=i*4,X=p[q],Y=p[q+1],Z=p[q+2];let x=0,y=0,z=0;
  for(let k=0;k<4;k++){const wt=w[b+k];if(!wt)continue;const o=j[b+k]*12;x+=wt*(mat[o]*X+mat[o+1]*Y+mat[o+2]*Z+mat[o+3]);y+=wt*(mat[o+4]*X+mat[o+5]*Y+mat[o+6]*Z+mat[o+7]);z+=wt*(mat[o+8]*X+mat[o+9]*Y+mat[o+10]*Z+mat[o+11])}
  // Curve the lip line on the supplied rig, leaving the cheeks and eyes intact.
  if(z>2.06&&z<2.18&&Math.abs(x+.05)<.3&&y>-.13&&y<.21)
   z+=.085*Math.pow((x+.05)/.26,2)-.028;
  v[q]=loc[0]+scale*(x*cs-y*sn);v[q+1]=loc[1]+scale*(x*sn+y*cs);v[q+2]=loc[2]+scale*(z-zmin)+bob;
 }
 const out=new Float32Array(base.length+m.triangles*18);out.set(base);let o=base.length;
 for(let i=0;i<m.i.length;i+=3){const a=m.i[i]*3,b=m.i[i+1]*3,c=m.i[i+2]*3,ux=v[b]-v[a],uy=v[b+1]-v[a+1],uz=v[b+2]-v[a+2],vx=v[c]-v[a],vy=v[c+1]-v[a+1],vz=v[c+2]-v[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
  const light=.92+.055*Math.max(0,Math.min(1,(v[a+2]-loc[2])/2.38));
  // The supplied skin is a compact atlas. Preserve its per-face pigment.
  const red=m.c[i]/255*light,green=m.c[i+1]/255*light,blue=m.c[i+2]/255*light;
  for(const q of [a,b,c]){out[o++]=v[q];out[o++]=v[q+1];out[o++]=v[q+2];out[o++]=red;out[o++]=green;out[o++]=blue}
 }
 cache=out;return out;
}
