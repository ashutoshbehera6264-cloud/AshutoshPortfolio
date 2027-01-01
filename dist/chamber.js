// Model space is in metres, Y up. Geometry is batched into one static mesh.
export function buildChamber(canvas,anchor){
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:false});
 let program; if(gl){
 program=gl.createProgram();
 function shader(type,src){
  const s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\n'+src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(program,s);gl.deleteShader(s)
 }
 shader(gl.VERTEX_SHADER,`precision highp float;
 layout(location=0) in vec3 a;layout(location=1) in vec3 normal;layout(location=2) in float kind;
 uniform vec4 framing;uniform vec3 camera;uniform float clockTime;
 out vec3 p,n;flat out int mat;
 void main(){
 p=a;n=normal;mat=int(kind);
 if(mat==5){float t=clockTime*.13;mat2 m=mat2(cos(t),sin(t),-sin(t),cos(t));p.xz=m*p.xz;n.xz=m*n.xz;}
 vec3 f=normalize(-camera),r=normalize(cross(f,vec3(0,1,0))),u=cross(r,f),q=p-camera;
 float z=dot(q,f);gl_Position=vec4(vec2(dot(q,r),dot(q,u))*framing.xy+framing.zw*z,1.002*z-.20,z);
 }`);
 shader(gl.FRAGMENT_SHADER,`precision highp float;
 in vec3 p,n;flat in int mat;uniform vec3 camera,tint;out vec4 frag;
 void main(){
 vec3 N=normalize(n),V=normalize(camera-p);if(dot(N,V)<0.)N=-N;
 float radius=length(p.xz);
 vec3 base=mat==1?vec3(.38,.235,.109):mat==2?vec3(.14,.156,.195):vec3(.059,.064,.089);
 vec3 L=normalize(vec3(2.,5.,3.)-p);
 vec3 R=reflect(-V,N);
 float spec=pow(max(0.,dot(N,normalize(L+V))),48.);
 float rim=pow(1.-max(0.,dot(N,V)),3.);
 float strip=smoothstep(.94,1.,abs(R.x))+.8*pow(max(0.,R.y),16.);
 vec3 col=base*(.52+.9*max(0.,dot(L,N)))+(.07+base)*strip+vec3(.38,.32,.26)*spec+rim*.11;
 float spill=exp(-abs(radius-2.25)*1.8-abs(p.y+2.18)*1.4);
 col+=tint*(.33*spill+.095*max(0.,N.y)+.055*max(0.,N.z));
 if(mat==4){
 col*=.72;col+=tint*(.16*exp(-abs(radius-2.7)*2.)+.08*pow(max(0.,cos(atan(p.x,p.z)*20.)),12.));
 }
 if(mat==3||mat==5)col=tint*1.2+vec3(.17);
 if(mat==6)col=vec3(.96,.83,.65);
 col=mix(col,vec3(.033,.027,.056),smoothstep(9.,26.,length(camera-p))*.85);
 col+=.018*(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5);
 frag=vec4(col,1.);
 }`);
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
 }
 const data=[],tau=Math.PI*2;
 function quad(a,b,c,d,m){
  const [x,y,z]=b.map((v,i)=>v-a[i]),[X,Y,Z]=c.map((v,i)=>v-a[i]),n=[y*Z-z*Y,z*X-x*Z,x*Y-y*X],l=Math.hypot(...n)||1;
  for(const v of [a,b,c,a,c,d])data.push(...v,n[0]/l,n[1]/l,n[2]/l,m)
 }
 function ring(r,s,y,h,m,count=128,gap=0,vertical=false){
  const point=(t,R,H)=>vertical?[R*Math.cos(t),R*Math.sin(t),H]:[R*Math.cos(t),H,R*Math.sin(t)];
  for(let i=0;i<count;i++){
   const a=tau*i/count,b=tau*(i+1-gap)/count;
   const profile=[[r,y],[s,y],[s,y+h],[r,y+h]];
   for(let j=0;j<4;j++){const v=profile[j],w=profile[(j+1)%4];quad(point(a,...v),point(b,...v),point(b,...w),point(a,...w),m)}
  }
 }
 function beam(a,b,width,depth,m){
  const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;
  const corners=v=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[v[0]-i*dy/l*width/2,v[1]+i*dx/l*width/2,v[2]+j*depth/2]);
  const A=corners(a),B=corners(b);for(let i=0;i<4;i++){let j=(i+1)%4;quad(A[i],A[j],B[j],B[i],m)}
  quad(...A,m);quad(...B,m)
 }
 // Tiered emitter, machined brass lips, ceramic plates and recessed light bands.
 for(const spec of [[.01,2.78,-3,.28,0],[2.5,2.76,-2.72,.035,1],[.02,2.6,-2.68,.18,2],[2.47,2.61,-2.62,.035,3],[.01,2.45,-2.5,.12,0],[2.2,2.44,-2.38,.06,1,60,.08],[2.04,2.14,-2.37,.04,5,12,.14],[1.32,1.95,-2.38,.04,2,48,.04],[1.16,1.23,-2.37,.05,3],[.01,1.12,-2.38,.06,0]])ring(...spec);
 for(let i=0;i<11;i++)ring(2.76+i*.96,3.71+i*.96,-3.06,.06,4,36,.006);
 for(const r of [3.2,4.7,7.7])ring(r,r+.028,-3,.01,1);
 for(const spec of [[3.03,3.46,-3.6,.35,0],[3.04,3.09,-3.25,.04,3],[3.17,3.41,-3.24,.07,2,72,.09],[3.45,3.49,-3.23,.04,1],[3.68,3.76,-3.7,.22,1,36,.05]])ring(...spec,true);
 for(let i=-9;i<=9;i++){
  const x=i*1.65,z=-7+Math.abs(i)*.24;
  beam([x,-3,z],[x,6,z],1.64,.35,0);
  beam([x-.78,-3,z+.25],[x-.78,6,z+.25],.055,.16,1);
  for(let k=-2;k<5;k++)for(const sign of [-1,1])beam([x,k+.65,z+.23],[x+sign*.72,k,z+.23],.08,.08,k%3===0?1:2);
  if(Math.abs(i)>2&&i%2===0){
   beam([x,-3,z+1],[x,6,z+1],.78,1.1,2);
   beam([x,-3,z+1.56],[x,5,z+1.56],.46,.04,0);
   beam([x,-2.7,z+1.61],[x,4.8,z+1.61],.038,.035,3)
  }
 }
 for(const side of [-1,1])for(const z of [-3,1,4]){
  const x=side*6.6;
  beam([x,-3,z],[x,1.8,z],.64,.8,0);beam([x,1.8,z],[x*.64,4.7,z],.64,.8,2);
  beam([x,-3,z+.42],[x,1.8,z+.42],.055,.06,1);beam([x,1.8,z+.42],[x*.64,4.7,z+.42],.048,.06,6)
 }
 ring(2.8,8,4.5,.25,0,64,.01);ring(3.1,3.22,4.47,.05,6,18,.05);
 if(!gl){
  const ctx=canvas.getContext('2d');let frame=0,mouse=0,target=0,draw,stillMode;
  function play(gold,still){
   cancelAnimationFrame(frame);stillMode=still;
   const b=canvas.getBoundingClientRect(),a=anchor.getBoundingClientRect(),w=canvas.width=Math.round(b.width),h=canvas.height=Math.round(b.height),cx=a.left+a.width/2-b.left,cy=a.top+a.height/2-b.top,scale=a.height*1.86;
   const colors=['#1e1d29','#956231','#484354',gold?'#ffc85b':'#b487ff','#22212c',gold?'#fff0a3':'#dabaff','#fff1c6'];
   function render(){
    ctx.fillStyle='#090813';ctx.fillRect(0,0,w,h);const faces=[];
    for(let i=0;i<data.length;i+=42){
     const points=[];let depth=0;
     for(const off of [0,7,14,35]){
      const j=i+off,X=data[j],Y=data[j+1],Z=data[j+2],z=8.4-Z-.132*Y-mouse*.12*X;
      if(z<.5){depth=-10000;break}points.push(cx+scale*(X-mouse*.12*Z)/z,cy-scale*(Y-.132*Z)/z);depth+=z
     }
     if(depth>0)faces.push([depth,points,data[i+6],Math.abs(data[i+4]*.75+data[i+5]*.48+data[i+3]*.36)])
    }
    faces.sort((a,b)=>b[0]-a[0]);
    for(const [,p,m,l] of faces){
     ctx.beginPath();ctx.moveTo(p[0],p[1]);for(let j=2;j<8;j+=2)ctx.lineTo(p[j],p[j+1]);ctx.closePath();ctx.fillStyle=colors[m];ctx.fill();
     if(m<3||m===4){ctx.fillStyle='rgba(4,3,12,'+(.55-.47*l)+')';ctx.fill()}
    }
    const g=ctx.createRadialGradient(cx,cy,0,cx,cy,scale*.52);g.addColorStop(0,gold?'#ffad4844':'#8a49ee55');g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
   }
   draw=()=>{frame=0;mouse=target;render()};draw()
  }
  return {play,move(x){if(!stillMode&&Math.abs(mouse-x)>.06){target=x;if(!frame)frame=requestAnimationFrame(draw)}},stop(){cancelAnimationFrame(frame);frame=0}}
 }
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
 for(const [i,size,offset] of [[0,3,0],[1,3,12],[2,1,24]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,28,offset)}
 gl.enable(gl.DEPTH_TEST);gl.clearColor(.022,.018,.04,1);
 const loc=k=>gl.getUniformLocation(program,k),cam=loc('camera'),fr=loc('framing'),light=loc('tint'),clock=loc('clockTime');
 let id=0,tx=0,ty=0,x=0,y=0,last=0;
 function play(gold,still){
  cancelAnimationFrame(id);
  const rect=anchor.getBoundingClientRect(),box=canvas.getBoundingClientRect(),w=box.width,h=box.height,d=Math.min(1.5,1650/Math.max(w,h),devicePixelRatio);
  canvas.width=w*d;canvas.height=h*d;gl.viewport(0,0,canvas.width,canvas.height);
  const scale=rect.height*1.86;
  gl.uniform4f(fr,2*scale/w,2*scale/h,2*(rect.left+rect.width/2-box.left)/w-1,1-2*(rect.top+rect.height/2-box.top)/h);
  gl.uniform3fv(light,gold?[1,.64,.19]:[.54,.28,1]);
  const start=performance.now();
  function draw(now){
   if(!still)id=requestAnimationFrame(draw);
   if(now-last<32&&now!==start)return;last=now;
   const t=still?0:(now-start)/1000;
   x=still?0:x+(tx-x)*.085;y=still?0:y+(ty-y)*.085;
   gl.uniform3f(cam,x*1.35+.22*Math.sin(t*.43),1.1+y*.52,8.3+(still?0:1.7*Math.exp(-4*t)));
   gl.uniform1f(clock,t);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,data.length/7)
  }
  draw(start)
 }
 return {play,move(a,b){tx=a;ty=b},stop(){cancelAnimationFrame(id)}}
}
