// A 24-second orbit, with a CSS-only path on devices without a second GL context.
function createIncursion(root){
 const image=root.querySelector('img'), canvas=root.querySelector('canvas');
 let draw,failed=false,previous=-1,elapsed=0,lastTime;
 function init(){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false});
  if(!gl)throw Error('WebGL 2 unavailable');
  function program(vertex,fragment){
   const p=gl.createProgram();
   function add(type,src){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+src);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(p,shader);gl.deleteShader(shader)
   }
   add(gl.VERTEX_SHADER,vertex);add(gl.FRAGMENT_SHADER,fragment);
   gl.linkProgram(p);
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
   const view=gl.getUniformLocation(p,'view');
   return (w,h,phase)=>{gl.useProgram(p);gl.uniform3f(view,w,h,phase)}
  }
  const earth=program(`
   void main(){
    vec2 corner=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
    gl_Position=vec4(2.*corner-1.,0.,1.);
   }`,`
   uniform sampler2D plate;
   uniform vec3 view;
   out vec4 color;
   float sq(float x){return x*x;}
   float halo(vec2 p){return 1./(1.+dot(p,p));}
   void main(){
    float phase=view.z, aspect=view.x/view.y;
    vec2 screen=vec2(gl_FragCoord.x/view.x,1.-gl_FragCoord.y/view.y);
    float height=max(aspect/1.777, mix(.67,1.,smoothstep(.46,1.38,aspect)));
    // Project onto the two visible ellipsoids. Surface motion slows at the limbs.
    vec2 sun=vec2(.503,.405);
    vec2 pos=(screen-vec2(.5,.367*min(1.,height)))*vec2(aspect,1.)/height;
    pos*=.93+.028*cos(phase);
    pos+=vec2(.008*sin(phase),.009*sin(phase*2.));
    vec2 uv=sun+pos/vec2(1.777,1.);
    float side=sign(uv.x-.501);
    float edge=abs(uv.x-.501);
    float limb=smoothstep(.0,.012,edge);
    // Keep the light source in the gap as the distance between the limbs changes.
    float approach=.5+.5*cos(phase);
    uv.x-=side*limb*.0045*approach*exp(-sq((uv.y-.26)*3.));
    vec2 centre=vec2(.501+side*.446,.262);
    vec2 radius=vec2(.441,.65);
    vec2 sphere=(uv-centre)/radius;
    float z=sqrt(max(0.,1.-dot(sphere,sphere)));
    float facing=smoothstep(.12,.66,z)*smoothstep(.0,.064,edge);
    float a=side*.075*sin(phase+side*.8)*facing;
    uv.x+=radius.x*((cos(a)-1.)*sphere.x+sin(a)*z);
    uv.y+=radius.y*.026*facing*z*cos(phase+side);
    vec3 base=texture(plate,uv).rgb;
    // Fire beneath the clouds and glancing light on the blue atmosphere.
    float hot=max(0.,base.r-1.48*base.g)*smoothstep(.51,.78,uv.x);
    base+=hot*vec3(.8,.19,.015)*(.5+.5*sin(phase*5.+uv.x*44.+uv.y*21.));
    vec2 d=pos;
    float flare=.48+.3*sin(phase*3.)+.12*sin(phase*7.)+.1*sin(phase*9.);
    base+=vec3(1.,.59,.23)*flare*(halo(d*13.)*.32+halo(d*vec2(4.,275.))*.45);
    vec2 gap=(uv-vec2(.501,.26))*vec2(44.,7.);
    base+=mix(vec3(.14,.45,1.),vec3(1.,.17,.06),smoothstep(-.5,.5,gap.x))*halo(gap)*(.28-.19*cos(phase));
    float falloff=1.-smoothstep(.60,.98,uv.y);
    color=vec4(base*falloff,1.);
   }`);
  // Sunlit fragments cross the gulf at different depths along inclined orbits.
  const dust=program(`
   uniform vec3 view;
   out vec3 tint;
   out float brightness;
   float hash(float n){return fract(sin(n*78.233)*43758.5453);}
   void main(){
    float i=float(gl_VertexID)+1.;
    float phase=view.z+6.283185*hash(i);
    float r=.05+.64*hash(i+345.);
    float z=cos(phase)*r;
    float depth=1.45-z;
    vec2 xy=vec2(r*sin(phase),.18*z+.34*(hash(i+234.)-.5));
    xy=mat2(.94,.34,-.34,.94)*xy/depth;
    float anchor=.367*min(1.,mix(.67,1.,smoothstep(.46,1.38,view.x/view.y)));
    gl_Position=vec4(2.*xy*vec2(view.y/view.x,1.)+vec2(0.,1.-2.*anchor),0.,1.);
    float size=hash(i+983.);
    gl_PointSize=clamp((.9+3.7*pow(size,9.))*view.y/(780.*depth),1.2,8.);
    brightness=(.22+.65*hash(i+70.))*(.56+.44*cos(view.z*4.+i))*(1.-smoothstep(.12,.64,length(xy)));
    tint=mix(vec3(.49,.76,1.),vec3(1.,.64,.34),smoothstep(-.16,.11,xy.x));
   }`,`
   in vec3 tint;
   in float brightness;
   out vec4 color;
   void main(){
    float mask=1.-smoothstep(.04,.5,length(gl_PointCoord-.5));
    color=vec4(tint*brightness*mask,1.);
   }`);
  const texture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
  gl.blendFunc(gl.ONE,gl.ONE);
  return (w,h,phase)=>{
   if(gl.isContextLost())throw Error('Context lost');
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
   gl.viewport(0,0,w,h);gl.disable(gl.BLEND);earth(w,h,phase);gl.drawArrays(gl.TRIANGLES,0,3);
   gl.enable(gl.BLEND);dust(w,h,phase);gl.drawArrays(gl.POINTS,0,430)
  }
 }
 return (w,h,time,paused)=>{
  if(failed||!image.complete||!image.naturalWidth)return;
  if(lastTime!==undefined&&!paused)elapsed=(elapsed+Math.min(.1,time-lastTime))%24;
  lastTime=time;
  const scale=Math.min(devicePixelRatio||1,Math.sqrt(1800000/(w*h)),2560/Math.max(w,h));
  w=Math.round(w*scale);h=Math.round(h*scale);
  if(draw&&canvas.width===w&&canvas.height===h&&elapsed>=previous&&elapsed-previous<1/48)return;
  try{
   draw??=init();
   draw(w,h,elapsed*Math.PI/12);
   previous=elapsed;root.classList.add('rendered')
  }catch(error){
   failed=true;root.classList.remove('rendered');console.warn('Using lightweight orbit.',error)
  }
 }
}
