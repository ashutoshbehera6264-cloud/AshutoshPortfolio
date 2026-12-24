/* Spatial holographic projection layer. The photographic environment is a cinematic
   parallax matte; holograms, emitter rings, beams and camera use true 3D coordinates. */
window.createLab=function(canvas){
 const ctx=canvas.getContext('2d',{alpha:true});
 const pods=[[5.6,2.8,6],[-5.6,2.8,-.1],[5.6,2.8,-6.2],[-5.6,2.8,-12.3]];
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{let m=Math.hypot(...a)||1;return a.map(v=>v/m)};
 function matrix(eye,target,fov){let forward=norm(sub(target,eye)),right=norm(cross(forward,[0,1,0]));return {forward,right,up:cross(right,forward),f:1/Math.tan(fov*.5)}}
 function project(p,eye,M,w,h){let d=sub(p,eye),z=dot(d,M.forward),k=M.f*h/2/Math.max(.02,z);return{x:w/2+dot(d,M.right)*k,y:h/2-dot(d,M.up)*k,z,k}}
 function render(eye,target,w,h,time,fov){
 const M=matrix(eye,target,fov);if(!w||!h||!ctx)return M;
 const d=Math.min(devicePixelRatio||1,1.5),W=Math.round(w*d),H=Math.round(h*d);
 if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
 ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
 const q=p=>project(p,eye,M,w,h);
 const arc=(x,y,z,r,start,span,col,lw,glow)=>{ctx.beginPath();let active=false;for(let i=0;i<=80;i++){let a=start+i/80*span,p=q([x+Math.cos(a)*r,y,z+Math.sin(a)*r]);if(p.z<.2){active=false;continue}
 if(active)ctx.lineTo(p.x,p.y);else{ctx.moveTo(p.x,p.y);active=true}}ctx.strokeStyle=col;ctx.lineWidth=lw;ctx.shadowColor='#ff222d';ctx.shadowBlur=glow;ctx.stroke();ctx.shadowBlur=0};
 // Projected light follows the camera as a spatial hologram, not a screen-space decoration.
 for(let i=pods.length-1;i>=0;i--){const [x,y,z]=pods[i],floor=q([x,.25,z]),bottom=q([x,y-1.83,z]);if(floor.z<.7||bottom.z<.7||floor.x<-w*.3||floor.x>w*1.3)continue;
 let r=Math.min(w*.4,floor.k*1.35),strength=Math.max(.18,Math.min(.9,1-(floor.z-5)/28));
 if(r<4)continue;
 ctx.save();ctx.translate(floor.x,floor.y);ctx.scale(1,.27);let g=ctx.createRadialGradient(0,0,0,0,0,r*1.7);g.addColorStop(0,'rgba(255,40,35,'+strength*.38+')');g.addColorStop(.55,'rgba(255,25,30,'+strength*.18+')');g.addColorStop(1,'rgba(255,25,30,0)');ctx.fillStyle=g;ctx.fillRect(-r*1.7,-r*1.7,r*3.4,r*3.4);ctx.restore();
 arc(x,.15,z,1.24,0,Math.PI*2,'rgba(255,89,82,'+strength*.85+')',1.25,11);
 arc(x,.15,z,1.02,time*.35,Math.PI*1.44,'rgba(255,201,186,'+strength+')',1.7,9);
 arc(x,.19,z,.82,-time*.46,Math.PI*1.70,'rgba(255,54,43,'+strength+')',2.15,12);
 for(let k=0;k<16;k++)arc(x,.23,z,1.35,k*Math.PI/8,.075,'rgba(255,173,150,'+strength*.65+')',1,3);
 let beam=ctx.createLinearGradient(floor.x,floor.y,bottom.x,bottom.y);beam.addColorStop(0,'rgba(255,54,44,'+strength*.23+')');beam.addColorStop(.65,'rgba(255,62,48,'+strength*.12+')');beam.addColorStop(1,'rgba(255,62,48,0)');ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(floor.x-r*.43,floor.y);ctx.lineTo(floor.x+r*.43,floor.y);ctx.lineTo(bottom.x+r*.82,bottom.y);ctx.lineTo(bottom.x-r*.82,bottom.y);ctx.closePath();ctx.fill();
 const particles=12;for(let j=0;j<particles;j++){let a=j*Math.PI*2/particles+time*.30,t=((j*.137+time*.25)%1),p=q([x+Math.cos(a)*(.47+t*.24),.25+t*.95,z+Math.sin(a)*(.47+t*.24)]);if(p.z>.3){ctx.fillStyle='rgba(255,175,155,'+(.15+strength*.5*(1-t))+')';ctx.fillRect(p.x,p.y,1.4,1.8)}}
 }
 return M;
 }
 return {render,project,pods};
};
