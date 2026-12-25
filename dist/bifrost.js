function createFlight(canvas){
 const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,preserveDrawingBuffer:false});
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
 const float tau=6.283185307;
 const vec3 amber=vec3(1.,.47,.107),azure=vec3(.155,.65,1.);
 float sat(float x){return clamp(x,0.,1.);}
 float sq(float x){return x*x;}
 float glow(float x){return 1./(1.+x*x);}
 float n(vec2 p){return texture(grain,p/256.).r;}
 float cloud(vec2 p){
   mat2 m=mat2(1.62,1.25,-1.25,1.62);
   float f=.51*n(p);p=m*p;
   f+=.26*n(p);p=m*p;
   f+=.14*n(p);p=m*p;
   return f+.065*n(p)+.025*n(m*p);
 }
 vec3 prism(float v){
   return .065+.935*pow(.5+.5*cos(tau*(v+vec3(.04,.71,.39))),vec3(2.));
 }
 float hash(vec2 p){
   vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
   v+=dot(v,v.yzx+33.33);
   return fract((v.x+v.y)*v.z);
 }
 // Project the interlaced bands onto the floor. Each mark has a hot core and scattered light.
 float etch(float d,float w){
   return glow(d/w)+.15*glow(d/(w*5.));
 }
 vec3 seal(vec2 p,float phase,float power){
   vec2 q=vec2(p.x,p.y*5.3)/max(.56,1.-p.y*.85);
   float r=length(q);
   if(r>1.5)return vec3(0.);
   float a=atan(q.y,q.x)+phase;
   float w=max(.004,3./size.y);
   float braid=.083*sin(12.*a);
   float f=etch(r-.97,w)+.64*etch(r-1.,w)+etch(r-.67,w)+etch(r-.71,w*.7);
   f+=etch(abs(r-.84)-abs(braid),w)*(.55+.4*cos(24.*a));
   f+=etch(r-.59-.03*cos(a*8.),w)+.6*etch(r-.52,w);
   f+=glow(sin(96.*a)*6.)*(1.-smoothstep(.94,.96,r))*smoothstep(.89,.93,r);
   f+=etch(abs(r-.33)-.18*abs(sin(4.*a)),w);
   float ignite=smoothstep(-.12,.08,power-abs(fract(a*2./tau)-.5)*1.5);
   return (.13+amber)*power*(ignite*f*1.72+.19*glow((r-.78)*5.));
 }
 // The impact plume spreads in two rolls; the particles keep lifting after the light retracts.
 vec3 spray(vec2 p,float age){
   if(age<0.)return vec3(0.);
   float x=abs(p.x);
   vec2 q=vec2(x,p.y);
   float h=age*.42;
   float roll=cloud(q*vec2(4.,9.)-vec2(h*1.55,h));
   float billow=cloud(q*vec2(11.,20.)+roll*2.7-vec2(h*6.,h*3.));
   float fog=smoothstep(.22,.77,billow)*glow((q.y-.06-.11*age*roll)*7.)*
     glow((x-age*.73+.2*roll)*2.8)*smoothstep(-.12,0.,q.y);
   vec3 light=mix(azure,vec3(.75,.85,1.),roll)*fog*1.45;
   for(int i=0;i<2;i++){
    float layer=float(i);
    float ageScale=.45+age*(.98+.46*layer);
    vec2 cell=vec2((p.x/ageScale)*19.,(p.y+age*(age-.91)*.42)/ageScale*9.);
    vec2 id=floor(cell);
    float h0=hash(id);
    vec2 v=fract(cell)-.18-.64*vec2(h0,hash(id+8.));
    vec2 along=normalize(vec2(p.x,p.y+.03-.32*age*age)+.001);
    v=mat2(along.x,-along.y,along.y,along.x)*(v*vec2(1.,2.));
    float streak=glow(v.x*11.)*glow(v.y*29.);
    light+=vec3(1.,.62,.23)*streak*step(.53,h0)*6.*glow(x*1.25)*smoothstep(-.05,.05,p.y)*glow(p.y*2.8);
   }
   return light*smoothstep(0.,.23,age)*(1.-smoothstep(.38,1.56,age));
 }
 vec3 pillar(vec2 uv,float aspect,bool arrival){
   float s=arrival?4.-t:t;
   float rush=smoothstep(.72,1.46,s);
   float radius=(.055+.28*smoothstep(.24,.65,s)+rush*rush*1.7)*min(1.,aspect*1.14);
   float floorY=-.64-.59*rush;
   vec2 p=uv-vec2(0.,floorY);
   float hit=smoothstep(.28,.52,s);
   float release=arrival?smoothstep(.27,.99,s):1.;
   float power=smoothstep(.04,.44,s)*release;
   float age=arrival?t-2.52:t-.4;
   vec3 light=spray(vec2(p.x,uv.y+.64),age);
   light+=seal(p/(min(1.,aspect*.9)*(.64+.36*hit+.72*rush)),.25*t,arrival?smoothstep(.18,1.04,s):smoothstep(0.,.36,s));
   // The head of the beam moves downwards on departure and withdraws upwards on arrival.
   float tip=(1.-(arrival?smoothstep(.31,.96,s):smoothstep(.25,.49,s)))*1.96;
   float visible=smoothstep(tip-.07,tip+.04,p.y);
   float haze=cloud(vec2(p.x*4.,p.y*1.7+t*3.));
   float x=p.x/(radius*(1.+.04*sin(4.*p.y+3.*t))+.001);
   vec2 st=vec2(x+.047*(haze-.5),p.y*.44+t*(arrival?-3.:3.));
   float threads=n(st*vec2(125.,1.5));
   float rib=n(st*vec2(33.,.37));
   float band=n(st*vec2(7.,.54));
   vec3 tint=mix(azure,prism(.61+.74*x+.054*band+.08*t),.85);
   float edge=glow((abs(x)-.93+.13*(haze-.5))*17.);
   float shaft=1.-smoothstep(.65,1.06+.26*band,abs(x));
   vec3 energy=(.32+2.7*pow(rib,4.)+3.1*pow(threads,9.))*(tint+.19);
   energy=energy*(.37+band)+vec3(.76,.95,1.)*glow(x*3.)*1.8;
   vec3 tower=energy*shaft+(tint+.23)*edge*(.47+2.*threads);
   tower+=azure*glow(x*.85)*(.21+.43*haze);
   // Reflection is foreshortened and broken up by the polished floor.
   light+=tower*power*(visible+.27*hit*glow(p.y*9.)*(1.-visible)*haze);
   float dist=length(vec2(p.x,p.y*3.5));
   light+=power*hit*(1.-smoothstep(.0,.2,tip))*(vec3(.84,.94,1.)*glow(dist*3.)*2.5+
    vec3(.56,.8,1.)*glow(p.y*125.)*glow(p.x*1.1)*2.8);
   light+=power*vec3(.52,.82,1.)*glow((p.y-tip)*22.)*glow(p.x*4.)*2.;
   return light;
 }
 // Pull the viewpoint through a cylindrical bundle of light. Depth is reciprocal radius.
 vec3 passage(vec2 p){
   float u=sat((t-1.06)/1.66);
   vec2 hub=vec2(.16*sin(u*tau),.32*cos(u*3.14159));
   vec2 q=p-hub;
   float r=max(.012,length(q));
   float a=atan(q.y,q.x)/tau;
   float k=1./(r+.28);
   float travel=t*2.7;
   float twist=.085*k+.32*t+.036*sin(3.*r-4.*t);
   vec2 ray=mat2(cos(twist),sin(twist),-sin(twist),cos(twist))*q/r;
   float depth=k+travel;
   float veil=cloud(ray*6.+depth*.83);
   float fil=n(ray*135.+depth*1.36);
   float ribs=n(ray*25.+depth*.46);
   vec3 tint=mix(prism(.64+3.*a+.12*twist+.19*veil),azure,.21);
   float fade=smoothstep(.03,.56,r);
   vec3 c=vec3(.002,.012,.047)+tint*(.065+.8*pow(veil,3.)+1.4*pow(ribs,6.)+pow(fil,9.)*1.67)*fade;
   for(int i=0;i<2;i++){
    float lanes=132.+float(i)*85.;
    vec2 grid=vec2(a*lanes,(-log(r)+travel)*(.87+.66*float(i))+hash(vec2(floor((a+.5)*lanes),1.)));
    vec2 id=floor(grid);id.x=mod(id.x,lanes);
    float h=hash(id);
    vec2 v=fract(grid)-vec2(.22+h*.56,.18+.64*hash(id+8.));
    float line=glow(v.x*r*21.)*glow(v.y/(.014+.17*h));
    c+=mix(tint,vec3(1.,.87,.58),h*h)*line*step(.62,h)*fade*1.9;
   }
   vec3 sun=mix(azure,amber,u)+.32;
   c+=sun*(glow(r*7.)*2.6+glow(r*2.)*.24+glow(q.y*170.)*glow(q.x*1.7)*.9);
   return c;
 }
 void main(){
   vec2 uv=(2.*gl_FragCoord.xy-size)/size.y;
   float gate=smoothstep(1.02,1.48,t)*(1.-smoothstep(2.18,2.67,t));
   float cover=smoothstep(.81,1.28,t)*(1.-smoothstep(2.3,2.89,t));
   vec3 light=vec3(0.);
   if(gate<1.)light=pillar(uv,size.x/size.y,t>2.);
   if(gate>0.)light=mix(light,passage(uv),gate);
   float crest=exp(-sq((t-1.25)*6.))+exp(-sq((t-2.43)*6.));
   light+=vec3(.56,.85,1.)*crest*cover*1.68;
   vec3 rgb=pow(1.-exp(-light),vec3(.78));
   float alpha=max(cover,max(rgb.r,max(rgb.g,rgb.b)));
   float envelope=smoothstep(0.,.11,t)*(1.-smoothstep(3.52,4.,t));
   frag=vec4(rgb,alpha)*envelope;
 }
`);
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const grain=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,grain);
 const pixels=new Uint8Array(65536);let seed=21;
 for(let i=0;i<pixels.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;pixels[i]=seed>>>24}
 gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,pixels);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 const size=gl.getUniformLocation(program,'size'),time=gl.getUniformLocation(program,'t');
 return (seconds,quality=1)=>{
  if(gl.isContextLost())throw Error('Flight unavailable');
  const w=innerWidth,h=innerHeight,s=Math.min(devicePixelRatio||1,Math.sqrt(2304000/(w*h)),2560/Math.max(w,h))*quality;
  if(canvas.width!==Math.round(w*s)||canvas.height!==Math.round(h*s)){
   canvas.width=Math.round(w*s);canvas.height=Math.round(h*s);
  }
  gl.viewport(0,0,canvas.width,canvas.height);gl.uniform2f(size,canvas.width,canvas.height)
  gl.uniform1f(time,seconds);gl.drawArrays(gl.TRIANGLES,0,3)
 }
}
