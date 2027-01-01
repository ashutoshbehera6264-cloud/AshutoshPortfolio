// Static set: bake shadow depth + reflection probes once; animate just the peripheral screens.
import {makeTimelines} from "./timelines.js?v=3";
import {glslPower,LAST} from "./activation.js?v=2";
import {guideMesh} from "./guide.js?v=4";
const vertex=`#version 300 es
precision highp float;
layout(location=0)in vec3 position; layout(location=1)in vec3 normal;layout(location=2)in float baked;
uniform vec3 eye,F,R,U;uniform vec2 lens;
out vec3 p,n;out float ao;
void main(){p=position/1024.;n=normal;ao=baked;vec3 d=p-eye;float z=dot(d,F);gl_Position=vec4(dot(d,R)*lens.x,dot(d,U)*lens.y,z*1.001-.14,z);}`;
const shadowVert=`#version 300 es
precision highp float;layout(location=0)in vec3 position;
uniform vec3 lamp;
void main(){vec3 d=position/1024.-lamp;float z=-d.z;gl_Position=vec4(d.xy/1.28,z*1.008-.12,z);}`;
const shadowFrag=`#version 300 es
precision highp float;void main(){}`;
const fragment=`#version 300 es
precision highp float;
precision highp sampler2DArrayShadow;
in vec3 p,n;in float ao;out vec4 frag;
uniform vec3 base,eye;uniform float rough,metal,emission,kind;
uniform int pass,material;
uniform sampler2DArrayShadow shadows;uniform samplerCube roomProbe;uniform sampler2D floorMirror;
uniform vec2 screenSize;
${glslPower}
const float PI=3.14159265;
float hash(vec3 a){a=fract(a*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float detail(vec3 v){float footprint=max(length(dFdx(v)),length(dFdy(v)));return mix(noise(v),.5,smoothstep(.55,1.5,footprint));}
vec3 film(vec3 x){x=max(vec3(0),x*.87);return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 srgb(vec3 x){return pow(max(x,vec3(0)),vec3(1./2.2));}
vec3 fschlick(float v,vec3 f0){return f0+(1.-f0)*pow(1.-v,5.);}
float visibility(vec3 l,vec3 N,float idx){
 vec3 d=p-l;float z=-d.z;if(z<.09)return 1.;
 vec2 uv=d.xy/(2.56*z)+.5;if(any(lessThan(uv,vec2(.004)))||any(greaterThan(uv,vec2(.996))))return 1.;
 float slope=1.-max(0.,dot(N,normalize(-d)));
 float cmp=(1.008-.12/z)*.5+.5-(.00020+.00035*slope)/max(.5,z);
 // Increasing penumbra on surfaces further from the large ceiling fixture.
 float r=(1.1+min(4.5,z*.65))/512.;
 float s=0.;
 s+=texture(shadows,vec4(uv+vec2(-.71,-.71)*r,idx,cmp));
 s+=texture(shadows,vec4(uv+vec2(.71,-.71)*r,idx,cmp));
 s+=texture(shadows,vec4(uv+vec2(-.71,.71)*r,idx,cmp));
 s+=texture(shadows,vec4(uv+vec2(.71,.71)*r,idx,cmp));
 s+=texture(shadows,vec4(uv,idx,cmp))*2.;
 return s/6.;
}
vec3 lightBRDF(vec3 c,vec3 N,vec3 V,vec3 delta,float r,float m,vec3 radiance){
 vec3 L=normalize(delta),H=normalize(V+L);
 float nl=max(0.,dot(N,L)),nv=max(.001,dot(N,V)),nh=max(0.,dot(N,H)),vh=max(0.,dot(V,H));
 float a=r*r,a2=a*a,d=nh*nh*(a2-1.)+1.;
 float D=a2/(PI*d*d+.00002);
 float k=(r+1.)*(r+1.)*.125;
 float G=nl/(nl*(1.-k)+k)*nv/(nv*(1.-k)+k);
 vec3 F=fschlick(vh,mix(vec3(.04),c,m));
 return ((1.-F)*(1.-m)*c/PI+F*D*G/max(.006,4.*nl*nv))*radiance*nl;
}
vec3 probeDirection(vec3 x,vec3 D){
 // Box-projected local probe, centered around the central console.
 vec3 safeD=sign(D)*max(abs(D),vec3(.0001));safeD+=(vec3(1.)-step(vec3(.00001),abs(safeD)))*.0001;
 vec3 t=(mix(vec3(-12.,-13.,0.),vec3(12.,12.,8.4),step(0.,D))-x)/safeD;
 float distance=max(0.,min(t.x,min(t.y,t.z)));
 return normalize(x+D*distance-vec3(0.,-1.0,2.7));
}
void main(){
 if(pass==1 && p.z<.018)discard; // mirror only reflects geometry above the tile plane
 vec3 N=normalize(n),V=normalize(eye-p);float r=rough,m=metal;
 bool tile=material==2,glass=material==6;vec3 c=base;
 float grain=detail(p*92.),cloud=detail(p*7.),height=0.,strength=.0009;
 if(kind==1.){
   float wood=detail(p*vec3(28.,28.,1.4)),rings=sin(p.x*80.+p.y*64.+wood*9.);
   c*=.72+.47*wood+.07*rings; r+=.10*(wood-.5);height=wood;strength=.003;
 }else if(kind==2.){
   float pore=detail(p*43.);float board=detail(p*vec3(1.2,1.2,11.));
   c*=.79+.26*cloud+.12*pore+(tile?0.:.10*board);
   r+=.12*(pore-.5);height=pore;strength=tile?.0006:.003;
 }else if(kind==3.){
   float brush=detail(p*vec3(8.,95.,80.));c*=.88+.19*brush;
   r+=.16*(brush-.5);height=brush;strength=.00035;
 }else{
   c*=.91+.15*cloud+.035*grain; height=grain;
 }
 // Fine handling marks, machining streaks and oil residue affect roughness, not painted contrast.
 if(glass||material==3||kind==3.||tile){
   float oil=detail(p*vec3(31.,31.,41.))*detail(p*9.);
   r+=smoothstep(.29,.55,oil)*.10;
   float scratch=smoothstep(.82,.94,detail(p*vec3(13.,210.,190.)));
   r+=scratch*.12;c*=1.-scratch*.025;
 }
 if(glass){m=0.;r=max(.14,r-.055);strength=.00010;}
 r=clamp(r,.14,.95);
 // Surface-gradient micro normals avoid tangent seams and fade out at a distance.
 vec3 dx=dFdx(p),dy=dFdy(p);
 vec3 rx=cross(dy,N),ry=cross(N,dx);float det=dot(dx,rx);
 if(abs(det)>.00000001){vec3 gradient=(dFdx(height)*rx+dFdy(height)*ry)/det;N=normalize(N-gradient*strength);}
 float occ=clamp(ao*1.85+.06,.09,1.);
 // Warm reflected diffuse field. The original per-vertex visibility also supplies small-scale occlusion.
 float ambientPower=clamp(powerStage/20.,0.,1.);
 vec3 color=c*(1.-m)*vec3(.14,.10,.065)*(.16+.84*occ)*ambientPower;
 // Four closest ceiling fittings, finite source BRDF, distance attenuation and cached depth visibility.
 vec2 grid=clamp((p.xy-vec2(-9.,-8.))/vec2(4.5,6.),vec2(0.),vec2(3.999,2.999));
 ivec2 cell=ivec2(floor(grid));
 for(int a=0;a<2;a++)for(int b=0;b<2;b++){
  ivec2 j=cell+ivec2(a,b);vec3 l=vec3(-9.+float(j.x)*4.5,-8.+float(j.y)*6.,7.54);
  vec3 delta=l-p;float dist2=dot(delta,delta);
  float power=62./(dist2+2.5)*pow(max(.0,normalize(delta).z),3.)*lampOn(l.x,l.y);
  float shadow=visibility(l,normalize(n),float(j.x*4+j.y));
  vec2 weight=(1.-smoothstep(vec2(.48),vec2(1.),abs(grid-vec2(j))));power*=weight.x*weight.y*1.7;
  color+=lightBRDF(c,N,V,delta,min(.96,sqrt(r*r+.045)),m,vec3(1.,.78,.52)*power*shadow);
 }
 // Existing broad fill and practical station lighting, constrained by baked visibility.
 vec3 k=vec3(0.,-4.,4.8)-p;
 color+=lightBRDF(c,N,V,k,max(.40,r),m,vec3(1.,.77,.51)*5./(dot(k,k)+5.)*occ*step(21.,powerStage));
 vec3 feature=vec3(0.,7.9,7.55)-p;
 color+=lightBRDF(c,N,V,feature,max(.43,r),m,vec3(1.,.70,.41)*5./(dot(feature,feature)+4.)*occ*step(21.,powerStage));
 if(pass!=2){
   vec3 D=reflect(-V,N);float nv=max(.0,dot(N,V));vec3 F=fschlick(nv,mix(vec3(.04),c,m));
   vec3 reflected=pow(textureLod(roomProbe,probeDirection(p,D),r*6.).rgb,vec3(2.2));
   // Irradiance probe is stored in display-referred colour for compact GPU compatibility.
   reflected=reflected*.65*ambientPower;
   color+=reflected*F*(.45+.55*occ);
   vec3 bounce=pow(textureLod(roomProbe,probeDirection(p,N),7.2).rgb,vec3(2.2));
   color+=c*(1.-m)*bounce*.19*occ*ambientPower;
   if(tile && N.z>.65 && pass==0){
      vec2 uv=gl_FragCoord.xy/screenSize;vec3 mir=pow(textureLod(floorMirror,uv,r*5.3).rgb,vec3(2.2));
      color=mix(color,mir*.74,clamp(F.x*.48+.015,0.,.24));
   }
 }
 if(emission>0.)color=c*(emission*.65+.08)*lightStage(p)+c*.009*ambientPower;
 if(pass==0&&powerStage>0.){
   // Depth-terminated atmospheric scattering. Integrate warm pools beneath
   // actual ceiling fixtures only, so columns and walls occlude the rays.
   vec3 ray=p-eye;float lengthRay=length(ray),scatter=0.;
   for(int k=0;k<7;k++){
    vec3 q=eye+ray*((float(k)+.5)/7.);
    vec2 g=round(clamp((q.xy-vec2(-9.,-8.))/vec2(4.5,6.),vec2(0.),vec2(4.,3.)));
    vec2 lamp=vec2(-9.,-8.)+g*vec2(4.5,6.);float dz=7.54-q.z;
    float cone=length(q.xy-lamp)/max(.24,.77+dz*.33);
    if(dz>0.)scatter+=lampOn(lamp.x,lamp.y)*(1.-smoothstep(.18,1.,cone))*exp(-dz*.105);
   }
   color+=vec3(.09,.050,.018)*scatter*lengthRay/7.*.34;
 }
 if(powerStage<=0.)color=vec3(0.);
 vec3 graded=srgb(film(color));frag=vec4(graded,pass==0?clamp(length(eye-p)/40.,0.,1.):1.);
}`;
const timelineVert=`#version 300 es
precision highp float;
uniform vec3 eye,F,R,U,center;uniform vec2 lens,size;
out vec2 uv;out vec3 p;
void main(){uv=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));
 p=center+vec3((uv.x-.5)*size.x,0.,(.5-uv.y)*size.y);
 vec3 d=p-eye;float z=dot(d,F);gl_Position=vec4(dot(d,R)*lens.x,dot(d,U)*lens.y,z*1.001-.14,z);
}`;
const timelineFrag=`#version 300 es
precision highp float;
in vec2 uv;in vec3 p;uniform vec3 eye;uniform sampler2D screen;out vec4 frag;
void main(){vec4 c=texture(screen,uv);if(c.a<.5)discard;frag=vec4(c.rgb,clamp(length(eye-p)/40.,0.,1.));}
`;
const guideVert=`#version 300 es
precision highp float;
layout(location=0)in vec3 position;layout(location=1)in vec3 tint;
uniform vec3 eye,F,R,U;uniform vec2 lens;out vec3 c,p;
void main(){p=position;c=tint;vec3 d=p-eye;float z=dot(d,F);gl_Position=vec4(dot(d,R)*lens.x,dot(d,U)*lens.y,z*1.001-.14,z);}`;
const guideFrag=`#version 300 es
precision highp float;in vec3 c,p;uniform vec3 eye;out vec4 frag;
void main(){float scan=.90+.10*sin(p.z*175.);vec3 light=mix(c,vec3(1.,.57,.18),.12)*scan;frag=vec4(light,clamp(length(eye-p)/40.,0.,1.));}`;
const opticalVert=`#version 300 es
precision highp float;
out vec2 uv;
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
const opticalFrag=`#version 300 es
precision highp float;in vec2 uv;out vec4 outColor;
uniform sampler2D image;uniform vec2 texel;uniform float focus;
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 bright(vec3 c){return c*smoothstep(.78,.99,lum(c));}
void main(){
 vec4 samplePixel=texture(image,uv);vec3 c=samplePixel.rgb;
 vec3 n=texture(image,uv+vec2(0.,texel.y)).rgb,s=texture(image,uv-vec2(0.,texel.y)).rgb;
 vec3 e=texture(image,uv+vec2(texel.x,0.)).rgb,w=texture(image,uv-vec2(texel.x,0.)).rgb;
 float contrast=max(max(max(lum(n),lum(s)),max(lum(e),lum(w))),lum(c))-min(min(min(lum(n),lum(s)),min(lum(e),lum(w))),lum(c));
 // Gentle edge smoothing for the downsampled interactive view.
 float edge=smoothstep(.055,.38,contrast)*.22;
 c=mix(c,(n+s+e+w)*.25,edge);
 float defocus=smoothstep(4.,22.,abs(samplePixel.a*40.-focus))*.13;
 c=mix(c,(n+s+e+w)*.25,defocus);
 vec3 glow=vec3(0.);
 for(int i=0;i<4;i++){
  float a=float(i)*1.5707963+.785398;
  vec2 d=vec2(cos(a),sin(a))*texel*5.;
  glow+=bright(texture(image,uv+d).rgb)*.25;
 }
 c+=glow*.045; // bloom limited to a narrow optical halo on practicals
 float radius=length((uv-.5)*vec2(1.,.78));c*=1.-.12*smoothstep(.30,.65,radius);
 outColor=vec4(clamp(c,0.,1.),1.);
}`;
function program(gl,v,f){
 const result=gl.createProgram();
 for(const [type,source] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){let s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(result,s);gl.deleteShader(s)}
 gl.linkProgram(result);if(!gl.getProgramParameter(result,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(result));return result;
}
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(x=>x/Math.max(.00001,Math.hypot(...a)));
const material=m=>m.name.startsWith('Tile')?2:m.name==='Bakelite'?3:m.name==='CRT glass'?6:0;
export function cinema(gl,canvas,meta,buf,getCamera,status,session,onFailure){
 const shader=program(gl,vertex,fragment),depthShader=program(gl,shadowVert,shadowFrag);
 const draws=meta.meshes.map(m=>{let vao=gl.createVertexArray(),v=gl.createBuffer(),i=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(buf,m.vo,m.vc*10),gl.STATIC_DRAW);for(let [idx,dim,type,norm,off]of [[0,3,gl.SHORT,false,0],[1,3,gl.BYTE,true,6],[2,1,gl.UNSIGNED_BYTE,true,9]]){gl.enableVertexAttribArray(idx);gl.vertexAttribPointer(idx,dim,type,norm,10,off)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint8Array(buf,m.io,m.ic*4),gl.STATIC_DRAW);return {...m,vao,v,i,material:material(m)}});
 const u=Object.fromEntries(['eye','F','R','U','lens','base','rough','metal','emission','kind','pass','material','shadows','roomProbe','floorMirror','screenSize','powerStage'].map(n=>[n,gl.getUniformLocation(shader,n)]));
 const check=()=>{if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Cinema render target unavailable')};
 const drawMeshes=()=>{for(const m of draws){gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.ic,gl.UNSIGNED_INT,0)}};
 gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.clearColor(.002,.0018,.0013,1);
 // 20 static depth maps, only generated once per context.
 const shadow=gl.createTexture(),shadowFB=gl.createFramebuffer();
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,shadow);
 gl.texStorage3D(gl.TEXTURE_2D_ARRAY,1,gl.DEPTH_COMPONENT24,512,512,20);
 gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
 gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFB);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);gl.viewport(0,0,512,512);gl.useProgram(depthShader);
 const lamp=gl.getUniformLocation(depthShader,'lamp');
 gl.colorMask(false,false,false,false);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.0,1.0);
 for(let i=0;i<20;i++){gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,shadow,0,i);check();gl.clear(gl.DEPTH_BUFFER_BIT);gl.uniform3f(lamp,-9+Math.floor(i/4)*4.5,-8+(i%4)*6,7.54);drawMeshes()}
 gl.disable(gl.POLYGON_OFFSET_FILL);gl.colorMask(true,true,true,true);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(shadowFB);gl.deleteProgram(depthShader);
 const probe=gl.createTexture(),dummyCube=gl.createTexture(),dummy=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_CUBE_MAP,dummyCube);
 for(let j=0;j<6;j++)gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+j,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
 gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,dummy);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.useProgram(shader);gl.uniform1i(u.shadows,0);gl.uniform1i(u.roomProbe,1);gl.uniform1i(u.floorMirror,2);
 function scene(eye,F,R,U,lens,pass,W,H){
  gl.useProgram(shader);gl.uniform3fv(u.eye,eye);gl.uniform3fv(u.F,F);gl.uniform3fv(u.R,R);gl.uniform3fv(u.U,U);gl.uniform2fv(u.lens,lens);gl.uniform1i(u.pass,pass);gl.uniform2f(u.screenSize,W,H);gl.uniform1f(u.powerStage,pass===2?LAST:session.power);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  for(const m of draws){gl.uniform3fv(u.base,m.color);gl.uniform1f(u.rough,m.rough);gl.uniform1f(u.metal,m.metal);gl.uniform1f(u.emission,m.emit);gl.uniform1f(u.kind,m.kind);gl.uniform1i(u.material,m.material);gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.ic,gl.UNSIGNED_INT,0)}
 }
 // Render the actual room into all six probe faces, then filter for surface roughness.
 const probeFB=gl.createFramebuffer(),probeDepth=gl.createRenderbuffer();gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_CUBE_MAP,probe);gl.texStorage2D(gl.TEXTURE_CUBE_MAP,9,gl.RGBA8,256,256);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.bindRenderbuffer(gl.RENDERBUFFER,probeDepth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,256,256);gl.bindFramebuffer(gl.FRAMEBUFFER,probeFB);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,probeDepth);gl.viewport(0,0,256,256);
 const faces=[[[1,0,0],[0,0,-1],[0,-1,0]],[[-1,0,0],[0,0,1],[0,-1,0]],[[0,1,0],[1,0,0],[0,0,1]],[[0,-1,0],[1,0,0],[0,0,-1]],[[0,0,1],[1,0,0],[0,-1,0]],[[0,0,-1],[-1,0,0],[0,-1,0]]];
 for(let j=0;j<6;j++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+j,probe,0);check();scene([0,-1,2.7],...faces[j],[1,1],2,256,256)}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.generateMipmap(gl.TEXTURE_CUBE_MAP);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_CUBE_MAP,probe);gl.deleteFramebuffer(probeFB);gl.deleteRenderbuffer(probeDepth);gl.deleteTexture(dummyCube);
 const mirror=gl.createTexture(),mirrorFB=gl.createFramebuffer(),mirrorDepth=gl.createRenderbuffer();let mw=0,mh=0;
 function mirrorSize(w,h){
  w=Math.max(2,Math.round(w));h=Math.max(2,Math.round(h));if(mw===w&&mh===h)return;mw=w;mh=h;
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,mirror);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.bindRenderbuffer(gl.RENDERBUFFER,mirrorDepth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,mirrorFB);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,mirror,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,mirrorDepth);check();gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 }
 // Render to a multisampled target where available; resolve and apply the restrained optical pass.
 const optics=program(gl,opticalVert,opticalFrag),opticsVAO=gl.createVertexArray(),sceneFB=gl.createFramebuffer(),sceneColor=gl.createTexture(),sceneDepth=gl.createRenderbuffer();
 const multisampleFB=gl.createFramebuffer(),multisampleColor=gl.createRenderbuffer(),multisampleDepth=gl.createRenderbuffer();
 const samples=1,opticalImage=gl.getUniformLocation(optics,'image'),opticalTexel=gl.getUniformLocation(optics,'texel'),opticalFocus=gl.getUniformLocation(optics,'focus');
 const liveFB=gl.createFramebuffer(),liveColor=gl.createTexture(),liveDepth=gl.createRenderbuffer();
 let sw=0,sh=0;
 function sceneSize(W,H){
  if(W===sw&&H===sh)return;sw=W;sh=H;
  gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,sceneColor);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,sceneFB);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,sceneColor,0);
  gl.bindRenderbuffer(gl.RENDERBUFFER,sceneDepth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,W,H);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,sceneDepth);check();
  if(samples>1){gl.bindFramebuffer(gl.FRAMEBUFFER,multisampleFB);gl.bindRenderbuffer(gl.RENDERBUFFER,multisampleColor);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,gl.RGBA8,W,H);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,multisampleColor);gl.bindRenderbuffer(gl.RENDERBUFFER,multisampleDepth);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,gl.DEPTH_COMPONENT24,W,H);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,multisampleDepth);check()}
  gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,liveColor);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.bindFramebuffer(gl.FRAMEBUFFER,liveFB);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,liveColor,0);
  gl.bindRenderbuffer(gl.RENDERBUFFER,liveDepth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,W,H);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,liveDepth);check();
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 }
 // Lightweight display pass. The cached static scene and its depth buffer
 // are reused while the camera is still, even though the screens keep playing.
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const screens=makeTimelines(reduced.matches,1,session).map(d=>{
  const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,texture);
  d.paint(0);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,d.canvas);gl.generateMipmap(gl.TEXTURE_2D);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  return {...d,texture};
 });
 const timelineProgram=program(gl,timelineVert,timelineFrag),timelineVAO=gl.createVertexArray();
 const tu=Object.fromEntries(['eye','F','R','U','center','lens','size','screen'].map(n=>[n,gl.getUniformLocation(timelineProgram,n)]));
 let lastPaint=-Infinity;
 function paintScreens(now){
  gl.activeTexture(gl.TEXTURE5);
  for(const d of screens){d.paint(now/1000);gl.bindTexture(gl.TEXTURE_2D,d.texture);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,d.canvas);gl.generateMipmap(gl.TEXTURE_2D)}
  lastPaint=now;
 }
 function projectScreens(eye,F,R,U,lens){
  gl.useProgram(timelineProgram);gl.bindVertexArray(timelineVAO);
  gl.uniform3fv(tu.eye,eye);gl.uniform3fv(tu.F,F);gl.uniform3fv(tu.R,R);gl.uniform3fv(tu.U,U);gl.uniform2fv(tu.lens,lens);gl.uniform1i(tu.screen,5);
  gl.activeTexture(gl.TEXTURE5);gl.depthMask(false);
  for(const d of screens){
   if(eye[1]>=d.y||session.power<d.stage)continue;
   gl.uniform3f(tu.center,d.x,d.y,d.z);gl.uniform2f(tu.size,d.w,d.h);gl.bindTexture(gl.TEXTURE_2D,d.texture);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
  gl.depthMask(true);
 }
 const guideProgram=program(gl,guideVert,guideFrag),guideVAO=gl.createVertexArray(),guideBuffer=gl.createBuffer();
 gl.bindVertexArray(guideVAO);gl.bindBuffer(gl.ARRAY_BUFFER,guideBuffer);
 for(let i=0;i<2;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12)}
 const gu=Object.fromEntries(['eye','F','R','U','lens'].map(n=>[n,gl.getUniformLocation(guideProgram,n)]));
 function projectGuide(eye,F,R,U,lens,now){
  const mesh=guideMesh(session,now/1000,eye);if(!mesh.length)return;
  gl.useProgram(guideProgram);gl.bindVertexArray(guideVAO);gl.bindBuffer(gl.ARRAY_BUFFER,guideBuffer);gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.DYNAMIC_DRAW);
  gl.uniform3fv(gu.eye,eye);gl.uniform3fv(gu.F,F);gl.uniform3fv(gu.R,R);gl.uniform3fv(gu.U,U);gl.uniform2fv(gu.lens,lens);gl.drawArrays(gl.TRIANGLES,0,mesh.length/6);
 }
 let last=0,prior='',raf=0,quality=1,slow=0,disposed=false;
 function draw(now){
  if(disposed)return;
  try{render(now)}catch(error){disposed=true;cancelAnimationFrame(raf);onFailure?.(error);}
 }
 function render(now){
  if(disposed)return;raf=requestAnimationFrame(draw);
  const dt=last?Math.min(.12,(now-last)/1000):.016;last=now;if(document.hidden||session.suspended)return;
  const {current,moving}=getCamera(dt);
  // Adaptive pixel budget; no continuous full-resolution drawing when stationary.
  if(moving&&dt>.036){if(++slow>3){quality=Math.max(.53,quality*.92);slow=0}}else if(moving&&dt<.021){quality=Math.min(1,quality+.008);slow=0}
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  const dpr=Math.min(Math.max(devicePixelRatio||1,moving?1:1.35),1.75,(moving?1800:2304)/Math.max(w,h))*(moving?(Math.round(quality*10)/10)*.83:1),W=Math.max(1,Math.round(w*dpr)),H=Math.max(1,Math.round(h*dpr));
  const key=current.map(x=>x.toFixed(4)).join(',')+W+','+H+','+session.power,changed=key!==prior,animate=(!reduced.matches||session.dirty)&&now-lastPaint>=48;
  if(!changed&&!animate)return;prior=key;session.dirty=false;if(animate)paintScreens(now);
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  const [x,y,z,a,b,l]=current,F=[Math.sin(a)*Math.cos(b),Math.cos(a)*Math.cos(b),Math.sin(b)],R=unit(cross(F,[0,0,1])),U=unit(cross(R,F)),ratio=W/H;
  const f=(36/l)*.5,horizontal=Math.max(f,f/Math.max(.75,ratio)),vertical=Math.max(horizontal/ratio,.36),lens=[1/(vertical*ratio),1/vertical];
  // Floor reflection pass uses a true mirrored camera and the same set geometry.
  if(changed){mirrorSize(W*(moving?.30:.50),H*(moving?.30:.50));
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,dummy);gl.bindFramebuffer(gl.FRAMEBUFFER,mirrorFB);gl.viewport(0,0,mw,mh);
  scene([x,y,-z],[F[0],F[1],-F[2]],R,[U[0],U[1],-U[2]],lens,1,mw,mh);
  projectScreens([x,y,-z],[F[0],F[1],-F[2]],R,[U[0],U[1],-U[2]],lens);gl.activeTexture(gl.TEXTURE2);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,mirror);gl.generateMipmap(gl.TEXTURE_2D);gl.viewport(0,0,W,H);
  sceneSize(W,H);gl.bindFramebuffer(gl.FRAMEBUFFER,samples>1?multisampleFB:sceneFB);gl.viewport(0,0,W,H);
  scene([x,y,z],F,R,U,lens,0,W,H);
  }
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,sceneFB);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,liveFB);gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER,liveFB);gl.viewport(0,0,W,H);
  projectScreens([x,y,z],F,R,U,lens);projectGuide([x,y,z],F,R,U,lens,now);
  if(samples>1){gl.bindFramebuffer(gl.READ_FRAMEBUFFER,multisampleFB);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,sceneFB);gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT,gl.NEAREST)}
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.disable(gl.DEPTH_TEST);gl.useProgram(optics);gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,liveColor);gl.uniform1i(opticalImage,4);gl.uniform2f(opticalTexel,1/W,1/H);gl.uniform1f(opticalFocus,Math.min(11.5,Math.max(5.5,-y)));gl.bindVertexArray(opticsVAO);gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.DEPTH_TEST);status.hidden=true;
 }
 raf=requestAnimationFrame(draw);
 window.addEventListener('pagehide',()=>{disposed=true;cancelAnimationFrame(raf);for(const m of draws){gl.deleteVertexArray(m.vao);gl.deleteBuffer(m.v);gl.deleteBuffer(m.i)}for(const t of [probe,mirror,shadow,dummy,sceneColor,liveColor])gl.deleteTexture(t);gl.deleteProgram(shader);for(const d of screens)gl.deleteTexture(d.texture);gl.deleteProgram(timelineProgram);gl.deleteVertexArray(timelineVAO);gl.deleteProgram(guideProgram);gl.deleteBuffer(guideBuffer);gl.deleteVertexArray(guideVAO);gl.deleteFramebuffer(mirrorFB);gl.deleteRenderbuffer(mirrorDepth);gl.deleteProgram(optics);gl.deleteVertexArray(opticsVAO);for(const f of [sceneFB,multisampleFB,liveFB])gl.deleteFramebuffer(f);for(const b of [sceneDepth,multisampleColor,multisampleDepth,liveDepth])gl.deleteRenderbuffer(b)},{once:true});
 return ()=>{disposed=true;cancelAnimationFrame(raf)};
}
