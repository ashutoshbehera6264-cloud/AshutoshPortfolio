import {makeAssistantUtterance} from './archives/assistant-voice.js?v=1';
import {loadGuide,guideMesh} from './archives/guide.js?v=4';
import {LAST} from './archives/activation.js?v=2';
import {bindVoice} from './archives/voice-input.js?v=1';
const el=document.createElement('aside');el.id='siteGuide';el.hidden=true;
el.innerHTML='<button id="guideLaunch" type="button" aria-expanded="false" aria-label="Ask Miss Minutes" title="Ask Miss Minutes"><picture><source media="(prefers-reduced-motion: reduce)" srcset="archives/minutes/launcher-still.webp"><img src="archives/minutes/launcher.webp" width="76" height="76" alt=""></picture></button><section id="guidePanel" hidden aria-label="Miss Minutes assistant"><div class="guideHead"><strong>MISS MINUTES</strong><button id="guideClose" aria-label="Close assistant">×</button></div><canvas id="guidePortrait" width="280" height="220" aria-label="Animated 3D Miss Minutes"></canvas><p id="guideReply" aria-live="polite">Where shall we go?</p><div class="guideRoutes"><button data-place="workshop">Workshop</button><button data-place="work">Work</button><button data-place="about">About</button><button data-place="best">Best Work</button></div><form id="guideForm"><input id="guideQuestion" aria-label="Question for Miss Minutes" placeholder="Ask a question…" maxlength="400"><button>Send</button></form><button id="guideMic" type="button">Microphone</button></section>';
document.body.append(el);
const $=id=>document.getElementById(id),panel=$('guidePanel'),launch=$('guideLaunch'),canvas=$('guidePortrait'),reply=$('guideReply');
let records,ready=false,raf=0,last=0,context,draw,mode='idle',speaking=false;
const session={external:true,power:LAST,guide:true,station:0,mode:'idle',speaking:false,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,materialized:0};
function renderer(){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
 if(gl){
  const p=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,'#version 300 es\nlayout(location=0) in vec3 pos;layout(location=1) in vec3 col;out vec3 c;void main(){c=col;gl_Position=vec4(pos.x*.71,(pos.z-1.16)*.79,pos.y*.25,1.);}'],[gl.FRAGMENT_SHADER,'#version 300 es\nprecision mediump float;in vec3 c;out vec4 f;void main(){f=vec4(c,1.);}']]){const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(p,sh);gl.deleteShader(sh)}
  gl.linkProgram(p);gl.useProgram(p);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);for(let i=0;i<2;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,12*i)}gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
  return mesh=>{gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,mesh.length/6)};
 }
 const ctx=canvas.getContext('2d');return mesh=>{const tris=[];for(let j=0;j<mesh.length;j+=18)tris.push(j);tris.sort((a,b)=>(mesh[b+1]+mesh[b+7]+mesh[b+13])-(mesh[a+1]+mesh[a+7]+mesh[a+13]));ctx.clearRect(0,0,280,220);for(const j of tris){ctx.beginPath();for(let k=0;k<3;k++){const i=j+k*6,x=140+mesh[i]*99,y=212-mesh[i+2]*86;k?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.closePath();ctx.fillStyle=`rgb(${Math.round(mesh[j+3]*255)} ${Math.round(mesh[j+4]*255)} ${Math.round(mesh[j+5]*255)})`;ctx.fill()}};
}
function animate(now){if(panel.hidden||el.hidden){raf=0;return}raf=requestAnimationFrame(animate);if(now-last<85)return;last=now;session.speaking=speaking;session.mode=mode;draw?.(guideMesh(session,now/1000,[0,-5,1.7],true))}
async function open(){if(el.hidden)return;panel.hidden=false;launch.setAttribute('aria-expanded','true');if(!ready){reply.textContent='Connecting to archive…';try{await loadGuide();records=await fetch('archives/records.json?v=2').then(r=>r.json());draw=renderer();ready=true;reply.textContent='Where shall we go?'}catch{reply.textContent='The 3D guide is unavailable, but you can still navigate.'}}if(!raf)raf=requestAnimationFrame(animate)}
function close(){panel.hidden=true;launch.setAttribute('aria-expanded','false');stopMic();try{speechSynthesis.cancel()}catch{}}
function say(t){reply.textContent=t;try{speechSynthesis.cancel();const u=makeAssistantUtterance(t);if(!u)return;u.onend=u.onerror=()=>speaking=false;speaking=true;speechSynthesis.speak(u)}catch{speaking=false}}
function route(place){close();window.portfolioGuideGo?.(place)}
function answer(text){
 const q=text.trim().toLowerCase();if(!q)return;
 if(/pric|cost|\brates?\b|budget|quote|charge|how much|fees?|instagram|whatsapp|contact|phone|email/.test(q)){close();document.getElementById('contact').showModal();return}
 if(/best work/.test(q))return route('best');
 if(/workshop|workspace/.test(q))return route('workshop');
 if(/work section|work gallery|selected work|show.*work/.test(q))return route('work');
 if(/(?:go|open|visit|take).*(?:about|profile|archive)/.test(q))return route('about');
 if(!records)return say('The archive is still connecting. Please try again shortly.');
 if(/resume|résumé|\bcv\b/.test(q)){say('Both résumé PDFs are available. Open About and select Contact to download them.');return}
 if(/contact|email|phone|linkedin|hire|available|availability|location|where.*based/.test(q))return say('Ashutosh is based in '+records.location+'. Available for '+records.availability.toLowerCase()+'. Email: '+records.contact.email+'. His phone number and social links are available in the About contact terminal.');
 if(/skills|expertise|capabilities/.test(q))return say(records.skills.join(', ')+'.');
 if(/software|tools|equipment/.test(q))return say(records.tools.join(', ')+'.');
 if(/education|school|university/.test(q))return say(records.education.map(e=>e.institution+', '+e.qualification+', '+e.period).join('. '));
 if(/industry|industries|food|hospitality|interior|real estate/.test(q))return say('His work covers '+records.categories.map(c=>c.name).join(', ')+'.');
 if(/experience|journey|career|achievement|how many/.test(q))return say(records.experience+' of experience; '+records.achievement+'. Freelance since 2023 and The Vivid View since 2025.');
 if(/who|ashutosh|designer|about|profile|biography/.test(q))return say(records.introduction);
 say('That record is not available in the verified archive. I can help with Ashutosh’s profile, skills, career, tools and contact details.');
}
launch.onclick=()=>panel.hidden?open():close();$('guideClose').onclick=close;
el.querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>route(b.dataset.place));
$('guideForm').onsubmit=e=>{e.preventDefault();const q=$('guideQuestion');answer(q.value);q.value=''};
const stopMic=bindVoice($('guideMic'),{onText:answer,onStatus:t=>reply.textContent=t,stopSpeech:()=>speechSynthesis.cancel()});
window.showPortfolioGuide=()=>{el.hidden=false;open()};
let visible=false;
function update(){
 const allowed=document.body.classList.contains('portfolio-guide-ready')&&!document.body.classList.contains('temporal-active');
 if(!allowed&&visible)close();el.hidden=!allowed;visible=allowed;
 const dest=document.querySelector('#best[open]')||document.body;if(el.parentNode!==dest)dest.append(el);
}
new MutationObserver(update).observe(document.body,{attributes:true,attributeFilter:['class']});const best=document.getElementById('best');if(best)new MutationObserver(update).observe(best,{attributes:true,attributeFilter:['open']});update();

