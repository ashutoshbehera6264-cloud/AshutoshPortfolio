// Eight-second flight. A single analytic pass keeps fine filaments independent of video bitrate.
function createFlight(canvas){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,preserveDrawingBuffer:true});
 if(!gl)throw Error('No WebGL2');
 const program=gl.createProgram();
 function compile(type,src){
  const sh=gl.createShader(type);
  gl.shaderSource(sh,'#version 300 es\nprecision highp float;\n'+src);
  gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
  gl.attachShader(program,sh);gl.deleteShader(sh)
 }
 compile(gl.VERTEX_SHADER,`
 void main(){
  vec2 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
 }`);
 compile(gl.FRAGMENT_SHADER,`
 out vec4 frag;
 uniform vec2 size;
 uniform float t;
 uniform sampler2D grain;
 const float tau=6.2831853;
 float hash(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
 }
 float noise(vec2 p){return texture(grain,p/256.).r;}
 float cloud(vec2 p){
  return .48*noise(p)+.27*noise(p*2.09)+.15*noise(p*4.33)+.07*noise(p*9.1)+.03*noise(p*19.);
 }
 float bell(float x){return 1./(1.+x*x);}
 vec3 spectrum(float n){return .52+.48*cos(tau*(n+vec3(.0,.68,.36)));}
 void main(){
  float unit=min(size.x,size.y),px=2./unit;
  vec2 uv=(2.*gl_FragCoord.xy-size)/unit;
  float launch=smoothstep(1.8,3.15,t),rush=smoothstep(4.7,6.7,t);
  float exitLight=smoothstep(6.85,7.99,t);
  float clock=t*.72+launch*.64+.15*t*t+exitLight*1.6;
  vec2 hub=vec2(.26*sin(1.29*t),.135*cos(1.84*t))*(1.-rush);
  vec2 p=uv-hub;
  float r=max(length(p),.0001),a=atan(p.y,p.x)/tau;
  float z=-log(r),flow=z+clock;
  vec2 dir=p/r;
  vec3 gold=vec3(1.,.48,.115),ice=vec3(.15,.55,1.);
  // Parallax nebula with dark dust lanes.
  vec2 st=uv*2.3+vec2(t*.32,-t*.09);
  float gas=cloud(st*2.+cloud(st)*3.);
  float dust=cloud(st*6.+gas*2.);
  vec3 col=vec3(.003,.006,.021)+mix(vec3(.085,.016,.15),vec3(.014,.19,.32),gas)*pow(gas*1.6,4.)*(.25+dust);
  // Expanding star shells, with analytic motion streaks.
  for(int i=0;i<3;i++){
   float j=float(i),lanes=120.+84.*j;
   vec2 cell=vec2(a*lanes+.5,flow*(1.1+j*.26)+j*11.);
   vec2 id=floor(cell);id.x=mod(id.x,lanes);
   float h=hash(id);
   vec2 q=fract(cell)-.15-.7*vec2(h,hash(id+24.));
   float width=max(px*(.5+1.1*h),.0014*r);
   float line=bell(q.x*tau*r/(lanes*width))*bell(q.y/(.004+.14*rush*h*h+.005*j));
   col+=mix(ice,vec3(1.,.89,.64),h)*line*step(.55,h)*smoothstep(.09,.35,r)*2.4;
  }
  // The inside of the launch gate, with alternating engraved bands.
  float gate=1.-smoothstep(1.85,3.35,t);
  float rings=z*2.15+clock*1.4;
  float d=abs(fract(rings)-.5);
  float marks=step(.36,fract(a*96.+t*.48))*.7+.3;
  float metal=cloud(dir*24.+flow*1.7);
  float rim=bell(d/.021)+.35*bell(d/.093);
  col+=gate*smoothstep(.12,.38,r)*gold*(rim*(.3+2.*metal)+
    bell((d-.1)/.019)*marks*1.5+bell((d-.16)/.009)*.6+.24*metal);
  // Spectral threads in cylindrical coordinates. Sample on a circle to avoid a seam.
  float bend=.13*sin(flow*1.7)+.24*clock;
  vec2 ray=mat2(cos(bend),sin(bend),-sin(bend),cos(bend))*dir;
  float strand=noise(ray*139.+flow*.93);
  float veil=cloud(ray*6.2+flow*.74);
  vec3 hue=mix(gold,.11+spectrum(a*3.+.14*flow+.18*veil),launch);
  float opening=smoothstep(.03,.4,r);
  col+=hue*opening*(.1+1.5*pow(veil,4.)+pow(strand,12.)*2.4)*(.7+.5*rush);
  // Side view of the bridge crossing space before the camera dives into its core.
  float sweep=smoothstep(2.2,3.55,t)*(1.-smoothstep(5.25,6.48,t));
  float axis=p.y-.16*p.x+.045*sin(p.x*3.+t);
  float span=.018+max(0.,p.x+.36)*(.085+.13*rush);
  float v=axis/span;
  float streams=noise(vec2(p.x*2.-clock*13.,v*35.));
  col+=sweep*smoothstep(-.51,-.3,p.x)*(4.*bell(v*3.)*vec3(1.,.86,.65)+
   bell(v)*(.32+spectrum(v*.32+.5))*(.55+streams*streams*2.6));
  float flare=bell(r/(.056+.036*rush+.48*exitLight));
  col+=(mix(gold,ice,launch)+.42)*(flare*5.+.35*bell(r/.32));
  col+=vec3(1.,.82,.57)*bell(p.y/.005)*bell(p.x/.53)*.52;
  col+=exitLight*exitLight*vec3(3.,1.45,.56)*(.35+pow(strand,4.))/(r*r+.07);
  col=pow(1.-exp(-col*1.2),vec3(.76));
  float white=1.-smoothstep(.12,.88,t)+smoothstep(7.42,7.97,t);
  frag=vec4(mix(col,vec3(1.,.965,.89),white),1.);
 }`);
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const grain=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,grain);
 const pixels=new Uint8Array(65536);let seed=21;
 for(let i=0;i<pixels.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;pixels[i]=seed>>>24}
 gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,pixels);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 const size=gl.getUniformLocation(program,'size'),time=gl.getUniformLocation(program,'t');
 return seconds=>{
  if(gl.isContextLost())throw Error('Flight unavailable');
  const w=innerWidth,h=innerHeight,s=Math.min(devicePixelRatio||1,Math.sqrt(4200000/(w*h)),3840/Math.max(w,h));
  if(canvas.width!==Math.round(w*s)||canvas.height!==Math.round(h*s)){
   canvas.width=Math.round(w*s);canvas.height=Math.round(h*s);
   gl.viewport(0,0,canvas.width,canvas.height);gl.uniform2f(size,canvas.width,canvas.height)
  }
  gl.uniform1f(time,seconds);gl.drawArrays(gl.TRIANGLES,0,3)
 }
}
