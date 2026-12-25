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
 uniform vec4 beam; // normalized x, leading edge, half-width, scene coverage
 uniform sampler2D grain;
 const float tau=6.283185307;
 const vec3 azure=vec3(.155,.65,1.);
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
 void main(){
   // The beam never leaves the vertical line through the pointer.
   vec2 p=vec2(gl_FragCoord.x-size.x*beam.x,gl_FragCoord.y-size.y*(1.-beam.y))*2./size.y;
   float radius=beam.z;
   float visible=smoothstep(-.04,.02,p.y);
   float power=smoothstep(.0,.08,t)*(1.-smoothstep(3.80,4.,t));
   // Start at the click, then let the spectral ribbons reverse smoothly on arrival.
   float flow=6.6-3.*sqrt((t-2.2)*(t-2.2)+.065);
   vec3 light=vec3(0.);
   float haze=cloud(vec2(p.x*4.,p.y*1.7+t*3.));
   float x=p.x/(radius*(1.+.04*sin(4.*p.y+3.*t))+.001);
   vec2 st=vec2(x+.047*(haze-.5),p.y*.44+flow);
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
   float hit=smoothstep(.16,.30,t)*(1.-smoothstep(.52,.80,t));
   float arrival=smoothstep(2.50,2.84,t)*(1.-smoothstep(3.05,3.32,t));
   float width=.08+radius*.83;
   float glint=glow(p.x/width)*glow(p.y*84.);
   float bloom=glow(length(vec2(p.x/width,p.y*12.)));
   light+=tower*power*visible;
   light+=power*vec3(.56,.82,1.)*(glint*3.+bloom*(.63+hit*1.7+arrival));
   light+=vec3(.68,.9,1.)*arrival*haze*glow(p.y*10.)*glow(x*.6);
   // Per-pixel light fills the viewport before the gallery replaces the room.
   light+=beam.w*vec3(.13,.25,.38)*(.25+band+threads*.3);
   vec3 rgb=pow(1.-exp(-light),vec3(.78));
   float alpha=max(beam.w,max(rgb.r,max(rgb.g,rgb.b)));
   float envelope=smoothstep(0.,.11,t)*(1.-smoothstep(3.85,4.,t));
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
 const beam=gl.getUniformLocation(program,'beam');
 return (seconds,quality,x,y,radius,cover)=>{
  if(gl.isContextLost())throw Error('Flight unavailable');
  const w=innerWidth,h=innerHeight,s=Math.min(devicePixelRatio||1,Math.sqrt(2304000/(w*h)),2560/Math.max(w,h))*quality;
  if(canvas.width!==Math.round(w*s)||canvas.height!==Math.round(h*s)){
   canvas.width=Math.round(w*s);canvas.height=Math.round(h*s);
  }
  gl.viewport(0,0,canvas.width,canvas.height);gl.uniform2f(size,canvas.width,canvas.height)
  gl.uniform4f(beam,x,y,radius,cover);gl.uniform1f(time,seconds);gl.drawArrays(gl.TRIANGLES,0,3)
 }
}
