// Original articulated orange mechanical clock guide. Every part is real 3D
// geometry, assembled from parametric meshes; joints and expressions are animated.
const TAU=2*Math.PI,add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.max(.00001,Math.hypot(...a)));
const colors={case:[.75,.27,.035],rim:[1,.57,.16],face:[1,.70,.29],hands:[.21,.09,.025],cream:[1,.91,.68],eye:[.13,.065,.028],shoe:[.65,.28,.055],joint:[.42,.13,.035]};
const shapes={};
function sphere(n=16,m=9){
 const triangles=[];
 const at=(i,j)=>{const phi=Math.PI*j/m,t=TAU*i/n;return [Math.sin(phi)*Math.cos(t),Math.sin(phi)*Math.sin(t),Math.cos(phi)]};
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=at(i,j),b=at(i+1,j),c=at(i+1,j+1),d=at(i,j+1);if(j)triangles.push([a,b,d]);if(j<m-1)triangles.push([b,c,d])}return triangles;
}
shapes.round=sphere(16,9);shapes.small=sphere(10,6);shapes.low=sphere(8,5);shapes.roundLow=sphere(12,7);
function tube(n=12){const a=[];for(let i=0;i<n;i++){const t=i*TAU/n,u=(i+1)*TAU/n,p=[Math.cos(t),Math.sin(t),0],q=[Math.cos(u),Math.sin(u),0],r=[q[0],q[1],1],s=[p[0],p[1],1];a.push([p,q,r],[p,r,s],[[0,0,0],q,p],[[0,0,1],s,r])}return a}
shapes.tube=tube();
const staticMeshes=new Map();
const stations={0:[0,-1.02,1.64],1:[0,-1.02,1.64],2:[-5.0,5.33,.22],3:[0,8.72,.22],4:[-5.0,1.0,.22],5:[5.0,1.0,.22],6:[5.0,5.33,.22]};
export function guideMesh(session,time,eye,low=false){
 if(session.power<13||!session.guide)return new Float32Array();
 const t=session.reduced?0:time,mode=session.mode||'idle',loc=stations[session.station]||stations[0],speak=Boolean(session.speaking);
 const birth= Math.max(0,Math.min(1,(performance.now()-(session.materialized||0))/600));
 const scale=session.reduced?1:.38+.62*(birth*birth*(3-2*birth));
 const bob=session.reduced?0:.026*Math.sin(t*2.2)+(mode==='jump'?Math.abs(Math.sin(t*4))*.13:0);
 const yaw=Math.atan2(eye[0]-loc[0],loc[1]-eye[1]),cs=Math.cos(yaw),sn=Math.sin(yaw);
 const w=p=>[loc[0]+(p[0]*cs-p[1]*sn)*scale,loc[1]+(p[0]*sn+p[1]*cs)*scale,loc[2]+p[2]*scale+bob];
 let out=[];const light=unit([-.4,-.8,1.4]);
 function emit(tris,map,col){
  for(const tri of tris){const p=tri.map(map),n=unit(cross(sub(p[1],p[0]),sub(p[2],p[0]))),g=.66+.34*Math.abs(dot(n,light));for(const v of p)out.push(v[0],v[1],v[2],col[0]*g,col[1]*g,col[2]*g)}
 }
 function ell(c,r,col,mesh=shapes.small){if(low)mesh=mesh===shapes.round?shapes.roundLow:shapes.low;emit(mesh,v=>add(c,v.map((a,i)=>a*r[i])),col)}
 function rod(a,b,r,col){const delta=sub(b,a),n=unit(delta),X=unit(cross(n,Math.abs(n[2])>.86?[0,1,0]:[0,0,1])),Y=cross(n,X);emit(shapes.tube,v=>add(a,add(add(mul(X,v[0]*r),mul(Y,v[1]*r)),mul(delta,v[2]))),col)}
 function torus(c,R,r,col){const tris=[],n=low?20:32,m=low?6:8,at=(i,j)=>{let a=TAU*i/n,b=TAU*j/m;return [c[0]+(R+r*Math.cos(b))*Math.cos(a),c[1]+r*Math.sin(b),c[2]+(R+r*Math.cos(b))*Math.sin(a)]};for(let i=0;i<n;i++)for(let j=0;j<m;j++){let a=at(i,j),b=at(i+1,j),c=at(i+1,j+1),d=at(i,j+1);tris.push([a,b,c],[a,c,d])}emit(tris,v=>v,col)}
 const z=1.02;
 const cached=staticMeshes.get(low);
 if(!cached){ell([0,0,z],[.54,.18,.54],colors.case,shapes.round);
 ell([0,-.126,z],[.47,.095,.47],colors.face,shapes.round);
 torus([0,-.14,z],.486,.053,colors.rim);
 // Twelve embossed brass minute marks; two clock hands sit behind the face's eyes.
 for(let i=0;i<12;i++){const a=i*TAU/12,sp=[Math.sin(a),0,Math.cos(a)];rod(add([0,-.218,z],mul(sp,.382)),add([0,-.218,z],mul(sp,i%3===0?.438:.419)),i%3===0?.016:.010,colors.hands)}
 staticMeshes.set(low,new Float32Array(out));out=[];}
 const hand=t*.55;rod([0,-.228,z+.026],[.19*Math.sin(hand),-.228,z+.026+.19*Math.cos(hand)],.014,colors.hands);
 rod([0,-.226,z+.026],[-.125,-.226,z+.17],.023,colors.hands);
 ell([0,-.246,z+.026],[.033,.02,.033],colors.rim);
 const blink=!session.reduced&&((t+1.4)%4.7<.13),eyeHeight=blink?.018:.102;
 for(const s of [-1,1]){
  ell([s*.155,-.224,z+.18],[.100,.045,eyeHeight],colors.cream);
  ell([s*.155+.012*Math.sin(t),-.268,z+.176],[.037,.018,blink?.013:.056],colors.eye);
  rod([s*.155-.07,-.22,z+.312],[s*.155+.07,-.22,z+.30+(mode==='think'?.05:0)],.016,colors.hands)
 }
 if(speak){ell([0,-.224,z-.195],[.106,.035,.036+.047*Math.abs(Math.sin(t*14))],colors.eye);ell([0,-.253,z-.18],[.067,.01,.016],colors.cream)}
 else {const p=[[-.122,-.232,z-.15],[-.065,-.246,z-.208],[0,-.25,z-.224],[.065,-.246,z-.208],[.122,-.232,z-.15]];for(let i=0;i<p.length-1;i++)rod(p[i],p[i+1],.022,colors.hands)}
 // Small hinged arms, gloves and legs. Different gestures blend with idle sway.
 for(const s of [-1,1]){
  const a=[s*.49,0,.98],elbow=[s*.66,-.02,.78],wrist=[s*.72,-.095,.61+.025*Math.sin(t*2+s)];
  if((mode==='wave'||speak)&&s===1){elbow[2]=1.19;wrist[0]=.70+.065*Math.sin(t*7);wrist[2]=1.44+.045*Math.sin(t*7)}
  if(mode==='point'&&s===1){elbow[0]=.77;elbow[2]=1.04;wrist[0]=1.03;wrist[2]=1.12}
  if(mode==='think'&&s===1){elbow[2]=.86;wrist[0]=.24;wrist[2]=.82;wrist[1]=-.26}
  rod(a,elbow,.05,colors.joint);ell(elbow,[.062,.06,.062],colors.rim);rod(elbow,wrist,.042,colors.joint);ell(wrist,[.102,.065,.114],colors.cream);
  ell(add(wrist,[s*.074,0,.036]),[.04,.05,.06],colors.cream);
  const hip=[s*.22,0,.56],knee=[s*.24,.012,.32],ankle=[s*.25,-.04,.135];
  if(mode==='walk'){knee[1]+=.07*Math.sin(t*6+s);ankle[1]+=.12*Math.sin(t*6+s)}
  rod(hip,knee,.052,colors.joint);ell(knee,[.065,.061,.065],colors.rim);rod(knee,ankle,.046,colors.joint);
  ell([ankle[0],ankle[1]-.06,.091],[.14,.22,.092],colors.shoe);
 }
 const base=staticMeshes.get(low),result=new Float32Array(base.length+out.length);result.set(base);result.set(out,base.length);
 for(let i=0;i<result.length;i+=6){const x=result[i],y=result[i+1],z=result[i+2];result[i]=loc[0]+(x*cs-y*sn)*scale;result[i+1]=loc[1]+(x*sn+y*cs)*scale;result[i+2]=loc[2]+z*scale+bob}
 return result;
}
