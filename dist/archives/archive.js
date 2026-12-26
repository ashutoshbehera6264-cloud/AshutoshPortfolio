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
const vertex=`#version 300 es
precision highp float;
layout(location=0)in vec3 position;layout(location=1)in vec3 normal;layout(location=2)in float baked;
uniform vec3 eye,F,R,U;uniform vec2 lens;out vec3 p,n;out float ao;
void main(){p=position/1024.;n=normal;ao=baked;vec3 d=p-eye;float z=dot(d,F);gl_Position=vec4(dot(d,R)*lens.x,dot(d,U)*lens.y,z*1.001-.14,z);}`;
const fragment=`#version 300 es
precision highp float;in vec3 p,n;in float ao;out vec4 frag;
uniform vec3 base,eye;uniform float rough,metal,emission,kind;
float hash(vec3 a){a=fract(a*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 N=normalize(n),V=normalize(eye-p);float grain=noise(p*68.);
vec3 c=base;
if(kind==1.){float w=noise(p*vec3(31.,25.,1.5));c*=.66+.52*w+.09*sin(90.*p.x+7.*w);}
if(kind==2.){c*=.72+.45*noise(p*9.)+.16*grain;}
if(kind==3.)c*=.91+.12*noise(p*vec3(42.,3.,26.));
float diff=.27+ao*2.05;vec3 color=c*vec3(1.32,1.04,.73)*diff;
for(int i=0;i<5;i++){vec3 l=vec3(float(i-2)*4.5,2.,7.5);vec3 L=normalize(l-p),H=normalize(V+L);float dist=length(l-p);float s=pow(max(0.,dot(N,H)),mix(92.,6.,rough));color+=vec3(1.0,.67,.31)*s*(.11+.7*metal)*ao*(7./(5.+dist*dist));}
float fres=pow(1.-max(0.,dot(N,V)),4.);
color+=fres*vec3(.11,.061,.026)*ao*(.25+metal);
if(emission>0.)color=c*(1.+min(3.,emission))*.75;
color=color/(1.+color*.52);
frag=vec4(pow(max(color,vec3(0)),vec3(1./2.2)),1.);}`;
function compile(type,src){let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
async function run(){
 const meta=await fetch('room.json').then(r=>{if(!r.ok)throw Error('Missing room');return r.json()});
 const parts=await Promise.all(meta.parts.map(p=>fetch(p).then(r=>{if(!r.ok)throw Error('Room asset unavailable');return r.arrayBuffer()})));
 const buf=await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();if(buf.byteLength!==meta.bytes)throw Error('Room asset incomplete');
 if(!gl){
  const {software}=await import('./software.js');
  software(canvas,meta,buf,dt=>{
   current=current.map((v,i)=>reduced.matches?target[i]:v+(target[i]-v)*(1-Math.exp(-dt*5.7)));
   return {current,moving:current.some((v,i)=>Math.abs(v-target[i])>.002)}
  },reduced,status);
  return
 }
 const program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
 const draws=meta.meshes.map(m=>{let vao=gl.createVertexArray(),v=gl.createBuffer(),i=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(buf,m.vo,m.vc*10),gl.STATIC_DRAW);for(let [idx,dim,type,norm,off]of [[0,3,gl.SHORT,false,0],[1,3,gl.BYTE,true,6],[2,1,gl.UNSIGNED_BYTE,true,9]]){gl.enableVertexAttribArray(idx);gl.vertexAttribPointer(idx,dim,type,norm,10,off)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint8Array(buf,m.io,m.ic*4),gl.STATIC_DRAW);return {...m,vao,v,i}});
 const u=Object.fromEntries(['eye','F','R','U','lens','base','rough','metal','emission','kind'].map(n=>[n,gl.getUniformLocation(program,n)]));gl.enable(gl.DEPTH_TEST);gl.clearColor(.055,.037,.024,1);let last=0,prior='',raf=0;
 function draw(now){raf=requestAnimationFrame(draw);let dt=Math.min(.08,(now-last)/1000);last=now;if(document.hidden)return;
 current=current.map((v,i)=>reduced.matches?target[i]:v+(target[i]-v)*(1-Math.exp(-dt*5.7)));
 const moving=current.some((v,i)=>Math.abs(v-target[i])>.002);
 const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(window.devicePixelRatio||1,1.5,1850/Math.max(w,h))*(moving?.83:1);
 const W=Math.round(w*dpr),H=Math.round(h*dpr),key=current.map(x=>x.toFixed(4)).join(',')+W+','+H;if(key===prior)return;prior=key;
 if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;gl.viewport(0,0,W,H)}
 const [x,y,z,a,b,l]=current,F=[Math.sin(a)*Math.cos(b),Math.cos(a)*Math.cos(b),Math.sin(b)],R=unit(cross(F,[0,0,1])),U=unit(cross(R,F)),ratio=W/H;
 const f=(36/l)*.5, horizontal=Math.max(f, f/Math.max(.75,ratio));const vertical=Math.max(horizontal/ratio,.36);
 gl.uniform3f(u.eye,x,y,z);gl.uniform3fv(u.F,F);gl.uniform3fv(u.R,R);gl.uniform3fv(u.U,U);gl.uniform2f(u.lens,1/(vertical*ratio),1/vertical);
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 for(const m of draws){gl.uniform3fv(u.base,m.color);gl.uniform1f(u.rough,m.rough);gl.uniform1f(u.metal,m.metal);gl.uniform1f(u.emission,m.emit);gl.uniform1f(u.kind,m.kind);gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.ic,gl.UNSIGNED_INT,0)}
 }
 status.hidden=true;requestAnimationFrame(draw);window.addEventListener('pagehide',()=>{cancelAnimationFrame(raf);for(const m of draws){gl.deleteVertexArray(m.vao);gl.deleteBuffer(m.v);gl.deleteBuffer(m.i)}gl.deleteProgram(program)},{once:true});
}
run().catch(e=>{status.textContent=e.message;console.error(e)});
