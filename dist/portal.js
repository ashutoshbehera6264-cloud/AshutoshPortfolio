/* Composite the supplied physical spark footage, removing its black matte
   in real time. The workshop remains live behind the widening aperture. */
window.createPortal=function(scene,shell,canvas,controls,onReady){
 const open=document.getElementById('portalOpenClip'),hold=document.getElementById('portalHoldClip');
 const still=new Image();still.src='assets/portal-hold.png';
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
 let started=false,holding=false,ready=false,active=false,lastVideo=null,lastTime=-1;
 let gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:true}),tex,program,ctx,buf;
 canvas.width=1440;canvas.height=810;
 if(gl){
  function shader(type,code){let s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s}
  try{
   program=gl.createProgram();
   gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec2 pos; varying vec2 uv; void main(){gl_Position=vec4(pos,0.,1.);uv=vec2((pos.x+1.)*.5,(1.-pos.y)*.5);}'));
   gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'precision mediump float; uniform sampler2D frame; varying vec2 uv; void main(){vec3 c=texture2D(frame,uv).rgb; c=max((c-vec3(.029)) / .971,0.); float a=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c,a);}'));
   gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
   gl.useProgram(program);let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);let p=gl.getAttribLocation(program,'pos');gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);for(let n of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,n,gl.CLAMP_TO_EDGE);for(let n of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,n,gl.LINEAR);gl.viewport(0,0,canvas.width,canvas.height);
  }catch(e){gl=null}
 }
 if(!gl){const replacement=canvas.cloneNode();canvas.replaceWith(replacement);canvas=replacement;canvas.width=480;canvas.height=270;ctx=canvas.getContext('2d',{willReadFrequently:true})}
 function render(video){
  if(video===lastVideo&&video.currentTime===lastTime)return;
  if(video instanceof HTMLVideoElement&&video.readyState<2||video===still&&!still.complete)return;
  try{
   if(gl){gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,video);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
   else if(ctx){ctx.drawImage(video,0,0,480,270);const im=ctx.getImageData(0,0,480,270),d=im.data;for(let i=0;i<d.length;i+=4){const a=Math.max(d[i],d[i+1],d[i+2])-7;if(a<=0){d[i+3]=0;continue}for(let j=0;j<3;j++)d[i+j]=Math.max(0,(d[i+j]-7)*255/a);d[i+3]=Math.min(255,a*255/248)}ctx.putImageData(im,0,0)}
   lastVideo=video;lastTime=video.currentTime;
  }catch(e){}
 }
 function finish(){if(ready)return;ready=true;onReady()}
 function enterHold(){
  if(holding)return;holding=true;open.pause();hold.play().catch(()=>{});finish()
 }
 open.addEventListener('ended',enterHold);
 open.addEventListener('error',enterHold);
 function update(p,w,h,time,reduced,opening,finishedAt){
  if(!w||!h)return;
  if(opening){scene.style.visibility='hidden';canvas.style.visibility='hidden';return}
  scene.style.visibility='visible';
  if(!started){started=true;if(reduced)enterHold();else{open.play().catch(()=>enterHold());setTimeout(()=>{if(!holding)enterHold()},8500)}}
  if(p>=.999){scene.style.display='none';scene.inert=true;hold.pause();active=false;return}
  scene.style.display='block';scene.inert=p>.65;
  if(holding&&!reduced&&!active){hold.play().catch(()=>{});active=true}
  if(reduced)hold.pause();
  const cx=w/2,cy=h*.50;
  // Radius table measured from the supplied footage, at quarter-second intervals.
  const radii=[0,0,0,0,0,3,25,43,63,69,73,73,69,73,72];
  const t=open.currentTime*4,index=Math.min(radii.length-2,Math.floor(t)),fraction=clamp(t-index,0,1);
  const base=Math.min(w*.37,h*.30),far=Math.hypot(w/2,h/2),zoom=1+Math.pow(p,2.2)*(far/base*2.0-1);
  const current=holding?73:radii[index]+(radii[index+1]-radii[index])*fraction;
  const r=Math.max(0,(current-5)/73)*base*zoom;
  shell.style.setProperty('--portal-x',cx+'px');shell.style.setProperty('--portal-y',cy+'px');shell.style.setProperty('--portal-r',r+'px');
  shell.classList.toggle('unopened',r<2);
  const scale=base*zoom/73,VW=480*scale,VH=270*scale;
  canvas.style.width=VW+'px';canvas.style.height=VH+'px';canvas.style.left=(cx-235*scale)+'px';canvas.style.top=(cy-151*scale)+'px';
  canvas.style.opacity=1-smooth((p-.83)/.16);canvas.style.visibility='visible';
  const media=holding?(hold.readyState>=2?hold:still):(open.readyState>=2?open:null);
  if(media)render(media);
  const show=ready?1-smooth(p/.35):0;controls.style.opacity=show;controls.style.pointerEvents=ready&&p<.18?'auto':'none';controls.inert=!ready||p>=.18;
 }
 return {update};
};
