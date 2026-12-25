// A 24-second orbit, with a CSS-only path on devices without a second GL context.
function createIncursion(root){
 const image=new Image(), canvas=root.querySelector('canvas');
 image.src=root.querySelector('img').dataset.plate;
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
   // The two hemispheres share one unit of length on both screen axes.
   // Project the clouds and continents onto the visible normals.
   vec3 surface(vec3 n,float side,float phase){
    float a=.085*side*sin(phase+side*.8)*smoothstep(.0,.48,n.z);
    float b=.032*cos(phase+side)*smoothstep(.0,.48,n.z);
    n.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*n.xz;
    n.yz=mat2(cos(b),-sin(b),sin(b),cos(b))*n.yz;
    // Register the source texture to the sphere's horizon. Only sample ground
    // inside the source atmosphere. The new atmosphere is rendered separately.
    float y=n.y*.53;
    float width=sqrt(max(0.,1.-n.y*n.y));
    float offset=.019+(side>0.?1.59:1.71)*y*y;
    float x=.535*(1.+side*n.x);
    x+=max(0.,offset-.535*(1.-width))*(1.-smoothstep(.0,.52,x));
    vec2 uv=vec2(.501+side*x/1.777,.263+y);
    vec2 stepUV=1./vec2(textureSize(plate,0));
    vec3 base=texture(plate,uv).rgb;
    vec3 soft=.25*(texture(plate,uv+stepUV).rgb+texture(plate,uv-stepUV).rgb+
                  texture(plate,uv+stepUV*vec2(-1.,1.)).rgb+texture(plate,uv+stepUV*vec2(1.,-1.)).rgb);
    base+=clamp((base-soft)*.48,-.048,.048);
    // Remove the fixed lens streak in the source where the moving sun crosses it.
    float streak=1.-smoothstep(.003,.011,abs(uv.y-.405));
    if(streak>0.&&x<.37){
     vec2 strip=vec2(uv.x,.405);
     vec3 below=texture(plate,strip+vec2(0.,.011)).rgb;
     vec3 above=texture(plate,strip-vec2(0.,.011)).rgb;
     base=mix(base,mix(above,below,smoothstep(.394,.416,uv.y)),streak*(1.-smoothstep(.1,.37,x)));
    }
    float hot=max(0.,base.r-1.48*base.g)*smoothstep(.51,.78,uv.x);
    base+=hot*vec3(.8,.19,.015)*(.5+.5*sin(phase*5.+uv.x*44.+uv.y*21.));
    return max(vec3(0.),base);
   }
   void main(){
    float phase=view.z,aspect=view.x/view.y;
    float height=max(aspect/1.777,mix(.67,1.,smoothstep(.46,1.38,aspect)));
    vec2 pos=(vec2(gl_FragCoord.x,view.y-gl_FragCoord.y)-vec2(view.x*.5,view.y*.367*min(1.,height)))/view.y;
    float scale=(.93+.028*cos(phase))/height;
    pos=pos*scale+vec2(.008*sin(phase),.009*sin(phase*2.));
    const float radius=.535;
    float separation=radius+.014+.005*cos(phase);
    float side=pos.x<0.?-1.:1.;
    vec2 p=pos+vec2(0.,.155);
    vec2 normal=(p-vec2(side*separation,0.))/radius;
    float r=length(normal);
    float edge=(r-1.)*radius;
    float aa=.65*scale/view.y;
    vec3 sky=texture(plate,vec2(.501,.76)+pos*vec2(.21,.19)).rgb*.72;
    // Backlit grit in the narrow opening, occluded by either sphere.
    if(edge>0.&&pos.y>0.&&pos.y<.24){
     vec2 uv=vec2(.503,.405)+pos*vec2(.395,.94);
     float plume=exp(-sq((pos.x+.53*pos.y)/(.02+pos.y*.44)));
     float window=smoothstep(.01,.039,pos.y)*(1.-smoothstep(.11,.24,pos.y));
     sky+=texture(plate,uv).rgb*plume*window*.79;
    }
    vec3 base=sky;
    if(edge<aa){
     vec3 n=vec3(normal,sqrt(max(0.,1.-r*r)));
     base=mix(surface(n,side,phase),sky,smoothstep(-aa,aa,edge));
    }
    // The sun lights both atmospheres, including their faint outer halos.
    float daylight=1.-smoothstep(.055,.49,p.y);
    vec3 air=side>0.?vec3(1.,.245,.083):vec3(.13,.53,1.);
    float band=exp(-abs(edge)*245.);
    float limb=exp(-abs(edge)*(edge<0.?41.:84.));
    float rim=exp(-sq(edge/max(.00165,aa)));
    float farEdge=length(p+vec2(side*separation,0.))-radius;
    vec3 farAir=side>0.?vec3(.13,.53,1.):vec3(1.,.245,.083);
    base+=daylight*(air*(.45*band+.32*limb)+(.52+.36*air)*rim+
                    .32*farAir*exp(-farEdge*84.));
    float flare=.84+.085*sin(phase*3.)+.04*sin(phase*7.)+.025*sin(phase*9.);
    vec3 warm=vec3(1.,.55,.21);
    float sunlight=1.-.87*smoothstep(0.,.04,-edge);
    base+=sunlight*flare*warm*(halo(pos*17.)*.36+halo(pos*47.)*.94+halo(pos*78.)*.7);
    base+=flare*vec3(1.,.72,.45)*halo(pos*vec2(8.,485.))*.68;
    base+=.92*(1.-smoothstep(.007,.012,length(pos)));
    color=vec4(base*(1.-smoothstep(.24,.56,pos.y)),1.);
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
  const scale=Math.min(devicePixelRatio||1,Math.sqrt(3200000/(w*h)),2560/Math.max(w,h));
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
